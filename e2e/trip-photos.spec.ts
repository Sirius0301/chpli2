import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { authedApi, signIn } from './auth';

/** Travel I3: queued photo upload, latest-photo editing, deletion, album and home carousel. */
let authToken = '';
const http = (page: Page) => authedApi(page, authToken);
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAKklEQVR4nGP8//8/AzGAiShVDAwM/0kBI0Datm0bIcDIyEiCu0eNBgIAAP//w9keAWU54LEAAAAASUVORK5CYII=',
  'base64',
);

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
    `ph-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
  );
  await page.addInitScript(() => localStorage.setItem('chpli2-language', 'en'));
});

test('queues photos, edits the latest, deletes one and shows the album/home carousel', async ({
  page,
}) => {
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const title = `E2E-Photos-${stamp}`;
  await createTrip(http(page), title);

  await page.goto('/');
  await page.getByTestId('host-nav').getByRole('button', { name: 'Travel', exact: true }).click();
  await page.getByRole('button', { name: `Open ${title}` }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'Routes', exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Add item', exact: true }).click();
  const picker = page.getByRole('dialog', { name: 'Add item' });
  await picker.getByRole('button', { name: /^Photos/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Photos' });
  await expect(dialog).toBeVisible();

  await dialog.locator('input[type=file]').setInputFiles([
    { name: 'one.png', mimeType: 'image/png', buffer: PNG },
    { name: 'two.png', mimeType: 'image/png', buffer: PNG },
  ]);
  await expect(dialog.getByText('Current 1 / 2')).toBeVisible();

  await dialog.getByLabel('Caption').fill('Second photo');
  await dialog.getByLabel('Set as trip cover').check();
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(dialog.getByText('Cover', { exact: true })).toBeVisible();

  await dialog.getByRole('button', { name: 'Select one.png' }).click();
  await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
  const confirm = page.getByRole('dialog', { name: 'Delete photo' });
  await expect(confirm).toBeVisible();
  await confirm.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(dialog.getByText('Current 1 / 1')).toBeVisible();

  await dialog.getByRole('button', { name: 'Close', exact: true }).last().click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await page.getByRole('tab', { name: 'Photos', exact: true }).click();
  await expect(page.getByText('Photo album')).toBeVisible();
  await expect(page.getByText('Second photo')).toBeVisible();

  await page.getByTestId('host-nav').getByRole('button', { name: 'Travel', exact: true }).click();
  await expect(page.getByText('Recent memories')).toBeVisible();
  await expect(page.getByText(title).first()).toBeVisible();
  await expect(
    page.getByRole('button', { name: `Open ${title}` }).getByTestId('travel-trip-cover'),
  ).toBeVisible();
});
