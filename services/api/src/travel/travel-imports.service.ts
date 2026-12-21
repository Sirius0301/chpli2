import { randomUUID, createHash } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { ImportBatch, Prisma } from '@prisma/client';
import { ERROR_CODES, MEMO_IMAGE_MAX_BYTES, type ImportBatchDto, type TripDto } from '@chpli2/shared';
import { PrismaService } from '../shared/prisma.service';
import { DomainException, notFoundException, storageUnavailable, unprocessableException } from '../shared/http-error';
import { ObjectStorageService } from '../shared/object-storage.service';
import { requireUserTrip } from './travel-entry-helpers';
import { sniffImageMime } from '../memo/images.service';
import { extractPdfText } from './travel-pdf';
import { extractImageText } from './travel-ocr';
import { parseJsonImport, parseTextImport, type ParsedImport } from './travel-import-parser';
import { TravelActivitiesService } from './travel-activities.service';
import { TravelMealsService } from './travel-meals.service';
import { TravelNotesService } from './travel-notes.service';
import { TravelPhotosService } from './travel-photos.service';
import { TravelExpensesService } from './travel-expenses.service';
import { TravelPlacesService } from './travel-places.service';
import { TravelStaysService } from './travel-stays.service';
import { TravelTransportsService } from './travel-transports.service';
import { TravelTripsService } from './travel-trips.service';

const SOURCE_BY_EXTENSION: Record<string, ImportSource> = {
  pdf: 'PDF',
  json: 'JSON',
  md: 'MARKDOWN',
  markdown: 'MARKDOWN',
  txt: 'TEXT',
  png: 'IMAGE',
  jpg: 'IMAGE',
  jpeg: 'IMAGE',
  webp: 'IMAGE',
  gif: 'IMAGE',
};
type ImportSource = ImportBatch['sourceType'];

export interface ImportUploadFile {
  buffer: Buffer;
  originalName: string;
  size: number;
  mimeType: string;
}

function detectSource(fileName: string): { sourceType: ImportSource; ext: string } {
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
  const sourceType = SOURCE_BY_EXTENSION[ext];
  if (!sourceType) {
    throw unprocessableException(
      ERROR_CODES.VALIDATION_ERROR,
      'only .pdf, .json, .md/.markdown, .txt and image imports are supported',
    );
  }
  return { sourceType, ext };
}

function toBatchDto(batch: ImportBatch): ImportBatchDto {
  return {
    id: batch.id,
    tripId: batch.tripId,
    sourceType: batch.sourceType as ImportBatchDto['sourceType'],
    fileName: batch.fileName,
    sizeBytes: batch.sizeBytes,
    status: batch.status as ImportBatchDto['status'],
    preview: batch.preview as unknown as ImportBatchDto['preview'],
    importedAt: batch.importedAt?.toISOString() ?? null,
    importedCount: batch.importedCount,
    error: batch.error,
    createdAt: batch.createdAt.toISOString(),
    updatedAt: batch.updatedAt.toISOString(),
  };
}

