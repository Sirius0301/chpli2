import { Inject, Injectable } from '@nestjs/common';
import type { Trip, TripPlace } from '@prisma/client';
import {
  ERROR_CODES,
  isActualTimeOrderValid,
  isPlannedTimeOrderValid,
  isValidTimezone,
  validateRoute,
  type CreateTransportDto,
  type RouteEndpointRef,
  type RouteLevel,
  type TransportDto,
  type UpdateTransportDto,
} from '@chpli2/shared';
import { PrismaService } from '../shared/prisma.service';
import { DomainException, notFoundException } from '../shared/http-error';
import { writeTransportOutbox } from './travel-events';
import { TravelMapper } from './travel.mapper';

const iso = (date: Date | null): string | null => (date ? date.toISOString() : null);

function toDate(value: string | null | undefined, field: string): Date | null {
  if (value == null) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new DomainException(ERROR_CODES.VALIDATION_ERROR, `${field} must be a valid ISO datetime`);
  }
  return date;
}

function currencyCode(value: string | null | undefined): string | null {
  if (value == null) return null;
  const code = value.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(code)) {
    throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'priceCurrency must be a 3-letter code');
  }
  return code;
}

function timezoneValue(value: string | null | undefined): string | null {
  if (value == null) return null;
  const timezone = value.trim();
  if (!timezone) return null;
  if (!isValidTimezone(timezone)) {
    throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'invalid timezone');
  }
  return timezone;
}

interface ResolvedPlace {
  place: TripPlace;
  cityId?: string;
}

