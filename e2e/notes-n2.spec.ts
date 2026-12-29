import { expect, test, type Page } from '@playwright/test';
import { authedApi, signIn } from './auth';

/**
 * End-to-end coverage of the Notes N2 slice: full-text search (A76), wiki
 * links + backlinks (A77/A78), version history with restore-as-new-revision
 * (A79) and image attachments (A80).
 */

let authToken = '';
const http = (page: Page) => authedApi(page, authToken);

const PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

async function seed(page: Page): Promise<{ alphaId: string; betaId: string }> {
  const alphaId = crypto.randomUUID();
  const betaId = crypto.randomUUID();
  const notes = [
    { id: alphaId, title: 'Alpha hub', body: '# Alpha\n\ncore content', tags: ['core'] },
    { id: betaId, title: 'Beta pointer', body: `References [[${alphaId}]]`, tags: ['link'] },
    { id: crypto.randomUUID(), title: 'Grocery list', body: 'milk eggs', tags: ['personal'] },
  ];
  for (const n of notes) {
    const res = await http(page).post('/api/notes', { data: n });
    expect(res.ok(), `${n.title}: ${await res.text()}`).toBeTruthy();
  }
  return { alphaId, betaId };
}

test.beforeEach(async ({ page }, testInfo) => {
  await page.addInitScript(() => localStorage.setItem('chpli2-language', 'en'));
  authToken = await signIn(page, `e2e-n2-${Date.now()}-${testInfo.workerIndex}`);
});

