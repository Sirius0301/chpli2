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
  await page.getByTestId('host-nav').getByRole('button', { name: 'Notes', exact: true }).click();
  await expect(page.getByTestId('notes-sidebar')).toBeVisible();
}

test.beforeEach(async ({ page }, testInfo) => {
  await page.addInitScript(() => localStorage.setItem('chpli2-language', 'en'));
  token = await signIn(page, `e2e-taxonomy-${Date.now()}-${testInfo.workerIndex}`);
});

test('sidebar tag/category sections scroll vertically without horizontal overflow', async ({ page }) => {
  for (let i = 0; i < 18; i++) {
    await createNote(page, `Overflow ${i}`, {
      tags: [`tag-${String(i).padStart(2, '0')}`, 'shared'],
      category: `cat-${i % 5}`,
    });
  }
  await openNotes(page);
  const side = page.getByTestId('notes-sidebar');
  const box = await side.boundingBox();
  const scroll = await side.evaluate((el) => ({
    scrollWidth: el.scrollWidth,
    clientWidth: el.clientWidth,
  }));
  expect(scroll.scrollWidth).toBeLessThanOrEqual(scroll.clientWidth + 1);
  expect(box!.width).toBeGreaterThan(200);

  for (const id of ['notes-tag-list', 'notes-category-list']) {
    const list = page.getByTestId(id);
    const metrics = await list.evaluate((el) => ({
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
      overflowY: getComputedStyle(el).overflowY,
      overflowX: getComputedStyle(el).overflowX,
    }));
    expect(metrics.scrollHeight).toBeGreaterThan(metrics.clientHeight);
    expect(metrics.overflowY).toBe('auto');
    expect(metrics.overflowX).toBe('hidden');
  }
});

test('renames/merges tags and removes a tag without deleting notes (N-02)', async ({ page }) => {
  const first = await createNote(page, 'Tag first', { tags: ['work', 'keep'] });
  const second = await createNote(page, 'Tag second', { tags: ['work', 'job'] });
  await openNotes(page);

  const work = page.locator('[data-kind="tag"][data-value="work"]');
  await expect(work).toContainText('work');
  await expect(work).toContainText('2');

  await work.getByText('work', { exact: true }).click();
  const tagDialog = page.getByRole('dialog', { name: 'Edit tag' });
  await tagDialog.getByRole('textbox', { name: 'Name' }).fill('job');
  await tagDialog.getByRole('button', { name: 'Save' }).click();
  await expect(tagDialog).toHaveCount(0);

  const job = page.locator('[data-kind="tag"][data-value="job"]');
  await expect(job).toContainText('2');
  await expect(page.locator('[data-kind="tag"][data-value="work"]')).toHaveCount(0);

  const keep = page.locator('[data-kind="tag"][data-value="keep"]');
  await keep.getByText('keep', { exact: true }).click();
  const deleteTagDialog = page.getByRole('dialog', { name: 'Edit tag' });
  await deleteTagDialog.getByRole('button', { name: 'Delete', exact: true }).click();
  await deleteTagDialog.getByRole('button', { name: 'Confirm delete?' }).click();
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

  const sidebar = page.getByTestId('notes-sidebar');
  const techRow = sidebar.locator('[data-kind="category"][data-value="Tech"]');
  await techRow.getByText('Tech', { exact: true }).click();
  const categoryDialog = page.getByRole('dialog', { name: 'Edit category' });
  await categoryDialog.getByRole('textbox', { name: 'Name' }).fill('Technology');
  await categoryDialog.getByRole('button', { name: 'Save' }).click();
  await expect(categoryDialog).toHaveCount(0);

  const merged = sidebar.locator('[data-kind="category"][data-value="Technology"]');
  await expect(merged).toContainText('2');

  await merged.getByText('Technology', { exact: true }).click();
  const deleteCategoryDialog = page.getByRole('dialog', { name: 'Edit category' });
  await deleteCategoryDialog.getByRole('button', { name: 'Delete', exact: true }).click();
  await deleteCategoryDialog.getByRole('button', { name: 'Confirm delete?' }).click();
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
