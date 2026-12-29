import { expect, test, type Page } from '@playwright/test';
import { signIn } from './auth';

/**
 * End-to-end coverage of the M4 due-soon slice:
 *  1. Due card + month-view badge + week-view dot for an uncompleted memo
 *     due today; completing it clears all of them (A59/A60/E69).
 *  2. Browser notification: a recording Notification stub stands in for the
 *     headless browser (which has no notification UI); the app must fire
 *     exactly one notification per due instance per session, including
 *     across reloads (A61/E68). Simulated via Playwright init script —
 *     reported as simulation, not a real OS notification.
 *  3. Degradation: without granted permission the app stays fully usable
 *     and offers no permission prompt (E65/E66).
 */

function pad(value: number) {
  return String(value).padStart(2, '0');
}

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const chip = (page: Page, title: string) => page.getByTestId('memo-chip').filter({ hasText: title });

async function createDueTodayMemo(page: Page, title: string, token: string): Promise<void> {
  const today = new Date();
  const res = await page.request.post('/api/memos', {
    headers: { Authorization: `Bearer ${token}` },
    data: { id: crypto.randomUUID(), title, date: dayKey(today) },
  });
  expect(res.ok(), await res.text()).toBeTruthy();
}

async function openCalendar(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByTestId('host-nav').getByRole('button', { name: 'Calendar', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'Week', exact: true })).toBeVisible();
}

/**
 * Installs a recording Notification stub before any page script runs. The
 * record lives in localStorage so it survives reloads within the test (a
 * window-level array would be reset when the init script re-runs).
 */
const STUB_STORAGE_KEY = '__m4_notify_stub';

function notificationStubInitScript(page: Page): void {
  void page.addInitScript((storageKey) => {
    class FakeNotification {
      static permission = 'granted';
      static async requestPermission() {
        return 'granted';
      }
      onclick: (() => void) | null = null;
      data: unknown;
      constructor(title: string, options?: { body?: string; data?: unknown }) {
        this.data = options?.data;
        (window as unknown as { __m4_last_notification: unknown }).__m4_last_notification = this;
        const raw = localStorage.getItem(storageKey);
        const shows: { title: string; body?: string }[] = raw ? JSON.parse(raw) : [];
        shows.push({ title, body: options?.body });
        localStorage.setItem(storageKey, JSON.stringify(shows));
      }
      close() {
        (window as unknown as { __m4_last_notification: unknown }).__m4_last_notification = null;
      }
    }
    (window as unknown as { Notification: unknown }).Notification = FakeNotification;
  }, STUB_STORAGE_KEY);
}

async function notifiedShows(page: Page): Promise<{ title: string; body?: string }[]> {
  return page.evaluate((storageKey) => {
    const raw = localStorage.getItem(storageKey);
    return raw ? (JSON.parse(raw) as { title: string; body?: string }[]) : [];
  }, STUB_STORAGE_KEY);
}

test('due card, badges and completing the instance clears them (A59/A60/E69)', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('chpli2-language', 'en'));
  const token = await signIn(page, `e2e-m4-${Date.now()}-a`);
  await createDueTodayMemo(page, 'M4-due-today', token);

  await openCalendar(page);

  // Sidebar due card lists the instance as due today.
  const card = page.getByTestId('due-card');
  const entry = card.getByTestId('due-item').filter({ hasText: 'M4-due-today' });
  await expect(entry).toBeVisible();
  await expect(entry).toContainText('Today');

  // Week view: red dot on today's column header only.
  await expect(page.getByTestId('day-due-dot')).toHaveCount(1);

  // Month view: 今 badge on today's cell only.
  await page.getByRole('tab', { name: 'Month', exact: true }).click();
  const badge = page.getByTestId('month-due-badge');
  await expect(badge).toHaveCount(1);
  const badgeDay = await badge
    .first()
    .evaluate((el) => el.closest('[data-day]')?.getAttribute('data-day'));
  expect(badgeDay).toBe(dayKey(new Date()));

  // Clicking the due card entry opens the instance editor and jumps to day view.
  await entry.click();
  await expect(page.getByRole('tab', { name: 'Day', exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page.getByTestId('side-panel-panel')).toBeVisible();
  await expect(chip(page, 'M4-due-today')).toBeVisible();

  // Complete the instance: card empties, badge and dot disappear (E69).
  await page.keyboard.press('Escape');
  await chip(page, 'M4-due-today').getByRole('checkbox').click();
  await expect(card).toContainText('Nothing due');
  await expect(page.getByTestId('month-due-badge')).toHaveCount(0);
});

test('browser notification fires once per due instance per session (A61/E68, simulated)', async ({
  browser,
}) => {
  // Fresh context so the stub owns window.Notification before app boot.
  const context = await browser.newContext();
  const page = await context.newPage();
  notificationStubInitScript(page);
  await page.addInitScript(() => localStorage.setItem('chpli2-language', 'en'));

  const token = await signIn(page, `e2e-m4-${Date.now()}-b`);
  await createDueTodayMemo(page, 'M4-notify-me', token);
  await openCalendar(page);

  // Exactly one notification for the due instance (patient poll: cold
  // module-federation boot can take a few seconds).
  await expect
    .poll(async () => (await notifiedShows(page)).length, { timeout: 20_000 })
    .toBe(1);
  const first = (await notifiedShows(page))[0]!;
  expect(first.title).toBe('Memo due');
  expect(first.body).toContain('M4-notify-me');

  // Reload (same session): no duplicate notification (E68).
  await page.reload();
  await page.getByTestId('host-nav').getByRole('button', { name: 'Calendar', exact: true }).click();
  await expect(chipStable(page)).toBeVisible();
  await page.waitForTimeout(1500);
  expect((await notifiedShows(page)).length).toBe(1);

  // Completing the instance must not re-notify.
  await chip(page, 'M4-notify-me').getByRole('checkbox').click();
  await page.waitForTimeout(1500);
  expect((await notifiedShows(page)).length).toBe(1);

  await context.close();
});

