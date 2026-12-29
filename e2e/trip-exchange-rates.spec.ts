import { expect, test, type Page } from '@playwright/test';
import { authedApi, signIn } from './auth';

/** Travel R9: manual rates, base-currency summary and saved conversion snapshots. */
let authToken = '';
const http = (page: Page) => authedApi(page, authToken);

async function createTrip(request: ReturnType<typeof authedApi>, title: string) {
  const response = await request.post('/api/travel/trips', {
    data: {
      title,
      startDate: '2027-11-01',
      endDate: '2027-11-03',
      budgetMinor: 100000,
      budgetCurrency: 'EUR',
    },
  });
  expect(response.status()).toBe(201);
  return (await response.json()) as { id: string };
}

test.beforeEach(async ({ page }) => {
  authToken = await signIn(
    page,
    `fx-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
  );
  await page.addInitScript(() => localStorage.setItem('chpli2-language', 'en'));
});

test('converts an expense into the trip budget currency and manages manual rates', async ({ page }) => {
  const title = `E2E-Rates-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const trip = await createTrip(http(page), title);
  const rate = await http(page).put(
    `/api/travel/trips/${trip.id}/exchange-rates/USD`,
    { data: { rate: 0.9 } },
  );
  expect(rate.status()).toBe(200);
  const expense = await http(page).post(`/api/travel/trips/${trip.id}/expenses`, {
    data: {
      title: 'Hotel deposit',
      category: 'LODGING',
      amountMinor: 10000,
      currency: 'USD',
      date: '2027-11-02',
    },
  });
  expect(expense.status()).toBe(201);

  await page.goto('/');
  await page.getByTestId('host-nav').getByRole('button', { name: 'Travel', exact: true }).click();
  await page.getByRole('button', { name: `Open ${title}` }).click();
  await page.getByRole('tab', { name: 'Notes & expenses', exact: true }).click();
  await expect(page.getByText('€90.00').first()).toBeVisible();
  await expect(page.getByText('≈ €90.00').first()).toBeVisible();

  await page.getByRole('button', { name: 'Rates', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Exchange rates' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel('USD rate')).toHaveValue('0.9');
  await dialog.getByLabel('USD rate').fill('0.95');
  await dialog.getByRole('button', { name: 'Save', exact: true }).first().click();
  await expect(dialog.getByLabel('USD rate')).toHaveValue('0.95');
  await dialog.getByRole('button', { name: 'Close', exact: true }).last().click();

  await expect(page.getByText('€90.00').first()).toBeVisible();
});
