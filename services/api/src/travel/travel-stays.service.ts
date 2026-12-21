import { Inject, Injectable } from '@nestjs/common';
import type { Stay, Trip } from '@prisma/client';
import {
  ERROR_CODES,
  type CreateStayDto,
  type StayDto,
  type UpdateStayDto,
} from '@chpli2/shared';
import { PrismaService } from '../shared/prisma.service';
import { DomainException, notFoundException } from '../shared/http-error';
import { toStayDto } from './travel.mapper';
import {
  assertDateInTrip,
  assertPlaceInTrip,
  normalizeCurrencyCode,
  requireUserTrip,
} from './travel-entry-helpers';

/** Stay CRUD. Check-in/out pairs are local day keys with separate actual values. */
@Injectable()
export class TravelStaysService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async create(userId: string, tripId: string, dto: CreateStayDto): Promise<StayDto> {
    const trip = await requireUserTrip(this.prisma, userId, tripId);
    const name = dto.name.trim();
    if (!name) throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'name is required');
    const checkInDate = assertDateInTrip(trip, dto.checkInDate, 'checkInDate');
    const checkOutDate = assertDateInTrip(trip, dto.checkOutDate, 'checkOutDate');
    this.assertRangeOrder(checkInDate, checkOutDate, 'checkOutDate must be after checkInDate');
    const actualCheckInDate = dto.actualCheckInDate
      ? assertDateInTrip(trip, dto.actualCheckInDate, 'actualCheckInDate')
      : null;
    const actualCheckOutDate = dto.actualCheckOutDate
      ? assertDateInTrip(trip, dto.actualCheckOutDate, 'actualCheckOutDate')
      : null;
    if (actualCheckInDate && actualCheckOutDate) {
      this.assertRangeOrder(actualCheckInDate, actualCheckOutDate, 'actual stay dates are reversed');
    }
    const locationPlaceId = await assertPlaceInTrip(this.prisma, tripId, dto.locationPlaceId);
    const stay = await this.prisma.stay.create({
      data: {
        tripId,
        name,
        locationPlaceId,
        address: dto.address?.trim() || null,
        checkInDate,
        checkOutDate,
        roomType: dto.roomType?.trim() || null,
        bookingPlatform: dto.bookingPlatform?.trim() || null,
        confirmationCode: dto.confirmationCode?.trim() || null,
        bookingUrl: dto.bookingUrl?.trim() || null,
        priceMinor: dto.priceMinor ?? null,
        priceCurrency: normalizeCurrencyCode(dto.priceCurrency),
        cancellationPolicy: dto.cancellationPolicy?.trim() || null,
        actualCheckInDate,
        actualCheckOutDate,
        rating: dto.rating ?? null,
        notes: dto.notes?.trim() || null,
        actualNotes: dto.actualNotes?.trim() || null,
        sortOrder: dto.sortOrder ?? 0,
      },
    });
    return toStayDto(stay);
  }

  async update(userId: string, id: string, dto: UpdateStayDto): Promise<StayDto> {
    const existing = await this.findOwned(userId, id);
    const { trip } = existing;
    const name = dto.name === undefined ? existing.name : dto.name.trim();
    if (!name) throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'name is required');
    const checkInDate =
      dto.checkInDate === undefined
        ? existing.checkInDate
        : assertDateInTrip(trip, dto.checkInDate, 'checkInDate');
    const checkOutDate =
      dto.checkOutDate === undefined
        ? existing.checkOutDate
        : assertDateInTrip(trip, dto.checkOutDate, 'checkOutDate');
    this.assertRangeOrder(checkInDate, checkOutDate, 'checkOutDate must be after checkInDate');
    const actualCheckInDate =
      dto.actualCheckInDate === undefined
        ? existing.actualCheckInDate
        : dto.actualCheckInDate
          ? assertDateInTrip(trip, dto.actualCheckInDate, 'actualCheckInDate')
          : null;
    const actualCheckOutDate =
      dto.actualCheckOutDate === undefined
        ? existing.actualCheckOutDate
        : dto.actualCheckOutDate
          ? assertDateInTrip(trip, dto.actualCheckOutDate, 'actualCheckOutDate')
          : null;
    if (actualCheckInDate && actualCheckOutDate) {
      this.assertRangeOrder(actualCheckInDate, actualCheckOutDate, 'actual stay dates are reversed');
    }
    const locationPlaceId =
      dto.locationPlaceId === undefined
        ? existing.locationPlaceId
        : await assertPlaceInTrip(this.prisma, existing.tripId, dto.locationPlaceId);
    const stay = await this.prisma.stay.update({
      where: { id },
      data: {
        name,
        locationPlaceId,
        checkInDate,
        checkOutDate,
        actualCheckInDate,
        actualCheckOutDate,
        ...(dto.address === undefined ? {} : { address: dto.address?.trim() || null }),
        ...(dto.roomType === undefined ? {} : { roomType: dto.roomType?.trim() || null }),
        ...(dto.bookingPlatform === undefined
          ? {}
          : { bookingPlatform: dto.bookingPlatform?.trim() || null }),
        ...(dto.confirmationCode === undefined
          ? {}
          : { confirmationCode: dto.confirmationCode?.trim() || null }),
        ...(dto.bookingUrl === undefined ? {} : { bookingUrl: dto.bookingUrl?.trim() || null }),
        ...(dto.priceMinor === undefined ? {} : { priceMinor: dto.priceMinor }),
        ...(dto.priceCurrency === undefined
          ? {}
          : { priceCurrency: normalizeCurrencyCode(dto.priceCurrency) }),
        ...(dto.cancellationPolicy === undefined
          ? {}
          : { cancellationPolicy: dto.cancellationPolicy?.trim() || null }),
        ...(dto.rating === undefined ? {} : { rating: dto.rating }),
        ...(dto.notes === undefined ? {} : { notes: dto.notes?.trim() || null }),
        ...(dto.actualNotes === undefined
          ? {}
          : { actualNotes: dto.actualNotes?.trim() || null }),
        ...(dto.sortOrder === undefined ? {} : { sortOrder: dto.sortOrder }),
      },
    });
    return toStayDto(stay);
  }

  async delete(userId: string, id: string): Promise<void> {
    await this.findOwned(userId, id);
    await this.prisma.stay.delete({ where: { id } });
  }

  private assertRangeOrder(start: Date, end: Date, message: string): void {
    if (end.getTime() <= start.getTime()) {
      throw new DomainException(ERROR_CODES.VALIDATION_ERROR, message);
    }
  }

  private async findOwned(userId: string, id: string): Promise<Stay & { trip: Trip }> {
    const stay = await this.prisma.stay.findFirst({
      where: { id, trip: { userId } },
      include: { trip: true },
    });
    if (!stay) {
      throw notFoundException(ERROR_CODES.STAY_NOT_FOUND, `stay ${id} not found`);
    }
    return stay;
  }
}
