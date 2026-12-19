import { test, expect } from '@playwright/test';

const editorUrl = new URL('../dist/index.html', import.meta.url).href;
const mockCheckout = 'https://www.buymeacoffee.com/netlight-studio-test';
const label = 'Buy me a coffee';

test('hides the unconfigured support link and keeps the editor usable', async ({ page }) => {
  await page.goto(editorUrl);
  const support = page.getByText(label, { exact: true });
  await support.evaluate(link => link.removeAttribute('href'));
  await expect(support).toBeHidden();
  await expect(page.getByRole('link', { name: label })).toHaveCount(0);

  await page.getByRole('button', { name: 'Blank frame' }).click();
  await expect(page.locator('#frame-count')).toHaveText('19 frames');
});

test('reveals the configured link and opens a mocked checkout on click', async ({ page, context }) => {
  let checkoutRequests = 0;
  await context.route(mockCheckout, async route => {
    checkoutRequests++;
    await route.fulfill({ contentType: 'text/html', body: '<h1>Mock checkout</h1>' });
  });

  await page.goto(editorUrl);
  // Replace the live destination before clicking so the test never opens a real checkout.
  await page.getByText(label, { exact: true }).evaluate((link, url) => {
    link.setAttribute('href', url);
  }, mockCheckout);
  const support = page.getByRole('link', { name: label });
  await expect(support).toBeVisible();
  await expect(support).toHaveAttribute('rel', 'noopener noreferrer');
  expect(checkoutRequests).toBe(0);

  const popupEvent = page.waitForEvent('popup');
  await support.click();
  const popup = await popupEvent;
  await expect(popup.getByRole('heading', { name: 'Mock checkout' })).toBeVisible();
  await expect(popup).toHaveURL(mockCheckout);
  expect(checkoutRequests).toBe(1);
  await expect(page).toHaveURL(editorUrl);
});

test('keeps the support link in the title bar on desktop and mobile', async ({ page }) => {
  await page.goto(editorUrl);
  const header = page.getByRole('banner');
  const support = header.getByRole('link', { name: label });
  const brand = header.locator('.brand');
  const model = header.getByLabel('Your Govee lights');
  const exportButton = page.locator('.editor').getByRole('button', { name: 'Export GIF' });
  await expect(page.getByRole('link', { name: label })).toHaveCount(1);

  for (const width of [1280, 320]) {
    await page.setViewportSize({ width, height: 720 });
    await expect(brand).toBeInViewport({ ratio: 1 });
    await expect(support).toBeInViewport({ ratio: 1 });
    await expect(model).toBeInViewport({ ratio: 1 });
    await expect(exportButton).toBeVisible();
    await expect(header.locator('#export')).toHaveCount(0);
  }

  await page.setViewportSize({ width: 1280, height: 720 });
  expect((await support.boundingBox()).x).toBeGreaterThan((await brand.boundingBox()).x);
  expect((await support.boundingBox()).x).toBeLessThan((await model.boundingBox()).x);

  const fontSize = locator => locator.evaluate(element => parseFloat(getComputedStyle(element).fontSize));
  expect(await fontSize(support)).toBeLessThan(await fontSize(brand));
  await page.keyboard.press('Tab');
  await expect(brand).toBeFocused();
  await expect(brand).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Tab');
  await expect(support).toBeFocused();
  await expect(support).toHaveCSS('outline-style', 'solid');
});

test('the logo and name return to Create with AI and keep the timeline', async ({ page }) => {
  await page.goto(editorUrl);
  const home = page.getByRole('link', { name: 'Netlight Studio home' });
  await expect(home.locator('.logo')).toHaveCount(1);
  await page.locator('#draw-mode').click();
  await page.locator('#add').click();
  const count = await page.locator('#frame-count').innerText();
  await home.locator('.logo').click();
  await expect(page.locator('#prompt-mode')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#preset-mode').click();
  await home.locator('.brand-light').click();
  await expect(page.locator('#prompt-mode')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#frame-count')).toHaveText(count);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});
