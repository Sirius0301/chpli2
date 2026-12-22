import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Trip } from '@prisma/client';
import {
  ERROR_CODES,
  type ExchangeRateSource,
  type SetExchangeRateDto,
  type TripExchangeRateDto,
  type TripExchangeRatesDto,
} from '@chpli2/shared';
import { PrismaService } from '../shared/prisma.service';
import { DomainException, notFoundException } from '../shared/http-error';
import { normalizeCurrencyCode } from './travel-entry-helpers';

interface ResolvedRate {
  rate: number;
  source: ExchangeRateSource;
  rateAt: string | null;
}

interface CachedRate {
  rate: number;
  fetchedAt: number;
}

const RATE_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const RATE_FETCH_TIMEOUT_MS = 5000;
const RATE_PROVIDER = 'https://api.frankfurter.dev/v1/latest';

/** Resolves current online rates (cached) and per-trip manual overrides. */
@Injectable()
export class TravelExchangeRatesService {
  private readonly logger = new Logger(TravelExchangeRatesService.name);
  private readonly cache = new Map<string, CachedRate>();

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async resolveRate(trip: Trip, currencyValue: string): Promise<ResolvedRate | null> {
    const baseCurrency = trip.budgetCurrency;
    if (!baseCurrency) return null;
    const currency = normalizeCurrencyCode(currencyValue);
    if (!currency) return null;
    if (currency === baseCurrency) {
      return { rate: 1, source: 'SAME_CURRENCY', rateAt: null };
    }
    const manual = await this.prisma.tripExchangeRate.findUnique({
      where: {
        tripId_baseCurrency_currency: {
          tripId: trip.id,
          baseCurrency,
          currency,
        },
      },
    });
    if (manual) {
      return {
        rate: Number(manual.rate),
        source: 'MANUAL',
        rateAt: manual.updatedAt.toISOString(),
      };
    }
    const online = await this.onlineRate(currency, baseCurrency);
    if (!online) return null;
    return {
      rate: online.rate,
      source: 'ONLINE',
      rateAt: new Date(online.fetchedAt).toISOString(),
    };
  }

  async list(userId: string, tripId: string): Promise<TripExchangeRatesDto> {
    const trip = await this.prisma.trip.findFirst({
      where: { id: tripId, userId },
      include: {
        expenses: { select: { currency: true } },
        tripExchangeRates: true,
      },
    });
    if (!trip) throw notFoundException(ERROR_CODES.TRIP_NOT_FOUND, `trip ${tripId} not found`);
    const baseCurrency = trip.budgetCurrency;
    if (!baseCurrency) return { baseCurrency: null, rates: [] };
    const currencies = new Set<string>();
    for (const expense of trip.expenses) currencies.add(expense.currency);
    for (const rate of trip.tripExchangeRates) {
      if (rate.baseCurrency === baseCurrency) currencies.add(rate.currency);
    }
    currencies.delete(baseCurrency);
    const rates = await Promise.all(
      [...currencies].sort().map(async (currency) => {
        const resolved = await this.resolveRate(trip, currency);
        return {
          currency,
          baseCurrency,
          rate: resolved?.rate ?? null,
          source: resolved?.source ?? null,
          updatedAt: resolved?.rateAt ?? null,
        } satisfies TripExchangeRateDto;
      }),
    );
    return { baseCurrency, rates };
  }

  async setManual(
    userId: string,
    tripId: string,
    currencyValue: string,
    body: SetExchangeRateDto,
  ): Promise<TripExchangeRateDto> {
    const trip = await this.prisma.trip.findFirst({ where: { id: tripId, userId } });
    if (!trip) throw notFoundException(ERROR_CODES.TRIP_NOT_FOUND, `trip ${tripId} not found`);
    const baseCurrency = trip.budgetCurrency;
    if (!baseCurrency) {
      throw new DomainException(
        ERROR_CODES.VALIDATION_ERROR,
        'trip budget currency is required for exchange rates',
      );
    }
    const currency = normalizeCurrencyCode(currencyValue);
    if (!currency) throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'currency is required');
    if (currency === baseCurrency) {
      throw new DomainException(
        ERROR_CODES.VALIDATION_ERROR,
        'base currency rate is fixed at 1',
      );
    }
    if (!Number.isFinite(body.rate) || body.rate <= 0) {
      throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'rate must be positive');
    }
    const rate = Number(body.rate.toFixed(8));
    const saved = await this.prisma.tripExchangeRate.upsert({
      where: {
        tripId_baseCurrency_currency: { tripId, baseCurrency, currency },
      },
      create: { tripId, baseCurrency, currency, rate },
      update: { rate },
    });
    return {
      currency,
      baseCurrency,
      rate: Number(saved.rate),
      source: 'MANUAL',
      updatedAt: saved.updatedAt.toISOString(),
    };
  }

  async clearManual(userId: string, tripId: string, currencyValue: string): Promise<void> {
    const trip = await this.prisma.trip.findFirst({ where: { id: tripId, userId } });
    if (!trip) throw notFoundException(ERROR_CODES.TRIP_NOT_FOUND, `trip ${tripId} not found`);
    const baseCurrency = trip.budgetCurrency;
    if (!baseCurrency) return;
    const currency = normalizeCurrencyCode(currencyValue);
    if (!currency) return;
    await this.prisma.tripExchangeRate.deleteMany({
      where: { tripId, baseCurrency, currency },
    });
  }

  clearOnlineCache(): void {
    this.cache.clear();
  }

  private async onlineRate(currency: string, baseCurrency: string): Promise<CachedRate | null> {
    const key = `${currency}:${baseCurrency}`;
    const cached = this.cache.get(key);
    if (cached && Date.now() - cached.fetchedAt < RATE_CACHE_TTL_MS) return cached;
    try {
      const url = `${RATE_PROVIDER}?base=${encodeURIComponent(currency)}&symbols=${encodeURIComponent(baseCurrency)}`;
      const response = await fetch(url, {
        signal: AbortSignal.timeout(RATE_FETCH_TIMEOUT_MS),
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) return null;
      const data = (await response.json()) as { rates?: Record<string, number> };
      const value = data.rates?.[baseCurrency];
      if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null;
      const entry = { rate: value, fetchedAt: Date.now() };
      this.cache.set(key, entry);
      return entry;
    } catch (error) {
      this.logger.warn(`exchange rate fetch failed for ${key}: ${(error as Error).message}`);
      return null;
    }
  }
}
