import type {
  ActivityDto,
  MealDto,
  StayDto,
  TransportDto,
  TripDto,
  TripItemType,
  TripNoteDto,
} from '@chpli2/shared';
import { wallClockOf } from '@chpli2/shared';
import { dateKeyInTimeZone } from './datetime';

export type TravelViewMode = 'plan' | 'recall';
export type ScheduleItem = TransportDto | ActivityDto | MealDto | TripNoteDto | StayDto;

export interface ScheduleEntry {
  key: string;
  kind: TripItemType;
  id: string;
  item: ScheduleItem;
  plannedDate: string | null;
  actualDate: string | null;
  effectiveDate: string | null;
  /** True when the recall view has no actual value and inherits the plan. */
  fallback: boolean;
  sortValue: number;
}

const TIME_SLOT_MINUTES: Record<string, number> = {
  MORNING: 9 * 60,
  AFTERNOON: 15 * 60,
  EVENING: 19 * 60,
  NIGHT: 21 * 60,
};
const MEAL_TYPE_MINUTES: Record<string, number> = {
  BREAKFAST: 8 * 60,
  LUNCH: 12 * 60,
  SNACK: 15 * 60,
  DINNER: 19 * 60,
  OTHER: 23 * 60,
};

export interface StayRange {
  start: string;
  end: string;
  fallback: boolean;
}

/** Effective stay dates for the current Plan/Recall mode. */
export function effectiveStayRange(stay: StayDto, mode: TravelViewMode): StayRange {
  const start = mode === 'recall' ? stay.actualCheckInDate ?? stay.checkInDate : stay.checkInDate;
  const end = mode === 'recall' ? stay.actualCheckOutDate ?? stay.checkOutDate : stay.checkOutDate;
  return {
    start,
    end,
    fallback: mode === 'recall' && (!stay.actualCheckInDate || !stay.actualCheckOutDate),
  };
}

/** Whether a stay covers the given effective day in the selected view mode. */
export function isStayActiveOn(stay: StayDto, date: string, mode: TravelViewMode): boolean {
  const { start, end } = effectiveStayRange(stay, mode);
  return date >= start && date < end;
}

function transportDate(
  transport: TransportDto,
  planned: boolean,
): string | null {
  if (planned) {
    if (transport.plannedDepartureAt) {
      return dateKeyInTimeZone(
        transport.plannedDepartureAt,
        transport.originTimezone ?? transport.origin.timezone,
      );
    }
    if (transport.plannedArrivalAt) {
      return dateKeyInTimeZone(
        transport.plannedArrivalAt,
        transport.destinationTimezone ?? transport.destination.timezone,
      );
    }
    return null;
  }
  if (transport.actualDepartureAt) {
    return dateKeyInTimeZone(
      transport.actualDepartureAt,
      transport.originTimezone ?? transport.origin.timezone,
    );
  }
  if (transport.actualArrivalAt) {
    return dateKeyInTimeZone(
      transport.actualArrivalAt,
      transport.destinationTimezone ?? transport.destination.timezone,
    );
  }
  return null;
}

function transportSortValue(
  transport: TransportDto,
  mode: TravelViewMode,
): number {
  const departure = mode === 'recall'
    ? transport.actualDepartureAt ?? transport.plannedDepartureAt
    : transport.plannedDepartureAt;
  if (!departure) return 24 * 60 * 1000;
  const zone = transport.originTimezone ?? transport.origin.timezone;
  try {
    const wall = wallClockOf(new Date(departure), zone ?? 'UTC');
    return (wall.hour * 60 + wall.minute) * 1000;
  } catch {
    return 24 * 60 * 1000;
  }
}

function activitySortValue(activity: ActivityDto, mode: TravelViewMode): number {
  const slot = mode === 'recall'
    ? activity.actualTimeSlot ?? activity.timeSlot
    : activity.timeSlot;
  const minutes = slot ? TIME_SLOT_MINUTES[slot] ?? 24 * 60 : 24 * 60;
  return minutes * 1000 + activity.sortOrder;
}

function mealSortValue(meal: MealDto): number {
  return (MEAL_TYPE_MINUTES[meal.mealType] ?? 23 * 60) * 1000 + meal.sortOrder;
}

/** Build the typed schedule entries once; day filtering and rendering stay in the UI. */
export function buildScheduleEntries(
  trip: TripDto,
  mode: TravelViewMode,
): ScheduleEntry[] {
  const entries: ScheduleEntry[] = [];

  for (const transport of trip.transports) {
    const plannedDate = transportDate(transport, true);
    const actualDate = transportDate(transport, false);
    const effectiveDate = mode === 'recall' ? actualDate ?? plannedDate : plannedDate;
    entries.push({
      key: `TRANSPORT:${transport.id}`,
      kind: 'TRANSPORT',
      id: transport.id,
      item: transport,
      plannedDate,
      actualDate,
      effectiveDate,
      fallback: mode === 'recall' && !actualDate,
      sortValue: transportSortValue(transport, mode),
    });
  }
  for (const activity of trip.activities) {
    const actualDate = activity.actualDate;
    const effectiveDate =
      mode === 'recall' ? actualDate ?? activity.date : activity.date;
    entries.push({
      key: `ACTIVITY:${activity.id}`,
      kind: 'ACTIVITY',
      id: activity.id,
      item: activity,
      plannedDate: activity.date,
      actualDate,
      effectiveDate,
      fallback: mode === 'recall' && !actualDate,
      sortValue: activitySortValue(activity, mode),
    });
  }
  for (const meal of trip.meals) {
    const actualDate = meal.actualDate;
    const effectiveDate = mode === 'recall' ? actualDate ?? meal.date : meal.date;
    entries.push({
      key: `MEAL:${meal.id}`,
      kind: 'MEAL',
      id: meal.id,
      item: meal,
      plannedDate: meal.date,
      actualDate,
      effectiveDate,
      fallback: mode === 'recall' && !actualDate,
      sortValue: mealSortValue(meal),
    });
  }
  for (const stay of trip.stays) {
    const actualDate = stay.actualCheckInDate;
    const effectiveDate =
      mode === 'recall' ? actualDate ?? stay.checkInDate : stay.checkInDate;
    entries.push({
      key: `STAY:${stay.id}`,
      kind: 'STAY',
      id: stay.id,
      item: stay,
      plannedDate: stay.checkInDate,
      actualDate,
      effectiveDate,
      fallback:
        mode === 'recall' && (!stay.actualCheckInDate || !stay.actualCheckOutDate),
      sortValue: 14 * 60 * 1000 + stay.sortOrder,
    });
  }
  for (const note of trip.notes) {
    entries.push({
      key: `NOTE:${note.id}`,
      kind: 'NOTE',
      id: note.id,
      item: note,
      plannedDate: note.date,
      actualDate: null,
      effectiveDate: note.date,
      fallback: false,
      sortValue: 24 * 60 * 1000 + 1_000_000,
    });
  }
  return entries.sort((left, right) => left.sortValue - right.sortValue);
}
