import { expect, test } from '@playwright/test';
import { signIn } from './auth';

test.beforeEach(async ({ page }, testInfo) => {
  await page.addInitScript(() => localStorage.setItem('chpli2-language', 'en'));
  await signIn(page, `e2e-jump-${Date.now()}-${testInfo.workerIndex}`);
});

test('date picker jumps the calendar to the chosen day (M-04)', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Calendar', exact: true }).click();
  await expect(page.getByTestId('calendar-toolbar-title')).toBeVisible();

  const jump = page.getByLabel('Jump to date');
  await jump.fill('2026-12-25');
  await expect(jump).toHaveValue('2026-12-25');

  await page.getByRole('tab', { name: 'Day', exact: true }).click();
  await expect(page.getByTestId('calendar-toolbar-title')).toContainText('December 25, 2026');
  await expect(page.getByRole('tab', { name: 'Day', exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  );
});
