import type { TFunction } from 'i18next';
import type { TripTimeSlot } from '@chpli2/shared';
import { api } from '../api';
import { addDaysToDateKey } from './datetime';

export type TripTemplateId = 'CITY_BREAK' | 'BEACH' | 'BUSINESS';

interface TemplateActivity {
  offset: number;
  titleKey: string;
  categoryKey: string;
  timeSlot: TripTimeSlot;
}

interface TemplateNote {
  offset: number;
  titleKey: string;
  bodyKey: string;
}

export interface TripTemplate {
  id: TripTemplateId;
  titleKey: string;
  dayCount: number;
  activities: TemplateActivity[];
  note: TemplateNote;
}

export const TRIP_TEMPLATES: readonly TripTemplate[] = [
  {
    id: 'CITY_BREAK',
    titleKey: 'travel.template.city.title',
    dayCount: 3,
    activities: [
      {
        offset: 0,
        titleKey: 'travel.template.city.walk',
        categoryKey: 'travel.template.category.sightseeing',
        timeSlot: 'AFTERNOON',
      },
      {
        offset: 1,
        titleKey: 'travel.template.city.museum',
        categoryKey: 'travel.template.category.culture',
        timeSlot: 'MORNING',
      },
      {
        offset: 2,
        titleKey: 'travel.template.city.market',
        categoryKey: 'travel.template.category.food',
        timeSlot: 'MORNING',
      },
    ],
    note: {
      offset: 0,
      titleKey: 'travel.template.city.noteTitle',
      bodyKey: 'travel.template.city.noteBody',
    },
  },
  {
    id: 'BEACH',
    titleKey: 'travel.template.beach.title',
    dayCount: 5,
    activities: [
      {
        offset: 0,
        titleKey: 'travel.template.beach.walk',
        categoryKey: 'travel.template.category.relax',
        timeSlot: 'AFTERNOON',
      },
      {
        offset: 2,
        titleKey: 'travel.template.beach.boat',
        categoryKey: 'travel.template.category.sightseeing',
        timeSlot: 'AFTERNOON',
      },
      {
        offset: 4,
        titleKey: 'travel.template.beach.snorkel',
        categoryKey: 'travel.template.category.adventure',
        timeSlot: 'MORNING',
      },
    ],
    note: {
      offset: 0,
      titleKey: 'travel.template.beach.noteTitle',
      bodyKey: 'travel.template.beach.noteBody',
    },
  },
  {
    id: 'BUSINESS',
    titleKey: 'travel.template.business.title',
    dayCount: 2,
    activities: [
      {
        offset: 0,
        titleKey: 'travel.template.business.client',
        categoryKey: 'travel.template.category.work',
        timeSlot: 'AFTERNOON',
      },
      {
        offset: 1,
        titleKey: 'travel.template.business.followup',
        categoryKey: 'travel.template.category.work',
        timeSlot: 'MORNING',
      },
    ],
    note: {
      offset: 0,
      titleKey: 'travel.template.business.noteTitle',
      bodyKey: 'travel.template.business.noteBody',
    },
  },
];

export function findTripTemplate(id: string): TripTemplate | null {
  return TRIP_TEMPLATES.find((template) => template.id === id) ?? null;
}

/** Creates the editable activity/note skeleton after the base trip exists. */
export async function applyTripTemplate(
  tripId: string,
  startDate: string,
  template: TripTemplate,
  t: TFunction,
): Promise<void> {
  for (const [index, activity] of template.activities.entries()) {
    await api.createActivity(tripId, {
      title: t(activity.titleKey),
      category: t(activity.categoryKey),
      date: addDaysToDateKey(startDate, activity.offset),
      timeSlot: activity.timeSlot,
      sortOrder: index,
    });
  }
  await api.createTripNote(tripId, {
    title: t(template.note.titleKey),
    body: t(template.note.bodyKey),
    date: addDaysToDateKey(startDate, template.note.offset),
  });
}
