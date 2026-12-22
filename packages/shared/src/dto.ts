import type {
  CalendarType,
  ExpenseCategory,
  ExchangeRateSource,
  ImportBatchStatus,
  ImportSourceType,
  MealType,
  ReminderPreset,
  ReminderStatus,
  RouteLevel,
  TransportMode,
  TripPlaceStatus,
  TripStatus,
  TripTimeSlot,
} from './types.js';

/** A route endpoint reference. The caller resolves the city context for LOCATION level. */
export interface RouteEndpointRef {
  level: RouteLevel;
  id: string;
}

export interface RouteEndpointDto {
  level: RouteLevel;
  id: string;
  name: string;
  /** For LOCATION endpoints: its parent CITY place id. */
  cityId?: string;
  timezone?: string | null;
}

export interface TripSummaryDto {
  id: string;
  title: string;
  /** YYYY-MM-DD local calendar date. */
  startDate: string;
  /** YYYY-MM-DD local calendar date. */
  endDate: string;
  status: TripStatus;
  travelers: string[];
  budgetMinor: number | null;
  budgetCurrency: string | null;
  placeCount: number;
  transportCount: number;
  dayCount: number;
  photoCount: number;
  coverPhotoId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TripDayDto {
  id: string;
  date: string;
  cityPlaceId: string | null;
  title: string | null;
  notes: string | null;
}

export interface CreateTripDto {
  title: string;
  startDate: string;
  endDate: string;
  status?: TripStatus;
  travelers?: string[];
  budgetMinor?: number | null;
  budgetCurrency?: string | null;
}

export interface UpdateTripDto {
  title?: string;
  startDate?: string;
  endDate?: string;
  status?: TripStatus;
  travelers?: string[];
  budgetMinor?: number | null;
  budgetCurrency?: string | null;
}

export interface TripPlaceDto {
  id: string;
  tripId: string;
  parentId: string | null;
  level: RouteLevel;
  name: string;
  timezone: string | null;
  latitude: number | null;
  longitude: number | null;
  address: string | null;
  category: string | null;
  openHours: string | null;
  bookingUrl: string | null;
  status: TripPlaceStatus | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTripPlaceDto {
  parentId?: string | null;
  level: RouteLevel;
  name: string;
  timezone?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  address?: string | null;
  category?: string | null;
  openHours?: string | null;
  bookingUrl?: string | null;
  status?: TripPlaceStatus | null;
  notes?: string | null;
}

export interface UpdateTripPlaceDto {
  parentId?: string | null;
  name?: string;
  timezone?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  address?: string | null;
  category?: string | null;
  openHours?: string | null;
  bookingUrl?: string | null;
  status?: TripPlaceStatus | null;
  notes?: string | null;
}

export interface TripDto extends TripSummaryDto {
  days: TripDayDto[];
  places: TripPlaceDto[];
  transports: TransportDto[];
  activities: ActivityDto[];
  meals: MealDto[];
  notes: TripNoteDto[];
  stays: StayDto[];
  photos: PhotoDto[];
  expenses: ExpenseDto[];
}

export interface CreateTransportDto {
  mode: TransportMode;
  code?: string | null;
  origin: RouteEndpointRef;
  destination: RouteEndpointRef;
  /** ISO 8601 instants with offset, e.g. "2026-12-01T09:30:00+01:00". May be past dates. */
  plannedDepartureAt?: string | null;
  plannedArrivalAt?: string | null;
  actualDepartureAt?: string | null;
  actualArrivalAt?: string | null;
  /** IANA zones for the departure/arrival endpoints. */
  originTimezone?: string | null;
  destinationTimezone?: string | null;
  bookingPlatform?: string | null;
  confirmationCode?: string | null;
  priceMinor?: number | null;
  priceCurrency?: string | null;
  notes?: string | null;
  syncToCalendar?: boolean;
}

export interface UpdateTransportDto {
  mode?: TransportMode;
  code?: string | null;
  origin?: RouteEndpointRef;
  destination?: RouteEndpointRef;
  plannedDepartureAt?: string | null;
  plannedArrivalAt?: string | null;
  actualDepartureAt?: string | null;
  actualArrivalAt?: string | null;
  originTimezone?: string | null;
  destinationTimezone?: string | null;
  bookingPlatform?: string | null;
  confirmationCode?: string | null;
  priceMinor?: number | null;
  priceCurrency?: string | null;
  notes?: string | null;
  syncToCalendar?: boolean;
}

export interface ActivityDto {
  id: string;
  tripId: string;
  title: string;
  category: string | null;
  /** Planned local date. */
  date: string;
  timeSlot: TripTimeSlot | null;
  durationMinutes: number | null;
  locationPlaceId: string | null;
  bookingUrl: string | null;
  participants: string[];
  costMinor: number | null;
  costCurrency: string | null;
  /** Actual arrival date; null means the recall view falls back to planned. */
  actualDate: string | null;
  actualTimeSlot: TripTimeSlot | null;
  rating: number | null;
  notes: string | null;
  actualNotes: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateActivityDto {
  title: string;
  category?: string | null;
  date: string;
  timeSlot?: TripTimeSlot | null;
  durationMinutes?: number | null;
  locationPlaceId?: string | null;
  bookingUrl?: string | null;
  participants?: string[];
  costMinor?: number | null;
  costCurrency?: string | null;
  actualDate?: string | null;
  actualTimeSlot?: TripTimeSlot | null;
  rating?: number | null;
  notes?: string | null;
  actualNotes?: string | null;
  sortOrder?: number;
}

export interface UpdateActivityDto {
  title?: string;
  category?: string | null;
  date?: string;
  timeSlot?: TripTimeSlot | null;
  durationMinutes?: number | null;
  locationPlaceId?: string | null;
  bookingUrl?: string | null;
  participants?: string[];
  costMinor?: number | null;
  costCurrency?: string | null;
  actualDate?: string | null;
  actualTimeSlot?: TripTimeSlot | null;
  rating?: number | null;
  notes?: string | null;
  actualNotes?: string | null;
  sortOrder?: number;
}

export interface MealDto {
  id: string;
  tripId: string;
  restaurant: string;
  mealType: MealType;
  date: string;
  timeSlot: string | null;
  locationPlaceId: string | null;
  address: string | null;
  bookingUrl: string | null;
  dishes: string[];
  pricePerPersonMinor: number | null;
  priceCurrency: string | null;
  peopleCount: number | null;
  actualDate: string | null;
  actualTimeSlot: string | null;
  rating: number | null;
  notes: string | null;
  actualNotes: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateMealDto {
  restaurant: string;
  mealType: MealType;
  date: string;
  timeSlot?: string | null;
  locationPlaceId?: string | null;
  address?: string | null;
  bookingUrl?: string | null;
  dishes?: string[];
  pricePerPersonMinor?: number | null;
  priceCurrency?: string | null;
  peopleCount?: number | null;
  actualDate?: string | null;
  actualTimeSlot?: string | null;
  rating?: number | null;
  notes?: string | null;
  actualNotes?: string | null;
  sortOrder?: number;
}

export interface UpdateMealDto {
  restaurant?: string;
  mealType?: MealType;
  date?: string;
  timeSlot?: string | null;
  locationPlaceId?: string | null;
  address?: string | null;
  bookingUrl?: string | null;
  dishes?: string[];
  pricePerPersonMinor?: number | null;
  priceCurrency?: string | null;
  peopleCount?: number | null;
  actualDate?: string | null;
  actualTimeSlot?: string | null;
  rating?: number | null;
  notes?: string | null;
  actualNotes?: string | null;
  sortOrder?: number;
}

export interface TripNoteDto {
  id: string;
  tripId: string;
  title: string;
  body: string;
  date: string | null;
  tags: string[];
  locationPlaceId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTripNoteDto {
  title: string;
  body?: string;
  date?: string | null;
  tags?: string[];
  locationPlaceId?: string | null;
}

export interface UpdateTripNoteDto {
  title?: string;
  body?: string;
  date?: string | null;
  tags?: string[];
  locationPlaceId?: string | null;
}

export interface StayDto {
  id: string;
  tripId: string;
  name: string;
  locationPlaceId: string | null;
  address: string | null;
  checkInDate: string;
  checkOutDate: string;
  roomType: string | null;
  bookingPlatform: string | null;
  confirmationCode: string | null;
  bookingUrl: string | null;
  priceMinor: number | null;
  priceCurrency: string | null;
  cancellationPolicy: string | null;
  actualCheckInDate: string | null;
  actualCheckOutDate: string | null;
  rating: number | null;
  notes: string | null;
  actualNotes: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateStayDto {
  name: string;
  locationPlaceId?: string | null;
  address?: string | null;
  checkInDate: string;
  checkOutDate: string;
  roomType?: string | null;
  bookingPlatform?: string | null;
  confirmationCode?: string | null;
  bookingUrl?: string | null;
  priceMinor?: number | null;
  priceCurrency?: string | null;
  cancellationPolicy?: string | null;
  actualCheckInDate?: string | null;
  actualCheckOutDate?: string | null;
  rating?: number | null;
  notes?: string | null;
  actualNotes?: string | null;
  sortOrder?: number;
}

export interface UpdateStayDto {
  name?: string;
  locationPlaceId?: string | null;
  address?: string | null;
  checkInDate?: string;
  checkOutDate?: string;
  roomType?: string | null;
  bookingPlatform?: string | null;
  confirmationCode?: string | null;
  bookingUrl?: string | null;
  priceMinor?: number | null;
  priceCurrency?: string | null;
  cancellationPolicy?: string | null;
  actualCheckInDate?: string | null;
  actualCheckOutDate?: string | null;
  rating?: number | null;
  notes?: string | null;
  actualNotes?: string | null;
  sortOrder?: number;
}

export interface ExpenseDto {
  id: string;
  tripId: string;
  title: string;
  category: ExpenseCategory;
  amountMinor: number;
  currency: string;
  date: string;
  notes: string | null;
  baseCurrency: string | null;
  baseAmountMinor: number | null;
  exchangeRate: number | null;
  rateSource: ExchangeRateSource | null;
  rateAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TripExchangeRateDto {
  currency: string;
  baseCurrency: string | null;
  rate: number | null;
  source: ExchangeRateSource | null;
  updatedAt: string | null;
}

export interface TripExchangeRatesDto {
  baseCurrency: string | null;
  rates: TripExchangeRateDto[];
}

export interface SetExchangeRateDto {
  rate: number;
}

export interface CreateExpenseDto {
  title: string;
  category: ExpenseCategory;
  amountMinor: number;
  currency: string;
  date: string;
  notes?: string | null;
}

export interface UpdateExpenseDto {
  title?: string;
  category?: ExpenseCategory;
  amountMinor?: number;
  currency?: string;
  date?: string;
  notes?: string | null;
}

export interface PhotoDto {
  id: string;
  tripId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  caption: string | null;
  takenAt: string | null;
  date: string | null;
  locationPlaceId: string | null;
  isCover: boolean;
  hidden: boolean;
  uploadBatchId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UpdatePhotoDto {
  caption?: string | null;
  takenAt?: string | null;
  date?: string | null;
  locationPlaceId?: string | null;
  isCover?: boolean;
  hidden?: boolean;
}

export interface ImportPreviewCounts {
  places: number;
  transports: number;
  activities: number;
  meals: number;
  notes: number;
  stays: number;
  photos: number;
  expenses: number;
}

export interface ImportPreviewItem {
  type: 'PLACE' | 'TRANSPORT' | 'ACTIVITY' | 'MEAL' | 'NOTE' | 'STAY' | 'PHOTO' | 'EXPENSE';
  title: string;
  date: string | null;
}

export interface ImportPreviewDto {
  counts: ImportPreviewCounts;
  items: ImportPreviewItem[];
  mapping: string[];
  warnings: string[];
  sourceTextPreview: string | null;
}

export interface ImportBatchDto {
  id: string;
  tripId: string;
  sourceType: ImportSourceType;
  fileName: string;
  sizeBytes: number;
  status: ImportBatchStatus;
  preview: ImportPreviewDto;
  importedAt: string | null;
  importedCount: number;
  canUndo: boolean;
  error: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RecentPhotoDto extends PhotoDto {
  tripTitle: string;
  tripStartDate: string;
  tripEndDate: string;
}

export interface CalendarSyncStateDto {
  eventId: string;
  syncKey: string;
  syncedAt: string;
  status: 'SYNCED' | 'PENDING_DELETE';
}

export interface TransportDto {
  id: string;
  tripId: string;
  mode: TransportMode;
  code: string | null;
  origin: RouteEndpointDto;
  destination: RouteEndpointDto;
  plannedDepartureAt: string | null;
  plannedArrivalAt: string | null;
  actualDepartureAt: string | null;
  actualArrivalAt: string | null;
  originTimezone: string | null;
  destinationTimezone: string | null;
  bookingPlatform: string | null;
  confirmationCode: string | null;
  priceMinor: number | null;
  priceCurrency: string | null;
  notes: string | null;
  syncToCalendar: boolean;
  calendarSync: CalendarSyncStateDto | null;
  createdAt: string;
  updatedAt: string;
}

export interface CalendarEventDto {
  id: string;
  title: string;
  startsAt: string;
  endsAt: string;
  timezone: string;
  source: {
    module: 'travel';
    type: 'transport';
    id: string;
    tripId: string;
  };
}

export interface ApiErrorBody {
  statusCode: number;
  message: string;
  errorCode: string;
}

// ---------------------------------------------------------------------------
// Calendar module (F1+F2)
// ---------------------------------------------------------------------------

export interface CalendarDto {
  id: string;
  name: string;
  /** Hex color, e.g. "#0A84FF". */
  color: string;
  type: CalendarType;
  /** Subscription calendars are read-only layers (holidays). */
  readonly: boolean;
  /** Subscription region, e.g. "CN" / "DE-BY" / "CH-ZH"; null for custom. */
  regionCode: string | null;
  /** Exactly one calendar is the user's default. */
  isDefault: boolean;
  sortOrder: number;
  /** Hidden calendars do not show their events or reminders in any view. */
  hidden: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EventDto {
  id: string;
  calendarId: string;
  title: string;
  /** ISO 8601. All-day events are date-anchored UTC midnights:
   * startAt = first day 00:00Z, endAt = day after last day 00:00Z (exclusive). */
  startAt: string;
  endAt: string;
  allDay: boolean;
  /** IANA timezone recorded at creation; null = floating time (F4). */
  timezone: string | null;
  location: string | null;
  description: string | null;
  /** Reserved for F7 cross-module sync; null for user-created events. */
  sourceModule: string | null;
  sourceRef: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReminderDto {
  id: string;
  eventId: string;
  offsetDays: number;
  preset: ReminderPreset;
  status: ReminderStatus;
  triggerAt: string;
  sentAt: string | null;
}

/** A pending reminder enriched for the sidebar due list. */
export interface DueReminderDto extends ReminderDto {
  event: {
    id: string;
    title: string;
    startAt: string;
    allDay: boolean;
    /** null = floating time (F4); drives wall-clock display in the due list. */
    timezone: string | null;
    calendarId: string;
    calendarColor: string;
  };
}

export interface HolidayEntryDto {
  id: string;
  regionCode: string;
  /** ISO date, e.g. "2026-10-03". */
  date: string;
  /** Localized holiday name (zh -> en -> de fallback applied server-side). */
  name: string;
  /** CN only: true marks a moved workday (调休). */
  isWorkday: boolean;
}

export interface CreateCalendarDto {
  name: string;
  color: string;
  type: CalendarType;
  /** Required when type = subscription. */
  regionCode?: string | null;
}

export interface UpdateCalendarDto {
  name?: string;
  color?: string;
  hidden?: boolean;
  /** Set true to make this calendar the default. */
  isDefault?: boolean;
  sortOrder?: number;
}

export interface CreateEventDto {
  /** Client-generated UUID, submitted for idempotent create (E11). */
  id: string;
  calendarId: string;
  title: string;
  startAt: string;
  endAt: string;
  allDay?: boolean;
  /** IANA name for fixed zone; omit or null for floating time (F4). */
  timezone?: string | null;
  location?: string | null;
  description?: string | null;
}

export interface UpdateEventDto {
  calendarId?: string;
  title?: string;
  startAt?: string;
  endAt?: string;
  allDay?: boolean;
  /** IANA name for fixed zone; null switches the event to floating time (F4). */
  timezone?: string | null;
  location?: string | null;
  description?: string | null;
  /** Current updatedAt of the event being edited; mismatch -> 409 (E14). */
  updatedAt?: string;
}

export interface ReminderInput {
  offsetDays: number;
  preset: ReminderPreset;
}

/** Replaces the reminder set of an event wholesale. */
export interface ReplaceRemindersDto {
  reminders: ReminderInput[];
}
