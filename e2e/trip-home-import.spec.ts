import { expect, test } from '@playwright/test';
import { signIn } from './auth';

/** Travel R1: import a JSON backup from the home page as a new trip. */
test('imports a JSON backup from home into a new trip', async ({ page }) => {
  const title = `E2E-HomeImport-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  await signIn(page, `hi-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`);
  await page.addInitScript(() => localStorage.setItem('chpli2-language', 'en'));
  const backup = {
    format: 'chpli2-travel-backup',
    version: 1,
    trip: {
      title,
      startDate: '2028-01-01',
      endDate: '2028-01-03',
      status: 'PLANNED',
      travelers: [],
      budgetMinor: 50000,
      budgetCurrency: 'EUR',
    },
    places: [],
    transports: [],
    activities: [],
    meals: [],
    notes: [],
    stays: [],
    photos: [],
    expenses: [],
  };

  await page.goto('/');
  await page.getByTestId('host-nav').getByRole('button', { name: 'Travel', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Import trip', exact: true })).toBeVisible();
  await page
    .getByLabel('Import trip')
    .setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });

  await expect(page.getByRole('heading', { name: title })).toBeVisible();
});


test('imports a Markdown file into a new trip with preview and confirmation', async ({ page }) => {
  const title = `E2E-HomeMarkdown-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  await signIn(page, `hm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`);
  await page.addInitScript(() => localStorage.setItem('chpli2-language', 'en'));

  await page.goto('/');
  await page.getByTestId('host-nav').getByRole('button', { name: 'Travel', exact: true }).click();
  await page
    .getByLabel('Import trip')
    .setInputFiles({
      name: 'itinerary.md',
      mimeType: 'text/markdown',
      buffer: Buffer.from('Day 1: Museum visit\n10:00 breakfast'),
    });
  const dialog = page.getByRole('dialog', { name: 'Import as a new trip' });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Title').fill(title);
  await dialog.getByLabel('Start date').fill('2027-07-01');
  await dialog.getByLabel('End date').fill('2027-07-03');
  await dialog.getByRole('button', { name: 'Preview', exact: true }).click();
  await expect(dialog.getByText('Day/date sections → trip notes')).toBeVisible();
  await dialog.getByRole('button', { name: 'Confirm import', exact: true }).click();

  await expect(page.getByRole('heading', { name: title })).toBeVisible();
});
