import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { authedApi, signIn } from './auth';

/** Travel I2: B-style read-only display, stay cards and Plan/Recall grouping. */
let authToken = '';
const http = (page: Page) => authedApi(page, authToken);

async function createTrip(request: APIRequestContext, title: string) {
  const response = await request.post('/api/travel/trips', {
    data: { title, startDate: '2027-05-01', endDate: '2027-05-03' },
  });
  expect(response.status()).toBe(201);
  return (await response.json()) as { id: string };
}

async function createStay(
  request: APIRequestContext,
  tripId: string,
  data: Record<string, unknown>,
): Promise<void> {
  const response = await request.post(`/api/travel/trips/${tripId}/stays`, { data });
  expect(response.status()).toBe(201);
}

test.beforeEach(async ({ page }) => {
  authToken = await signIn(
    page,
    `dp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
  );
  await page.addInitScript(() => localStorage.setItem('chpli2-language', 'en'));
});

test('display shows stay overview and Plan/Recall day grouping, then opens the editor', async ({
  page,
}) => {
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const title = `E2E-Display-${stamp}`;
  const trip = await createTrip(http(page), title);
  await createStay(http(page), trip.id, {
    name: 'Hotel Actual',
    checkInDate: '2027-05-01',
    checkOutDate: '2027-05-02',
    actualCheckInDate: '2027-05-02',
    actualCheckOutDate: '2027-05-03',
  });
  await createStay(http(page), trip.id, {
    name: 'Ryokan Fallback',
    checkInDate: '2027-05-02',
    checkOutDate: '2027-05-03',
  });

  await page.goto('/');
  await page.getByTestId('host-nav').getByRole('button', { name: 'Travel', exact: true }).click();
  await page.getByRole('button', { name: `Open ${title}` }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Overview', exact: true })).toBeVisible();
  await expect(page.getByText('Hotel Actual').first()).toBeVisible();
  await expect(page.getByText('Ryokan Fallback').first()).toBeVisible();

  await page.getByRole('tab', { name: 'Schedule', exact: true }).click();
  await expect(page.getByRole('button', { name: /D1/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /D2/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /D3/ })).toBeVisible();
  await expect(page.getByText('Hotel Actual').first()).toBeVisible();

  await page.getByRole('tab', { name: 'Recall', exact: true }).click();
  await page.getByRole('button', { name: /D2/ }).click();
  await expect(page.getByText('Hotel Actual').first()).toBeVisible();
  await expect(page.getByText('Ryokan Fallback').first()).toBeVisible();
  await expect(page.getByText('From plan').first()).toBeVisible();

  await page.getByRole('tab', { name: 'Plan', exact: true }).click();
  await expect(page.getByText('Hotel Actual')).toHaveCount(0);
  await expect(page.getByText('Ryokan Fallback').first()).toBeVisible();

  await page.getByRole('tab', { name: 'Stay & transport', exact: true }).click();
  await expect(page.getByText('Hotel Actual')).toBeVisible();
  await expect(page.getByText('Ryokan Fallback')).toBeVisible();
  await expect(page.getByText('No transport yet')).toBeVisible();

  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'Routes', exact: true })).toBeVisible();
});
