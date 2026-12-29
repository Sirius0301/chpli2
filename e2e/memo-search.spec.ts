import { expect, test, type Page } from '@playwright/test';
import { signIn } from './auth';

function pad(value: number) {
  return String(value).padStart(2, '0');
}

function todayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

let token = '';

async function createMemo(
  page: Page,
  title: string,
  extra: Record<string, unknown> = {},
): Promise<string> {
  const id = crypto.randomUUID();
  const res = await page.request.post('/api/memos', {
    headers: { Authorization: `Bearer ${token}` },
    data: { id, title, date: todayKey(), ...extra },
  });
  expect(res.ok(), await res.text()).toBeTruthy();
  return id;
}

async function openCalendar(page: Page) {
  await page.goto('/');
  await page.getByTestId('host-nav').getByRole('button', { name: 'Calendar', exact: true }).click();
  await expect(page.getByTestId('memo-sidebar')).toBeVisible();
}

test.beforeEach(async ({ page }, testInfo) => {
  await page.addInitScript(() => localStorage.setItem('chpli2-language', 'en'));
  token = await signIn(page, `e2e-search-${Date.now()}-${testInfo.workerIndex}`);
});

test('searches title, note and tags across the calendar window (M-01)', async ({ page }) => {
  await createMemo(page, 'Search needle alpha', { note: 'nothing' });
  await createMemo(page, 'Note match', { note: 'a needle in the note' });
  await createMemo(page, 'Tag match', { tags: ['needle'] });
  const completed = await createMemo(page, 'Completed needle');
  await page.request.put(`/api/memos/${completed}/completion`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { date: todayKey(), completed: true },
  });
  const deleted = await createMemo(page, 'Deleted needle');
  await page.request.delete(`/api/memos/${deleted}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  await openCalendar(page);
  const search = page.getByRole('searchbox', { name: 'Search title, note, tags…' });
  await search.fill('needle');
  await expect(page.getByTestId('memo-search')).toBeVisible();
  await expect(page.getByTestId('memo-search-item')).toHaveCount(4);
  await expect(page.getByTestId('memo-search')).toContainText('Search needle alpha');
  await expect(page.getByTestId('memo-search')).toContainText('Note match');
  await expect(page.getByTestId('memo-search')).toContainText('Tag match');
  await expect(page.getByTestId('memo-search')).toContainText('Completed needle');
  await expect(page.getByTestId('memo-search')).not.toContainText('Deleted needle');
  await expect(page.getByTestId('memo-search-item').filter({ hasText: 'Completed needle' })).toHaveAttribute(
    'data-completed',
    'true',
  );

  await page.getByTestId('memo-search-item').filter({ hasText: 'Search needle alpha' }).click();
  await expect(page.getByRole('tab', { name: 'Day', exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page.getByTestId('side-panel-panel').getByRole('textbox', { name: 'Title' })).toHaveValue(
    'Search needle alpha',
  );
});

test('shows an empty state and clears back to the calendar', async ({ page }) => {
  await openCalendar(page);
  const search = page.getByRole('searchbox', { name: 'Search title, note, tags…' });
  await search.fill('definitely-no-such-memo');
  await expect(page.getByTestId('memo-search')).toContainText('No matching memos');

  await page.getByRole('button', { name: 'Clear search' }).click();
  await expect(page.getByTestId('memo-search')).toHaveCount(0);
  await expect(page.getByRole('tab', { name: 'Week', exact: true })).toBeVisible();
});
