import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';

test('idea generation follows the active story without sending or overwriting authored text', async ({ page }) => {
  const requests = [];
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'https://studio.test') return route.abort();
    if (url.pathname === '/api/prompt-inspiration') {
      requests.push(route.request().postDataJSON());
      if (requests.length > 1) return route.fulfill({ status: 429, body: '' });
      return route.fulfill({ json: { prompt: '1. Fox arrives. 2. Fox sniffs. 3. Fox waves.' } });
    }
    const name = url.pathname.slice(1) || 'index.html';
    if (!/^[a-z0-9.-]+\.(html|js|css)$/i.test(name)) return route.abort();
    return route.fulfill({ path: fileURLToPath(new URL('../dist/' + name, import.meta.url)) });
  });
  await page.goto('https://studio.test/');
  const field = key => page.locator('[data-story="' + key + '"]');
  await page.locator('#art-prompt').fill('private idea');
  await field('parts').selectOption('3');
  await page.locator('#advanced > summary').click();
  await page.locator('#beats > summary').click();
  await field('text0').fill('private setup');
  await page.locator('#prompt-extras > summary').click();
  await page.locator('#generate-prompt-idea').click();
  await expect(page.locator('#prompt-idea-text')).toContainText('3. Fox waves.');
  expect(requests[0].story).toMatchObject({ parts:3, frames:90, fps:6, scenes:[24,24,24], loop:'Return pan' });
  expect(JSON.stringify(requests)).not.toContain('private');
  await expect(page.locator('#art-prompt')).toHaveValue('private idea');
  await page.locator('#use-prompt-idea').click();
  await expect(page.locator('#art-prompt')).toHaveValue(/3\. Fox waves/);
  await expect(field('text0')).toHaveValue('private setup');
  await field('parts').selectOption('2');
  await page.locator('#generate-prompt-idea').click();
  await expect(page.locator('#prompt-idea-category')).toContainText('2-part story');
  expect(requests[1].story).toMatchObject({ parts:2, frames:60, scenes:[24,24] });
});

test('model unavailability uses a built-in idea and preserves the authored draft', async ({ page }) => {
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'https://studio.test') return route.abort();
    if (url.pathname === '/api/prompt-inspiration') return route.fulfill({ status: 503, json: { error: 'Inspiration is unavailable.' } });
    const name = url.pathname.slice(1) || 'index.html';
    if (!/^[a-z0-9.-]+\.(html|js|css)$/i.test(name)) return route.abort();
    return route.fulfill({ path: fileURLToPath(new URL('../dist/' + name, import.meta.url)) });
  });
  await page.goto('https://studio.test/');
  await page.locator('#art-prompt').fill('Keep my authored idea');
  await page.locator('#prompt-extras > summary').click();
  await page.locator('#generate-prompt-idea').click();
  await expect(page.locator('#prompt-idea-feedback')).toContainText('built-in idea instead');
  await expect(page.locator('#prompt-idea-text')).not.toBeEmpty();
  await expect(page.locator('#use-prompt-idea')).toBeEnabled();
  await expect(page.locator('#art-prompt')).toHaveValue('Keep my authored idea');
});
