import { expect, test, type Page } from '@playwright/test';
import { authedApi, signIn } from './auth';

/**
 * Host sidebar contract: the app order is Calendar, Travel, Notes, Bookmarks,
 * Growth, Life Folder, and clicking an app item again returns that app to its
 * home screen instead of keeping its previous subview.
 */

let authToken = '';
const http = (page: Page) => authedApi(page, authToken);

test.beforeEach(async ({ page }, testInfo) => {
  await page.addInitScript(() => localStorage.setItem('chpli2-language', 'en'));
  authToken = await signIn(page, `e2e-nav-${Date.now()}-${testInfo.workerIndex}`);
});

test('sidebar lists apps in the requested order', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation');
  await expect(nav).toBeVisible();
  await expect(nav.getByRole('button')).toHaveText([
    'Home',
    'Calendar',
    'Travel',
    'Notes',
    'Bookmarks',
    'Growth',
    'Life Folder',
  ]);
});

test('clicking the active Notes item returns to the Notes home', async ({ page }) => {
  const title = `Nav home note ${Date.now()}`;
  const created = await http(page).post('/api/notes', {
    data: { id: crypto.randomUUID(), title, body: 'nav home test' },
  });
  expect(created.ok(), await created.text()).toBeTruthy();

  await page.goto('/');
  const nav = page.getByRole('navigation');
  await nav.getByRole('button', { name: 'Notes', exact: true }).click();
  await page.getByTestId('notes-home').getByRole('button', { name: new RegExp(title) }).click();
  await expect(page.getByPlaceholder('Enter a title', { exact: true })).toBeVisible();

  // Clicking the already-active app item must remount Notes at its home.
  await nav.getByRole('button', { name: 'Notes', exact: true }).click();
  await expect(page.getByTestId('notes-home')).toBeVisible();
  await expect(page.getByPlaceholder('Enter a title', { exact: true })).toHaveCount(0);
});
