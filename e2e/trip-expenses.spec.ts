import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { authedApi, signIn } from './auth';

/** Travel I6: expense manager, budget/category summary and Notes/Expenses tab. */
let authToken = '';
const http = (page: Page) => authedApi(page, authToken);

async function createTrip(request: APIRequestContext, title: string) {
  const response = await request.post('/api/travel/trips', {
    data: {
      title,
      startDate: '2027-05-01',
      endDate: '2027-05-03',
      budgetMinor: 50000,
      budgetCurrency: 'EUR',
    },
  });
  expect(response.status()).toBe(201);
  return (await response.json()) as { id: string };
}

test.beforeEach(async ({ page }) => {
  authToken = await signIn(
    page,
    `ex-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
  );
  await page.addInitScript(() => localStorage.setItem('chpli2-language', 'en'));
});

test('records an expense and shows the budget/category summary', async ({ page }) => {
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const title = `E2E-Expense-${stamp}`;
  const trip = await createTrip(http(page), title);
  await http(page)
    .post(`/api/travel/trips/${trip.id}/notes`, {
      data: { title: 'Packing note', body: 'Passport and adapters', date: '2027-05-01' },
    })
    .then((response) => expect(response.status()).toBe(201));

  await page.goto('/');
  await page.getByTestId('host-nav').getByRole('button', { name: 'Travel', exact: true }).click();
  await page.getByRole('button', { name: `Open ${title}` }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByRole('button', { name: 'Add item', exact: true }).click();
  const picker = page.getByRole('dialog', { name: 'Add item' });
  await picker.getByRole('button', { name: /^Expenses/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Expenses' });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel(/^Title/).fill('Lunch');
  await dialog.getByLabel(/^Amount/).fill('125.00');
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(dialog.getByText('Lunch').first()).toBeVisible();
  await dialog.getByRole('button', { name: 'Close', exact: true }).last().click();

  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('tab', { name: 'Notes & expenses', exact: true }).click();
  await expect(page.getByText('Packing note')).toBeVisible();
  await expect(page.getByText('Lunch').first()).toBeVisible();
  await expect(page.getByText('€125.00').first()).toBeVisible();
  await expect(page.getByText('€500.00').first()).toBeVisible();
  await expect(page.getByText('25% used')).toBeVisible();
});
