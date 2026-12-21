import { TRIP_STATUSES, type CreateTripDto, type TripStatus } from '@chpli2/shared';
import { api } from '../api';

interface BackupTrip {
  title: string;
  startDate: string;
  endDate: string;
  status: TripStatus;
  travelers: string[];
  budgetMinor: number | null;
  budgetCurrency: string | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function readFileText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('READ_FAILED'));
    reader.readAsText(file);
  });
}

/** Reads the trip metadata needed to create a target before importing a JSON backup. */
export async function readBackupTrip(file: File): Promise<CreateTripDto> {
  if (!file.name.toLowerCase().endsWith('.json')) throw new Error('INVALID_BACKUP');
  const raw: unknown = JSON.parse(await readFileText(file));
  if (!isRecord(raw) || raw.format !== 'chpli2-travel-backup' || raw.version !== 1) {
    throw new Error('INVALID_BACKUP');
  }
  if (!isRecord(raw.trip)) throw new Error('INVALID_BACKUP');
  const trip = raw.trip;
  if (typeof trip.title !== 'string' || typeof trip.startDate !== 'string' || typeof trip.endDate !== 'string') {
    throw new Error('INVALID_BACKUP');
  }
  const status = TRIP_STATUSES.includes(trip.status as TripStatus)
    ? (trip.status as TripStatus)
    : 'PLANNED';
  const travelers = Array.isArray(trip.travelers)
    ? trip.travelers.filter((item): item is string => typeof item === 'string')
    : [];
  const budgetMinor = typeof trip.budgetMinor === 'number' ? trip.budgetMinor : null;
  const budgetCurrency = typeof trip.budgetCurrency === 'string' ? trip.budgetCurrency : null;
  const backup: BackupTrip = {
    title: trip.title,
    startDate: trip.startDate,
    endDate: trip.endDate,
    status,
    travelers,
    budgetMinor,
    budgetCurrency,
  };
  return backup;
}

/** Creates a target trip from backup metadata, then runs the normal import flow. */
export async function importBackupAsNewTrip(file: File): Promise<string> {
  const body = await readBackupTrip(file);
  const trip = await api.createTrip(body);
  try {
    const batch = await api.createImport(trip.id, file);
    await api.confirmImport(batch.id);
    return trip.id;
  } catch (error) {
    await api.deleteTrip(trip.id).catch(() => undefined);
    throw error;
  }
}
