import { Inject, Injectable } from '@nestjs/common';
import type { Meal, Trip } from '@prisma/client';
import {
  ERROR_CODES,
  type CreateMealDto,
  type MealDto,
  type UpdateMealDto,
} from '@chpli2/shared';
import { PrismaService } from '../shared/prisma.service';
import { DomainException, notFoundException } from '../shared/http-error';
import { toMealDto } from './travel.mapper';
import {
  assertDateInTrip,
  assertOptionalDateInTrip,
  assertPlaceInTrip,
  normalizeCurrencyCode,
  normalizeStringList,
  requireUserTrip,
} from './travel-entry-helpers';

/** Meal CRUD; actual arrival and notes are optional recall fields. */
@Injectable()
export class TravelMealsService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async create(userId: string, tripId: string, dto: CreateMealDto): Promise<MealDto> {
    const trip = await requireUserTrip(this.prisma, userId, tripId);
    const restaurant = dto.restaurant.trim();
    if (!restaurant) {
      throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'restaurant is required');
    }
    const date = assertDateInTrip(trip, dto.date, 'date');
    const actualDate = assertOptionalDateInTrip(trip, dto.actualDate, 'actualDate');
    const locationPlaceId = await assertPlaceInTrip(this.prisma, tripId, dto.locationPlaceId);
    const meal = await this.prisma.meal.create({
      data: {
        tripId,
        restaurant,
        mealType: dto.mealType,
        date,
        timeSlot: dto.timeSlot?.trim() || null,
        locationPlaceId,
        address: dto.address?.trim() || null,
        bookingUrl: dto.bookingUrl?.trim() || null,
        dishes: normalizeStringList(dto.dishes) ?? [],
        pricePerPersonMinor: dto.pricePerPersonMinor ?? null,
        priceCurrency: normalizeCurrencyCode(dto.priceCurrency),
        peopleCount: dto.peopleCount ?? null,
        actualDate,
        actualTimeSlot: dto.actualTimeSlot?.trim() || null,
        rating: dto.rating ?? null,
        notes: dto.notes?.trim() || null,
        actualNotes: dto.actualNotes?.trim() || null,
        sortOrder: dto.sortOrder ?? 0,
      },
    });
    return toMealDto(meal);
  }

  async update(userId: string, id: string, dto: UpdateMealDto): Promise<MealDto> {
    const existing = await this.findOwned(userId, id);
    const { trip } = existing;
    const restaurant =
      dto.restaurant === undefined ? existing.restaurant : dto.restaurant.trim();
    if (!restaurant) {
      throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'restaurant is required');
    }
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
    const meal = await this.prisma.meal.update({
      where: { id },
      data: {
        restaurant,
        date,
        actualDate,
        locationPlaceId,
        ...(dto.mealType === undefined ? {} : { mealType: dto.mealType }),
        ...(dto.timeSlot === undefined ? {} : { timeSlot: dto.timeSlot?.trim() || null }),
        ...(dto.address === undefined ? {} : { address: dto.address?.trim() || null }),
        ...(dto.bookingUrl === undefined ? {} : { bookingUrl: dto.bookingUrl?.trim() || null }),
        ...(dto.dishes === undefined ? {} : { dishes: normalizeStringList(dto.dishes) ?? [] }),
        ...(dto.pricePerPersonMinor === undefined
          ? {}
          : { pricePerPersonMinor: dto.pricePerPersonMinor }),
        ...(dto.priceCurrency === undefined
          ? {}
          : { priceCurrency: normalizeCurrencyCode(dto.priceCurrency) }),
        ...(dto.peopleCount === undefined ? {} : { peopleCount: dto.peopleCount }),
        ...(dto.actualTimeSlot === undefined
          ? {}
          : { actualTimeSlot: dto.actualTimeSlot?.trim() || null }),
        ...(dto.rating === undefined ? {} : { rating: dto.rating }),
        ...(dto.notes === undefined ? {} : { notes: dto.notes?.trim() || null }),
        ...(dto.actualNotes === undefined
          ? {}
          : { actualNotes: dto.actualNotes?.trim() || null }),
        ...(dto.sortOrder === undefined ? {} : { sortOrder: dto.sortOrder }),
      },
    });
    return toMealDto(meal);
  }

  async delete(userId: string, id: string): Promise<void> {
    await this.findOwned(userId, id);
    await this.prisma.meal.delete({ where: { id } });
  }

  private async findOwned(userId: string, id: string): Promise<Meal & { trip: Trip }> {
    const meal = await this.prisma.meal.findFirst({
      where: { id, trip: { userId } },
      include: { trip: true },
    });
    if (!meal) {
      throw notFoundException(ERROR_CODES.MEAL_NOT_FOUND, `meal ${id} not found`);
    }
    return meal;
  }
}