function chipStable(page: Page) {
  return page.getByTestId('due-card').getByTestId('due-item').filter({ hasText: 'M4-notify-me' });
}

test('clicking a notification opens the exact memo instance (M-03)', async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  notificationStubInitScript(page);
  await page.addInitScript(() => localStorage.setItem('chpli2-language', 'en'));

  const token = await signIn(page, `e2e-m4-${Date.now()}-d`);
  await createDueTodayMemo(page, 'M4-deep-link', token);
  await openCalendar(page);
  await expect
    .poll(async () => (await notifiedShows(page)).length, { timeout: 20_000 })
    .toBe(1);

  // Switch away so the click must choose the memo's day and open its editor.
  await page.getByRole('tab', { name: 'Month', exact: true }).click();
  await page.evaluate(() => {
    const notice = (window as unknown as { __m4_last_notification: { onclick: (() => void) | null } })
      .__m4_last_notification;
    notice.onclick?.();
  });

  await expect(page.getByRole('tab', { name: 'Day', exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  const panel = page.getByTestId('side-panel-panel');
  await expect(panel).toBeVisible();
  await expect(panel.getByRole('textbox', { name: 'Title' })).toHaveValue('M4-deep-link');

  await context.close();
});

test('notification click returns from another module and opens the memo (M-03)', async ({
  browser,
}) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  notificationStubInitScript(page);
  await page.addInitScript(() => localStorage.setItem('chpli2-language', 'en'));

  const token = await signIn(page, `e2e-m4-${Date.now()}-e`);
  await createDueTodayMemo(page, 'M4-cross-module', token);
  await openCalendar(page);
  await expect
    .poll(async () => (await notifiedShows(page)).length, { timeout: 20_000 })
    .toBe(1);

  // Calendar unmounts; the pending notification must still navigate back.
  await page.getByTestId('host-nav').getByRole('button', { name: 'Notes', exact: true }).click();
  await expect(page.getByTestId('notes-sidebar')).toBeVisible();
  await page.evaluate(() => {
    const notice = (window as unknown as { __m4_last_notification: { onclick: (() => void) | null } })
      .__m4_last_notification;
    notice.onclick?.();
  });

  await expect(page.getByRole('tab', { name: 'Day', exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  const panel = page.getByTestId('side-panel-panel');
  await expect(panel.getByRole('textbox', { name: 'Title' })).toHaveValue('M4-cross-module');
  await context.close();
});

test('degrades silently without notification permission (E65/E66)', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('chpli2-language', 'en'));
  const token = await signIn(page, `e2e-m4-${Date.now()}-c`);
  await createDueTodayMemo(page, 'M4-no-permission', token);
  await openCalendar(page);

  // Headless Chromium reports permission 'denied': no enable button, no crash.
  const card = page.getByTestId('due-card');
  await expect(card.getByTestId('due-item').filter({ hasText: 'M4-no-permission' })).toBeVisible();
  await expect(card.getByRole('button', { name: 'Enable browser notifications' })).toHaveCount(0);
  await expect(page.getByTestId('day-due-dot')).toHaveCount(1);
});

test('due-card click reveals the memo even when filters/search exclude it', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('chpli2-language', 'en'));
  const token = await signIn(page, `e2e-m4-${Date.now()}-f`);
  const today = dayKey(new Date());
  for (const [title, tags] of [
    ['M4-filtered-due', ['m4-due']],
    ['M4-other', ['m4-other']],
  ] as const) {
    const res = await page.request.post('/api/memos', {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: crypto.randomUUID(), title, date: today, tags },
    });
    expect(res.ok(), await res.text()).toBeTruthy();
  }
  await openCalendar(page);

  // An active tag filter excludes the due memo.
  await page.getByRole('checkbox', { name: 'm4-other 1' }).check();
  const card = page.getByTestId('due-card');
  await expect(card.getByTestId('due-item').filter({ hasText: 'M4-filtered-due' })).toBeVisible();
  await card.getByTestId('due-item').filter({ hasText: 'M4-filtered-due' }).click();
  await expect(page.getByRole('tab', { name: 'Day', exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page.getByTestId('memo-chip').filter({ hasText: 'M4-filtered-due' })).toBeVisible();

  // Search results would hide the calendar; opening a due item must reveal it.
  await page.keyboard.press('Escape');
  await page.getByRole('searchbox', { name: 'Search title, note, tags…' }).fill('M4-filtered');
  await expect(page.getByTestId('memo-search')).toBeVisible();
  await card.getByTestId('due-item').filter({ hasText: 'M4-filtered-due' }).click();
  await expect(page.getByTestId('memo-search')).toHaveCount(0);
  await expect(page.getByTestId('memo-chip').filter({ hasText: 'M4-filtered-due' })).toBeVisible();
});
