import { expect, test } from '@playwright/test';
import { signIn } from './auth';

test.beforeEach(async ({ page }, testInfo) => {
  await page.addInitScript(() => localStorage.setItem('chpli2-language', 'en'));
  await signIn(page, `e2e-jump-${Date.now()}-${testInfo.workerIndex}`);
});

test('date picker jumps the calendar to the chosen day (M-04)', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('host-nav').getByRole('button', { name: 'Calendar', exact: true }).click();
  await expect(page.getByTestId('calendar-toolbar-title')).toBeVisible();

  const jump = page.getByLabel('Jump to date');
  await jump.fill('2026-12-25');
  await expect(jump).toHaveValue('2026-12-25');
  await expect(page.getByTestId('calendar-toolbar-title')).toContainText(
    '2026: Dec 20 – Dec 26, Week 51',
  );

  await page.getByRole('tab', { name: 'Day', exact: true }).click();
  await expect(page.getByTestId('calendar-toolbar-title')).toContainText('December 25, 2026');
  await expect(page.getByRole('tab', { name: 'Day', exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  );
});

test('toolbar controls stay inside the header at desktop and narrow widths (M-04 regression)', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByTestId('host-nav').getByRole('button', { name: 'Calendar', exact: true }).click();
  const toolbar = page.getByTestId('calendar-toolbar');
  const title = page.getByTestId('calendar-toolbar-title');
  const date = page.getByLabel('Jump to date');
  const views = page.getByRole('tablist');
  await expect(toolbar).toBeVisible();

  const metrics = async () => {
    const [tb, tt, dt, vw] = await Promise.all([
      toolbar.boundingBox(),
      title.boundingBox(),
      date.boundingBox(),
      views.boundingBox(),
    ]);
    const scrollOverflow = await toolbar.evaluate((el) => el.scrollWidth - el.clientWidth);
    return { tb: tb!, tt: tt!, dt: dt!, vw: vw!, scrollOverflow };
  };

  let m = await metrics();
  expect(m.scrollOverflow).toBeLessThanOrEqual(1);
  expect(m.tt.width).toBeGreaterThan(120);
  expect(m.tt.height).toBeLessThan(35);
  expect(m.dt.width).toBeLessThanOrEqual(160);
  expect(m.vw.width).toBeGreaterThan(100);
  expect(m.tb.height).toBeLessThan(80);
  expect(m.vw.x + m.vw.width).toBeLessThanOrEqual(m.tb.x + m.tb.width + 1);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(100);
  m = await metrics();
  expect(m.scrollOverflow).toBeLessThanOrEqual(1);
  expect(m.tt.height).toBeLessThan(45);
  expect(m.dt.width).toBeLessThanOrEqual(140);
  expect(m.vw.width).toBeGreaterThan(100);
  expect(m.tb.height).toBeLessThan(90);
  expect(m.dt.x + m.dt.width).toBeLessThanOrEqual(m.tb.x + m.tb.width + 1);
});

test('narrow screens default to a full-width calendar and open filters on demand', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByTestId('host-nav').getByRole('button', { name: 'Calendar', exact: true }).click();

  const main = page.getByTestId('workspace-main');
  await expect(page.getByRole('button', { name: 'Filters' })).toBeVisible();
  await expect(page.getByTestId('memo-sidebar')).toHaveCount(0);
  const full = await main.boundingBox();
  expect(full!.width).toBeGreaterThan(300);

  await page.getByRole('button', { name: 'Filters' }).click();
  await expect(page.getByTestId('memo-sidebar')).toBeVisible();
  const narrow = await main.boundingBox();
  expect(narrow!.width).toBeLessThan(250);

  await page.getByRole('button', { name: 'Filters' }).click();
  await expect(page.getByTestId('memo-sidebar')).toHaveCount(0);
  const restored = await main.boundingBox();
  expect(restored!.width).toBeGreaterThan(300);
});
