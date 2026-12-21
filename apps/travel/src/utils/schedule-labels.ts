import type { TFunction } from 'i18next';
import type { ActivityDto, MealDto, StayDto, TransportDto, TripNoteDto } from '@chpli2/shared';
import type { ScheduleEntry } from './schedule';
import { formatDateKey, formatTimeInZone } from './datetime';
import type { TravelViewMode } from './schedule';

export function scheduleTitle(entry: ScheduleEntry): string {
  if (entry.kind === 'TRANSPORT') {
    const transport = entry.item as TransportDto;
    return `${transport.origin.name} → ${transport.destination.name}`;
  }
  if (entry.kind === 'ACTIVITY') {
    return (entry.item as ActivityDto).title;
  }
  if (entry.kind === 'MEAL') {
    return (entry.item as MealDto).restaurant;
  }
  if (entry.kind === 'STAY') {
    return (entry.item as StayDto).name;
  }
  return (entry.item as TripNoteDto).title;
}

export function scheduleTypeLabel(entry: ScheduleEntry, t: TFunction): string {
  return t(`travel.item.type.${entry.kind}`);
}

export function scheduleSubtitle(entry: ScheduleEntry, t: TFunction): string {
  if (entry.kind === 'TRANSPORT') {
    const transport = entry.item as TransportDto;
    return [t(`transport.mode.${transport.mode}`), transport.code].filter(Boolean).join(' ');
  }
  if (entry.kind === 'ACTIVITY') {
    return (entry.item as ActivityDto).category ?? '';
  }
  if (entry.kind === 'MEAL') {
    const meal = entry.item as MealDto;
    return t(`travel.mealType.${meal.mealType}`);
  }
  if (entry.kind === 'STAY') {
    return (entry.item as StayDto).roomType ?? '';
  }
  return (entry.item as TripNoteDto).tags.join(' · ');
}

function pair(
  departure: string | null,
  arrival: string | null,
  departureZone: string | null | undefined,
  arrivalZone: string | null | undefined,
  language: string,
): string | null {
  if (!departure && !arrival) return null;
  const start = departure ? formatTimeInZone(departure, language, departureZone) : '—';
  const end = arrival ? formatTimeInZone(arrival, language, arrivalZone) : '—';
  return `${start} → ${end}`;
}

export function schedulePlannedTime(entry: ScheduleEntry, t: TFunction, language: string): string | null {
  if (entry.kind === 'TRANSPORT') {
    const transport = entry.item as TransportDto;
    return pair(
      transport.plannedDepartureAt,
      transport.plannedArrivalAt,
      transport.originTimezone ?? transport.origin.timezone,
      transport.destinationTimezone ?? transport.destination.timezone,
      language,
    );
  }
  if (entry.kind === 'ACTIVITY') {
    const activity = entry.item as ActivityDto;
    return activity.timeSlot ? t(`travel.timeSlot.${activity.timeSlot}`) : null;
  }
  if (entry.kind === 'MEAL') {
    const meal = entry.item as MealDto;
    return [t(`travel.mealType.${meal.mealType}`), meal.timeSlot].filter(Boolean).join(' · ');
  }
  if (entry.kind === 'STAY') {
    const stay = entry.item as StayDto;
    return `${formatDateKey(stay.checkInDate, language)} → ${formatDateKey(stay.checkOutDate, language)}`;
  }
  return null;
}

export function scheduleActualTime(entry: ScheduleEntry, t: TFunction, language: string): string | null {
  if (entry.kind === 'TRANSPORT') {
    const transport = entry.item as TransportDto;
    return pair(
      transport.actualDepartureAt,
      transport.actualArrivalAt,
      transport.originTimezone ?? transport.origin.timezone,
      transport.destinationTimezone ?? transport.destination.timezone,
      language,
    );
  }
  if (entry.kind === 'ACTIVITY') {
    const activity = entry.item as ActivityDto;
    return activity.actualTimeSlot ? t(`travel.timeSlot.${activity.actualTimeSlot}`) : null;
  }
  if (entry.kind === 'MEAL') {
    return (entry.item as MealDto).actualTimeSlot;
  }
  if (entry.kind === 'STAY') {
    const stay = entry.item as StayDto;
    if (!stay.actualCheckInDate && !stay.actualCheckOutDate) return null;
    const start = stay.actualCheckInDate ?? stay.checkInDate;
    const end = stay.actualCheckOutDate ?? stay.checkOutDate;
    return `${formatDateKey(start, language)} → ${formatDateKey(end, language)}`;
  }
  return null;
}

export function scheduleLocationId(entry: ScheduleEntry): string | null {
  if (entry.kind === 'ACTIVITY') {
    return (entry.item as ActivityDto).locationPlaceId;
  }
  if (entry.kind === 'MEAL') {
    return (entry.item as MealDto).locationPlaceId;
  }
  if (entry.kind === 'NOTE') {
    return (entry.item as TripNoteDto).locationPlaceId;
  }
  if (entry.kind === 'STAY') {
    return (entry.item as StayDto).locationPlaceId;
  }
  return null;
}

export function scheduleNotes(entry: ScheduleEntry): string | null {
  if (entry.kind === 'TRANSPORT') return (entry.item as TransportDto).notes;
  if (entry.kind === 'ACTIVITY') {
    return (entry.item as ActivityDto).actualNotes
      ?? (entry.item as ActivityDto).notes;
  }
  if (entry.kind === 'MEAL') {
    return (entry.item as MealDto).actualNotes
      ?? (entry.item as MealDto).notes;
  }
  if (entry.kind === 'STAY') {
    return (entry.item as StayDto).actualNotes ?? (entry.item as StayDto).notes;
  }
  return (entry.item as TripNoteDto).body;
}

export function scheduleRating(entry: ScheduleEntry): number | null {
  if (entry.kind !== 'ACTIVITY' && entry.kind !== 'MEAL' && entry.kind !== 'STAY') return null;
  return (entry.item as ActivityDto | MealDto | StayDto).rating;
}


/** Compact timeline time label for the display schedule. */
export function scheduleTimeLabel(
  entry: ScheduleEntry,
  mode: TravelViewMode,
  language: string,
  t: TFunction,
): string {
  if (entry.kind === 'TRANSPORT') {
    const transport = entry.item as TransportDto;
    const departure =
      mode === 'recall'
        ? transport.actualDepartureAt ?? transport.plannedDepartureAt
        : transport.plannedDepartureAt;
    if (departure) {
      return formatTimeInZone(
        departure,
        language,
        transport.originTimezone ?? transport.origin.timezone,
      );
    }
    const arrival =
      mode === 'recall'
        ? transport.actualArrivalAt ?? transport.plannedArrivalAt
        : transport.plannedArrivalAt;
    if (arrival) {
      return formatTimeInZone(
        arrival,
        language,
        transport.destinationTimezone ?? transport.destination.timezone,
      );
    }
    return '';
  }
  if (entry.kind === 'ACTIVITY') {
    const activity = entry.item as ActivityDto;
    const slot = mode === 'recall' ? activity.actualTimeSlot ?? activity.timeSlot : activity.timeSlot;
    return slot ? t(`travel.timeSlot.${slot}`) : '';
  }
  if (entry.kind === 'MEAL') {
    const meal = entry.item as MealDto;
    const slot = mode === 'recall' ? meal.actualTimeSlot ?? meal.timeSlot : meal.timeSlot;
    return slot ?? t(`travel.mealType.${meal.mealType}`);
  }
  if (entry.kind === 'STAY') return t('travel.schedule.checkIn');
  return t('travel.item.type.NOTE');
}
