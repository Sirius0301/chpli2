import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { authedApi, signIn } from './auth';

/** Travel I5: schematic map with country/city/in-city layers from TripPlace. */
let authToken = '';
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAKklEQVR4nGP8//8/AzGAiShVDAwM/0kBI0Datm0bIcDIyEiCu0eNBgIAAP//w9keAWU54LEAAAAASUVORK5CYII=',
  'base64',
);
const http = (page: Page) => authedApi(page, authToken);

async function createTrip(request: APIRequestContext, title: string) {
  const response = await request.post('/api/travel/trips', {
    data: { title, startDate: '2027-05-01', endDate: '2027-05-03' },
  });
  expect(response.status()).toBe(201);
  return (await response.json()) as { id: string };
}

async function createPlace(
  request: APIRequestContext,
  tripId: string,
  body: Record<string, unknown>,
) {
  const response = await request.post(`/api/travel/trips/${tripId}/places`, { data: body });
  expect(response.status()).toBe(201);
  return (await response.json()) as { id: string };
}

test.beforeEach(async ({ page }) => {
  authToken = await signIn(
    page,
    `mp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
  );
  await page.addInitScript(() => localStorage.setItem('chpli2-language', 'en'));
});

test('map switches layers and keeps nodes and routes aligned to TripPlace', async ({ page }) => {
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const title = `E2E-Map-${stamp}`;
  const trip = await createTrip(http(page), title);
  const country = await createPlace(http(page), trip.id, {
    level: 'COUNTRY',
    name: `MapLand-${stamp}`,
    latitude: 50,
    longitude: 10,
  });
  const cityOne = await createPlace(http(page), trip.id, {
    level: 'CITY',
    parentId: country.id,
    name: `CityOne-${stamp}`,
    latitude: 52,
    longitude: 13,
  });
  const cityTwo = await createPlace(http(page), trip.id, {
    level: 'CITY',
    parentId: country.id,
    name: `CityTwo-${stamp}`,
    latitude: 48,
    longitude: 11,
  });
  const stationOne = await createPlace(http(page), trip.id, {
    level: 'LOCATION',
    parentId: cityOne.id,
    name: `StationOne-${stamp}`,
    latitude: 52.1,
    longitude: 13.1,
  });
  const stationTwo = await createPlace(http(page), trip.id, {
    level: 'LOCATION',
    parentId: cityOne.id,
    name: `StationTwo-${stamp}`,
    latitude: 52.2,
    longitude: 13.2,
  });
  await http(page)
    .post(`/api/travel/trips/${trip.id}/transports`, {
      data: {
        mode: 'TRAIN',
        origin: { level: 'CITY', id: cityOne.id },
        destination: { level: 'CITY', id: cityTwo.id },
        plannedDepartureAt: '2027-05-01T09:00:00+02:00',
        plannedArrivalAt: '2027-05-01T11:00:00+02:00',
        originTimezone: 'Europe/Berlin',
        destinationTimezone: 'Europe/Berlin',
      },
    })
    .then((response) => expect(response.status()).toBe(201));
  await http(page)
    .post(`/api/travel/trips/${trip.id}/transports`, {
      data: {
        mode: 'SUBWAY',
        origin: { level: 'LOCATION', id: stationOne.id },
        destination: { level: 'LOCATION', id: stationTwo.id },
        plannedDepartureAt: '2027-05-01T13:00:00+02:00',
        plannedArrivalAt: '2027-05-01T13:20:00+02:00',
        originTimezone: 'Europe/Berlin',
        destinationTimezone: 'Europe/Berlin',
      },
    })
    .then((response) => expect(response.status()).toBe(201));

  await page.goto('/');
  await page.getByTestId('host-nav').getByRole('button', { name: 'Travel', exact: true }).click();
  await page.getByRole('button', { name: `Open ${title}` }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await page.getByRole('tab', { name: 'Map', exact: true }).click();

  await expect(page.getByText(`CityOne-${stamp}`).first()).toBeVisible();
  await expect(page.getByText(`CityTwo-${stamp}`).first()).toBeVisible();
  await expect(page.getByText(`CityOne-${stamp} → CityTwo-${stamp}`)).toBeVisible();
  await expect(page.getByTestId('travel-map-basemap')).toBeVisible();

  await page.route('https://tile.openstreetmap.org/**', (route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: PNG }),
  );
  await page.getByRole('tab', { name: 'Online', exact: true }).click();
  await expect(page.getByTestId('travel-map-online-basemap')).toBeVisible();
  await expect(page.getByText('© OpenStreetMap contributors')).toBeVisible();
  await page.getByRole('tab', { name: 'Offline', exact: true }).click();
  await expect(page.getByTestId('travel-map-basemap')).toBeVisible();
  await page.getByRole('tab', { name: 'Countries', exact: true }).click();
  await expect(page.getByText(`MapLand-${stamp}`).first()).toBeVisible();
  await expect(page.getByText('No same-level routes on this layer')).toBeVisible();

  await page.getByRole('tab', { name: 'In-city', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'City', exact: true })).toBeVisible();
  await expect(page.getByText(`StationOne-${stamp}`).first()).toBeVisible();
  await expect(page.getByText(`StationOne-${stamp} → StationTwo-${stamp}`)).toBeVisible();
});


test('falls back to offline tiles when online tiles fail', async ({ page }) => {
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const title = `E2E-MapFallback-${stamp}`;
  const trip = await createTrip(http(page), title);
  const country = await createPlace(http(page), trip.id, {
    level: 'COUNTRY',
    name: `FallbackLand-${stamp}`,
    latitude: 52,
    longitude: 13,
  });
  await createPlace(http(page), trip.id, {
    level: 'CITY',
    parentId: country.id,
    name: `FallbackCity-${stamp}`,
    latitude: 52,
    longitude: 13,
  });
  await page.route('https://tile.openstreetmap.org/**', (route) => route.abort());
  await page.goto('/');
  await page.getByTestId('host-nav').getByRole('button', { name: 'Travel', exact: true }).click();
  await page.getByRole('button', { name: `Open ${title}` }).click();
  await page.getByRole('tab', { name: 'Map', exact: true }).click();
  await page.getByRole('tab', { name: 'Online', exact: true }).click();
  await expect(
    page.getByText('Online basemap unavailable; reverted to offline tiles.'),
  ).toBeVisible();
  await expect(page.getByTestId('travel-map-basemap')).toBeVisible();
});
