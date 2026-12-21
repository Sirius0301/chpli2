import { Inject, Injectable } from '@nestjs/common';
import type { Expense, Trip } from '@prisma/client';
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
import { toExpenseDto } from './travel.mapper';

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
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async create(userId: string, tripId: string, dto: CreateExpenseDto): Promise<ExpenseDto> {
    const trip = await requireUserTrip(this.prisma, userId, tripId);
    const title = dto.title.trim();
    if (!title) throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'title is required');
    const date = assertDateInTrip(trip, dto.date, 'date');
    const expense = await this.prisma.expense.create({
      data: {
        tripId,
        title,
        category: normalizeCategory(dto.category),
        amountMinor: dto.amountMinor,
        currency: normalizeCurrencyCode(dto.currency) ?? 'CNY',
        date,
        notes: dto.notes?.trim() || null,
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
    const expense = await this.prisma.expense.update({
      where: { id },
      data: {
        title,
        date,
        ...(dto.category === undefined ? {} : { category: normalizeCategory(dto.category) }),
        ...(dto.amountMinor === undefined ? {} : { amountMinor: dto.amountMinor }),
        ...(dto.currency === undefined
          ? {}
          : { currency: normalizeCurrencyCode(dto.currency) ?? 'CNY' }),
        ...(dto.notes === undefined ? {} : { notes: dto.notes?.trim() || null }),
      },
    });
    return toExpenseDto(expense);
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
