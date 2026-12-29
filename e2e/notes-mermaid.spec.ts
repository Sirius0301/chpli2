import { expect, test, type Page } from '@playwright/test';
import { signIn } from './auth';

let authToken = '';

test.beforeEach(async ({ page }, testInfo) => {
  await page.addInitScript(() => {
    localStorage.setItem('chpli2-language', 'en');
  });
  authToken = await signIn(page, `e2e-mermaid-${Date.now()}-${testInfo.workerIndex}`);
  void authToken;
});

async function openNewNote(page: Page, title: string) {
  await page.goto('/');
  await page.getByTestId('host-nav').getByRole('button', { name: 'Notes', exact: true }).click();
  await page.getByRole('button', { name: 'New note' }).click();
  await page.getByPlaceholder('Enter a title', { exact: true }).fill(title);
  return page.getByPlaceholder('Write in Markdown…');
}

test('renders a Mermaid mind map from a fenced block', async ({ page }) => {
  const source = await openNewNote(page, 'Mermaid mind map');
  await source.fill(
    '```mermaid\nmindmap\n  root((CHPLI))\n    Notes\n      Mermaid\n    Memo\n```',
  );
  await page.getByRole('tab', { name: 'Preview' }).click();

  const diagram = page.getByTestId('mermaid-diagram');
  await expect(diagram).toHaveAttribute('data-state', 'ready', { timeout: 15_000 });
  await expect(diagram.locator('svg')).toBeVisible();
  await expect(diagram).toContainText('CHPLI');

  // Two XMind-like mindmap styles; Color is the default.
  await expect(diagram).toHaveAttribute('data-theme', 'color');
  const branchFill = () =>
    diagram
      .locator('svg')
      .evaluate((svg) => {
        const node = svg.querySelector('.mindmap-node.section-0 .node-bkg');
        return node ? getComputedStyle(node).fill : '';
      });
  expect(await branchFill()).toBe('rgb(224, 242, 254)');
  await page.getByTestId('mermaid-theme-minimal').click();
  await expect(diagram).toHaveAttribute('data-theme', 'minimal');
  await expect(diagram).toHaveAttribute('data-state', 'ready', { timeout: 15_000 });
  expect(await branchFill()).toBe('rgb(255, 255, 255)');

  // The immersive reading view uses the same Markdown surface.
  await page.getByRole('button', { name: 'Reading' }).click();
  const reading = page.getByRole('dialog', { name: 'Reading view' });
  await expect(reading.getByTestId('mermaid-diagram')).toHaveAttribute('data-state', 'ready', {
    timeout: 15_000,
  });
});

test('diagram picker inserts a mind map template', async ({ page }) => {
  const source = await openNewNote(page, 'Mermaid insert');
  await page.getByLabel('Insert diagram…').selectOption('mindmap');
  await expect(source).toHaveValue(/```mermaid\nmindmap\n  root\(\(Central topic\)\)/);
});

test('renders a Mermaid flowchart and keeps the source on parse errors', async ({ page }) => {
  const source = await openNewNote(page, 'Mermaid errors');
  await source.fill('```mermaid\nflowchart TD\n  A[Start] --> B[Done]\n```');
  await page.getByRole('tab', { name: 'Preview' }).click();
  await expect(page.getByTestId('mermaid-diagram')).toHaveAttribute('data-state', 'ready', {
    timeout: 15_000,
  });

  await page.getByRole('tab', { name: 'Edit', exact: true }).click();
  await source.fill('```mermaid\nnot a diagram\n```');
  await page.getByRole('tab', { name: 'Preview' }).click();
  await expect(page.getByTestId('mermaid-diagram')).toHaveAttribute('data-state', 'error', {
    timeout: 15_000,
  });
  await expect(page.getByRole('alert')).toContainText('source shown');
});
