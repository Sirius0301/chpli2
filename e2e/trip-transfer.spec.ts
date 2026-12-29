import { readFile } from 'node:fs/promises';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { authedApi, signIn } from './auth';

/** Travel I4: preview/confirm import, then export a readable JSON backup. */
let authToken = '';
const http = (page: Page) => authedApi(page, authToken);

async function createTrip(request: APIRequestContext, title: string) {
  const response = await request.post('/api/travel/trips', {
    data: { title, startDate: '2027-05-01', endDate: '2027-05-03' },
  });
  expect(response.status()).toBe(201);
  return (await response.json()) as { id: string };
}

test.beforeEach(async ({ page }) => {
  authToken = await signIn(
    page,
    `tr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
  );
  await page.addInitScript(() => localStorage.setItem('chpli2-language', 'en'));
});

test('imports a markdown preview and exports a JSON backup', async ({ page }) => {
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const title = `E2E-Transfer-${stamp}`;
  await createTrip(http(page), title);

  await page.goto('/');
  await page.getByTestId('host-nav').getByRole('button', { name: 'Travel', exact: true }).click();
  await page.getByRole('button', { name: `Open ${title}` }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await page.getByRole('tab', { name: 'Import / export', exact: true }).click();

  await page.locator('input[type=file]').setInputFiles({
    name: 'notes.md',
    mimeType: 'text/markdown',
    buffer: Buffer.from('Day 1: Museum\nMuseum visit'),
  });
  await expect(page.getByText('notes.md').first()).toBeVisible();
  await expect(page.getByText('Day/date sections → trip notes')).toBeVisible();
  await page.getByRole('button', { name: 'Confirm import', exact: true }).click();
  await expect(page.getByText('Imported', { exact: true }).first()).toBeVisible();

  await page.getByRole('tab', { name: 'Schedule', exact: true }).click();
  await expect(page.getByText('Day 1 · Museum').first()).toBeVisible();

  await page.getByRole('tab', { name: 'Import / export', exact: true }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/-backup\.json$/);
  const path = await download.path();
  expect(path).toBeTruthy();
  const backup = JSON.parse(await readFile(path!, 'utf8')) as {
    format: string;
    notes: Array<{ title: string }>;
  };
  expect(backup.format).toBe('chpli2-travel-backup');
  expect(backup.notes.some((note) => note.title.includes('Museum'))).toBe(true);
});