@Injectable()
export class TravelTransportsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(TravelMapper) private readonly mapper: TravelMapper,
  ) {}

  async create(userId: string, tripId: string, dto: CreateTransportDto): Promise<TransportDto> {
    const trip = await this.requireTrip(userId, tripId);
    const origin = await this.resolveEndpoint(tripId, dto.origin, 'origin');
    const destination = await this.resolveEndpoint(tripId, dto.destination, 'destination');
    this.assertRoute(origin, destination);
    this.assertTimeOrder(dto);
    const priceCurrency = currencyCode(dto.priceCurrency);
    const originTimezone = timezoneValue(dto.originTimezone ?? origin.place.timezone);
    const destinationTimezone = timezoneValue(dto.destinationTimezone ?? destination.place.timezone);
    const syncToCalendar = dto.syncToCalendar ?? trip.status !== 'ENDED';

    const transport = await this.prisma.$transaction(async (tx) => {
      const created = await tx.transport.create({
        data: {
          tripId,
          mode: dto.mode,
          code: dto.code ?? null,
          originPlaceId: origin.place.id,
          destinationPlaceId: destination.place.id,
          plannedDepartureAt: toDate(dto.plannedDepartureAt, 'plannedDepartureAt'),
          plannedArrivalAt: toDate(dto.plannedArrivalAt, 'plannedArrivalAt'),
          actualDepartureAt: toDate(dto.actualDepartureAt, 'actualDepartureAt'),
          actualArrivalAt: toDate(dto.actualArrivalAt, 'actualArrivalAt'),
          originTimezone,
          destinationTimezone,
          bookingPlatform: dto.bookingPlatform ?? null,
          confirmationCode: dto.confirmationCode ?? null,
          priceMinor: dto.priceMinor ?? null,
          priceCurrency,
          notes: dto.notes ?? null,
          syncToCalendar,
        },
      });
      await writeTransportOutbox(
        tx,
        syncToCalendar ? 'TransportPlanned' : 'TransportDeleted',
        {
          trip,
          transport: created,
          originName: origin.place.name,
          destinationName: destination.place.name,
        },
      );
      return created;
    });
    return (await this.mapper.toTransportDtos([transport]))[0] as TransportDto;
  }

  async update(userId: string, id: string, dto: UpdateTransportDto): Promise<TransportDto> {
    const existing = await this.prisma.transport.findFirst({
      where: { id, trip: { userId } },
      include: { trip: true },
    });
    if (!existing) {
      throw notFoundException(ERROR_CODES.TRANSPORT_NOT_FOUND, `transport ${id} not found`);
    }
    const trip = existing.trip;
    const origin = dto.origin
      ? await this.resolveEndpoint(trip.id, dto.origin, 'origin')
      : await this.resolveStoredPlace(trip.id, existing.originPlaceId, 'origin');
    const destination = dto.destination
      ? await this.resolveEndpoint(trip.id, dto.destination, 'destination')
      : await this.resolveStoredPlace(trip.id, existing.destinationPlaceId, 'destination');
    this.assertRoute(origin, destination);

    const times = {
      plannedDepartureAt:
        dto.plannedDepartureAt !== undefined
          ? dto.plannedDepartureAt
          : iso(existing.plannedDepartureAt),
      plannedArrivalAt:
        dto.plannedArrivalAt !== undefined ? dto.plannedArrivalAt : iso(existing.plannedArrivalAt),
      actualDepartureAt:
        dto.actualDepartureAt !== undefined ? dto.actualDepartureAt : iso(existing.actualDepartureAt),
      actualArrivalAt:
        dto.actualArrivalAt !== undefined ? dto.actualArrivalAt : iso(existing.actualArrivalAt),
    };
    this.assertTimeOrder(times);
    const priceCurrency =
      dto.priceCurrency === undefined ? existing.priceCurrency : currencyCode(dto.priceCurrency);
    const originTimezone =
      dto.originTimezone === undefined
        ? dto.origin
          ? timezoneValue(origin.place.timezone)
          : existing.originTimezone
        : timezoneValue(dto.originTimezone);
    const destinationTimezone =
      dto.destinationTimezone === undefined
        ? dto.destination
          ? timezoneValue(destination.place.timezone)
          : existing.destinationTimezone
        : timezoneValue(dto.destinationTimezone);
    const syncToCalendar = dto.syncToCalendar ?? existing.syncToCalendar;

    const transport = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.transport.update({
        where: { id },
        data: {
          ...(dto.mode ? { mode: dto.mode } : {}),
          ...(dto.code === undefined ? {} : { code: dto.code }),
          originPlaceId: origin.place.id,
          destinationPlaceId: destination.place.id,
          plannedDepartureAt: toDate(times.plannedDepartureAt, 'plannedDepartureAt'),
          plannedArrivalAt: toDate(times.plannedArrivalAt, 'plannedArrivalAt'),
          actualDepartureAt: toDate(times.actualDepartureAt, 'actualDepartureAt'),
          actualArrivalAt: toDate(times.actualArrivalAt, 'actualArrivalAt'),
          originTimezone,
          destinationTimezone,
          ...(dto.bookingPlatform === undefined ? {} : { bookingPlatform: dto.bookingPlatform }),
          ...(dto.confirmationCode === undefined ? {} : { confirmationCode: dto.confirmationCode }),
          ...(dto.priceMinor === undefined ? {} : { priceMinor: dto.priceMinor }),
          priceCurrency,
          ...(dto.notes === undefined ? {} : { notes: dto.notes }),
          syncToCalendar,
        },
      });
      await writeTransportOutbox(
        tx,
        syncToCalendar ? 'TransportUpdated' : 'TransportDeleted',
        {
          trip,
          transport: updated,
          originName: origin.place.name,
          destinationName: destination.place.name,
        },
      );
      return updated;
    });
    return (await this.mapper.toTransportDtos([transport]))[0] as TransportDto;
  }

  async delete(userId: string, id: string): Promise<void> {
    const existing = await this.prisma.transport.findFirst({
      where: { id, trip: { userId } },
      include: { trip: true },
    });
    if (!existing) {
      throw notFoundException(ERROR_CODES.TRANSPORT_NOT_FOUND, `transport ${id} not found`);
    }
    await this.prisma.$transaction(async (tx) => {
      await writeTransportOutbox(tx, 'TransportDeleted', {
        trip: existing.trip,
        transport: existing,
      });
      await tx.transport.delete({ where: { id } });
    });
  }

  private async requireTrip(userId: string, tripId: string): Promise<Trip> {
    const trip = await this.prisma.trip.findFirst({ where: { id: tripId, userId } });
    if (!trip) {
      throw notFoundException(ERROR_CODES.TRIP_NOT_FOUND, `trip ${tripId} not found`);
    }
    return trip;
  }

  private async resolveEndpoint(
    tripId: string,
    ref: RouteEndpointRef,
    side: 'origin' | 'destination',
  ): Promise<ResolvedPlace> {
    const place = await this.prisma.tripPlace.findFirst({
      where: { id: ref.id, tripId },
    });
    if (!place) {
      throw new DomainException(ERROR_CODES.VALIDATION_ERROR, `${side} place not found: ${ref.id}`);
    }
    if (place.level !== ref.level) {
      throw new DomainException(ERROR_CODES.ROUTE_LEVEL_MISMATCH, 'endpoint level mismatch');
    }
    return this.withCity(place, tripId, side);
  }

  private async resolveStoredPlace(
    tripId: string,
    placeId: string,
    side: 'origin' | 'destination',
  ): Promise<ResolvedPlace> {
    const place = await this.prisma.tripPlace.findFirst({ where: { id: placeId, tripId } });
    if (!place) {
      throw new DomainException(ERROR_CODES.VALIDATION_ERROR, `${side} place not found: ${placeId}`);
    }
    return this.withCity(place, tripId, side);
  }

  private async withCity(
    place: TripPlace,
    tripId: string,
    side: 'origin' | 'destination',
  ): Promise<ResolvedPlace> {
    if (place.level !== 'LOCATION') return { place };
    if (!place.parentId) {
      throw new DomainException(ERROR_CODES.ROUTE_CITY_MISMATCH, `${side} location has no city`);
    }
    const city = await this.prisma.tripPlace.findFirst({
      where: { id: place.parentId, tripId },
    });
    if (!city || city.level !== 'CITY') {
      throw new DomainException(ERROR_CODES.ROUTE_CITY_MISMATCH, `${side} location has invalid city`);
    }
    return { place, cityId: city.id };
  }

  private assertRoute(origin: ResolvedPlace, destination: ResolvedPlace): void {
    const originRef: RouteEndpointRef = {
      level: origin.place.level as RouteLevel,
      id: origin.place.id,
    };
    const destinationRef: RouteEndpointRef = {
      level: destination.place.level as RouteLevel,
      id: destination.place.id,
    };
    const result = validateRoute(originRef, destinationRef, {
      originCityId: origin.cityId,
      destinationCityId: destination.cityId,
    });
    if (!result.ok) {
      throw new DomainException(result.code, `invalid route: ${result.code}`);
    }
  }

  private assertTimeOrder(times: {
    plannedDepartureAt?: string | null;
    plannedArrivalAt?: string | null;
    actualDepartureAt?: string | null;
    actualArrivalAt?: string | null;
  }): void {
    if (
      !isPlannedTimeOrderValid(times.plannedDepartureAt, times.plannedArrivalAt) ||
      !isActualTimeOrderValid(times.actualDepartureAt, times.actualArrivalAt)
    ) {
      throw new DomainException(
        ERROR_CODES.TIME_ORDER_INVALID,
        'arrival must not be before departure',
      );
    }
  }
}
