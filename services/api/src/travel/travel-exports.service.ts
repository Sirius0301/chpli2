import { execFileSync } from 'node:child_process';
import { Inject, Injectable } from '@nestjs/common';
import { wallClockOf } from '@chpli2/shared';
import type { TripDto, TravelExportFormat } from '@chpli2/shared';
import { ERROR_CODES } from '@chpli2/shared';
import { DomainException } from '../shared/http-error';
import { renderTripSvg, type ExportSvgPhoto } from './travel-export-svg';
import { TravelPhotosService } from './travel-photos.service';
import { TravelTripsService } from './travel-trips.service';

export interface TravelExportOptions {
  format: TravelExportFormat;
  includePhotos: boolean;
  hideConfirmations: boolean;
  hidePrices: boolean;
  includeExpenses: boolean;
  language?: string;
}

export interface TravelExportResult {
  fileName: string;
  mimeType: string;
  body: string | Buffer;
}

interface DayItem {
  kind: string;
  title: string;
  detail: string | null;
}

function localDay(iso: string | null, timeZone: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  if (!timeZone) return iso.slice(0, 10);
  try {
    const wall = wallClockOf(date, timeZone);
    return `${wall.year}-${String(wall.month).padStart(2, '0')}-${String(wall.day).padStart(2, '0')}`;
  } catch {
    return iso.slice(0, 10);
  }
}

