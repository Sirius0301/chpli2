import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { authedApi, signIn } from './auth';

/** Travel R7a: undo a confirmed Markdown import from the transfer tab. */
let authToken = '';
const http = (page: Page) => authedApi(page, authToken);

async function createTrip(request: APIRequestContext, title: string) {
  const response = await request.post('/api/travel/trips', {
    data: { title, startDate: '2027-08-01', endDate: '2027-08-03' },
  });
  expect(response.status()).toBe(201);
  return (await response.json()) as { id: string };
}

test.beforeEach(async ({ page }) => {
  authToken = await signIn(
    page,
    `iu-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
  );
  await page.addInitScript(() => localStorage.setItem('chpli2-language', 'en'));
});

test('confirms and then undoes a Markdown import batch', async ({ page }) => {
  const title = `E2E-ImportUndo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  await createTrip(http(page), title);

  await page.goto('/');
  await page.getByTestId('host-nav').getByRole('button', { name: 'Travel', exact: true }).click();
  await page.getByRole('button', { name: `Open ${title}` }).click();
  await page.getByRole('tab', { name: 'Import / export', exact: true }).click();
  await page.getByLabel('Import file').setInputFiles({
    name: 'undo.md',
    mimeType: 'text/markdown',
    buffer: Buffer.from('Day 1: Museum\nMuseum visit'),
  });
  await expect(page.getByText('Day/date sections → trip notes')).toBeVisible();
  await page.getByRole('button', { name: 'Confirm import', exact: true }).click();
  await expect(page.getByText('Imported', { exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Undo import', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Undo this import?' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Undo import', exact: true }).click();

  await expect(page.getByText('Undone', { exact: true }).first()).toBeVisible();
  await page.getByRole('tab', { name: 'Schedule', exact: true }).click();
  await expect(page.getByText('Day 1 · Museum')).toHaveCount(0);
});
