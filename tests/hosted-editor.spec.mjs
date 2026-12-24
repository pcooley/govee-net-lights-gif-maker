import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { decompressFrames, parseGIF } from 'gifuct-js';

const site = process.env.NETLIGHT_SMOKE_URL;
test.skip(!site, 'Set NETLIGHT_SMOKE_URL to run against a hosted editor.');

test('imports and exports a known animation over HTTPS', async ({ page }) => {
  const url = new URL(site);
  expect(url.protocol).toBe('https:');
  const response = await page.goto(url.href);
  expect(response?.ok()).toBe(true);
  expect(new URL(page.url()).protocol).toBe('https:');
  await expect(page.getByLabel('Your Govee lights')).toHaveValue('H6811');
  const skip = page.getByRole('button', { name: 'Skip tutorial', exact: true });
  if (await skip.isVisible()) await skip.click();

  const fixture = await readFile(new URL('../docs/fixtures/hosted-editor-smoke.json', import.meta.url));
  await page.locator('#animation-file').setInputFiles({
    name: 'animation.json', mimeType: 'application/json', buffer: fixture
  });
  await page.getByRole('button', { name: 'Remove existing frames and import', exact: true }).click();

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export GIF', exact: true }).click();
  const bytes = await readFile(await (await download).path());
  const gif = parseGIF(Uint8Array.from(bytes).buffer);
  expect([gif.lsd.width, gif.lsd.height]).toEqual([40, 12]);
  const frames = decompressFrames(gif, true);
  expect(frames).toHaveLength(2);
  expect(Array.from(frames[0].patch.slice(0, 4))).toEqual([255, 255, 255, 255]);
});
