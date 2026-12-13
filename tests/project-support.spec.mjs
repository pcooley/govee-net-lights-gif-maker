import { test, expect } from '@playwright/test';

const editorUrl = new URL('../dist/index.html', import.meta.url).href;
const mockCheckout = 'https://www.buymeacoffee.com/netlight-studio-test';
const label = 'Support this project';

test('hides the unconfigured support link and keeps the editor usable', async ({ page }) => {
  await page.goto(editorUrl);
  const support = page.getByText(label, { exact: true });
  await support.evaluate(link => link.removeAttribute('href'));
  await expect(support).toBeHidden();
  await expect(page.getByRole('link', { name: label })).toHaveCount(0);

  await page.getByRole('button', { name: 'Blank frame' }).click();
  await expect(page.locator('#frame-count')).toHaveText('2 frames');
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
