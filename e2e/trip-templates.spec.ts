import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { authedApi, signIn } from './auth';

/** Travel R4: create an editable trip from a built-in template skeleton. */
let authToken = '';
const http = (page: Page) => authedApi(page, authToken);

async function findTrip(request: APIRequestContext, title: string) {
  const listResponse = await request.get('/api/travel/trips');
  expect(listResponse.status()).toBe(200);
  const trips = (await listResponse.json()) as Array<{ id: string; title: string }>;
  const trip = trips.find((item) => item.title === title);
  expect(trip).toBeTruthy();
  return trip!;
}

test.beforeEach(async ({ page }) => {
  authToken = await signIn(
    page,
    `tp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
  );
  await page.addInitScript(() => localStorage.setItem('chpli2-language', 'en'));
});

test('creates a trip from a template with activity and note skeletons', async ({ page }) => {
  const title = `E2E-Template-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  await page.goto('/');
  await page.getByTestId('host-nav').getByRole('button', { name: 'Travel', exact: true }).click();
  await page.getByRole('button', { name: 'New trip', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'New trip' });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Template').selectOption({ label: 'City break' });
  await expect(dialog.getByLabel('Title')).toHaveValue('City break');
  await dialog.getByLabel('Title').fill(title);
  await dialog.getByRole('button', { name: 'Create trip', exact: true }).click();

  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await expect(page.getByText('Old town walk').first()).toBeVisible();
  const trip = await findTrip(http(page), title);
  const detailResponse = await http(page).get(`/api/travel/trips/${trip.id}`);
  expect(detailResponse.status()).toBe(200);
  const detail = (await detailResponse.json()) as {
    activities: Array<{ title: string }>;
    notes: Array<{ title: string }>;
  };
  expect(detail.activities.map((activity) => activity.title)).toEqual(
    expect.arrayContaining(['Old town walk', 'Museum visit', 'Local market']),
  );
  expect(detail.notes.some((note) => note.title === 'City break notes')).toBe(true);
});
