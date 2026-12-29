import { expect, test, type Page } from '@playwright/test';
import { authedApi, signIn } from './auth';

/** Travel I6: 390px smoke checks for home and the notes/expenses display tab. */
let authToken = '';

async function noTravelOverflow(page: Page) {
  const info = await page.evaluate(() => {
    const travel = document.querySelector('.travel-page') as HTMLElement | null;
    return {
      travelWidth: travel?.scrollWidth ?? null,
      travelClient: travel?.clientWidth ?? null,
    };
  });
  expect(info.travelWidth).not.toBeNull();
  expect(info.travelClient).not.toBeNull();
  expect((info.travelWidth ?? 0) - (info.travelClient ?? 1)).toBeLessThanOrEqual(1);
}

test.use({ viewport: { width: 390, height: 844 } });

test.beforeEach(async ({ page }) => {
  authToken = await signIn(
    page,
    `mb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
  );
  await page.addInitScript(() => localStorage.setItem('chpli2-language', 'en'));
});

test('Travel module content fits 390px even though Host chrome stays desktop-first', async ({
  page,
}) => {
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const title = `E2E-Mobile-${stamp}`;
  const tripResponse = await authedApi(page, authToken).post('/api/travel/trips', {
    data: { title, startDate: '2027-05-01', endDate: '2027-05-03', budgetMinor: 50000, budgetCurrency: 'EUR' },
  });
  expect(tripResponse.status()).toBe(201);
  const trip = (await tripResponse.json()) as { id: string };
  await authedApi(page, authToken).post(`/api/travel/trips/${trip.id}/expenses`, {
    data: {
      title: 'Lunch',
      category: 'FOOD',
      amountMinor: 1250,
      currency: 'EUR',
      date: '2027-05-01',
    },
  });

  await page.goto('/');
  await page.getByTestId('host-nav').getByRole('button', { name: 'Travel', exact: true }).click();
  await expect(page.getByRole('button', { name: `Open ${title}` })).toBeVisible();
  await noTravelOverflow(page);

  await page.getByRole('button', { name: `Open ${title}` }).click();
  await page.getByRole('tab', { name: 'Notes & expenses', exact: true }).click();
  await expect(page.getByText('Lunch').first()).toBeVisible();
  await noTravelOverflow(page);
});
