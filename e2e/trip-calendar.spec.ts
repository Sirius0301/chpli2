import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { authedApi, signIn } from './auth';

/**
 * Travel v2 vertical slice:
 *  1. UI: create trip -> add country/city places -> add transport -> sync event
 *     -> edit time idempotently -> reload -> guarded delete.
 *  2. Route rules: same endpoint is blocked in the UI; cross-level is rejected
 *     by the API with stable error codes.
 *  3. Ended trips default to no calendar sync.
 *  4. i18n: navigation labels switch between zh-CN / English / Deutsch.
 */

let authToken = '';
const http = (page: Page) => authedApi(page, authToken);

const pad = (value: number) => String(value).padStart(2, '0');

function futureDateKey(daysAhead: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function utcInputIso(dateKey: string, time: string): string {
  return new Date(`${dateKey}T${time}:00.000Z`).toISOString();
}

interface CalendarEventDto {
  title: string;
  startsAt: string;
  source: { id: string; tripId: string };
}

async function listTravelEvents(request: APIRequestContext): Promise<CalendarEventDto[]> {
  const response = await request.get('/api/calendar/travel-events');
  expect(response.ok()).toBeTruthy();
  return (await response.json()) as CalendarEventDto[];
}

async function waitForTravelEvents(
  request: APIRequestContext,
  title: string,
  count: number,
  startsAt?: string,
): Promise<CalendarEventDto[]> {
  let matched: CalendarEventDto[] = [];
  await expect
    .poll(
      async () => {
        matched = (await listTravelEvents(request)).filter(
          (event) => event.title === title && (!startsAt || event.startsAt === startsAt),
        );
        return matched.length;
      },
      { intervals: [100, 250, 500], timeout: 15_000 },
    )
    .toBe(count);
  return matched;
}

async function openTravel(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByTestId('host-nav').getByRole('button', { name: 'Travel', exact: true }).click();
}

async function createTripViaUi(page: Page, title: string): Promise<void> {
  await openTravel(page);
  await page.getByRole('button', { name: 'New trip', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'New trip' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('textbox', { name: /Title/ }).fill(title);
  await dialog.getByRole('button', { name: 'Create trip' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
}

async function openTripFromHome(page: Page, title: string): Promise<void> {
  await openTravel(page);
  await page.getByRole('button', { name: `Open ${title}` }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'Routes' })).toBeVisible();
}

async function openRoutesTab(page: Page): Promise<void> {
  await page.getByRole('tab', { name: 'Routes' }).click();
}

async function addPlaceViaUi(
  page: Page,
  input: { level: 'COUNTRY' | 'CITY' | 'LOCATION'; name: string; parent?: string; timezone?: string },
): Promise<void> {
  await openRoutesTab(page);
  await page.getByRole('button', { name: 'Add place', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Add place' });
  await expect(dialog).toBeVisible();
  if (input.level !== 'COUNTRY') {
    await dialog.getByRole('combobox', { name: 'Level' }).selectOption(input.level);
  }
  if (input.parent) {
    await dialog.getByRole('combobox', { name: 'Parent place' }).selectOption({ label: input.parent });
  }
  await dialog.getByRole('textbox', { name: /Name/ }).fill(input.name);
  if (input.timezone) {
    await dialog.getByRole('textbox', { name: 'Timezone' }).fill(input.timezone);
  }
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('dialog', { name: 'Add place' })).toHaveCount(0);
  await expect(page.getByText(input.name, { exact: true })).toBeVisible();
}

async function addTransportViaUi(
  page: Page,
  input: {
    origin: string;
    destination: string;
    dateKey: string;
    departure: string;
    arrival: string;
  },
): Promise<void> {
  await openRoutesTab(page);
  await page.getByRole('button', { name: 'Add transport', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Add transport segment' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('combobox', { name: 'Origin' }).selectOption({ label: input.origin });
  await dialog
    .getByRole('combobox', { name: 'Destination' })
    .selectOption({ label: input.destination });
  await dialog.getByLabel('Planned departure').fill(`${input.dateKey}T${input.departure}`);
  await dialog.getByLabel('Planned arrival').fill(`${input.dateKey}T${input.arrival}`);
  await dialog.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Add transport segment' })).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: `Edit ${input.origin} → ${input.destination}` }),
  ).toBeVisible();
}

async function apiCreateTrip(
  request: APIRequestContext,
  title: string,
  status = 'PLANNED',
): Promise<{ id: string }> {
  const response = await request.post('/api/travel/trips', {
    data: {
      title,
      startDate: futureDateKey(5),
      endDate: futureDateKey(10),
      status,
    },
  });
  expect(response.status()).toBe(201);
  return (await response.json()) as { id: string };
}

async function apiAddPlace(
  request: APIRequestContext,
  tripId: string,
  body: Record<string, unknown>,
): Promise<{ id: string; name: string }> {
  const response = await request.post(`/api/travel/trips/${tripId}/places`, { data: body });
  expect(response.status()).toBe(201);
  return (await response.json()) as { id: string; name: string };
}

test.beforeEach(async ({ page }) => {
  authToken = await signIn(page, `e2e-trip-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  await page.addInitScript(() => localStorage.setItem('chpli2-language', 'en'));
});

test('UI flow: synced transport, idempotent edit, reload and guarded delete', async ({ page }) => {
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const tripTitle = `E2E-Trip-${stamp}`;
  const origin = `Berlin-${stamp}`;
  const destination = `Munich-${stamp}`;
  const country = `Germany-${stamp}`;
  const dateKey = futureDateKey(1);
  const updatedDateKey = futureDateKey(2);
  const eventTitle = `TRAIN: ${origin} -> ${destination}`;

  await createTripViaUi(page, tripTitle);
  await addPlaceViaUi(page, { level: 'COUNTRY', name: country, timezone: 'UTC' });
  await addPlaceViaUi(page, {
    level: 'CITY',
    name: origin,
    parent: country,
    timezone: 'UTC',
  });
  await addPlaceViaUi(page, {
    level: 'CITY',
    name: destination,
    parent: country,
    timezone: 'UTC',
  });

  await openRoutesTab(page);
  await page.getByRole('button', { name: 'Add transport', exact: true }).click();
  const addDialog = page.getByRole('dialog', { name: 'Add transport segment' });
  await expect(addDialog.getByRole('checkbox', { name: 'Sync to calendar' })).toBeChecked();
  await addDialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(addDialog).toHaveCount(0);

  await addTransportViaUi(page, {
    origin,
    destination,
    dateKey,
    departure: '10:00',
    arrival: '12:00',
  });
  const initialStart = utcInputIso(dateKey, '10:00');
  const initialEvents = await waitForTravelEvents(
    http(page),
    eventTitle,
    1,
    initialStart,
  );
  expect(initialEvents[0]?.source.tripId).toBeTruthy();

  await page.getByRole('button', { name: `Edit ${origin} → ${destination}` }).click();
  const editDialog = page.getByRole('dialog', { name: 'Edit transport segment' });
  await editDialog.getByLabel('Planned departure').fill(`${updatedDateKey}T11:00`);
  await editDialog.getByLabel('Planned arrival').fill(`${updatedDateKey}T13:00`);
  await editDialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(editDialog).toHaveCount(0);

  const updatedStart = utcInputIso(updatedDateKey, '11:00');
  await waitForTravelEvents(http(page), eventTitle, 1, updatedStart);
  expect((await waitForTravelEvents(http(page), eventTitle, 1)).length).toBe(1);

  await page.reload();
  await openTripFromHome(page, tripTitle);
  await openRoutesTab(page);
  await expect(
    page.getByRole('button', { name: `Edit ${origin} → ${destination}` }),
  ).toBeVisible();
  await waitForTravelEvents(http(page), eventTitle, 1, updatedStart);

  await page.getByRole('button', { name: `Delete ${origin} → ${destination}` }).click();
  const deleteDialog = page.getByRole('dialog', { name: 'Delete transport segment' });
  await expect(deleteDialog).toBeVisible();
  await deleteDialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(deleteDialog).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: `Edit ${origin} → ${destination}` }),
  ).toBeVisible();

  await page.getByRole('button', { name: `Delete ${origin} → ${destination}` }).click();
  await page
    .getByRole('dialog', { name: 'Delete transport segment' })
    .getByRole('button', { name: 'Delete' })
    .click();
  await expect(page.getByText('No transport segments yet. Add the first route.')).toBeVisible();
  await waitForTravelEvents(http(page), eventTitle, 0);
});

test('route rules: UI blocks same endpoint; API rejects cross-level and cross-city', async ({
  page,
}) => {
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const trip = await apiCreateTrip(http(page), `E2E-Validate-${stamp}`);
  const country = await apiAddPlace(http(page), trip.id, {
    level: 'COUNTRY',
    name: `Country-${stamp}`,
    timezone: 'UTC',
  });
  const cityA = await apiAddPlace(http(page), trip.id, {
    level: 'CITY',
    parentId: country.id,
    name: `CityA-${stamp}`,
    timezone: 'UTC',
  });
  const cityB = await apiAddPlace(http(page), trip.id, {
    level: 'CITY',
    parentId: country.id,
    name: `CityB-${stamp}`,
    timezone: 'UTC',
  });
  await apiAddPlace(http(page), trip.id, {
    level: 'LOCATION',
    parentId: cityA.id,
    name: `PlaceA-${stamp}`,
  });
  await apiAddPlace(http(page), trip.id, {
    level: 'LOCATION',
    parentId: cityB.id,
    name: `PlaceB-${stamp}`,
  });

  await openTripFromHome(page, `E2E-Validate-${stamp}`);
  await openRoutesTab(page);
  await page.getByRole('button', { name: 'Add transport', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Add transport segment' });
  await dialog.getByRole('combobox', { name: 'Origin' }).selectOption({ label: `CityA-${stamp}` });
  await dialog
    .getByRole('combobox', { name: 'Destination' })
    .selectOption({ label: `CityA-${stamp}` });
  await expect(dialog.getByText('Origin and destination must be different')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Add', exact: true })).toBeDisabled();
  await dialog.getByRole('button', { name: 'Cancel' }).click();

  const crossLevel = await http(page).post(`/api/travel/trips/${trip.id}/transports`, {
    data: {
      mode: 'FLIGHT',
      origin: { level: 'COUNTRY', id: country.id },
      destination: { level: 'CITY', id: cityA.id },
      plannedDepartureAt: utcInputIso(futureDateKey(6), '09:00'),
      plannedArrivalAt: utcInputIso(futureDateKey(6), '12:00'),
    },
  });
  expect(crossLevel.status()).toBe(400);
  expect((await crossLevel.json()).errorCode).toBe('ROUTE_LEVEL_MISMATCH');

  const crossCity = await http(page).post(`/api/travel/trips/${trip.id}/transports`, {
    data: {
      mode: 'CAR',
      origin: { level: 'LOCATION', id: (await apiAddPlace(http(page), trip.id, {
        level: 'LOCATION',
        parentId: cityA.id,
        name: `NearA-${stamp}`,
      })).id },
      destination: { level: 'LOCATION', id: (await apiAddPlace(http(page), trip.id, {
        level: 'LOCATION',
        parentId: cityB.id,
        name: `NearB-${stamp}`,
      })).id },
    },
  });
  expect(crossCity.status()).toBe(400);
  expect((await crossCity.json()).errorCode).toBe('ROUTE_CITY_MISMATCH');
});

test('ended trips default the calendar sync toggle off and create no event', async ({ page }) => {
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const tripTitle = `E2E-Ended-${stamp}`;
  const trip = await apiCreateTrip(http(page), tripTitle, 'ENDED');
  const country = await apiAddPlace(http(page), trip.id, {
    level: 'COUNTRY',
    name: `Country-${stamp}`,
    timezone: 'UTC',
  });
  const origin = await apiAddPlace(http(page), trip.id, {
    level: 'CITY',
    parentId: country.id,
    name: `Origin-${stamp}`,
    timezone: 'UTC',
  });
  const destination = await apiAddPlace(http(page), trip.id, {
    level: 'CITY',
    parentId: country.id,
    name: `Destination-${stamp}`,
    timezone: 'UTC',
  });
  const eventTitle = `TRAIN: ${origin.name} -> ${destination.name}`;

  await openTripFromHome(page, tripTitle);
  await openRoutesTab(page);
  await page.getByRole('button', { name: 'Add transport', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Add transport segment' });
  await expect(dialog.getByRole('checkbox', { name: 'Sync to calendar' })).not.toBeChecked();
  await dialog.getByRole('combobox', { name: 'Origin' }).selectOption({ label: origin.name });
  await dialog.getByRole('combobox', { name: 'Destination' }).selectOption({ label: destination.name });
  await dialog.getByLabel('Planned departure').fill(`${futureDateKey(6)}T10:00`);
  await dialog.getByLabel('Planned arrival').fill(`${futureDateKey(6)}T12:00`);
  await dialog.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Add transport segment' })).toHaveCount(0);
  await page.waitForTimeout(1_000);
  expect(await waitForTravelEvents(http(page), eventTitle, 0)).toHaveLength(0);
});

test('language switcher updates navigation in zh-CN, English and Deutsch', async ({ browser }) => {
  const context = await browser.newContext();
  const registerRes = await context.request.post('/api/auth/register', {
    data: {
      username: `e2e-i18n-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      password: 'e2e-password-123',
    },
  });
  expect(registerRes.ok()).toBeTruthy();
  const { token, user } = (await registerRes.json()) as {
    token: string;
    user: { id: string; username: string; createdAt: string };
  };
  await context.addInitScript(
    ([t, u]) => {
      localStorage.setItem('chpli2-token', t);
      localStorage.setItem('chpli2-user', JSON.stringify(u));
    },
    [token, user] as const,
  );
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.getByRole('button', { name: '首页' })).toBeVisible();
  await expect(page.getByRole('button', { name: '行程', exact: true })).toBeVisible();

  await page.getByLabel('语言').selectOption('en');
  await expect(page.getByRole('button', { name: 'Travel', exact: true })).toBeVisible();
  await page.getByTestId('host-nav').getByRole('button', { name: 'Travel', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Trips', exact: true })).toBeVisible();

  await page.getByLabel('Language').selectOption('de');
  await expect(page.getByRole('button', { name: 'Reisen' })).toBeVisible();
  await page.getByRole('button', { name: 'Reisen' }).click();
  await expect(page.getByRole('heading', { name: 'Reisen', exact: true })).toBeVisible();
  await context.close();
});
