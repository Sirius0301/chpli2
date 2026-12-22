import { vi } from 'vitest';
import type {
  ActivityDto,
  ExpenseDto,
  ImportBatchDto,
  MealDto,
  PhotoDto,
  RecentPhotoDto,
  StayDto,
  TransportDto,
  TripDto,
  TripNoteDto,
  TripPlaceDto,
} from '@chpli2/shared';

const created = '2026-12-01T00:00:00.000Z';

export const places: TripPlaceDto[] = [
  {
    id: 'country1',
    tripId: 't1',
    parentId: null,
    level: 'COUNTRY',
    name: 'Germany',
    timezone: 'Europe/Berlin',
    latitude: 51.1,
    longitude: 10.4,
    address: null,
    category: null,
    openHours: null,
    bookingUrl: null,
    status: null,
    notes: null,
    createdAt: created,
    updatedAt: created,
  },
  {
    id: 'city1',
    tripId: 't1',
    parentId: 'country1',
    level: 'CITY',
    name: 'Berlin',
    timezone: 'Europe/Berlin',
    latitude: 52.52,
    longitude: 13.4,
    address: null,
    category: null,
    openHours: null,
    bookingUrl: null,
    status: null,
    notes: null,
    createdAt: created,
    updatedAt: created,
  },
  {
    id: 'city2',
    tripId: 't1',
    parentId: 'country1',
    level: 'CITY',
    name: 'Munich',
    timezone: 'Europe/Berlin',
    latitude: 48.14,
    longitude: 11.58,
    address: null,
    category: null,
    openHours: null,
    bookingUrl: null,
    status: null,
    notes: null,
    createdAt: created,
    updatedAt: created,
  },
  {
    id: 'loc1',
    tripId: 't1',
    parentId: 'city1',
    level: 'LOCATION',
    name: 'Hauptbahnhof',
    timezone: 'Europe/Berlin',
    latitude: null,
    longitude: null,
    address: null,
    category: null,
    openHours: null,
    bookingUrl: null,
    status: null,
    notes: null,
    createdAt: created,
    updatedAt: created,
  },
];

export function makeTransport(overrides: Partial<TransportDto> = {}): TransportDto {
  return {
    id: 'tr1',
    tripId: 't1',
    mode: 'TRAIN',
    code: 'ICE 103',
    origin: {
      level: 'CITY',
      id: 'city1',
      name: 'Berlin',
      timezone: 'Europe/Berlin',
    },
    destination: {
      level: 'CITY',
      id: 'city2',
      name: 'Munich',
      timezone: 'Europe/Berlin',
    },
    plannedDepartureAt: '2099-06-01T08:30:00.000Z',
    plannedArrivalAt: '2099-06-01T10:45:00.000Z',
    actualDepartureAt: null,
    actualArrivalAt: null,
    originTimezone: 'Europe/Berlin',
    destinationTimezone: 'Europe/Berlin',
    bookingPlatform: null,
    confirmationCode: null,
    priceMinor: null,
    priceCurrency: null,
    notes: null,
    syncToCalendar: true,
    calendarSync: null,
    createdAt: created,
    updatedAt: created,
    ...overrides,
  };
}

export function makePhoto(overrides: Partial<PhotoDto> = {}): PhotoDto {
  return {
    id: 'photo1',
    tripId: 't1',
    fileName: 'alps.png',
    mimeType: 'image/png',
    sizeBytes: 1024,
    caption: 'Alpine lake',
    takenAt: null,
    date: '2099-06-02',
    locationPlaceId: 'loc1',
    isCover: true,
    hidden: false,
    uploadBatchId: 'batch1',
    createdAt: created,
    updatedAt: created,
    ...overrides,
  };
}

export function makeStay(overrides: Partial<StayDto> = {}): StayDto {
  return {
    id: 'stay1',
    tripId: 't1',
    name: 'Hotel Central',
    locationPlaceId: 'loc1',
    address: 'Berlin',
    checkInDate: '2099-06-01',
    checkOutDate: '2099-06-03',
    roomType: 'Double room',
    bookingPlatform: 'Booking',
    confirmationCode: 'ABC123',
    bookingUrl: null,
    priceMinor: 32000,
    priceCurrency: 'EUR',
    cancellationPolicy: 'Free cancellation',
    actualCheckInDate: null,
    actualCheckOutDate: null,
    rating: null,
    notes: 'Late check-in',
    actualNotes: null,
    sortOrder: 0,
    createdAt: created,
    updatedAt: created,
    ...overrides,
  };
}

