import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Photo, Trip } from '@prisma/client';
import {
  ERROR_CODES,
  MEMO_IMAGE_MAX_BYTES,
  type MemoImageMime,
  type PhotoDto,
  type RecentPhotoDto,
  type UpdatePhotoDto,
} from '@chpli2/shared';
import { PrismaService } from '../shared/prisma.service';
import {
  DomainException,
  notFoundException,
  storageUnavailable,
  unprocessableException,
} from '../shared/http-error';
import { ObjectStorageService } from '../shared/object-storage.service';
import { sniffImageMime } from '../memo/images.service';
import {
  assertDateInTrip,
  assertPlaceInTrip,
  requireUserTrip,
} from './travel-entry-helpers';
import { toPhotoDto, toRecentPhotoDto } from './travel.mapper';

export interface PhotoUploadFile {
  buffer: Buffer;
  originalName: string;
  size: number;
}

const EXTENSIONS: Record<MemoImageMime, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

function storageKeyFor(userId: string, tripId: string, photoId: string, ext: string): string {
  return `travel-photos/${userId}/${tripId}/${photoId}.${ext}`;
}

/** Travel photos: metadata in DB, image bodies in object storage. */
@Injectable()
export class TravelPhotosService {
  private readonly logger = new Logger(TravelPhotosService.name);

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(ObjectStorageService) private readonly storage: ObjectStorageService,
  ) {}

  async upload(
    userId: string,
    tripId: string,
    photoId: string,
    uploadBatchId: string | null,
    file: PhotoUploadFile,
  ): Promise<PhotoDto> {
    await requireUserTrip(this.prisma, userId, tripId);
    const existing = await this.prisma.photo.findFirst({
      where: { id: photoId, tripId, trip: { userId } },
    });
    if (existing) return toPhotoDto(existing);
    const collision = await this.prisma.photo.findUnique({ where: { id: photoId } });
    if (collision) {
      throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'photo id already in use');
    }
    if (file.size > MEMO_IMAGE_MAX_BYTES || file.buffer.length > MEMO_IMAGE_MAX_BYTES) {
      throw unprocessableException(ERROR_CODES.VALIDATION_ERROR, 'image exceeds the size limit');
    }
    const mime = sniffImageMime(file.buffer);
    if (!mime) {
      throw unprocessableException(
        ERROR_CODES.VALIDATION_ERROR,
        'file must be a JPEG, PNG, WebP or GIF image',
      );
    }
    const key = storageKeyFor(userId, tripId, photoId, EXTENSIONS[mime]);
    try {
      await this.storage.put(key, file.buffer, mime);
    } catch (error) {
      throw storageUnavailable((error as Error).message);
    }
    const photo = await this.prisma.photo.create({
      data: {
        id: photoId,
        tripId,
        storageKey: key,
        fileName: file.originalName.slice(0, 256) || `${photoId}.${EXTENSIONS[mime]}`,
        mimeType: mime,
        sizeBytes: file.size,
        uploadBatchId: uploadBatchId?.trim() || null,
      },
    });
    return toPhotoDto(photo);
  }

  async update(userId: string, id: string, dto: UpdatePhotoDto): Promise<PhotoDto> {
    const existing = await this.findOwned(userId, id);
    const trip = existing.trip;
    const date =
      dto.date === undefined
        ? existing.date
        : dto.date
          ? assertDateInTrip(trip, dto.date, 'date')
          : null;
    const locationPlaceId =
      dto.locationPlaceId === undefined
        ? existing.locationPlaceId
        : await assertPlaceInTrip(this.prisma, existing.tripId, dto.locationPlaceId);
    const takenAt =
      dto.takenAt === undefined
        ? existing.takenAt
        : dto.takenAt
          ? new Date(dto.takenAt)
          : null;
    const data = {
      date,
      locationPlaceId,
      takenAt,
      ...(dto.caption === undefined ? {} : { caption: dto.caption?.trim() || null }),
      ...(dto.isCover === undefined ? {} : { isCover: dto.isCover }),
      ...(dto.hidden === undefined ? {} : { hidden: dto.hidden }),
    };
    const photo = await this.prisma.$transaction(async (tx) => {
      if (dto.isCover === true) {
        await tx.photo.updateMany({
          where: { tripId: existing.tripId, id: { not: existing.id } },
          data: { isCover: false },
        });
      }
      return tx.photo.update({ where: { id }, data });
    });
    return toPhotoDto(photo);
  }

  async delete(userId: string, id: string): Promise<void> {
    const photo = await this.findOwned(userId, id);
    await this.prisma.photo.delete({ where: { id } });
    try {
      await this.storage.remove(photo.storageKey);
    } catch (error) {
      this.logger.warn(
        `failed to remove object ${photo.storageKey} for deleted travel photo ${id}: ${(error as Error).message}`,
      );
    }
  }

  async file(userId: string, id: string): Promise<{
    stream: NodeJS.ReadableStream;
    size: number;
    mimeType: string;
    fileName: string;
  }> {
    const photo = await this.prisma.photo.findFirst({
      where: { id, trip: { userId } },
    });
    if (!photo) throw notFoundException(ERROR_CODES.PHOTO_NOT_FOUND, 'photo not found');
    try {
      const stored = await this.storage.get(photo.storageKey);
      return { ...stored, fileName: photo.fileName };
    } catch (error) {
      throw storageUnavailable((error as Error).message);
    }
  }

  async buffer(userId: string, id: string): Promise<{ buffer: Buffer; fileName: string; mimeType: string }> {
    const photo = await this.prisma.photo.findFirst({ where: { id, trip: { userId } } });
    if (!photo) throw notFoundException(ERROR_CODES.PHOTO_NOT_FOUND, 'photo not found');
    try {
      const stored = await this.storage.get(photo.storageKey);
      const chunks: Buffer[] = [];
      for await (const chunk of stored.stream as AsyncIterable<Buffer | string>) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      return {
        buffer: Buffer.concat(chunks),
        fileName: photo.fileName,
        mimeType: photo.mimeType,
      };
    } catch (error) {
      throw storageUnavailable((error as Error).message);
    }
  }

  async listRecent(userId: string, limit: number): Promise<RecentPhotoDto[]> {
    const take = Math.min(Math.max(Math.trunc(limit), 1), 20);
    const rows = await this.prisma.photo.findMany({
      where: { hidden: false, trip: { userId } },
      include: { trip: true },
      orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
      take,
    });
    return rows.map((row) => toRecentPhotoDto(row, row.trip));
  }

  /** Storage keys for all photos of a trip (trip deletion cleanup). */
  async storageKeysForTrip(tripId: string): Promise<string[]> {
    const rows = await this.prisma.photo.findMany({
      where: { tripId },
      select: { storageKey: true },
    });
    return rows.map((row) => row.storageKey);
  }

  async removeObjects(storageKeys: string[]): Promise<void> {
    for (const key of storageKeys) {
      try {
        await this.storage.remove(key);
      } catch (error) {
        this.logger.warn(
          `failed to remove object ${key} after trip deletion: ${(error as Error).message}`,
        );
      }
    }
  }

  private async findOwned(userId: string, id: string): Promise<Photo & { trip: Trip }> {
    const photo = await this.prisma.photo.findFirst({
      where: { id, trip: { userId } },
      include: { trip: true },
    });
    if (!photo) throw notFoundException(ERROR_CODES.PHOTO_NOT_FOUND, `photo ${id} not found`);
    return photo;
  }
}
