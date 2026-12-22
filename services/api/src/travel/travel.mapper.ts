import { Inject, Injectable } from '@nestjs/common';
import type {
  Activity,
  Expense,
  Meal,
  Photo,
  Stay,
  Trip,
  TripDay,
  TripNote,
  TripPlace,
  Transport,
} from '@prisma/client';
import {
  transportSyncKey,
  type ActivityDto,
  type ExpenseDto,
  type MealDto,
  type MealType,
  type PhotoDto,
  type RecentPhotoDto,
  type RouteEndpointDto,
  type RouteLevel,
  type StayDto,
  type TransportDto,
  type TripDayDto,
  type TripDto,
  type TripNoteDto,
  type TripPlaceDto,
  type TripPlaceStatus,
  type TripStatus,
  type TripSummaryDto,
  type TripTimeSlot,
} from '@chpli2/shared';
import { PrismaService } from '../shared/prisma.service';
import { CalendarSyncStatusService } from '../calendar/calendar-sync-status.service';

const iso = (date: Date | null): string | null => (date ? date.toISOString() : null);
const day = (date: Date): string => date.toISOString().slice(0, 10);

export function toTripPlaceDto(place: TripPlace): TripPlaceDto {
  return {
    id: place.id,
    tripId: place.tripId,
    parentId: place.parentId,
    level: place.level as RouteLevel,
    name: place.name,
    timezone: place.timezone,
    latitude: place.latitude,
    longitude: place.longitude,
    address: place.address,
    category: place.category,
    openHours: place.openHours,
    bookingUrl: place.bookingUrl,
    status: place.status as TripPlaceStatus | null,
    notes: place.notes,
    createdAt: place.createdAt.toISOString(),
    updatedAt: place.updatedAt.toISOString(),
  };
}

export function toTripDayDto(dayRow: TripDay): TripDayDto {
  return {
    id: dayRow.id,
    date: day(dayRow.date),
    cityPlaceId: dayRow.cityPlaceId,
    title: dayRow.title,
    notes: dayRow.notes,
  };
}

export function toActivityDto(activity: Activity): ActivityDto {
  return {
    id: activity.id,
    tripId: activity.tripId,
    title: activity.title,
    category: activity.category,
    date: day(activity.date),
    timeSlot: activity.timeSlot as TripTimeSlot | null,
    durationMinutes: activity.durationMinutes,
    locationPlaceId: activity.locationPlaceId,
    bookingUrl: activity.bookingUrl,
    participants: activity.participants,
    costMinor: activity.costMinor,
    costCurrency: activity.costCurrency,
    actualDate: activity.actualDate ? day(activity.actualDate) : null,
    actualTimeSlot: activity.actualTimeSlot as TripTimeSlot | null,
    rating: activity.rating,
    notes: activity.notes,
    actualNotes: activity.actualNotes,
    sortOrder: activity.sortOrder,
    createdAt: activity.createdAt.toISOString(),
    updatedAt: activity.updatedAt.toISOString(),
  };
}

export function toMealDto(meal: Meal): MealDto {
  return {
    id: meal.id,
    tripId: meal.tripId,
    restaurant: meal.restaurant,
    mealType: meal.mealType as MealType,
    date: day(meal.date),
    timeSlot: meal.timeSlot,
    locationPlaceId: meal.locationPlaceId,
    address: meal.address,
    bookingUrl: meal.bookingUrl,
    dishes: meal.dishes,
    pricePerPersonMinor: meal.pricePerPersonMinor,
    priceCurrency: meal.priceCurrency,
    peopleCount: meal.peopleCount,
    actualDate: meal.actualDate ? day(meal.actualDate) : null,
    actualTimeSlot: meal.actualTimeSlot,
    rating: meal.rating,
    notes: meal.notes,
    actualNotes: meal.actualNotes,
    sortOrder: meal.sortOrder,
    createdAt: meal.createdAt.toISOString(),
    updatedAt: meal.updatedAt.toISOString(),
  };
}

export function toExpenseDto(expense: Expense): ExpenseDto {
  return {
    id: expense.id,
    tripId: expense.tripId,
    title: expense.title,
    category: expense.category as ExpenseDto['category'],
    amountMinor: expense.amountMinor,
    currency: expense.currency,
    date: day(expense.date),
    notes: expense.notes,
    baseCurrency: expense.baseCurrency,
    baseAmountMinor: expense.baseAmountMinor,
    exchangeRate: expense.exchangeRate === null ? null : Number(expense.exchangeRate),
    rateSource: expense.rateSource as ExpenseDto['rateSource'],
    rateAt: expense.rateAt?.toISOString() ?? null,
    createdAt: expense.createdAt.toISOString(),
    updatedAt: expense.updatedAt.toISOString(),
  };
}

export function toPhotoDto(photo: Photo): PhotoDto {
  return {
    id: photo.id,
    tripId: photo.tripId,
    fileName: photo.fileName,
    mimeType: photo.mimeType,
    sizeBytes: photo.sizeBytes,
    caption: photo.caption,
    takenAt: iso(photo.takenAt),
    date: photo.date ? day(photo.date) : null,
    locationPlaceId: photo.locationPlaceId,
    isCover: photo.isCover,
    hidden: photo.hidden,
    uploadBatchId: photo.uploadBatchId,
    createdAt: photo.createdAt.toISOString(),
    updatedAt: photo.updatedAt.toISOString(),
  };
}

export function toRecentPhotoDto(photo: Photo, trip: Trip): RecentPhotoDto {
  return {
    ...toPhotoDto(photo),
    tripTitle: trip.title,
    tripStartDate: day(trip.startDate),
    tripEndDate: day(trip.endDate),
  };
}

