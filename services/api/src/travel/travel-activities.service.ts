import { Inject, Injectable } from '@nestjs/common';
import type { Activity, Trip } from '@prisma/client';
import {
  ERROR_CODES,
  type ActivityDto,
  type CreateActivityDto,
  type UpdateActivityDto,
} from '@chpli2/shared';
import { PrismaService } from '../shared/prisma.service';
import { DomainException, notFoundException } from '../shared/http-error';
import { toActivityDto } from './travel.mapper';
import {
  assertDateInTrip,
  assertOptionalDateInTrip,
  assertPlaceInTrip,
  normalizeCurrencyCode,
  normalizeStringList,
  requireUserTrip,
} from './travel-entry-helpers';

/** Activity CRUD. Dates are local day keys; planned and actual values stay separate. */
@Injectable()
export class TravelActivitiesService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async create(userId: string, tripId: string, dto: CreateActivityDto): Promise<ActivityDto> {
    const trip = await requireUserTrip(this.prisma, userId, tripId);
    const title = dto.title.trim();
    if (!title) throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'title is required');
    const date = assertDateInTrip(trip, dto.date, 'date');
    const actualDate = assertOptionalDateInTrip(trip, dto.actualDate, 'actualDate');
    const locationPlaceId = await assertPlaceInTrip(this.prisma, tripId, dto.locationPlaceId);
    const activity = await this.prisma.activity.create({
      data: {
        tripId,
        title,
        category: dto.category?.trim() || null,
        date,
        timeSlot: dto.timeSlot ?? null,
        durationMinutes: dto.durationMinutes ?? null,
        locationPlaceId,
        bookingUrl: dto.bookingUrl?.trim() || null,
        participants: normalizeStringList(dto.participants) ?? [],
        costMinor: dto.costMinor ?? null,
        costCurrency: normalizeCurrencyCode(dto.costCurrency),
        actualDate,
        actualTimeSlot: dto.actualTimeSlot ?? null,
        rating: dto.rating ?? null,
        notes: dto.notes?.trim() || null,
        actualNotes: dto.actualNotes?.trim() || null,
        sortOrder: dto.sortOrder ?? 0,
      },
    });
    return toActivityDto(activity);
  }

  async update(userId: string, id: string, dto: UpdateActivityDto): Promise<ActivityDto> {
    const existing = await this.findOwned(userId, id);
    const { trip } = existing;
    const title = dto.title === undefined ? existing.title : dto.title.trim();
    if (!title) throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'title is required');
    const date =
      dto.date === undefined
        ? existing.date
        : assertDateInTrip(trip, dto.date, 'date');
    const actualDate =
      dto.actualDate === undefined
        ? existing.actualDate
        : assertOptionalDateInTrip(trip, dto.actualDate, 'actualDate');
    const locationPlaceId =
      dto.locationPlaceId === undefined
        ? existing.locationPlaceId
        : await assertPlaceInTrip(this.prisma, existing.tripId, dto.locationPlaceId);
    const activity = await this.prisma.activity.update({
      where: { id },
      data: {
        title,
        date,
        actualDate,
        locationPlaceId,
        ...(dto.category === undefined ? {} : { category: dto.category?.trim() || null }),
        ...(dto.timeSlot === undefined ? {} : { timeSlot: dto.timeSlot }),
        ...(dto.durationMinutes === undefined ? {} : { durationMinutes: dto.durationMinutes }),
        ...(dto.bookingUrl === undefined ? {} : { bookingUrl: dto.bookingUrl?.trim() || null }),
        ...(dto.participants === undefined
          ? {}
          : { participants: normalizeStringList(dto.participants) ?? [] }),
        ...(dto.costMinor === undefined ? {} : { costMinor: dto.costMinor }),
        ...(dto.costCurrency === undefined
          ? {}
          : { costCurrency: normalizeCurrencyCode(dto.costCurrency) }),
        ...(dto.actualTimeSlot === undefined ? {} : { actualTimeSlot: dto.actualTimeSlot }),
        ...(dto.rating === undefined ? {} : { rating: dto.rating }),
        ...(dto.notes === undefined ? {} : { notes: dto.notes?.trim() || null }),
        ...(dto.actualNotes === undefined
          ? {}
          : { actualNotes: dto.actualNotes?.trim() || null }),
        ...(dto.sortOrder === undefined ? {} : { sortOrder: dto.sortOrder }),
      },
    });
    return toActivityDto(activity);
  }

  async delete(userId: string, id: string): Promise<void> {
    await this.findOwned(userId, id);
    await this.prisma.activity.delete({ where: { id } });
  }

  private async findOwned(userId: string, id: string): Promise<Activity & { trip: Trip }> {
    const activity = await this.prisma.activity.findFirst({
      where: { id, trip: { userId } },
      include: { trip: true },
    });
    if (!activity) {
      throw notFoundException(ERROR_CODES.ACTIVITY_NOT_FOUND, `activity ${id} not found`);
    }
    return activity;
  }
}
