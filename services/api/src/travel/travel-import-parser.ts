import type {
  ActivityDto,
  ExpenseDto,
  ImportPreviewDto,
  ImportPreviewItem,
  MealDto,
  PhotoDto,
  StayDto,
  TransportDto,
  TripDto,
  TripNoteDto,
  TripPlaceDto,
} from '@chpli2/shared';
import { ERROR_CODES } from '@chpli2/shared';
import { unprocessableException } from '../shared/http-error';
import type { ParsedExpenseImport } from './travel-import-spreadsheet';

const DAY_HEADING = /^\s*#*\s*(?:day|d)\s*(\d+)\b[\s:.,%!\-–—]*(.*)$/i;
const DATE_HEADING =
  /^\s*#*\s*(?:mon|tue|wed|thu|fri|sat|sun)\s+(\d{1,2})\/(\d{1,2})\s*:?\s*(.*)$/i;

export type BackupPhoto = PhotoDto & { dataBase64?: string | null };

export interface JsonBackup {
  format: 'chpli2-travel-backup';
  version: 1;
  trip: {
    title: string;
    startDate: string;
    endDate: string;
    status: string;
    travelers: string[];
    budgetMinor: number | null;
    budgetCurrency: string | null;
  };
  places: TripPlaceDto[];
  transports: TransportDto[];
  activities: ActivityDto[];
  meals: MealDto[];
  notes: TripNoteDto[];
  stays: StayDto[];
  photos: Array<BackupPhoto>;
  expenses: ExpenseDto[];
}

export interface ParsedTextImport {
  kind: 'TEXT';
  notes: Array<{ date: string; title: string; body: string }>;
  preview: ImportPreviewDto;
  sourceTextPreview: string;
}

export interface ParsedJsonImport {
  kind: 'JSON';
  backup: JsonBackup;
  preview: ImportPreviewDto;
  sourceTextPreview: string;
}

export type ParsedImport = ParsedTextImport | ParsedJsonImport | ParsedExpenseImport;

const EMPTY_COUNTS = {
  places: 0,
  transports: 0,
  activities: 0,
  meals: 0,
  notes: 0,
  stays: 0,
  photos: 0,
  expenses: 0,
};

function normalizeText(content: string): string {
  return content
    .replace(/\r\n?/g, '\n')
    .replace(/\f/g, '\n')
    .replace(/ɑ/g, 'a')
    .replace(/\u00a0/g, ' ');
}

function cleanTitle(value: string): string {
  return value
    .replace(/\s+/g, ' ')
    .replace(/^[\s:：.,%!\-–—]+/, '')
    .trim();
}

function dateForSection(
  trip: TripDto,
  dayNumber: number | null,
  month: number | null,
  dayOfMonth: number | null,
): string {
  if (month && dayOfMonth) {
    const match = trip.days.find((day) => {
      const [, m, d] = day.date.split('-').map(Number);
      return m === month && d === dayOfMonth;
    });
    if (match) return match.date;
  }
  if (dayNumber && trip.days[dayNumber - 1]) return trip.days[dayNumber - 1]!.date;
  return trip.startDate;
}

