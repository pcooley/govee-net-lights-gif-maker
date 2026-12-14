import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { decompressFrames, parseGIF } from 'gifuct-js';

const editorUrl = new URL('../dist/index.html', import.meta.url).href;
const profiles = [
  ['H70B1', 20, 26], ['H70B3', 20, 26], ['H70B4', 40, 26],
  ['H70B5', 60, 26], ['H70B6', 30, 32], ['H70B8', 32, 48], ['H70BC', 20, 20]
];

async function downloadGif(page, button) {
  const pending = page.waitForEvent('download');
  await button.click();
  const bytes = await readFile(await (await pending).path());
  return parseGIF(Uint8Array.from(bytes).buffer);
}

for (const [model, width, height] of profiles) {
  test(`${model} validates, exports, and reopens a native-size animation`, async ({ page }) => {
    await page.route(/^https?:/, route => route.abort());
    await page.goto(editorUrl);
    const picker = page.locator('#net-model');
    await picker.selectOption(model);
    await expect(page.locator('#model-compatibility')).toBeVisible();
    await expect(page.locator('#canvas')).toHaveAttribute('height', String(height * 20));
    await page.getByRole('textbox', { name: 'What should appear and how should it move?' }).fill('Corner markers');
    await page.getByRole('button', { name: 'Copy AI prompt', exact: true }).click();
    await expect(page.locator('#built-prompt')).toHaveValue(new RegExp(width + ' × ' + height));

    const reply = page.getByLabel('AI response JSON');
    const check = page.getByRole('button', { name: 'Check response' });
    const response = y => JSON.stringify({
      palette: { A: '#ff0000', B: '#00ff00' }, background: [[0, 0, 'A']],
      frames: [[[width - 1, y, 'B']], []]
    });
    await reply.fill(response(height));
    await check.click();
    await expect(page.locator('#import-feedback')).toContainText('invalid run');
    await reply.fill(response(height - 1));
    await check.click();
    await page.getByRole('button', { name: 'Remove existing frames and import' }).click();

    const gif = await downloadGif(page, page.getByRole('button', { name: 'Export GIF' }));
    expect([gif.lsd.width, gif.lsd.height]).toEqual([width, height]);
    expect(gif.frames.some(frame => frame.application?.id === 'NETSCAPE2.0')).toBe(true);
    const frames = decompressFrames(gif, true);
    expect(frames).toHaveLength(2);
    expect(frames[0].delay).toBe(170);
    expect(Array.from(frames[0].patch.slice(0, 3))).toEqual([255, 0, 0]);
    expect(Array.from(frames[0].patch.slice(-4, -1))).toEqual([0, 255, 0]);

    await page.reload();
    await expect(picker).toHaveValue(model);
    await expect(page.locator('#frame-count')).toHaveText('2 frames');
  });
}

test('Lightwall presets and scrolling text export at 32 × 48', async ({ page }) => {
  await page.route(/^https?:/, route => route.abort());
  await page.goto(editorUrl);
  await page.locator('#net-model').selectOption('H70B8');
  await page.getByRole('button', { name: 'Browse presets' }).click();
  await expect(page.getByRole('button', { name: 'Curtain Aurora' })).toBeVisible();
  const preset = await downloadGif(page, page.locator('#preset-download'));
  expect([preset.lsd.width, preset.lsd.height]).toEqual([32, 48]);
  await page.getByRole('button', { name: 'Scrolling text', exact: true }).click();
  const scroll = await downloadGif(page, page.locator('#scroll-download'));
  expect([scroll.lsd.width, scroll.lsd.height]).toEqual([32, 48]);
});

test('a late clipboard failure does not interrupt an AI response entry', async ({ page }) => {
  await page.route(/^https?:/, route => route.abort());
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: () => new Promise((_, reject) => {
          window.rejectPromptCopy = () => reject(new Error('Clipboard unavailable'));
        })
      }
    });
  });
  await page.goto(editorUrl);
  await page.locator('#net-model').selectOption('H70BC');
  await page.getByRole('textbox', { name: 'What should appear and how should it move?' }).fill('Corner markers');
  await page.getByRole('button', { name: 'Copy AI prompt', exact: true }).click();

  const reply = page.getByLabel('AI response JSON');
  const json = JSON.stringify({
    palette: { A: '#ff0000' }, background: [], frames: [[[19, 20, 'A']], []]
  });
  await reply.fill(json.slice(0, -2));
  await page.evaluate(() => window.rejectPromptCopy());
  await expect(page.locator('#built-prompt')).toBeVisible();
  await expect(reply).toBeFocused();
  await page.keyboard.press('End');
  await page.keyboard.insertText(json.slice(-2));
  await expect(reply).toHaveValue(json);
  await page.getByRole('button', { name: 'Check response' }).click();
  await expect(page.locator('#import-feedback')).toContainText('invalid run');
});
