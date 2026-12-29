import path from 'node:path';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { authedApi, signIn } from './auth';

/** Travel R2: image OCR import creates preview notes and imports after confirmation. */
let authToken = '';
const http = (page: Page) => authedApi(page, authToken);

async function createTrip(request: APIRequestContext, title: string) {
  const response = await request.post('/api/travel/trips', {
    data: { title, startDate: '2027-06-01', endDate: '2027-06-03' },
  });
  expect(response.status()).toBe(201);
  return (await response.json()) as { id: string };
}

test.beforeEach(async ({ page }) => {
  authToken = await signIn(
    page,
    `io-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
  );
  await page.addInitScript(() => localStorage.setItem('chpli2-language', 'en'));
});

test('OCRs an image import and turns it into a trip note', async ({ page }) => {
  const title = `E2E-OCR-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  await createTrip(http(page), title);

  await page.goto('/');
  await page.getByTestId('host-nav').getByRole('button', { name: 'Travel', exact: true }).click();
  await page.getByRole('button', { name: `Open ${title}` }).click();
  await page.getByRole('tab', { name: 'Import / export', exact: true }).click();
  await page
    .getByLabel('Import file')
    .setInputFiles(path.resolve('..', 'services/api/test/fixtures/ocr-day1.png'));

  await expect(page.getByText('ocr-day1.png').first()).toBeVisible();
  await expect(page.getByText('Image OCR → trip notes')).toBeVisible();
  await page.getByRole('button', { name: 'Confirm import', exact: true }).click();
  await expect(page.getByText('Imported', { exact: true }).first()).toBeVisible();

  await page.getByRole('tab', { name: 'Schedule', exact: true }).click();
  await expect(page.getByText('Day 1 · Museum visit').first()).toBeVisible();
});


test('falls back to OCR for a scanned PDF import', async ({ page }) => {
  const title = `E2E-Scanned-PDF-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  await createTrip(http(page), title);

  await page.goto('/');
  await page.getByTestId('host-nav').getByRole('button', { name: 'Travel', exact: true }).click();
  await page.getByRole('button', { name: `Open ${title}` }).click();
  await page.getByRole('tab', { name: 'Import / export', exact: true }).click();
  await page
    .getByLabel('Import file')
    .setInputFiles(path.resolve('..', 'services/api/test/fixtures/ocr-scan.pdf'));

  await expect(page.getByText('ocr-scan.pdf').first()).toBeVisible();
  await expect(page.getByText('Day/date sections → trip notes')).toBeVisible();
  await page.getByRole('button', { name: 'Confirm import', exact: true }).click();
  await expect(page.getByText('Imported', { exact: true }).first()).toBeVisible();
  await page.getByRole('tab', { name: 'Schedule', exact: true }).click();
  await expect(page.getByText('Day 1 · Museum visit').first()).toBeVisible();
});
