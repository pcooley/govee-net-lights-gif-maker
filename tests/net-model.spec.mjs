import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
import { decompressFrames, parseGIF } from 'gifuct-js';

const editorUrl = new URL('../dist/index.html', import.meta.url).href;

async function exportGif(page, button, width, frameCount) {
  const downloadEvent = page.waitForEvent('download');
  await button.click();
  const bytes = await readFile(await (await downloadEvent).path());
  const gif = parseGIF(Uint8Array.from(bytes).buffer);
  expect([gif.lsd.width, gif.lsd.height]).toEqual([width, 12]);
  if (frameCount !== undefined) expect(decompressFrames(gif, true)).toHaveLength(frameCount);
}

test.beforeEach(async ({ page }) => {
  await page.route(/^https?:/, route => route.abort());
});

test('defaults to H6811 and keeps each model’s timeline and draft across visits', async ({ page }) => {
  await page.addInitScript(() => {
    const key = 'netlight-studio-h6811-v1';
    if (localStorage.getItem(key)) return;
    const legacyFrame = Array(480).fill(0);
    legacyFrame[479] = 0xff0000;
    localStorage.setItem(key, JSON.stringify({ frames: [legacyFrame, legacyFrame], fps: 4 }));
  });
  await page.goto(editorUrl);
  const selector = page.getByLabel('Your Govee lights');
  const count = page.locator('#frame-count');
  const canvas = page.locator('#canvas');
  const prompt = page.getByLabel('What should appear and how should it move?');
  const response = page.getByLabel('AI response JSON');
  const exportButton = page.getByRole('button', { name: 'Export GIF' });
  await expect(selector).toHaveValue('H6811');
  await expect(canvas).toHaveAttribute('width', '800');
  await expect(count).toHaveText('2 frames');
  await prompt.fill('Wide winter scene');
  await exportGif(page, exportButton, 40, 2);

  await selector.selectOption('H6810');
  await expect(canvas).toHaveAttribute('width', '400');
  await expect(canvas).toHaveAttribute('height', '240');
  await expect(count).toHaveText('18 frames');
  await expect(prompt).toHaveValue('');
  await prompt.fill('A blue light in the corner');
  await page.getByRole('button', { name: 'Copy AI prompt' }).click();
  await expect(page.locator('#built-prompt')).toHaveValue(/H6810/);
  const animation = x => JSON.stringify({
    palette: { A: '#44aaff' }, background: [], frames: [[[x, 11, 'A']], [], []]
  });
  await response.fill(animation(20));
  await page.getByRole('button', { name: 'Check response' }).click();
  await expect(page.locator('#import-feedback')).toContainText('20 × 12');
  await expect(page.getByLabel('Instructions to send to your AI')).toHaveValue(/20 × 12 grid for the Govee H6810/);
  await response.fill(animation(19));

  await selector.selectOption('H6811');
  await expect(prompt).toHaveValue('Wide winter scene');
  await expect(count).toHaveText('2 frames');
  await expect(response).toHaveValue('');
  await expect(page.locator('#apply-prompt-step')).toBeHidden();
  await selector.selectOption('H6810');
  await expect(response).toHaveValue(animation(19));
  await page.getByRole('button', { name: 'Check response' }).click();
  await page.getByRole('button', { name: 'Remove existing frames and import' }).click();
  await expect(count).toHaveText('3 frames');

  await page.reload();
  await expect(selector).toHaveValue('H6810');
  await expect(count).toHaveText('3 frames');
  await expect(prompt).toHaveValue('A blue light in the corner');
  await exportGif(page, exportButton, 20, 3);
  await selector.selectOption('H6811');
  await page.reload();
  await expect(selector).toHaveValue('H6811');
  await expect(count).toHaveText('2 frames');
});

test('preset and scrolling previews and downloads use the selected layout', async ({ page }) => {
  await page.goto(editorUrl);
  await page.getByRole('button', { name: 'Browse presets' }).click();
  await expect(page.locator('#preset-preview')).toHaveAttribute('width', '400');
  await page.getByLabel('Your Govee lights').selectOption('H6810');
  await expect(page.locator('#preset-preview')).toHaveAttribute('width', '200');
  await exportGif(page, page.locator('#preset-download'), 20);
  await page.getByRole('button', { name: 'Scrolling text', exact: true }).click();
  await expect(page.locator('#scroll-canvas')).toHaveAttribute('width', '400');
  await exportGif(page, page.locator('#scroll-download'), 20);
  await page.getByLabel('Your Govee lights').selectOption('H6811');
  await expect(page.locator('#scroll-canvas')).toHaveAttribute('width', '800');
  await exportGif(page, page.locator('#scroll-download'), 40);
});

test('defaults to Net View and restores each canvas view after the house preview', async ({ page }) => {
  await page.goto(editorUrl);
  const canvas = page.locator('#canvas');
  const showHouse = page.getByRole('button', { name: 'Show on House', exact: true });
  const exitHouse = page.getByRole('button', { name: 'Exit House Preview', exact: true });
  const showGif = page.getByRole('button', { name: 'Show GIF View', exact: true });
  const showNet = page.getByRole('button', { name: 'Show Net View', exact: true });

  await expect(canvas).toHaveAccessibleName(/Net View/);
  await expect(showGif).toBeVisible();
  await showHouse.click();
  await expect(canvas).toHaveAccessibleName(/House preview/);
  await expect(canvas).toHaveAttribute('height', '430');
  await exitHouse.click();
  await expect(canvas).toHaveAccessibleName(/Net View/);

  await showGif.click();
  await expect(canvas).toHaveAccessibleName(/GIF View/);
  await showHouse.click();
  await exitHouse.click();
  await expect(canvas).toHaveAccessibleName(/GIF View/);
  await expect(canvas).toHaveAttribute('height', '240');

  await page.getByRole('button', { name: 'Draw by hand' }).click();
  await expect(page.getByRole('button', { name: 'Grid', exact: true })).toBeVisible();
  await showNet.click();
  await expect(page.getByRole('button', { name: 'Grid', exact: true })).toBeHidden();
  await expect(canvas).toHaveAttribute('tabindex', '0');
  await page.getByLabel('Custom drawing color').fill('#ff00ff');
  await canvas.press('Space');
  await showGif.click();
  const paintedPixel = await canvas.evaluate(element =>
    Array.from(element.getContext('2d').getImageData(10, 10, 1, 1).data)
  );
  expect(paintedPixel).toEqual([255, 0, 255, 255]);
});
