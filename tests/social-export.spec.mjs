import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { decompressFrames, parseGIF } from 'gifuct-js';

test('exports a square looping LED preview alongside the native device GIF', async ({ page }) => {
  await page.route(/^https?:/, route => route.abort());
  await page.addInitScript(() => {
    const frame = Array(480).fill(0);
    frame[5 * 40 + 9] = 0xff0000;
    const next = Array(480).fill(0);
    next[5 * 40 + 27] = 0x00ff00;
    localStorage.setItem('netlight-studio-h6811-v1', JSON.stringify({ frames: [frame, next], fps: 6 }));
  });
  await page.goto(new URL('../dist/index.html', import.meta.url).href);
  await page.getByRole('button', { name: 'Show GIF View' }).click();

  async function download(name) {
    const pending = page.waitForEvent('download');
    await page.getByRole('button', { name, exact: true }).click();
    const file = await pending;
    const bytes = await readFile(await file.path());
    return { file, gif: parseGIF(Uint8Array.from(bytes).buffer) };
  }

  await expect(page.locator('#timeline-info')).toContainText('Timeline · H6811 · 40 × 12 · 0.33 s');
  await expect(page.locator('.delivery .primary:visible')).toHaveCount(1);
  const more = page.getByLabel('More export options');
  const alternative = 'Download high-res GIF for social media';
  const socialButton = page.getByRole('button', { name: alternative });
  await expect(socialButton).toBeHidden();
  await more.click();
  await expect(socialButton).toBeVisible();
  await socialButton.press('Escape');
  await expect(more).toBeFocused();
  await expect(socialButton).toBeHidden();

  const native = await download('Export GIF');
  expect([native.gif.lsd.width, native.gif.lsd.height]).toEqual([40, 12]);

  await more.click();
  const social = await download(alternative);
  await expect(socialButton).toBeHidden();
  expect(social.file.suggestedFilename()).toMatch(/-social\.gif$/);
  expect([social.gif.lsd.width, social.gif.lsd.height]).toEqual([1080, 1080]);
  expect(social.gif.frames.some(frame => frame.application?.id === 'NETSCAPE2.0')).toBe(true);
  const frames = decompressFrames(social.gif, true);
  expect(frames.map(frame => frame.delay)).toEqual([170, 160]);
  const pixel = (frame, x, y) => Array.from(frame.patch.slice((y * 1080 + x) * 4, (y * 1080 + x) * 4 + 3));
  const scale = 1016 / 40;
  const x = Math.floor(32 + 9.5 * scale);
  const y = Math.floor((1080 - 12 * scale) / 2 + 5.5 * scale);
  expect(pixel(frames[0], 0, 0)).toEqual([8, 9, 16]);
  expect(pixel(frames[0], x, y)[0]).toBeGreaterThan(145);
  expect(pixel(frames[0], x + 8, y)[0]).toBeLessThan(pixel(frames[0], x, y)[0]);
  expect(pixel(frames[1], x, y)[0]).toBeLessThan(60);
});
