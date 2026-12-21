import { Inject, Injectable } from '@nestjs/common';
import type { Trip, TripNote } from '@prisma/client';
import {
  ERROR_CODES,
  type CreateTripNoteDto,
  type TripNoteDto,
  type UpdateTripNoteDto,
} from '@chpli2/shared';
import { PrismaService } from '../shared/prisma.service';
import { DomainException, notFoundException } from '../shared/http-error';
import { toTripNoteDto } from './travel.mapper';
import {
  assertOptionalDateInTrip,
  assertPlaceInTrip,
  normalizeStringList,
  requireUserTrip,
} from './travel-entry-helpers';

/** Local Markdown trip notes; optional date and optional TripPlace link. */
@Injectable()
export class TravelNotesService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async create(userId: string, tripId: string, dto: CreateTripNoteDto): Promise<TripNoteDto> {
    const trip = await requireUserTrip(this.prisma, userId, tripId);
    const title = dto.title.trim();
    if (!title) throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'title is required');
    const date = assertOptionalDateInTrip(trip, dto.date, 'date');
    const locationPlaceId = await assertPlaceInTrip(this.prisma, tripId, dto.locationPlaceId);
    const note = await this.prisma.tripNote.create({
      data: {
        tripId,
        title,
        body: dto.body ?? '',
        date,
        tags: normalizeStringList(dto.tags) ?? [],
        locationPlaceId,
      },
    });
    return toTripNoteDto(note);
  }

  async update(userId: string, id: string, dto: UpdateTripNoteDto): Promise<TripNoteDto> {
    const existing = await this.findOwned(userId, id);
    const title = dto.title === undefined ? existing.title : dto.title.trim();
    if (!title) throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'title is required');
    const date =
      dto.date === undefined
        ? existing.date
        : assertOptionalDateInTrip(existing.trip, dto.date, 'date');
    const locationPlaceId =
      dto.locationPlaceId === undefined
        ? existing.locationPlaceId
        : await assertPlaceInTrip(this.prisma, existing.tripId, dto.locationPlaceId);
    const note = await this.prisma.tripNote.update({
      where: { id },
      data: {
        title,
        date,
        locationPlaceId,
        ...(dto.body === undefined ? {} : { body: dto.body }),
        ...(dto.tags === undefined ? {} : { tags: normalizeStringList(dto.tags) ?? [] }),
      },
    });
    return toTripNoteDto(note);
  }

  async delete(userId: string, id: string): Promise<void> {
    await this.findOwned(userId, id);
    await this.prisma.tripNote.delete({ where: { id } });
  }

  private async findOwned(userId: string, id: string): Promise<TripNote & { trip: Trip }> {
    const note = await this.prisma.tripNote.findFirst({
      where: { id, trip: { userId } },
      include: { trip: true },
    });
    if (!note) {
      throw notFoundException(ERROR_CODES.TRIP_NOTE_NOT_FOUND, `note ${id} not found`);
    }
    return note;
  }
}
