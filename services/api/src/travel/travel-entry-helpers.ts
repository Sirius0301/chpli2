import type { Trip } from '@prisma/client';
import { ERROR_CODES } from '@chpli2/shared';
import { DomainException, notFoundException } from '../shared/http-error';
import type { PrismaService } from '../shared/prisma.service';
import { parseDateKey } from './travel-dates';

export async function requireUserTrip(
  prisma: PrismaService,
  userId: string,
  tripId: string,
): Promise<Trip> {
  const trip = await prisma.trip.findFirst({ where: { id: tripId, userId } });
  if (!trip) {
    throw notFoundException(ERROR_CODES.TRIP_NOT_FOUND, `trip ${tripId} not found`);
  }
  return trip;
}

export function assertDateInTrip(
  trip: Pick<Trip, 'startDate' | 'endDate'>,
  dateKey: string,
  field: string,
): Date {
  const date = parseDateKey(dateKey, field);
  if (date.getTime() < trip.startDate.getTime() || date.getTime() > trip.endDate.getTime()) {
    throw new DomainException(
      ERROR_CODES.VALIDATION_ERROR,
      `${field} must be inside the trip date range`,
    );
  }
  return date;
}

export function assertOptionalDateInTrip(
  trip: Pick<Trip, 'startDate' | 'endDate'>,
  dateKey: string | null | undefined,
  field: string,
): Date | null {
  if (dateKey == null) return null;
  return assertDateInTrip(trip, dateKey, field);
}

export async function assertPlaceInTrip(
  prisma: PrismaService,
  tripId: string,
  placeId: string | null | undefined,
): Promise<string | null> {
  if (!placeId) return null;
  const place = await prisma.tripPlace.findFirst({ where: { id: placeId, tripId } });
  if (!place) {
    throw new DomainException(ERROR_CODES.VALIDATION_ERROR, `place not found in trip: ${placeId}`);
  }
  return placeId;
}

export function normalizeCurrencyCode(value: string | null | undefined): string | null {
  if (value == null) return null;
  const currency = value.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) {
    throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'currency must be a 3-letter code');
  }
  return currency;
}

export function normalizeStringList(values: string[] | undefined): string[] | undefined {
  if (values === undefined) return undefined;
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}
