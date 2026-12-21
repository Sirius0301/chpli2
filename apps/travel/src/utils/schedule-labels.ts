import type { TFunction } from 'i18next';
import type { ActivityDto, MealDto, TransportDto, TripNoteDto } from '@chpli2/shared';
import type { ScheduleEntry } from './schedule';
import { formatTimeInZone } from './datetime';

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
  return (entry.item as TripNoteDto).body;
}

export function scheduleRating(entry: ScheduleEntry): number | null {
  if (entry.kind !== 'ACTIVITY' && entry.kind !== 'MEAL') return null;
  return (entry.item as ActivityDto | MealDto).rating;
}
