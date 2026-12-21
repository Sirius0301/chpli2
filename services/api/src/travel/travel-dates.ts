import { ERROR_CODES } from '@chpli2/shared';
import { DomainException } from '../shared/http-error';

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_TRIP_DAYS = 366;

export function dateKeyOf(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Parses a YYYY-MM-DD local day key into a UTC-midnight Date for @db.Date columns. */
export function parseDateKey(value: string, field: string): Date {
  if (!DATE_KEY_RE.test(value)) {
    throw new DomainException(ERROR_CODES.VALIDATION_ERROR, `${field} must be YYYY-MM-DD`);
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || dateKeyOf(date) !== value) {
    throw new DomainException(ERROR_CODES.VALIDATION_ERROR, `${field} is not a valid date`);
  }
  return date;
}

/** All local date keys in an inclusive range. Rejects reversed ranges and >366 days. */
export function enumerateDateKeys(startDate: string, endDate: string): string[] {
  const start = parseDateKey(startDate, 'startDate');
  const end = parseDateKey(endDate, 'endDate');
  if (end.getTime() < start.getTime()) {
    throw new DomainException(ERROR_CODES.VALIDATION_ERROR, 'endDate must not be before startDate');
  }
  const keys: string[] = [];
  for (let cursor = start.getTime(); cursor <= end.getTime(); cursor += 86_400_000) {
    keys.push(dateKeyOf(new Date(cursor)));
    if (keys.length > MAX_TRIP_DAYS) {
      throw new DomainException(
        ERROR_CODES.VALIDATION_ERROR,
        `trip date range cannot exceed ${MAX_TRIP_DAYS} days`,
      );
    }
  }
  return keys;
}
