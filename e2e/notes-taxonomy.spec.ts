import { expect, test, type Page } from '@playwright/test';
import { authedApi, signIn } from './auth';

let token = '';

async function createNote(
  page: Page,
  title: string,
  body: Record<string, unknown>,
): Promise<string> {
  const id = crypto.randomUUID();
  const res = await authedApi(page, token).post('/api/notes', {
    data: { id, title, ...body },
  });
  expect(res.status(), await res.text()).toBe(201);
  return id;
}

async function openNotes(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Notes', exact: true }).click();
  await expect(page.getByTestId('notes-sidebar')).toBeVisible();
}

test.beforeEach(async ({ page }, testInfo) => {
  await page.addInitScript(() => localStorage.setItem('chpli2-language', 'en'));
  token = await signIn(page, `e2e-taxonomy-${Date.now()}-${testInfo.workerIndex}`);
});

test('renames/merges tags and removes a tag without deleting notes (N-02)', async ({ page }) => {
  const first = await createNote(page, 'Tag first', { tags: ['work', 'keep'] });
  const second = await createNote(page, 'Tag second', { tags: ['work', 'job'] });
  await openNotes(page);

  const work = page.locator('[data-kind="tag"][data-value="work"]');
  await expect(work).toContainText('work');
  await expect(work).toContainText('2');

  await page.getByRole('button', { name: 'Rename tag work' }).click();
  const renameInput = page.getByRole('textbox', { name: 'Rename tag work' });
  await renameInput.fill('job');
  await renameInput.press('Enter');

  const job = page.locator('[data-kind="tag"][data-value="job"]');
  await expect(job).toContainText('2');
  await expect(page.locator('[data-kind="tag"][data-value="work"]')).toHaveCount(0);

  const keep = page.locator('[data-kind="tag"][data-value="keep"]');
  await keep.getByRole('button', { name: 'Delete tag keep' }).click();
  await keep.getByRole('button', { name: 'Delete tag keep' }).click();
  await expect(page.locator('[data-kind="tag"][data-value="keep"]')).toHaveCount(0);

  const firstNote = await authedApi(page, token).get(`/api/notes/${first}`);
  const secondNote = await authedApi(page, token).get(`/api/notes/${second}`);
  expect((firstNote).ok()).toBeTruthy();
  expect(((await firstNote.json()) as { tags: string[] }).tags).toEqual(['job']);
  expect(((await secondNote.json()) as { tags: string[] }).tags).toEqual(['job']);
});

test('renames/merges categories and deleting one makes notes uncategorized (N-02)', async ({ page }) => {
  const tech = await createNote(page, 'Category tech', { category: 'Tech' });
  const technology = await createNote(page, 'Category technology', { category: 'Technology' });
  await openNotes(page);

  await page.getByRole('button', { name: 'Rename category Tech', exact: true }).click();
  const renameInput = page.getByRole('textbox', { name: 'Rename category Tech' });
  await renameInput.fill('Technology');
  await renameInput.press('Enter');

  const merged = page.locator('[data-kind="category"][data-value="Technology"]');
  await expect(merged).toContainText('2');

  await merged.getByRole('button', { name: 'Delete category Technology' }).click();
  await merged.getByRole('button', { name: 'Delete category Technology' }).click();
  await expect(page.locator('[data-kind="category"][data-value="Technology"]')).toHaveCount(0);

  const first = (await (await authedApi(page, token).get(`/api/notes/${tech}`)).json()) as {
    category: string | null;
  };
  const second = (await (await authedApi(page, token).get(`/api/notes/${technology}`)).json()) as {
    category: string | null;
  };
  expect(first.category).toBeNull();
  expect(second.category).toBeNull();
});