function markdownCell(value: string | null | undefined): string {
  return (value ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
}

function safeFileBase(title: string): string {
  return title.trim().replace(/[\\/:*?"<>|]+/g, '-').slice(0, 80) || 'travel';
}

/** Exports a trip as a JSON backup, itinerary table or memory book. */
@Injectable()
export class TravelExportsService {
  constructor(
    @Inject(TravelTripsService) private readonly trips: TravelTripsService,
    @Inject(TravelPhotosService) private readonly photos: TravelPhotosService,
  ) {}

  async export(
    userId: string,
    tripId: string,
    options: TravelExportOptions,
  ): Promise<TravelExportResult> {
    const trip = await this.trips.get(userId, tripId);
    const base = safeFileBase(trip.title);
    if (options.format === 'JSON') {
      return {
        fileName: `${base}-backup.json`,
        mimeType: 'application/json; charset=utf-8',
        body: await this.jsonBackup(userId, trip, options),
      };
    }
    if (options.format === 'ITINERARY') {
      return {
        fileName: `${base}-itinerary.md`,
        mimeType: 'text/markdown; charset=utf-8',
        body: await this.markdown(userId, trip, options, 'itinerary'),
      };
    }
    if (options.format === 'MEMORY') {
      return {
        fileName: `${base}-memory.md`,
        mimeType: 'text/markdown; charset=utf-8',
        body: await this.markdown(userId, trip, options, 'memory'),
      };
    }
    if (options.format === 'PDF' || options.format === 'PNG') {
      const photos =
        options.includePhotos
          ? await Promise.all(
              trip.photos
                .filter((photo) => !photo.hidden)
                .map(async (photo): Promise<ExportSvgPhoto> => {
                  const file = await this.photos.buffer(userId, photo.id);
                  return {
                    id: photo.id,
                    fileName: photo.fileName,
                    caption: photo.caption,
                    mimeType: photo.mimeType,
                    dataBase64: file.buffer.toString('base64'),
                  };
                }),
            )
          : [];
      const items = this.dayItems(trip);
      const svg = renderTripSvg(
        trip,
        trip.days.map((day) => ({
          date: day.date,
          title: day.title,
          items: items.get(day.date) ?? [],
        })),
        photos,
        {
          language: options.language,
          includePhotos: options.includePhotos,
          includeExpenses: options.includeExpenses,
          hidePrices: options.hidePrices,
        },
      );
      const body = this.renderBinary(svg, options.format);
      return {
        fileName: `${base}-itinerary.${options.format.toLowerCase()}`,
        mimeType: options.format === 'PDF' ? 'application/pdf' : 'image/png',
        body,
      };
    }
    throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'invalid export format');
  }

  private renderBinary(svg: string, format: 'PDF' | 'PNG'): Buffer {
    try {
      return execFileSync('rsvg-convert', ['-f', format.toLowerCase()], {
        input: Buffer.from(svg, 'utf8'),
        maxBuffer: 64 * 1024 * 1024,
      });
    } catch (error) {
      throw new DomainException(
        ERROR_CODES.VALIDATION_ERROR,
        `PDF/PNG rendering failed: ${(error as Error).message}`,
      );
    }
  }

  private async jsonBackup(
    userId: string,
    trip: TripDto,
    options: TravelExportOptions,
  ): Promise<string> {
    const redact = <T extends { priceMinor?: number | null; priceCurrency?: string | null; confirmationCode?: string | null }>(
      value: T,
    ): T => ({
      ...value,
      ...(options.hideConfirmations ? { confirmationCode: null } : {}),
      ...(options.hidePrices ? { priceMinor: null, priceCurrency: null } : {}),
    });
    const photos = options.includePhotos
      ? await Promise.all(
          trip.photos.map(async (photo) => {
            const file = await this.photos.buffer(userId, photo.id);
            return { ...photo, dataBase64: file.buffer.toString('base64') };
          }),
        )
      : [];
    const payload = {
      format: 'chpli2-travel-backup',
      version: 1,
      exportedAt: new Date().toISOString(),
      trip: {
        title: trip.title,
        startDate: trip.startDate,
        endDate: trip.endDate,
        status: trip.status,
        travelers: trip.travelers,
        budgetMinor: options.hidePrices ? null : trip.budgetMinor,
        budgetCurrency: options.hidePrices ? null : trip.budgetCurrency,
      },
      places: trip.places,
      transports: trip.transports.map(redact),
      activities: trip.activities.map((activity) => ({
        ...activity,
        ...(options.hidePrices ? { costMinor: null, costCurrency: null } : {}),
      })),
      meals: trip.meals.map((meal) => ({
        ...meal,
        ...(options.hidePrices ? { pricePerPersonMinor: null, priceCurrency: null } : {}),
      })),
      notes: trip.notes,
      stays: trip.stays.map(redact),
      photos,
      expenses:
        options.includeExpenses && !options.hidePrices
          ? trip.expenses
          : [],
    };
    return JSON.stringify(payload, null, 2);
  }

  private dayItems(trip: TripDto): Map<string, DayItem[]> {
    const map = new Map<string, DayItem[]>();
    const add = (date: string, item: DayItem) => {
      if (!date) return;
      const list = map.get(date) ?? [];
      list.push(item);
      map.set(date, list);
    };
    for (const transport of trip.transports) {
      const date = localDay(
        transport.plannedDepartureAt ?? transport.plannedArrivalAt,
        transport.originTimezone ?? transport.origin.timezone,
      );
      add(date, {
        kind: '交通',
        title: `${transport.origin.name} → ${transport.destination.name}`,
        detail: [
          transport.code,
          transport.plannedDepartureAt,
          transport.plannedArrivalAt,
        ]
          .filter(Boolean)
          .join(' · '),
      });
    }
    for (const activity of trip.activities) {
      add(activity.date, {
        kind: '活动',
        title: activity.title,
        detail: [activity.category, activity.timeSlot, activity.notes].filter(Boolean).join(' · '),
      });
    }
    for (const meal of trip.meals) {
      add(meal.date, {
        kind: '餐饮',
        title: meal.restaurant,
        detail: [meal.mealType, meal.timeSlot, meal.dishes.join(' / ')].filter(Boolean).join(' · '),
      });
    }
    for (const stay of trip.stays) {
      add(stay.checkInDate, {
        kind: '住宿',
        title: stay.name,
        detail: `${stay.checkInDate} → ${stay.checkOutDate}${stay.roomType ? ` · ${stay.roomType}` : ''}`,
      });
    }
    for (const note of trip.notes) {
      add(note.date ?? trip.startDate, {
        kind: '笔记',
        title: note.title,
        detail: note.body,
      });
    }
    return map;
  }

  private async markdown(
    userId: string,
    trip: TripDto,
    options: TravelExportOptions,
    kind: 'itinerary' | 'memory',
  ): Promise<string> {
    const items = this.dayItems(trip);
    const lines: string[] = [
      `# ${trip.title}`,
      '',
      `${trip.startDate} – ${trip.endDate} · ${trip.status}`,
      ...(trip.travelers.length > 0 ? [`Travelers: ${trip.travelers.join(', ')}`] : []),
      '',
    ];
    if (kind === 'itinerary') {
      lines.push('| Day | Date | Type | Title | Detail |', '| --- | --- | --- | --- | --- |');
      for (const day of trip.days) {
        const dayItems = items.get(day.date) ?? [];
        if (dayItems.length === 0) {
          lines.push(`| ${day.date} | ${day.date} |  | — |  |`);
          continue;
        }
        for (const item of dayItems) {
          lines.push(
            `| ${day.date} | ${day.date} | ${markdownCell(item.kind)} | ${markdownCell(
              item.title,
            )} | ${markdownCell(item.detail)} |`,
          );
        }
      }
    } else {
      for (const day of trip.days) {
        lines.push(`## ${day.date}${day.title ? ` · ${day.title}` : ''}`, '');
        const dayItems = items.get(day.date) ?? [];
        if (dayItems.length === 0) lines.push('—', '');
        for (const item of dayItems) {
          lines.push(`### ${item.kind} · ${item.title}`, '');
          if (item.detail) lines.push(item.detail, '');
        }
      }
      if (options.includeExpenses && !options.hidePrices && trip.expenses.length > 0) {
        lines.push('## Expenses', '');
        for (const expense of trip.expenses) {
          lines.push(
            `- ${expense.date} · ${expense.title} · ${expense.category} · ${(
              expense.amountMinor / 100
            ).toFixed(2)} ${expense.currency}`,
          );
        }
        lines.push('');
      }
      if (options.includePhotos) {
        lines.push('## Photos', '');
        for (const photo of trip.photos.filter((entry) => !entry.hidden)) {
          const file = await this.photos.buffer(userId, photo.id);
          lines.push(
            `### ${photo.caption ?? photo.fileName}`,
            '',
            `![${photo.caption ?? photo.fileName}](data:${photo.mimeType};base64,${file.buffer.toString('base64')})`,
            '',
          );
        }
      }
    }
    return `${lines.join('\n')}\n`;
  }
}

