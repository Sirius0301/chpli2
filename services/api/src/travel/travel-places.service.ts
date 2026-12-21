import { Inject, Injectable } from '@nestjs/common';
import {
  ERROR_CODES,
  isValidTimezone,
  ROUTE_LEVELS,
  TRIP_PLACE_STATUSES,
  type CreateTripPlaceDto,
  type RouteLevel,
  type TripPlaceDto,
  type TripPlaceStatus,
  type UpdateTripPlaceDto,
} from '@chpli2/shared';
import { PrismaService } from '../shared/prisma.service';
import { DomainException, conflictException, notFoundException } from '../shared/http-error';
import { toTripPlaceDto } from './travel.mapper';

function validLevel(level: string): asserts level is RouteLevel {
  if (!ROUTE_LEVELS.includes(level as RouteLevel)) {
    throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'invalid place level');
  }
}

function validStatus(status: string | null | undefined): TripPlaceStatus | null {
  if (status == null) return null;
  if (!TRIP_PLACE_STATUSES.includes(status as TripPlaceStatus)) {
    throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'invalid place status');
  }
  return status as TripPlaceStatus;
}

function validateTimezone(timezone: string | null | undefined): string | null {
  if (timezone == null) return null;
  const value = timezone.trim();
  if (!value) return null;
  if (!isValidTimezone(value)) {
    throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'invalid timezone');
  }
  return value;
}

function validateCoords(latitude: number | null | undefined, longitude: number | null | undefined): void {
  if (latitude != null && (latitude < -90 || latitude > 90)) {
    throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'latitude out of range');
  }
  if (longitude != null && (longitude < -180 || longitude > 180)) {
    throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'longitude out of range');
  }
}

@Injectable()
export class TravelPlacesService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async create(userId: string, tripId: string, dto: CreateTripPlaceDto): Promise<TripPlaceDto> {
    await this.requireTrip(userId, tripId);
    validLevel(dto.level);
    const name = dto.name.trim();
    if (!name) {
      throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'name is required');
    }
    const parentId = await this.validateParent(tripId, dto.level, dto.parentId ?? null);
    validateTimezone(dto.timezone);
    validateCoords(dto.latitude, dto.longitude);
    const place = await this.prisma.tripPlace.create({
      data: {
        tripId,
        parentId,
        level: dto.level,
        name,
        timezone: validateTimezone(dto.timezone),
        latitude: dto.latitude ?? null,
        longitude: dto.longitude ?? null,
        address: dto.address ?? null,
        category: dto.category ?? null,
        openHours: dto.openHours ?? null,
        bookingUrl: dto.bookingUrl ?? null,
        status: validStatus(dto.status),
        notes: dto.notes ?? null,
      },
    });
    return toTripPlaceDto(place);
  }

  async update(userId: string, id: string, dto: UpdateTripPlaceDto): Promise<TripPlaceDto> {
    const existing = await this.prisma.tripPlace.findFirst({
      where: { id, trip: { userId } },
    });
    if (!existing) {
      throw notFoundException(ERROR_CODES.TRIP_PLACE_NOT_FOUND, `place ${id} not found`);
    }
    const level = existing.level as RouteLevel;
    const name = dto.name === undefined ? existing.name : dto.name.trim();
    if (!name) {
      throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'name is required');
    }
    const parentId =
      dto.parentId === undefined
        ? existing.parentId
        : await this.validateParent(existing.tripId, level, dto.parentId);
    const timezone =
      dto.timezone === undefined ? existing.timezone : validateTimezone(dto.timezone);
    validateTimezone(timezone);
    validateCoords(
      dto.latitude === undefined ? existing.latitude : dto.latitude,
      dto.longitude === undefined ? existing.longitude : dto.longitude,
    );
    const place = await this.prisma.tripPlace.update({
      where: { id },
      data: {
        parentId,
        name,
        timezone,
        ...(dto.latitude === undefined ? {} : { latitude: dto.latitude }),
        ...(dto.longitude === undefined ? {} : { longitude: dto.longitude }),
        ...(dto.address === undefined ? {} : { address: dto.address }),
        ...(dto.category === undefined ? {} : { category: dto.category }),
        ...(dto.openHours === undefined ? {} : { openHours: dto.openHours }),
        ...(dto.bookingUrl === undefined ? {} : { bookingUrl: dto.bookingUrl }),
        ...(dto.status === undefined ? {} : { status: validStatus(dto.status) }),
        ...(dto.notes === undefined ? {} : { notes: dto.notes }),
      },
    });
    return toTripPlaceDto(place);
  }

  async delete(userId: string, id: string): Promise<void> {
    const place = await this.prisma.tripPlace.findFirst({
      where: { id, trip: { userId } },
      include: {
        _count: { select: { children: true, origins: true, destinations: true } },
      },
    });
    if (!place) {
      throw notFoundException(ERROR_CODES.TRIP_PLACE_NOT_FOUND, `place ${id} not found`);
    }
    if (
      place._count.children > 0 ||
      place._count.origins > 0 ||
      place._count.destinations > 0
    ) {
      throw conflictException(
        ERROR_CODES.TRIP_PLACE_IN_USE,
        'place is used by child places or transports',
      );
    }
    await this.prisma.tripPlace.delete({ where: { id } });
  }

  private async requireTrip(userId: string, tripId: string): Promise<void> {
    const trip = await this.prisma.trip.findFirst({
      where: { id: tripId, userId },
      select: { id: true },
    });
    if (!trip) {
      throw notFoundException(ERROR_CODES.TRIP_NOT_FOUND, `trip ${tripId} not found`);
    }
  }

  private async validateParent(
    tripId: string,
    level: RouteLevel,
    parentId: string | null,
  ): Promise<string | null> {
    if (level === 'COUNTRY') {
      if (parentId != null) {
        throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'country places cannot have a parent');
      }
      return null;
    }
    if (!parentId) {
      throw new DomainException(ERROR_CODES.VALIDATION_ERROR, `${level} place requires a parent`);
    }
    const parent = await this.prisma.tripPlace.findFirst({
      where: { id: parentId, tripId },
    });
    if (!parent) {
      throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'parent place not found');
    }
    const expectedParentLevel = level === 'CITY' ? 'COUNTRY' : 'CITY';
    if (parent.level !== expectedParentLevel) {
      throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'parent place has wrong level');
    }
    return parentId;
  }
}
