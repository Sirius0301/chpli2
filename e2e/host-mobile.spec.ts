import { expect, test, type Page } from '@playwright/test';
import { signIn } from './auth';

/**
 * R10: the Host shell at 390px. The shell chrome (sidebar-as-topbar, topbar
 * controls) and every module page must fit the viewport without horizontal
 * page overflow; navigation stays reachable inside the module strip.
 */

test.use({ viewport: { width: 390, height: 844 } });

async function expectNoPageOverflow(page: Page) {
  const info = await page.evaluate(() => {
    const root = document.documentElement;
    const viewport = window.innerWidth;
    const overflowers = Array.from(document.querySelectorAll('body *'))
      .map((el) => ({ el, rect: el.getBoundingClientRect() }))
      .filter(({ rect }) => rect.right > viewport + 1 || rect.left < -1)
      .slice(0, 5)
      .map(({ el }) => `${el.tagName.toLowerCase()}${el.className ? `.${String(el.className).split(' ')[0]}` : ''}`);
    return { scrollWidth: root.scrollWidth, clientWidth: root.clientWidth, overflowers };
  });
  expect(
    info.scrollWidth,
    `horizontal overflow: ${JSON.stringify(info.overflowers)}`,
  ).toBeLessThanOrEqual(info.clientWidth + 1);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('chpli2-language', 'en'));
  await signIn(page, `host-mobile-${Date.now()}`);
});

test('Host shell fits 390px and every module stays reachable', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('home-hero-title')).toBeVisible();
  await expect(page.getByRole('banner')).toBeVisible();
  await expectNoPageOverflow(page);

  // The seven-module strip scrolls inside the sidebar; each module opens and
  // its page stays inside the viewport at 390px.
  const nav = page.getByTestId('host-nav');
  const anchors = [
    ['Calendar', page.getByTestId('calendar-toolbar')],
    ['Travel', page.getByRole('heading', { name: 'Trips', exact: true })],
    ['Notes', page.getByRole('button', { name: 'New note', exact: false })],
    ['Bookmarks', page.getByRole('heading', { name: 'Bookmarks', exact: true })],
    ['Growth', page.getByRole('heading', { name: 'Growth & Career' })],
    ['Life Folder', page.getByRole('heading', { name: 'Life Folder', exact: true })],
  ] as const;
  for (const [name, ready] of anchors) {
    const item = nav.getByRole('button', { name, exact: true });
    await item.scrollIntoViewIfNeeded();
    await expect(item).toBeVisible();
    await item.click();
    await expect(ready).toBeVisible();
    await expectNoPageOverflow(page);
  }
});