async function openNotes(page: Page) {
  await page.goto('/');
  await page.getByTestId('host-nav').getByRole('button', { name: 'Notes', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Notes', exact: true })).toBeVisible();
}

test('full-text search across title, body and tags (A76)', async ({ page }) => {
  await seed(page);
  await openNotes(page);

  // Title hit.
  await page.getByLabel('Search title, body, tags…').fill('grocery');
  const grocery = page.getByTestId('note-card').filter({ hasText: 'Grocery list' });
  await expect(grocery).toBeVisible();
  await expect(grocery.locator('mark')).toContainText('Grocery');
  await expect(page.getByTestId('note-card').filter({ hasText: 'Alpha hub' })).toHaveCount(0);

  // Body hit (case-insensitive).
  await page.getByLabel('Search title, body, tags…').fill('CORE');
  const alpha = page.getByTestId('note-card').filter({ hasText: 'Alpha hub' });
  await expect(alpha).toBeVisible();
  await expect(alpha.locator('mark').first()).toContainText('core');
  await expect(page.getByTestId('note-card').filter({ hasText: 'Grocery list' })).toHaveCount(0);

  // Tag hit.
  await page.getByLabel('Search title, body, tags…').fill('personal');
  const personal = page.getByTestId('note-card').filter({ hasText: 'Grocery list' });
  await expect(personal).toBeVisible();
  await expect(personal.locator('mark')).toContainText('personal');
  await expect(page.getByTestId('note-card').filter({ hasText: 'Alpha hub' })).toHaveCount(0);
});

test('wiki link navigation and backlinks panel (A77/A78)', async ({ page }) => {
  await seed(page);
  await openNotes(page);

  // Preview renders [[id]] as the target's title; clicking opens it.
  await page.getByTestId('note-card').filter({ hasText: 'Beta pointer' }).click();
  await page.getByRole('tab', { name: 'Preview', exact: true }).click();
  const link = page.getByTestId('preview').getByRole('button', { name: 'Alpha hub' });
  await expect(link).toBeVisible();
  await link.click();
  await expect(page.getByPlaceholder('Enter a title', { exact: true })).toHaveValue('Alpha hub');

  // The target shows the backlink context (N-05); clicking it returns to the referrer.
  await page.getByRole('button', { name: /Backlinks/ }).click();
  const panel = page.getByTestId('backlinks-panel');
  await expect(panel).toContainText('Beta pointer');
  await expect(panel).toContainText('References');
  await expect(panel).toContainText('[[Alpha hub]]');
  await panel.getByRole('button', { name: /Beta pointer/ }).click();
  await expect(page.getByPlaceholder('Enter a title', { exact: true })).toHaveValue('Beta pointer');

  // The referrer lists its outlinks with the same context and can follow them (N-05).
  await page.getByRole('button', { name: /Outlinks/ }).click();
  const outPanel = page.getByTestId('outlinks-panel');
  await expect(outPanel).toContainText('Alpha hub');
  await expect(outPanel).toContainText('References');
  await outPanel.getByRole('button', { name: /Alpha hub/ }).click();
  await expect(page.getByPlaceholder('Enter a title', { exact: true })).toHaveValue('Alpha hub');
});

test('version history: edits create versions; restore rolls back as a new revision (A79)', async ({ page }) => {
  await seed(page);
  await openNotes(page);

  await page.getByTestId('note-card').filter({ hasText: 'Alpha hub' }).click();
  const bodyOnServer = () =>
    page.request
      .get('/api/notes', { headers: { Authorization: `Bearer ${authToken}` } })
      .then(async (res) => {
        const notes = (await res.json()) as { title: string; body: string }[];
        return notes.find((n) => n.title === 'Alpha hub')?.body;
      });
  // Wait for each autosave round-trip: the "Saved" label alone may predate
  // the actual PATCH, and the debounce coalesces rapid edits into one save.
  await page.getByPlaceholder('Write in Markdown…').fill('second version content');
  await expect.poll(bodyOnServer, { timeout: 10_000 }).toBe('second version content');
  await page.getByPlaceholder('Write in Markdown…').fill('third version content');
  await expect.poll(bodyOnServer, { timeout: 10_000 }).toBe('third version content');

  // History lists versions; restoring v1 rolls back the body.
  await page.getByRole('button', { name: 'Versions' }).click();
  const panel = page.getByTestId('versions-panel');
  await expect(panel).toContainText('Autosave creates versions');
  await expect(panel).toContainText('versions');
  await expect(panel).toContainText('v3');
  await expect(panel).toContainText('v1');

  // Compare v1 with the current editor content (N-04).
  await panel.getByTestId('version-1').getByRole('button', { name: 'Compare' })
    .click();
  const diffDialog = page.getByRole('dialog', { name: 'Compare v1 with current' });
  await expect(diffDialog).toBeVisible();
  await expect(page.getByTestId('note-diff')).toContainText('third version content');
  await expect(page.getByTestId('note-diff')).toContainText('# Alpha');
  await diffDialog.getByRole('button', { name: 'Close' }).last().click();

  // v3 can compare against its previous version, not only the current draft.
  await panel.getByTestId('version-3').getByRole('button', { name: 'Compare' }).click();
  const previousDialog = page.getByRole('dialog', { name: 'Compare v3 with current' });
  await previousDialog.getByRole('button', { name: 'Previous v2' }).click();
  await expect(page.getByRole('dialog', { name: 'Compare v3 with v2' })).toBeVisible();
  await expect(page.getByTestId('note-diff')).toContainText('second version content');
  await page
    .getByRole('dialog', { name: 'Compare v3 with v2' })
    .getByRole('button', { name: 'Close' })
    .last()
    .click();

  await panel.getByTestId('version-1').getByRole('button', { name: 'Restore' }).click();
  await panel.getByTestId('version-1').getByRole('button', { name: 'Confirm restore?' }).click();

  await expect(page.getByPlaceholder('Write in Markdown…')).toHaveValue('# Alpha\n\ncore content');
  // The restore itself became a new version (v5): pre-restore snapshot + restore.
  await expect(page.getByTestId('versions-panel')).toContainText('v5');
});

test('image attachments upload, persist and delete (A80)', async ({ page }) => {
  await seed(page);
  await openNotes(page);
  await page.getByTestId('note-card').filter({ hasText: 'Alpha hub' }).click();
  await page.getByRole('button', { name: 'Images' }).click();
  await expect(page.getByTestId('side-panel-panel')).toBeVisible();

  const buffer = Buffer.from(PNG_BASE64, 'base64');
  await page.getByTestId('note-image-input').setInputFiles({
    name: 'note-img.png',
    mimeType: 'image/png',
    buffer,
  });
  await expect(page.getByTestId('note-image-item')).toHaveCount(1);

  // Reload: the attachment survives (the drawer starts closed after reload).
  await page.reload();
  await page.getByTestId('host-nav').getByRole('button', { name: 'Notes', exact: true }).click();
  await page.getByTestId('note-card').filter({ hasText: 'Alpha hub' }).click();
  await page.getByRole('button', { name: 'Images' }).click();
  await expect(page.getByTestId('note-image-item')).toHaveCount(1);

  // Two-step delete.
  await page.getByTestId('note-image-remove').click();
  await page.getByTestId('note-image-remove').click();
  await expect(page.getByTestId('note-image-item')).toHaveCount(0);
});
