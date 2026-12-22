/** Trip lifecycle status. Manual only; Plan/Recall is a view mode, not an identity. */
export type TripStatus = 'PLANNED' | 'ONGOING' | 'ENDED';

export const TRIP_STATUSES: readonly TripStatus[] = ['PLANNED', 'ONGOING', 'ENDED'];

/** Trip-place entry state, used by the wishlist/visited view. */
export type TripPlaceStatus = 'WISHLIST' | 'VISITED';

export const TRIP_PLACE_STATUSES: readonly TripPlaceStatus[] = ['WISHLIST', 'VISITED'];

/** Planned/actual time-of-day buckets used by Travel activities. */
export type TripTimeSlot = 'MORNING' | 'AFTERNOON' | 'EVENING' | 'NIGHT';

export const TRIP_TIME_SLOTS: readonly TripTimeSlot[] = [
  'MORNING',
  'AFTERNOON',
  'EVENING',
  'NIGHT',
];

/** Meal categories used by Travel meal entries. */
export type MealType = 'BREAKFAST' | 'LUNCH' | 'DINNER' | 'SNACK' | 'OTHER';

export const MEAL_TYPES: readonly MealType[] = [
  'BREAKFAST',
  'LUNCH',
  'DINNER',
  'SNACK',
  'OTHER',
];

/** Discriminant for the B editor's current item types. */
export type TripItemType = 'TRANSPORT' | 'ACTIVITY' | 'MEAL' | 'NOTE' | 'STAY';

export const TRIP_ITEM_TYPES: readonly TripItemType[] = [
  'TRANSPORT',
  'ACTIVITY',
  'MEAL',
  'NOTE',
  'STAY',
];

/** Hierarchy levels for travel routing. Routes may only connect same-level endpoints. */
export type RouteLevel = 'COUNTRY' | 'CITY' | 'LOCATION';

export type TransportMode =
  | 'FLIGHT'
  | 'TRAIN'
  | 'BUS'
  | 'FERRY'
  | 'SUBWAY'
  | 'CAR'
  | 'WALK'
  | 'OTHER';

export const TRANSPORT_MODES: readonly TransportMode[] = [
  'FLIGHT',
  'TRAIN',
  'BUS',
  'FERRY',
  'SUBWAY',
  'CAR',
  'WALK',
  'OTHER',
];

export const ROUTE_LEVELS: readonly RouteLevel[] = ['COUNTRY', 'CITY', 'LOCATION'];

// ---------------------------------------------------------------------------
// Calendar module (F1+F2)
// ---------------------------------------------------------------------------

/** `custom` calendars are user-owned; `subscription` calendars are read-only
 * layers such as public holidays. */
export type CalendarType = 'custom' | 'subscription';

export const CALENDAR_TYPES: readonly CalendarType[] = ['custom', 'subscription'];

/** Reminder presets. `month` is the upper bound (30 days ahead). */
export type ReminderPreset = 'month' | 'week' | 'day' | 'custom';

export const REMINDER_PRESETS: readonly ReminderPreset[] = ['month', 'week', 'day', 'custom'];

export type ReminderStatus = 'pending' | 'sent' | 'dismissed';

export const REMINDER_STATUSES: readonly ReminderStatus[] = ['pending', 'sent', 'dismissed'];

/** How many days ahead a reminder may fire at most (one month). */
export const REMINDER_OFFSET_MAX_DAYS = 30;

export const REMINDER_OFFSET_MIN_DAYS = 1;

/** Preset -> concrete day offset. */
export const REMINDER_PRESET_OFFSET_DAYS: Record<ReminderPreset, number> = {
  month: 30,
  week: 7,
  day: 1,
  custom: 1, // actual value comes from offsetDays for `custom`
};

/** Holiday regions: whole countries or country-state combinations. */
export const HOLIDAY_REGION_CODES = [
  'CN',
  ...[
    'BW', 'BY', 'BE', 'BB', 'HB', 'HH', 'HE', 'MV', 'NI', 'NW', 'RP', 'SL', 'SN', 'ST', 'SH', 'TH',
  ].map((s) => `DE-${s}`),
  ...[
    'ZH', 'BE', 'LU', 'UR', 'SZ', 'OW', 'NW', 'GL', 'ZG', 'FR', 'SO', 'BS', 'BL', 'SH', 'AR', 'AI',
    'SG', 'GR', 'AG', 'TG', 'TI', 'VD', 'VS', 'NE', 'GE', 'JU',
  ].map((c) => `CH-${c}`),
] as const;

export type HolidayRegionCode = (typeof HOLIDAY_REGION_CODES)[number];

export type ImportSourceType = 'TEXT' | 'MARKDOWN' | 'JSON' | 'PDF' | 'IMAGE' | 'CSV' | 'EXCEL';
export type ImportBatchStatus = 'PREVIEW' | 'IMPORTED' | 'FAILED' | 'UNDONE';
export type TravelExportFormat = 'JSON' | 'ITINERARY' | 'MEMORY' | 'PDF' | 'PNG';

export const EXPENSE_CATEGORIES = [
  'FOOD',
  'LODGING',
  'TRANSPORT',
  'ACTIVITY',
  'SHOPPING',
  'OTHER',
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export const EXCHANGE_RATE_SOURCES = ['SAME_CURRENCY', 'ONLINE', 'MANUAL'] as const;
export type ExchangeRateSource = (typeof EXCHANGE_RATE_SOURCES)[number];
