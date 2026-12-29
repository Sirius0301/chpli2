import path from 'node:path';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { authedApi, signIn } from './auth';

/** Travel R7b-3: CSV and Excel expense imports through the transfer tab. */
let authToken = '';
const http = (page: Page) => authedApi(page, authToken);

async function createTrip(request: APIRequestContext, title: string) {
  const response = await request.post('/api/travel/trips', {
    data: {
      title,
      startDate: '2027-10-01',
      endDate: '2027-10-03',
      budgetMinor: 500000,
      budgetCurrency: 'EUR',
    },
  });
  expect(response.status()).toBe(201);
  return (await response.json()) as { id: string };
}

test.beforeEach(async ({ page }) => {
  authToken = await signIn(
    page,
    `sp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
  );
  await page.addInitScript(() => localStorage.setItem('chpli2-language', 'en'));
});

test('imports CSV and Excel expense rows into the trip', async ({ page }) => {
  const title = `E2E-Spreadsheet-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  await createTrip(http(page), title);

  await page.goto('/');
  await page.getByTestId('host-nav').getByRole('button', { name: 'Travel', exact: true }).click();
  await page.getByRole('button', { name: `Open ${title}` }).click();
  await page.getByRole('tab', { name: 'Import / export', exact: true }).click();
  await page.getByLabel('Import file').setInputFiles({
    name: 'expenses.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(
      'title,category,amount,currency,date,notes\nLunch,餐饮,12.5,EUR,2027-10-01,Team lunch',
    ),
  });
  await expect(page.getByText('Spreadsheet expenses → expenses')).toBeVisible();
  await page.getByRole('button', { name: 'Confirm import', exact: true }).click();
  await expect(page.getByText('Imported', { exact: true }).first()).toBeVisible();

  await page.getByLabel('Import file').setInputFiles(path.resolve('fixtures/expenses.xlsx'));
  await expect(page.getByText('expenses.xlsx').first()).toBeVisible();
  await expect(page.getByText('Spreadsheet expenses → expenses')).toBeVisible();
  await page.getByRole('button', { name: 'Confirm import', exact: true }).click();
  await expect(page.getByText('Imported', { exact: true }).first()).toBeVisible();

  await page.getByRole('tab', { name: 'Notes & expenses', exact: true }).click();
  await expect(page.getByText('Lunch').first()).toBeVisible();
  await expect(page.getByText('Museum').first()).toBeVisible();
  await expect(page.getByText('€37.50').first()).toBeVisible();
});
