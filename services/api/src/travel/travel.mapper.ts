import { Inject, Injectable } from '@nestjs/common';
import type { Trip, TripDay, TripPlace, Transport } from '@prisma/client';
import {
  transportSyncKey,
  type RouteEndpointDto,
  type RouteLevel,
  type TransportDto,
  type TripDayDto,
  type TripDto,
  type TripPlaceDto,
  type TripPlaceStatus,
  type TripStatus,
  type TripSummaryDto,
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

@Injectable()
export class TravelMapper {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(CalendarSyncStatusService)
    private readonly syncStatus: CalendarSyncStatusService,
  ) {}

  toTripSummaryDto(
    trip: Trip,
    counts: { days: number; places: number; transports: number },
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
      createdAt: trip.createdAt.toISOString(),
      updatedAt: trip.updatedAt.toISOString(),
    };
  }

  async toTripDto(
    trip: Trip,
    days: TripDay[],
    places: TripPlace[],
    transports: Transport[],
  ): Promise<TripDto> {
    return {
      ...this.toTripSummaryDto(trip, {
        days: days.length,
        places: places.length,
        transports: transports.length,
      }),
      days: days.map(toTripDayDto),
      places: places.map(toTripPlaceDto),
      transports: await this.toTransportDtos(transports),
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
