import {
  parseEventTime,
  wallClockOf,
  wallClockToInput,
  zonedTimeToUtc,
} from '@chpli2/shared';

export function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/** Converts a specific local wall-clock instant to an ISO UTC string. */
export function wallInputToIso(value: string, timeZone: string | null | undefined): string | null {
  if (!value) return null;
  const parsed = parseEventTime(value);
  if (!parsed || parsed.kind !== 'wall') return null;
  const zone = timeZone || browserTimeZone();
  try {
    const instant = zonedTimeToUtc(parsed.wall, zone);
    return instant ? instant.toISOString() : null;
  } catch {
    return null;
  }
}

/** Formats an ISO instant as the datetime-local wall clock for the given zone. */
export function isoToWallInput(iso: string | null | undefined, timeZone: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const zone = timeZone || browserTimeZone();
  try {
    return wallClockToInput(wallClockOf(date, zone));
  } catch {
    return '';
  }
}

/** Localized display of an instant in a specific IANA timezone. */
export function formatDateTimeInZone(
  iso: string,
  language: string,
  timeZone: string | null | undefined,
): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return date.toLocaleString(language, {
      dateStyle: 'medium',
      timeStyle: 'short',
      ...(timeZone ? { timeZone } : {}),
    });
  } catch {
    return date.toLocaleString(language, { dateStyle: 'medium', timeStyle: 'short' });
  }
}

export function localDateKey(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Formats a YYYY-MM-DD day key without applying the browser timezone. */
export function formatDateKey(dateKey: string, language: string): string {
  const [year, month, dayOfMonth] = dateKey.split('-').map(Number);
  if (!year || !month || !dayOfMonth) return dateKey;
  try {
    return new Intl.DateTimeFormat(language, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(year, month - 1, dayOfMonth)));
  } catch {
    return dateKey;
  }
}

/** Returns the YYYY-MM-DD key `days` after the given key. */
export function addDaysToDateKey(dateKey: string, days: number): string {
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Local day key of an instant in a specific IANA timezone. */
export function dateKeyInTimeZone(iso: string, timeZone: string | null | undefined): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const zone = timeZone || browserTimeZone();
  try {
    const wall = wallClockOf(date, zone);
    const pad = (value: number) => String(value).padStart(2, '0');
    return `${wall.year}-${pad(wall.month)}-${pad(wall.day)}`;
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

/** Localized time-of-day label in a specific IANA timezone. */
export function formatTimeInZone(
  iso: string,
  language: string,
  timeZone: string | null | undefined,
): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const zone = timeZone || browserTimeZone();
  try {
    return date.toLocaleTimeString(language, {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: zone,
    });
  } catch {
    return date.toLocaleTimeString(language, { hour: '2-digit', minute: '2-digit' });
  }
}

/** Number of nights between two local date keys (end - start). */
export function nightsBetween(startDateKey: string, endDateKey: string): number {
  const start = new Date(`${startDateKey}T00:00:00.000Z`).getTime();
  const end = new Date(`${endDateKey}T00:00:00.000Z`).getTime();
  return Math.max(0, Math.round((end - start) / 86_400_000));
}
