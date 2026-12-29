import { readFile } from 'node:fs/promises';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { authedApi, signIn } from './auth';

/** Travel R7b-2: SVG-rendered PDF and long-image PNG downloads. */
let authToken = '';
const http = (page: Page) => authedApi(page, authToken);

async function createTrip(request: APIRequestContext, title: string) {
  const response = await request.post('/api/travel/trips', {
    data: { title, startDate: '2027-09-01', endDate: '2027-09-03' },
  });
  expect(response.status()).toBe(201);
  return (await response.json()) as { id: string };
}

test.beforeEach(async ({ page }) => {
  authToken = await signIn(
    page,
    `er-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
  );
  await page.addInitScript(() => localStorage.setItem('chpli2-language', 'en'));
});

test('exports PDF and PNG documents from the SVG itinerary renderer', async ({ page }) => {
  const title = `E2E-ExportRender-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const trip = await createTrip(http(page), title);
  await http(page)
    .post(`/api/travel/trips/${trip.id}/notes`, {
      data: { title: 'Day 1 · Museum', body: 'Museum visit', date: '2027-09-01' },
    })
    .then((response) => expect(response.status()).toBe(201));

  await page.goto('/');
  await page.getByTestId('host-nav').getByRole('button', { name: 'Travel', exact: true }).click();
  await page.getByRole('button', { name: `Open ${title}` }).click();
  await page.getByRole('tab', { name: 'Import / export', exact: true }).click();

  await page.getByRole('tab', { name: 'PDF', exact: true }).click();
  const pdfDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const pdfDownload = await pdfDownloadPromise;
  expect(pdfDownload.suggestedFilename()).toMatch(/-itinerary\.pdf$/);
  const pdfPath = await pdfDownload.path();
  expect(pdfPath).toBeTruthy();
  const pdf = await readFile(pdfPath!);
  expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');

  await page.getByRole('tab', { name: 'Long image PNG', exact: true }).click();
  const pngDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const pngDownload = await pngDownloadPromise;
  expect(pngDownload.suggestedFilename()).toMatch(/-itinerary\.png$/);
  const pngPath = await pngDownload.path();
  expect(pngPath).toBeTruthy();
  const png = await readFile(pngPath!);
  expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
});