export function toStayDto(stay: Stay): StayDto {
  return {
    id: stay.id,
    tripId: stay.tripId,
    name: stay.name,
    locationPlaceId: stay.locationPlaceId,
    address: stay.address,
    checkInDate: day(stay.checkInDate),
    checkOutDate: day(stay.checkOutDate),
    roomType: stay.roomType,
    bookingPlatform: stay.bookingPlatform,
    confirmationCode: stay.confirmationCode,
    bookingUrl: stay.bookingUrl,
    priceMinor: stay.priceMinor,
    priceCurrency: stay.priceCurrency,
    cancellationPolicy: stay.cancellationPolicy,
    actualCheckInDate: stay.actualCheckInDate ? day(stay.actualCheckInDate) : null,
    actualCheckOutDate: stay.actualCheckOutDate ? day(stay.actualCheckOutDate) : null,
    rating: stay.rating,
    notes: stay.notes,
    actualNotes: stay.actualNotes,
    sortOrder: stay.sortOrder,
    createdAt: stay.createdAt.toISOString(),
    updatedAt: stay.updatedAt.toISOString(),
  };
}

export function toTripNoteDto(note: TripNote): TripNoteDto {
  return {
    id: note.id,
    tripId: note.tripId,
    title: note.title,
    body: note.body,
    date: note.date ? day(note.date) : null,
    tags: note.tags,
    locationPlaceId: note.locationPlaceId,
    createdAt: note.createdAt.toISOString(),
    updatedAt: note.updatedAt.toISOString(),
  };
}

@Injectable()
export class TravelMapper {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(CalendarSyncStatusService)
    private readonly syncStatus: CalendarSyncStatusService,
  ) {}

  toTripSummaryDto(
    trip: Trip,
    counts: {
      days: number;
      places: number;
      transports: number;
      photos: number;
      coverPhotoId?: string | null;
    },
  ): TripSummaryDto {
    return {
      id: trip.id,
      title: trip.title,
      startDate: day(trip.startDate),
      endDate: day(trip.endDate),
      status: trip.status as TripStatus,
      travelers: trip.travelers,
      budgetMinor: trip.budgetMinor,
      budgetCurrency: trip.budgetCurrency,
      placeCount: counts.places,
      transportCount: counts.transports,
      dayCount: counts.days,
      photoCount: counts.photos,
      coverPhotoId: counts.coverPhotoId ?? null,
      createdAt: trip.createdAt.toISOString(),
      updatedAt: trip.updatedAt.toISOString(),
    };
  }

  async toTripDto(
    trip: Trip,
    days: TripDay[],
    places: TripPlace[],
    transports: Transport[],
    activities: Activity[],
    meals: Meal[],
    notes: TripNote[],
    stays: Stay[],
    photos: Photo[],
    expenses: Expense[],
  ): Promise<TripDto> {
    return {
      ...this.toTripSummaryDto(trip, {
        days: days.length,
        places: places.length,
        transports: transports.length,
        photos: photos.length,
        coverPhotoId:
          photos.find((photo) => photo.isCover && !photo.hidden)?.id ??
          photos.find((photo) => !photo.hidden)?.id ??
          null,
      }),
      days: days.map(toTripDayDto),
      places: places.map(toTripPlaceDto),
      transports: await this.toTransportDtos(transports),
      activities: activities.map(toActivityDto),
      meals: meals.map(toMealDto),
      notes: notes.map(toTripNoteDto),
      stays: stays.map(toStayDto),
      photos: photos.map(toPhotoDto),
      expenses: expenses.map(toExpenseDto),
    };
  }

  async toTransportDtos(transports: Transport[]): Promise<TransportDto[]> {
    if (transports.length === 0) return [];
    const placeIds = [
      ...new Set(transports.flatMap((t) => [t.originPlaceId, t.destinationPlaceId])),
    ];
    const places = await this.prisma.tripPlace.findMany({ where: { id: { in: placeIds } } });
    const placeMap = new Map(places.map((p) => [p.id, p]));
    const syncStates = new Map(
      (
        await this.syncStatus.getBySyncKeys(
          transports.map((t) => transportSyncKey(t.id)),
        )
      ).map((s) => [s.syncKey, s]),
    );

    const endpoint = (id: string, timezone: string | null): RouteEndpointDto => {
      const place = placeMap.get(id);
      if (!place) {
        return { level: 'LOCATION', id, name: id, timezone };
      }
      return {
        level: place.level as RouteLevel,
        id: place.id,
        name: place.name,
        ...(place.level === 'LOCATION' && place.parentId ? { cityId: place.parentId } : {}),
        timezone: timezone ?? place.timezone,
      };
    };

    return transports.map((t) => ({
      id: t.id,
      tripId: t.tripId,
      mode: t.mode as TransportDto['mode'],
      code: t.code,
      origin: endpoint(t.originPlaceId, t.originTimezone),
      destination: endpoint(t.destinationPlaceId, t.destinationTimezone),
      plannedDepartureAt: iso(t.plannedDepartureAt),
      plannedArrivalAt: iso(t.plannedArrivalAt),
      actualDepartureAt: iso(t.actualDepartureAt),
      actualArrivalAt: iso(t.actualArrivalAt),
      originTimezone: t.originTimezone,
      destinationTimezone: t.destinationTimezone,
      bookingPlatform: t.bookingPlatform,
      confirmationCode: t.confirmationCode,
      priceMinor: t.priceMinor,
      priceCurrency: t.priceCurrency,
      notes: t.notes,
      syncToCalendar: t.syncToCalendar,
      calendarSync: syncStates.get(transportSyncKey(t.id)) ?? null,
      createdAt: t.createdAt.toISOString(),
      updatedAt: t.updatedAt.toISOString(),
    }));
  }
}