export function makeActivity(overrides: Partial<ActivityDto> = {}): ActivityDto {
  return {
    id: 'act1',
    tripId: 't1',
    title: 'Jodlerfest Basel',
    category: 'Festival',
    date: '2099-06-02',
    timeSlot: 'AFTERNOON',
    durationMinutes: 180,
    locationPlaceId: 'loc1',
    bookingUrl: 'jodlerfestbasel.ch',
    participants: ['CiCi', 'Shimin'],
    costMinor: null,
    costCurrency: null,
    actualDate: null,
    actualTimeSlot: null,
    rating: null,
    notes: 'Meet Daniel and Karin.',
    actualNotes: null,
    sortOrder: 0,
    createdAt: created,
    updatedAt: created,
    ...overrides,
  };
}

export function makeMeal(overrides: Partial<MealDto> = {}): MealDto {
  return {
    id: 'meal1',
    tripId: 't1',
    restaurant: 'Römer Pils Brunnen',
    mealType: 'DINNER',
    date: '2099-06-02',
    timeSlot: '19:30',
    locationPlaceId: 'loc1',
    address: 'Römerberg, Frankfurt',
    bookingUrl: 'roemerpilsbrunnen.de',
    dishes: ['Pork', 'Sausage'],
    pricePerPersonMinor: 2800,
    priceCurrency: 'EUR',
    peopleCount: 4,
    actualDate: null,
    actualTimeSlot: null,
    rating: null,
    notes: 'First German dinner.',
    actualNotes: null,
    sortOrder: 1,
    createdAt: created,
    updatedAt: created,
    ...overrides,
  };
}

export function makeTripNote(overrides: Partial<TripNoteDto> = {}): TripNoteDto {
  return {
    id: 'note1',
    tripId: 't1',
    title: 'Day 2 · Basel',
    body: '10:00 breakfast, 13:00 Jodlerfest, 19:00 dinner.',
    date: '2099-06-02',
    tags: ['trip', 'food'],
    locationPlaceId: 'loc1',
    createdAt: created,
    updatedAt: created,
    ...overrides,
  };
}

export function makeTrip(overrides: Partial<TripDto> = {}): TripDto {
  return {
    id: 't1',
    title: '2026 欧洲之旅',
    startDate: '2099-06-01',
    endDate: '2099-06-03',
    status: 'PLANNED',
    travelers: ['CiCi', 'Shimin'],
    budgetMinor: null,
    budgetCurrency: null,
    placeCount: places.length,
    transportCount: 1,
    dayCount: 3,
    photoCount: 1,
    coverPhotoId: null,
    createdAt: created,
    updatedAt: created,
    days: [
      { id: 'd1', date: '2099-06-01', cityPlaceId: null, title: null, notes: null },
      { id: 'd2', date: '2099-06-02', cityPlaceId: null, title: null, notes: null },
      { id: 'd3', date: '2099-06-03', cityPlaceId: null, title: null, notes: null },
    ],
    places,
    transports: [makeTransport()],
    activities: [makeActivity()],
    meals: [makeMeal()],
    notes: [makeTripNote()],
    stays: [makeStay()],
    photos: [makePhoto()],
    expenses: [makeExpense()],
    ...overrides,
  };
}

export function makeExpense(overrides: Partial<ExpenseDto> = {}): ExpenseDto {
  return {
    id: 'expense1',
    tripId: 't1',
    title: 'Lunch',
    category: 'FOOD',
    amountMinor: 1250,
    currency: 'EUR',
    date: '2099-06-02',
    notes: null,
    baseCurrency: null,
    baseAmountMinor: null,
    exchangeRate: null,
    rateSource: null,
    rateAt: null,
    createdAt: created,
    updatedAt: created,
    ...overrides,
  };
}

export function makeImportBatch(overrides: Partial<ImportBatchDto> = {}): ImportBatchDto {
  return {
    id: 'import1',
    tripId: 't1',
    sourceType: 'MARKDOWN',
    fileName: 'notes.md',
    sizeBytes: 42,
    status: 'PREVIEW',
    preview: {
      counts: {
        places: 0,
        transports: 0,
        activities: 0,
        meals: 0,
        notes: 1,
        stays: 0,
        photos: 0,
        expenses: 0,
      },
      items: [{ type: 'NOTE', title: 'Day 1 · Museum', date: '2099-06-01' }],
      mapping: ['text_day_sections_to_notes'],
      warnings: [],
      sourceTextPreview: 'Day 1: Museum\nMuseum visit',
    },
    importedAt: null,
    importedCount: 0,
    canUndo: false,
    error: null,
    createdAt: created,
    updatedAt: created,
    ...overrides,
  };
}

export function makeRecentPhoto(
  overrides: Partial<RecentPhotoDto> = {},
): RecentPhotoDto {
  return {
    ...makePhoto(),
    tripTitle: '2026 欧洲之旅',
    tripStartDate: '2099-06-01',
    tripEndDate: '2099-06-03',
    ...overrides,
  };
}

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export function stubFetch(
  handler: (url: string, init?: RequestInit) => Response | Promise<Response>,
) {
  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) =>
    Promise.resolve(handler(String(input), init)),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}