/** Import batches: parse, preview and confirm imports into a trip. */
@Injectable()
export class TravelImportsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(ObjectStorageService) private readonly storage: ObjectStorageService,
    @Inject(TravelTripsService) private readonly trips: TravelTripsService,
    @Inject(TravelPlacesService) private readonly places: TravelPlacesService,
    @Inject(TravelTransportsService) private readonly transports: TravelTransportsService,
    @Inject(TravelActivitiesService) private readonly activities: TravelActivitiesService,
    @Inject(TravelMealsService) private readonly meals: TravelMealsService,
    @Inject(TravelNotesService) private readonly notes: TravelNotesService,
    @Inject(TravelStaysService) private readonly stays: TravelStaysService,
    @Inject(TravelPhotosService) private readonly photos: TravelPhotosService,
    @Inject(TravelExpensesService) private readonly expenses: TravelExpensesService,
  ) {}

  async list(userId: string, tripId: string): Promise<ImportBatchDto[]> {
    await requireUserTrip(this.prisma, userId, tripId);
    const rows = await this.prisma.importBatch.findMany({
      where: { tripId, userId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(toBatchDto);
  }

  async create(
    userId: string,
    tripId: string,
    file: ImportUploadFile,
  ): Promise<ImportBatchDto> {
    const trip = await this.trips.get(userId, tripId);
    const { sourceType, ext } = detectSource(file.originalName);
    if (sourceType === 'IMAGE') {
      if (file.size > MEMO_IMAGE_MAX_BYTES || file.buffer.length > MEMO_IMAGE_MAX_BYTES) {
        throw unprocessableException(ERROR_CODES.VALIDATION_ERROR, 'image exceeds the size limit');
      }
      if (!sniffImageMime(file.buffer)) {
        throw unprocessableException(
          ERROR_CODES.VALIDATION_ERROR,
          'file must be a JPEG, PNG, WebP or GIF image',
        );
      }
    }
    const contentHash = createHash('sha256').update(file.buffer).digest('hex');
    const existing = await this.prisma.importBatch.findUnique({
      where: { tripId_contentHash: { tripId, contentHash } },
    });
    if (existing) return toBatchDto(existing);

    const batchId = randomUUID();
    const storageKey = `travel-imports/${userId}/${tripId}/${batchId}.${ext}`;
    try {
      await this.storage.put(storageKey, file.buffer, file.mimeType || 'application/octet-stream');
    } catch (error) {
      throw storageUnavailable((error as Error).message);
    }
    let parsed: ParsedImport;
    try {
      parsed = parseBuffer(sourceType, file.buffer, trip, file.originalName);
    } catch (error) {
      await this.storage.remove(storageKey).catch(() => undefined);
      throw error;
    }
    const batch = await this.prisma.importBatch.create({
      data: {
        id: batchId,
        userId,
        tripId,
        sourceType,
        fileName: file.originalName,
        mimeType: file.mimeType || 'application/octet-stream',
        sizeBytes: file.size,
        storageKey,
        contentHash,
        status: 'PREVIEW',
        preview: parsed.preview as unknown as Prisma.InputJsonValue,
      },
    });
    return toBatchDto(batch);
  }

  async confirm(userId: string, batchId: string): Promise<ImportBatchDto> {
    const batch = await this.prisma.importBatch.findFirst({
      where: { id: batchId, userId },
    });
    if (!batch) {
      throw notFoundException(ERROR_CODES.IMPORT_BATCH_NOT_FOUND, 'import batch not found');
    }
    if (batch.status === 'IMPORTED') return toBatchDto(batch);
    if (batch.status !== 'PREVIEW') {
      throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'import batch cannot be confirmed');
    }
    const trip = await this.trips.get(userId, batch.tripId);
    const source = await this.readBuffer(batch.storageKey);
    try {
      const parsed = parseBuffer(
        batch.sourceType as ImportSource,
        source,
        trip,
        batch.fileName,
      );
      const count =
        parsed.kind === 'TEXT'
          ? await this.applyNotes(userId, trip, parsed.notes)
          : await this.applyBackup(userId, trip, parsed);
      const updated = await this.prisma.importBatch.update({
        where: { id: batchId },
        data: {
          status: 'IMPORTED',
          importedAt: new Date(),
          importedCount: count,
          error: null,
        },
      });
      return toBatchDto(updated);
    } catch (error) {
      await this.prisma.importBatch.update({
        where: { id: batchId },
        data: { status: 'FAILED', error: (error as Error).message.slice(0, 500) },
      });
      throw error;
    }
  }

  private async applyNotes(
    userId: string,
    trip: TripDto,
    notes: Array<{ date: string; title: string; body: string }>,
  ): Promise<number> {
    for (const note of notes) {
      await this.notes.create(userId, trip.id, {
        title: note.title,
        body: note.body,
        date: note.date,
        tags: [],
        locationPlaceId: null,
      });
    }
    return notes.length;
  }

  private async applyBackup(
    userId: string,
    trip: TripDto,
    parsed: Extract<ParsedImport, { kind: 'JSON' }>,
  ): Promise<number> {
    const backup = parsed.backup;
    const existingPlaces = [...trip.places];
    const placeMap = new Map<string, string>();
    const levelOrder: Record<string, number> = { COUNTRY: 0, CITY: 1, LOCATION: 2 };
    const sortedPlaces = [...backup.places].sort(
      (left, right) => (levelOrder[left.level] ?? 9) - (levelOrder[right.level] ?? 9),
    );
    for (const place of sortedPlaces) {
      const parentId = place.parentId ? placeMap.get(place.parentId) ?? null : null;
      const existing = existingPlaces.find(
        (candidate) =>
          candidate.level === place.level &&
          candidate.name === place.name &&
          candidate.parentId === parentId,
      );
      if (existing) {
        placeMap.set(place.id, existing.id);
        continue;
      }
      if (place.parentId && !parentId) {
        throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'backup place parent is missing');
      }
      const created = await this.places.create(userId, trip.id, {
        parentId,
        level: place.level,
        name: place.name,
        timezone: place.timezone,
        latitude: place.latitude,
        longitude: place.longitude,
        address: place.address,
        category: place.category,
        openHours: place.openHours,
        bookingUrl: place.bookingUrl,
        status: place.status,
        notes: place.notes,
      });
      existingPlaces.push(created);
      placeMap.set(place.id, created.id);
    }

    let count = 0;
    for (const transport of backup.transports) {
      const originId = placeMap.get(transport.origin.id);
      const destinationId = placeMap.get(transport.destination.id);
      if (!originId || !destinationId) {
        throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'backup transport endpoint is missing');
      }
      await this.transports.create(userId, trip.id, {
        mode: transport.mode,
        code: transport.code,
        origin: { level: transport.origin.level, id: originId },
        destination: { level: transport.destination.level, id: destinationId },
        plannedDepartureAt: transport.plannedDepartureAt,
        plannedArrivalAt: transport.plannedArrivalAt,
        actualDepartureAt: transport.actualDepartureAt,
        actualArrivalAt: transport.actualArrivalAt,
        originTimezone: transport.originTimezone,
        destinationTimezone: transport.destinationTimezone,
        bookingPlatform: transport.bookingPlatform,
        confirmationCode: transport.confirmationCode,
        priceMinor: transport.priceMinor,
        priceCurrency: transport.priceCurrency,
        notes: transport.notes,
        syncToCalendar: false,
      });
      count += 1;
    }
    const placeFor = (oldId: string | null): string | null =>
      oldId ? placeMap.get(oldId) ?? null : null;
    for (const activity of backup.activities) {
      await this.activities.create(userId, trip.id, {
        title: activity.title,
        category: activity.category,
        date: activity.date,
        timeSlot: activity.timeSlot,
        durationMinutes: activity.durationMinutes,
        locationPlaceId: placeFor(activity.locationPlaceId),
        bookingUrl: activity.bookingUrl,
        participants: activity.participants,
        costMinor: activity.costMinor,
        costCurrency: activity.costCurrency,
        actualDate: activity.actualDate,
        actualTimeSlot: activity.actualTimeSlot,
        rating: activity.rating,
        notes: activity.notes,
        actualNotes: activity.actualNotes,
        sortOrder: activity.sortOrder,
      });
      count += 1;
    }
    for (const meal of backup.meals) {
      await this.meals.create(userId, trip.id, {
        restaurant: meal.restaurant,
        mealType: meal.mealType,
        date: meal.date,
        timeSlot: meal.timeSlot,
        locationPlaceId: placeFor(meal.locationPlaceId),
        address: meal.address,
        bookingUrl: meal.bookingUrl,
        dishes: meal.dishes,
        pricePerPersonMinor: meal.pricePerPersonMinor,
        priceCurrency: meal.priceCurrency,
        peopleCount: meal.peopleCount,
        actualDate: meal.actualDate,
        actualTimeSlot: meal.actualTimeSlot,
        rating: meal.rating,
        notes: meal.notes,
        actualNotes: meal.actualNotes,
        sortOrder: meal.sortOrder,
      });
      count += 1;
    }
    for (const note of backup.notes) {
      await this.notes.create(userId, trip.id, {
        title: note.title,
        body: note.body,
        date: note.date,
        tags: note.tags,
        locationPlaceId: placeFor(note.locationPlaceId),
      });
      count += 1;
    }
    for (const stay of backup.stays) {
      await this.stays.create(userId, trip.id, {
        name: stay.name,
        locationPlaceId: placeFor(stay.locationPlaceId),
        address: stay.address,
        checkInDate: stay.checkInDate,
        checkOutDate: stay.checkOutDate,
        roomType: stay.roomType,
        bookingPlatform: stay.bookingPlatform,
        confirmationCode: stay.confirmationCode,
        bookingUrl: stay.bookingUrl,
        priceMinor: stay.priceMinor,
        priceCurrency: stay.priceCurrency,
        cancellationPolicy: stay.cancellationPolicy,
        actualCheckInDate: stay.actualCheckInDate,
        actualCheckOutDate: stay.actualCheckOutDate,
        rating: stay.rating,
        notes: stay.notes,
        actualNotes: stay.actualNotes,
        sortOrder: stay.sortOrder,
      });
      count += 1;
    }
    for (const expense of backup.expenses) {
      await this.expenses.create(userId, trip.id, {
        title: expense.title,
        category: expense.category,
        amountMinor: expense.amountMinor,
        currency: expense.currency,
        date: expense.date,
        notes: expense.notes,
      });
      count += 1;
    }
    for (const photo of backup.photos) {
      if (!photo.dataBase64) continue;
      const data = Buffer.from(photo.dataBase64, 'base64');
      const id = randomUUID();
      await this.photos.upload(userId, trip.id, id, 'json-restore', {
        buffer: data,
        originalName: photo.fileName,
        size: data.length,
      });
      await this.photos.update(userId, id, {
        caption: photo.caption,
        takenAt: photo.takenAt,
        date: photo.date,
        locationPlaceId: placeFor(photo.locationPlaceId),
        isCover: photo.isCover,
        hidden: photo.hidden,
      });
      count += 1;
    }
    return count;
  }

  private async readBuffer(key: string): Promise<Buffer> {
    try {
      const stored = await this.storage.get(key);
      const chunks: Buffer[] = [];
      for await (const chunk of stored.stream as AsyncIterable<Buffer | string>) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      return Buffer.concat(chunks);
    } catch (error) {
      throw storageUnavailable((error as Error).message);
    }
  }
}


function parseBuffer(
  sourceType: ImportSource,
  buffer: Buffer,
  trip: TripDto,
  fileName: string,
): ParsedImport {
  if (sourceType === 'JSON') return parseJsonImport(buffer, trip);
  if (sourceType === 'IMAGE') {
    return parseTextImport(extractImageText(buffer), trip, fileName, 'image_ocr_to_notes');
  }
  const text = sourceType === 'PDF' ? extractPdfText(buffer) : buffer.toString('utf8');
  return parseTextImport(text, trip, fileName);
}
