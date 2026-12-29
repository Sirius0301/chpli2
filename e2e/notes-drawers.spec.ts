import { expect, test, type Page } from '@playwright/test';
import { authedApi, signIn } from './auth';

/**
 * Notes collapsible drawers: the search/tag rail (left) and the title/publish
 * form (below the editor) both fold away to give the content more room.
 */

let authToken = '';
const http = (page: Page) => authedApi(page, authToken);

test.beforeEach(async ({ page }, testInfo) => {
  await page.addInitScript(() => {
    localStorage.setItem('chpli2-language', 'en');
    localStorage.removeItem('chpli2-notes-editor-prefs');
  });
  authToken = await signIn(page, `e2e-drawer-${Date.now()}-${testInfo.workerIndex}`);
});

async function openNotes(page: Page) {
  await page.goto('/');
  await page.getByTestId('host-nav').getByRole('button', { name: 'Notes', exact: true }).click();
  await page.getByTestId('notes-app').waitFor();
}

test('search and tag drawer collapses next to New note and reopens from the bar', async ({
  page,
}) => {
  await openNotes(page);
  const main = page.getByTestId('workspace-main');
  const sidebar = page.getByTestId('notes-sidebar');
  await expect(sidebar).toBeVisible();
  const collapse = sidebar.getByRole('button', { name: 'Collapse search & tags' });
  const newNote = sidebar.getByRole('button', { name: 'New note' });
  await expect(collapse).toBeVisible();
  await expect(collapse).toHaveText('☰');
  expect(await collapse.getAttribute('title')).toBeNull();
  await expect(newNote).toBeVisible();
  const [collapseBox, newNoteBox] = await Promise.all([
    collapse.boundingBox(),
    newNote.boundingBox(),
  ]);
  expect(Math.abs(collapseBox!.y - newNoteBox!.y)).toBeLessThan(4);
  expect(collapseBox!.x + collapseBox!.width).toBeLessThanOrEqual(newNoteBox!.x + 1);
  const before = await main.boundingBox();

  await collapse.click();
  await expect(page.getByTestId('notes-sidebar')).toHaveCount(0);
  const after = await main.boundingBox();
  expect(after!.width).toBeGreaterThan(before!.width + 100);

  await page.getByRole('button', { name: 'Expand search & tags' }).click();
  await expect(page.getByTestId('notes-sidebar')).toBeVisible();
});

test('narrow screens start with the search/tag drawer collapsed', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openNotes(page);
  await expect(page.getByTestId('notes-sidebar')).toHaveCount(0);
  const expand = page.getByRole('button', { name: 'Expand search & tags' });
  await expect(expand).toBeVisible();
  await expect(expand).toHaveText('☰');
  expect(await expand.getAttribute('title')).toBeNull();
  await expect(page.getByRole('button', { name: 'New note' })).toBeVisible();

  await page.getByRole('button', { name: 'Expand search & tags' }).click();
  await expect(page.getByTestId('notes-sidebar')).toBeVisible();
});

test('title/publish drawer collapses downward and grows the editor', async ({ page }) => {
  const title = `Drawer note ${Date.now()}`;
  const created = await http(page).post('/api/notes', {
    data: { id: crypto.randomUUID(), title, body: 'Drawer body' },
  });
  expect(created.ok(), await created.text()).toBeTruthy();

  await openNotes(page);
  await page.getByTestId('notes-home').getByRole('button', { name: new RegExp(title) }).click();
  await expect(page.getByPlaceholder('Enter a title', { exact: true })).toBeVisible();

  const source = page.getByPlaceholder('Write in Markdown…');
  const before = await source.boundingBox();
  await page.getByRole('button', { name: 'Collapse title & details' }).click();
  await expect(page.getByPlaceholder('Enter a title', { exact: true })).toHaveCount(0);
  await expect(source).toBeVisible();
  const after = await source.boundingBox();
  expect(after!.height).toBeGreaterThan(before!.height + 40);

  await page.getByRole('button', { name: 'Expand title & details' }).click();
  await expect(page.getByPlaceholder('Enter a title', { exact: true })).toBeVisible();
});
