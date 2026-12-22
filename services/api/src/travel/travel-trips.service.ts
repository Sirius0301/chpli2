import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  ERROR_CODES,
  TRIP_STATUSES,
  type CreateTripDto,
  type TripDto,
  type TripStatus,
  type TripSummaryDto,
  type UpdateTripDto,
} from '@chpli2/shared';
import { PrismaService } from '../shared/prisma.service';
import { ObjectStorageService } from '../shared/object-storage.service';
import { DomainException, notFoundException } from '../shared/http-error';
import { dateKeyOf, enumerateDateKeys, parseDateKey } from './travel-dates';
import { writeTransportOutbox } from './travel-events';
import { TravelMapper } from './travel.mapper';
import { TravelPhotosService } from './travel-photos.service';

function assertStatus(value: string): asserts value is TripStatus {
  if (!TRIP_STATUSES.includes(value as TripStatus)) {
    throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'invalid trip status');
  }
}

function normalizeCurrency(value: string | null | undefined): string | null {
  if (value == null) return null;
  const currency = value.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) {
    throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'budgetCurrency must be a 3-letter code');
  }
  return currency;
}

@Injectable()
export class TravelTripsService {
  private readonly logger = new Logger(TravelTripsService.name);

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(TravelMapper) private readonly mapper: TravelMapper,
    @Inject(TravelPhotosService) private readonly photos: TravelPhotosService,
    @Inject(ObjectStorageService) private readonly storage: ObjectStorageService,
  ) {}

  async list(
    userId: string,
    query: { q?: string; status?: string } = {},
  ): Promise<TripSummaryDto[]> {
    const where: Prisma.TripWhereInput = { userId };
    if (query.q?.trim()) {
      where.title = { contains: query.q.trim(), mode: 'insensitive' };
    }
    if (query.status) {
      assertStatus(query.status);
      where.status = query.status;
    }
    const trips = await this.prisma.trip.findMany({
      where,
      orderBy: [{ startDate: 'desc' }, { createdAt: 'desc' }],
      include: {
        _count: { select: { days: true, places: true, transports: true, photos: true } },
        photos: {
          where: { hidden: false },
          orderBy: [{ isCover: 'desc' }, { updatedAt: 'desc' }, { createdAt: 'desc' }],
          take: 1,
          select: { id: true },
        },
      },
    });
    return trips.map((trip) =>
      this.mapper.toTripSummaryDto(trip, {
        days: trip._count.days,
        places: trip._count.places,
        transports: trip._count.transports,
        photos: trip._count.photos,
        coverPhotoId: trip.photos[0]?.id ?? null,
      }),
    );
  }

  async create(userId: string, dto: CreateTripDto): Promise<TripDto> {
    const startDate = parseDateKey(dto.startDate, 'startDate');
    const endDate = parseDateKey(dto.endDate, 'endDate');
    const dates = enumerateDateKeys(dto.startDate, dto.endDate);
    const status = dto.status ?? 'PLANNED';
    assertStatus(status);
    const currency = normalizeCurrency(dto.budgetCurrency);
    const title = dto.title.trim();
    if (!title) {
      throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'title is required');
    }

    const trip = await this.prisma.$transaction(async (tx) => {
      return tx.trip.create({
        data: {
          userId,
          title,
          startDate,
          endDate,
          status,
          travelers: dto.travelers ?? [],
          budgetMinor: dto.budgetMinor ?? null,
          budgetCurrency: currency,
          days: { create: dates.map((date) => ({ date: parseDateKey(date, 'date') })) },
        },
        include: { days: true, places: true, transports: true },
      });
    });

    return this.mapper.toTripDto(trip, trip.days, trip.places, trip.transports, [], [], [], [], [], []);
  }

  async get(userId: string, id: string): Promise<TripDto> {
    const trip = await this.prisma.trip.findFirst({
      where: { id, userId },
      include: {
        days: { orderBy: { date: 'asc' } },
        places: { orderBy: [{ level: 'asc' }, { name: 'asc' }] },
        transports: { orderBy: [{ plannedDepartureAt: 'asc' }, { createdAt: 'asc' }] },
        activities: { orderBy: [{ date: 'asc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }] },
        meals: { orderBy: [{ date: 'asc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }] },
        notes: { orderBy: [{ date: 'asc' }, { createdAt: 'asc' }] },
        stays: { orderBy: [{ checkInDate: 'asc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }] },
        photos: { orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }] },
        expenses: { orderBy: [{ date: 'asc' }, { createdAt: 'asc' }] },
      },
    });
    if (!trip) {
      throw notFoundException(ERROR_CODES.TRIP_NOT_FOUND, `trip ${id} not found`);
    }
    return this.mapper.toTripDto(
      trip,
      trip.days,
      trip.places,
      trip.transports,
      trip.activities,
      trip.meals,
      trip.notes,
      trip.stays,
      trip.photos,
      trip.expenses,
    );
  }

  async update(userId: string, id: string, dto: UpdateTripDto): Promise<TripDto> {
    const existing = await this.prisma.trip.findFirst({ where: { id, userId } });
    if (!existing) {
      throw notFoundException(ERROR_CODES.TRIP_NOT_FOUND, `trip ${id} not found`);
    }
    const title = dto.title === undefined ? existing.title : dto.title.trim();
    if (!title) {
      throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'title is required');
    }
    const startDate = dto.startDate ?? dateKeyOf(existing.startDate);
    const endDate = dto.endDate ?? dateKeyOf(existing.endDate);
    const start = parseDateKey(startDate, 'startDate');
    const end = parseDateKey(endDate, 'endDate');
    enumerateDateKeys(startDate, endDate);
    const status = dto.status ?? (existing.status as TripStatus);
    assertStatus(status);
    const currency =
      dto.budgetCurrency === undefined
        ? existing.budgetCurrency
        : normalizeCurrency(dto.budgetCurrency);
    const baseCurrencyChanged = (currency ?? null) !== (existing.budgetCurrency ?? null);

    if (dto.startDate !== undefined || dto.endDate !== undefined) {
      await this.assertItineraryFitsRange(id, start, end);
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.trip.update({
        where: { id },
        data: {
          title,
          startDate: start,
          endDate: end,
          status,
          ...(dto.travelers === undefined ? {} : { travelers: dto.travelers }),
          ...(dto.budgetMinor === undefined ? {} : { budgetMinor: dto.budgetMinor }),
          budgetCurrency: currency,
        },
      });
      if (dto.startDate !== undefined || dto.endDate !== undefined) {
        await this.syncDays(tx, id, startDate, endDate);
      }
      if (baseCurrencyChanged) {
        await tx.expense.updateMany({
          where: { tripId: id },
          data: {
            baseCurrency: null,
            baseAmountMinor: null,
            exchangeRate: null,
            rateSource: null,
            rateAt: null,
          },
        });
        await tx.tripExchangeRate.deleteMany({ where: { tripId: id } });
      }
    });

    return this.get(userId, id);
  }

  async delete(userId: string, id: string): Promise<void> {
    const trip = await this.prisma.trip.findFirst({
      where: { id, userId },
      include: { transports: true },
    });
    if (!trip) {
      throw notFoundException(ERROR_CODES.TRIP_NOT_FOUND, `trip ${id} not found`);
    }
    const photoKeys = await this.photos.storageKeysForTrip(id);
    const importKeys = (
      await this.prisma.importBatch.findMany({
        where: { tripId: id },
        select: { storageKey: true },
      })
    ).map((row) => row.storageKey);
    await this.prisma.$transaction(async (tx) => {
      for (const transport of trip.transports) {
        await writeTransportOutbox(tx, 'TransportDeleted', { trip, transport });
      }
      await tx.trip.delete({ where: { id } });
    });
    await this.photos.removeObjects(photoKeys);
    for (const key of importKeys) {
      try {
        await this.storage.remove(key);
      } catch (error) {
        this.logger.warn(
          `failed to remove import object ${key} after trip deletion: ${(error as Error).message}`,
        );
      }
    }
  }

  private async assertItineraryFitsRange(tripId: string, start: Date, end: Date): Promise<void> {
    const outside = { OR: [{ date: { lt: start } }, { date: { gt: end } }] };
    const outsideWithActual = {
      OR: [
        { date: { lt: start } },
        { date: { gt: end } },
        { actualDate: { lt: start } },
        { actualDate: { gt: end } },
      ],
    };
    const [activities, meals, notes, stays, photos, expenses] = await Promise.all([
      this.prisma.activity.count({ where: { tripId, ...outsideWithActual } }),
      this.prisma.meal.count({ where: { tripId, ...outsideWithActual } }),
      this.prisma.tripNote.count({ where: { tripId, ...outside } }),
      this.prisma.photo.count({ where: { tripId, ...outside } }),
      this.prisma.expense.count({ where: { tripId, ...outside } }),
      this.prisma.stay.count({
        where: {
          tripId,
          OR: [
            { checkInDate: { lt: start } },
            { checkInDate: { gt: end } },
            { checkOutDate: { lt: start } },
            { checkOutDate: { gt: end } },
            { actualCheckInDate: { lt: start } },
            { actualCheckInDate: { gt: end } },
            { actualCheckOutDate: { lt: start } },
            { actualCheckOutDate: { gt: end } },
          ],
        },
      }),
    ]);
    if (activities + meals + notes + stays + photos + expenses > 0) {
      throw new DomainException(
        ERROR_CODES.VALIDATION_ERROR,
        'trip date range would exclude existing itinerary entries',
      );
    }
  }

  private async syncDays(
    tx: Prisma.TransactionClient,
    tripId: string,
    startDate: string,
    endDate: string,
  ): Promise<void> {
    const keys = enumerateDateKeys(startDate, endDate);
    const dates = keys.map((key) => parseDateKey(key, 'date'));
    await tx.tripDay.deleteMany({
      where: { tripId, date: { notIn: dates } },
    });
    await tx.tripDay.createMany({
      data: dates.map((date) => ({ tripId, date })),
      skipDuplicates: true,
    });
  }
}
