import { Inject, Injectable } from '@nestjs/common';
import type { Expense, Prisma, Trip } from '@prisma/client';
import {
  ERROR_CODES,
  type CreateExpenseDto,
  type ExpenseDto,
  type ExpenseCategory,
  type UpdateExpenseDto,
} from '@chpli2/shared';
import { PrismaService } from '../shared/prisma.service';
import { DomainException, notFoundException } from '../shared/http-error';
import { assertDateInTrip, normalizeCurrencyCode, requireUserTrip } from './travel-entry-helpers';
import { TravelExchangeRatesService } from './travel-exchange-rates.service';
import { toExpenseDto } from './travel.mapper';

interface ExpenseConversion {
  baseCurrency: string | null;
  baseAmountMinor: number | null;
  exchangeRate: Prisma.Decimal | number | null;
  rateSource: string | null;
  rateAt: Date | null;
}

function normalizeCategory(value: string): ExpenseCategory {
  const category = value.trim().toUpperCase() as ExpenseCategory;
  if (!['FOOD', 'LODGING', 'TRANSPORT', 'ACTIVITY', 'SHOPPING', 'OTHER'].includes(category)) {
    throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'invalid expense category');
  }
  return category;
}

/** Expense CRUD: integer minor-unit amounts, local day keys and user isolation. */
@Injectable()
export class TravelExpensesService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(TravelExchangeRatesService)
    private readonly exchangeRates: TravelExchangeRatesService,
  ) {}

  async create(userId: string, tripId: string, dto: CreateExpenseDto): Promise<ExpenseDto> {
    const trip = await requireUserTrip(this.prisma, userId, tripId);
    const title = dto.title.trim();
    if (!title) throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'title is required');
    const date = assertDateInTrip(trip, dto.date, 'date');
    const currency = normalizeCurrencyCode(dto.currency) ?? 'CNY';
    const conversion = await this.conversionFor(trip, dto.amountMinor, currency);
    const expense = await this.prisma.expense.create({
      data: {
        tripId,
        title,
        category: normalizeCategory(dto.category),
        amountMinor: dto.amountMinor,
        currency,
        date,
        notes: dto.notes?.trim() || null,
        ...conversion,
      },
    });
    return toExpenseDto(expense);
  }

  async update(userId: string, id: string, dto: UpdateExpenseDto): Promise<ExpenseDto> {
    const existing = await this.findOwned(userId, id);
    const title = dto.title === undefined ? existing.title : dto.title.trim();
    if (!title) throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'title is required');
    const date =
      dto.date === undefined
        ? existing.date
        : assertDateInTrip(existing.trip, dto.date, 'date');
    const amountMinor = dto.amountMinor ?? existing.amountMinor;
    const currency =
      dto.currency === undefined
        ? existing.currency
        : normalizeCurrencyCode(dto.currency) ?? 'CNY';
    const conversion =
      dto.amountMinor !== undefined ||
      dto.currency !== undefined ||
      existing.baseCurrency !== existing.trip.budgetCurrency
        ? await this.conversionFor(existing.trip, amountMinor, currency, existing)
        : {};
    const expense = await this.prisma.expense.update({
      where: { id },
      data: {
        title,
        date,
        ...(dto.category === undefined ? {} : { category: normalizeCategory(dto.category) }),
        ...(dto.amountMinor === undefined ? {} : { amountMinor: dto.amountMinor }),
        ...(dto.currency === undefined ? {} : { currency }),
        ...(dto.notes === undefined ? {} : { notes: dto.notes?.trim() || null }),
        ...conversion,
      },
    });
    return toExpenseDto(expense);
  }

  private async conversionFor(
    trip: Trip,
    amountMinor: number,
    currency: string,
    existing?: Expense,
  ): Promise<ExpenseConversion> {
    const baseCurrency = trip.budgetCurrency;
    if (!baseCurrency) {
      return {
        baseCurrency: null,
        baseAmountMinor: null,
        exchangeRate: null,
        rateSource: null,
        rateAt: null,
      };
    }
    if (currency === baseCurrency) {
      return {
        baseCurrency,
        baseAmountMinor: amountMinor,
        exchangeRate: 1,
        rateSource: 'SAME_CURRENCY',
        rateAt: null,
      };
    }
    if (
      existing &&
      existing.currency === currency &&
      existing.baseCurrency === baseCurrency &&
      existing.exchangeRate !== null
    ) {
      const exchangeRate = Number(existing.exchangeRate);
      return {
        baseCurrency,
        baseAmountMinor: Math.round(amountMinor * exchangeRate),
        exchangeRate: existing.exchangeRate,
        rateSource: existing.rateSource,
        rateAt: existing.rateAt,
      };
    }
    const resolved = await this.exchangeRates.resolveRate(trip, currency);
    if (!resolved) {
      throw new DomainException(
        ERROR_CODES.EXCHANGE_RATE_UNAVAILABLE,
        `exchange rate unavailable for ${currency} to ${baseCurrency}; set a manual rate`,
      );
    }
    return {
      baseCurrency,
      baseAmountMinor: Math.round(amountMinor * resolved.rate),
      exchangeRate: resolved.rate,
      rateSource: resolved.source,
      rateAt: resolved.rateAt ? new Date(resolved.rateAt) : null,
    };
  }

  async delete(userId: string, id: string): Promise<void> {
    await this.findOwned(userId, id);
    await this.prisma.expense.delete({ where: { id } });
  }

  private async findOwned(userId: string, id: string): Promise<Expense & { trip: Trip }> {
    const expense = await this.prisma.expense.findFirst({
      where: { id, trip: { userId } },
      include: { trip: true },
    });
    if (!expense) throw notFoundException(ERROR_CODES.EXPENSE_NOT_FOUND, `expense ${id} not found`);
    return expense;
  }
}
