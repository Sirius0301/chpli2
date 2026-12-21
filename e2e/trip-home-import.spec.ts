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
  await page.getByRole('button', { name: 'Travel', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Import backup', exact: true })).toBeVisible();
  await page
    .getByLabel('Import backup')
    .setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });

  await expect(page.getByRole('heading', { name: title })).toBeVisible();
});
