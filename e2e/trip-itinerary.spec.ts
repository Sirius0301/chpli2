import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { authedApi, signIn } from './auth';

/**
 * Travel I1: B-style day timeline with Activity/Meal/Note entries, Plan/Recall
 * fallback, inspector editing and guarded deletion. Places are API-seeded so
 * the UI path stays focused on itinerary entries.
 */

let authToken = '';
const http = (page: Page) => authedApi(page, authToken);

async function createTripWithThreeDays(request: APIRequestContext, title: string) {
  const response = await request.post('/api/travel/trips', {
    data: { title, startDate: '2027-05-01', endDate: '2027-05-03' },
  });
  expect(response.status()).toBe(201);
  return (await response.json()) as { id: string };
}

async function openTrip(page: Page, title: string): Promise<void> {
  await page.goto('/');
  await page.getByTestId('host-nav').getByRole('button', { name: 'Travel', exact: true }).click();
  await page.getByRole('button', { name: `Open ${title}` }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'Schedule' })).toBeVisible();
}

async function openTypePicker(page: Page, type: 'Activity' | 'Meal' | 'Note' | 'Stay'): Promise<void> {
  await page.getByRole('button', { name: 'Add item', exact: true }).click();
  const picker = page.getByRole('dialog', { name: 'Add item' });
  await expect(picker).toBeVisible();
  await picker.getByRole('button', { name: new RegExp(`^${type}`) }).click();
}

test.beforeEach(async ({ page }) => {
  authToken = await signIn(
    page,
    `it-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
  );
  await page.addInitScript(() => localStorage.setItem('chpli2-language', 'en'));
});

test('day timeline edits activity, meal and note with Plan/Recall fallback and guarded delete', async ({
  page,
}) => {
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const title = `E2E-Itinerary-${stamp}`;
  await createTripWithThreeDays(http(page), title);
  await openTrip(page, title);

  await expect(page.getByRole('button', { name: /D1/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /D2/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /D3/ })).toBeVisible();

  await openTypePicker(page, 'Activity');
  const activityDialog = page.getByRole('dialog', { name: 'Add activity' });
  await expect(activityDialog).toBeVisible();
  await activityDialog.getByLabel(/^Title/).fill('Jodlerfest Basel');
  await activityDialog.getByRole('combobox', { name: 'Time of day' }).selectOption('AFTERNOON');
  await activityDialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('dialog', { name: 'Add activity' })).toHaveCount(0);

  await openTypePicker(page, 'Meal');
  const mealDialog = page.getByRole('dialog', { name: 'Add meal' });
  await expect(mealDialog).toBeVisible();
  await mealDialog.getByLabel(/^Restaurant/).fill('Römer Pils');
  await mealDialog.getByRole('combobox', { name: 'Meal type' }).selectOption('DINNER');
  await mealDialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('dialog', { name: 'Add meal' })).toHaveCount(0);

  await openTypePicker(page, 'Note');
  const noteDialog = page.getByRole('dialog', { name: 'Add note' });
  await expect(noteDialog).toBeVisible();
  await noteDialog.getByLabel(/^Title/).fill('Day one note');
  await noteDialog.getByLabel(/^Body/).fill('- Arrived\n- Dinner');
  await noteDialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('dialog', { name: 'Add note' })).toHaveCount(0);

  await openTypePicker(page, 'Stay');
  const stayDialog = page.getByRole('dialog', { name: 'Add stay' });
  await expect(stayDialog).toBeVisible();
  await stayDialog.getByLabel(/^Stay name/).fill('Ryokan E2E');
  await stayDialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('dialog', { name: 'Add stay' })).toHaveCount(0);

  await expect(page.getByRole('button', { name: /Jodlerfest Basel/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Römer Pils/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Day one note/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Ryokan E2E/ })).toBeVisible();

  await page.getByRole('tab', { name: 'Recall' }).click();
  await expect(page.getByText('From plan').first()).toBeVisible();
  await page.getByRole('tab', { name: 'Plan' }).click();
  await expect(page.getByText('From plan')).toHaveCount(0);

  await page.getByRole('button', { name: /Jodlerfest Basel/ }).click();
  const inspector = page.getByRole('complementary', { name: 'Item properties' });
  await expect(inspector).toBeVisible();
  await inspector.getByRole('button', { name: 'Edit' }).click();
  const editDialog = page.getByRole('dialog', { name: 'Edit activity' });
  await editDialog.getByLabel(/^Title/).fill('Jodlerfest Basel (edited)');
  await editDialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('dialog', { name: 'Edit activity' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Jodlerfest Basel \(edited\)/ })).toBeVisible();

  await page.getByRole('button', { name: /Jodlerfest Basel \(edited\)/ }).click();
  await inspector.getByRole('button', { name: 'Delete' }).click();
  const deleteDialog = page.getByRole('dialog', { name: 'Delete activity' });
  await expect(deleteDialog).toBeVisible();
  await deleteDialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(deleteDialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Jodlerfest Basel \(edited\)/ })).toBeVisible();

  await inspector.getByRole('button', { name: 'Delete' }).click();
  await page
    .getByRole('dialog', { name: 'Delete activity' })
    .getByRole('button', { name: 'Delete' })
    .click();
  await expect(page.getByRole('button', { name: /Jodlerfest Basel/ })).toHaveCount(0);
});
