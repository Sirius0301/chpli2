import { expect, test, type Page } from '@playwright/test';
import { authedApi, signIn } from './auth';

let token = '';
const api = (page: Page) => authedApi(page, token);

test.beforeEach(async ({ page }, testInfo) => {
  await page.addInitScript(() => {
    localStorage.setItem('chpli2-language', 'en');
  });
  token = await signIn(page, `e2e-trash-${Date.now()}-${testInfo.workerIndex}`);
});

async function createNote(page: Page, title: string): Promise<string> {
  const id = crypto.randomUUID();
  const res = await api(page).post('/api/notes', { data: { id, title, body: 'trash test' } });
  expect(res.status(), await res.text()).toBe(201);
  return id;
}

async function openNotes(page: Page) {
  await page.goto('/');
  await page.getByTestId('host-nav').getByRole('button', { name: 'Notes', exact: true }).click();
  await expect(page.getByTestId('notes-sidebar')).toBeVisible();
}

test('deleted notes appear in the recycle bin and can be restored', async ({ page }) => {
  const id = await createNote(page, 'Recover me');
  await api(page).delete(`/api/notes/${id}`);
  await openNotes(page);

  const sidebar = page.getByTestId('notes-sidebar');
  await expect(sidebar.getByTestId('notes-trash-count')).toHaveText('1');
  await sidebar.getByRole('button', { name: /Trash/ }).click();

  await expect(page.getByTestId('notes-trash')).toBeVisible();
  await expect(page.getByTestId('notes-trash-item')).toContainText('Recover me');
  await page.getByRole('button', { name: 'Restore', exact: true }).click();

  await expect(page.getByText('Trash is empty')).toBeVisible();
  await expect(page.getByTestId('notes-trash-count')).toHaveText('0');

  await page.getByRole('button', { name: 'All notes' }).click();
  await expect(page.getByTestId('notes-home').getByText('Recover me')).toBeVisible();
});

test('emptying the recycle bin requires confirmation and permanently deletes', async ({ page }) => {
  const a = await createNote(page, 'Trash one');
  const b = await createNote(page, 'Trash two');
  await api(page).delete(`/api/notes/${a}`);
  await api(page).delete(`/api/notes/${b}`);
  await openNotes(page);

  await page.getByTestId('notes-sidebar').getByRole('button', { name: /Trash/ }).click();
  await expect(page.getByTestId('notes-trash-item')).toHaveCount(2);

  await page.getByRole('button', { name: 'Empty trash' }).click();
  const dialog = page.getByRole('alertdialog', { name: 'Empty trash?' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByTestId('notes-trash-item')).toHaveCount(2);

  await page.getByRole('button', { name: 'Empty trash' }).click();
  await page.getByRole('alertdialog', { name: 'Empty trash?' })
    .getByRole('button', { name: 'Empty permanently' })
    .click();

  await expect(page.getByText('Trash is empty')).toBeVisible();
  await expect(page.getByTestId('notes-trash-count')).toHaveText('0');
  expect((await api(page).get(`/api/notes/${a}`)).status()).toBe(404);
  expect((await api(page).get(`/api/notes/${b}`)).status()).toBe(404);
});