export function parseTextImport(
  content: string,
  trip: TripDto,
  fileName: string,
  mapping = 'text_day_sections_to_notes',
): ParsedTextImport {
  const normalized = normalizeText(content);
  const lines = normalized.split('\n');
  const sections: Array<{
    dayNumber: number | null;
    month: number | null;
    dayOfMonth: number | null;
    heading: string;
    lines: string[];
  }> = [];
  let current: (typeof sections)[number] | null = null;
  const intro: string[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    const dayMatch = line.match(DAY_HEADING);
    const dateMatch = line.match(DATE_HEADING);
    if (dayMatch || dateMatch) {
      if (current) sections.push(current);
      if (dayMatch) {
        current = {
          dayNumber: Number(dayMatch[1]),
          month: null,
          dayOfMonth: null,
          heading: cleanTitle(dayMatch[2] ?? ''),
          lines: [],
        };
      } else if (dateMatch) {
        current = {
          dayNumber: null,
          month: Number(dateMatch[1]),
          dayOfMonth: Number(dateMatch[2]),
          heading: cleanTitle(dateMatch[3] ?? ''),
          lines: [],
        };
      }
      continue;
    }
    if (!current) {
      if (line.trim()) intro.push(line);
    } else {
      current.lines.push(line);
    }
  }
  if (current) sections.push(current);

  const notes: Array<{ date: string; title: string; body: string }> = [];
  const baseName = fileName.replace(/\.[^.]+$/, '');
  const introText = intro.join('\n').trim();
  if (introText) {
    notes.push({
      date: trip.startDate,
      title: baseName || 'Import overview',
      body: introText,
    });
  }
  for (const section of sections) {
    const body = section.lines.join('\n').trim();
    const label = section.dayNumber
      ? `Day ${section.dayNumber}`
      : section.month && section.dayOfMonth
        ? `${section.month}/${section.dayOfMonth}`
        : 'Day';
    const title = section.heading ? `${label} · ${section.heading}` : label;
    if (body || section.heading) {
      notes.push({
        date: dateForSection(trip, section.dayNumber, section.month, section.dayOfMonth),
        title: title.slice(0, 200),
        body,
      });
    }
  }
  if (notes.length === 0 && normalized.trim()) {
    notes.push({ date: trip.startDate, title: baseName || 'Imported note', body: normalized.trim() });
  }

  const items: ImportPreviewItem[] = notes.map((note) => ({
    type: 'NOTE',
    title: note.title,
    date: note.date,
  }));
  return {
    kind: 'TEXT',
    notes,
    sourceTextPreview: normalized.trim().slice(0, 1000),
    preview: {
      counts: { ...EMPTY_COUNTS, notes: notes.length },
      items: items.slice(0, 60),
      mapping: [mapping],
      warnings: [],
      sourceTextPreview: normalized.trim().slice(0, 1000),
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asArray<T>(value: unknown, field: string): T[] {
  if (!Array.isArray(value)) {
    throw unprocessableException(ERROR_CODES.VALIDATION_ERROR, `${field} must be an array`);
  }
  return value as T[];
}

/** Parses the JSON backup written by the export service. */
export function parseJsonImport(buffer: Buffer, targetTrip: TripDto): ParsedJsonImport {
  let raw: unknown;
  try {
    raw = JSON.parse(buffer.toString('utf8'));
  } catch {
    throw unprocessableException(ERROR_CODES.VALIDATION_ERROR, 'JSON backup is not valid JSON');
  }
  if (!isRecord(raw) || raw.format !== 'chpli2-travel-backup' || raw.version !== 1) {
    throw unprocessableException(ERROR_CODES.VALIDATION_ERROR, 'unsupported travel backup format');
  }
  if (!isRecord(raw.trip)) {
    throw unprocessableException(ERROR_CODES.VALIDATION_ERROR, 'backup trip is missing');
  }
  const backup: JsonBackup = {
    format: 'chpli2-travel-backup',
    version: 1,
    trip: raw.trip as JsonBackup['trip'],
    places: asArray<TripPlaceDto>(raw.places, 'places'),
    transports: asArray<TransportDto>(raw.transports, 'transports'),
    activities: asArray<ActivityDto>(raw.activities, 'activities'),
    meals: asArray<MealDto>(raw.meals, 'meals'),
    notes: asArray<TripNoteDto>(raw.notes, 'notes'),
    stays: asArray<StayDto>(raw.stays, 'stays'),
    photos: asArray<BackupPhoto>(raw.photos, 'photos'),
    expenses:
      raw.expenses === undefined ? [] : asArray<ExpenseDto>(raw.expenses, 'expenses'),
  };
  if (
    backup.trip.startDate !== targetTrip.startDate ||
    backup.trip.endDate !== targetTrip.endDate
  ) {
    throw unprocessableException(
      ERROR_CODES.VALIDATION_ERROR,
      'target trip dates must match the backup trip dates',
    );
  }
  const items: ImportPreviewItem[] = [
    ...backup.places.map((place) => ({ type: 'PLACE' as const, title: place.name, date: null })),
    ...backup.transports.map((transport) => ({
      type: 'TRANSPORT' as const,
      title: `${transport.origin.name} → ${transport.destination.name}`,
      date: null,
    })),
    ...backup.activities.map((activity) => ({
      type: 'ACTIVITY' as const,
      title: activity.title,
      date: activity.date,
    })),
    ...backup.meals.map((meal) => ({
      type: 'MEAL' as const,
      title: meal.restaurant,
      date: meal.date,
    })),
    ...backup.notes.map((note) => ({
      type: 'NOTE' as const,
      title: note.title,
      date: note.date,
    })),
    ...backup.stays.map((stay) => ({
      type: 'STAY' as const,
      title: stay.name,
      date: stay.checkInDate,
    })),
    ...backup.photos.map((photo) => ({
      type: 'PHOTO' as const,
      title: photo.caption ?? photo.fileName,
      date: photo.date,
    })),
    ...backup.expenses.map((expense) => ({
      type: 'EXPENSE' as const,
      title: expense.title,
      date: expense.date,
    })),
  ];
  return {
    kind: 'JSON',
    backup,
    sourceTextPreview: JSON.stringify({
      format: backup.format,
      title: backup.trip.title,
      startDate: backup.trip.startDate,
      endDate: backup.trip.endDate,
    }),
    preview: {
      counts: {
        places: backup.places.length,
        transports: backup.transports.length,
        activities: backup.activities.length,
        meals: backup.meals.length,
        notes: backup.notes.length,
        stays: backup.stays.length,
        photos: backup.photos.length,
        expenses: backup.expenses.length,
      },
      items: items.slice(0, 60),
      mapping: [
        'json_places',
        'json_transports',
        'json_activities',
        'json_meals',
        'json_notes',
        'json_stays',
        'json_photos',
        'json_expenses',
      ],
      warnings: backup.photos.some((photo) => !photo.dataBase64) ? ['photos_without_data'] : [],
      sourceTextPreview: null,
    },
  };
}

