import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { decompressFrames, parseGIF } from 'gifuct-js';

const editorUrl = new URL('../dist/index.html', import.meta.url).href;
const groups = [
  ['Halloween', ["Witches' Warning"]],
  ['Hanukkah', ['Gelt Rush', 'Spin, Dreidel!', 'Light the Menorah']],
  ['Christmas', ['Run, Gingerbread!', 'Cocoa Steam']],
  ['Birthdays & Parties', ['Confetti Countdown', 'Birthday Wish Parade']],
  ['Ocean & Summer', ["Surf's Up"]],
  ['Retro Arcade', ['Extra Life']]
];

for (const [model, width] of [['H6811', 40], ['H6810', 20]]) {
  test(`previews and exports all ten replacement presets on ${model}`, async ({ page }) => {
    await page.route(/^https?:/, route => route.abort());
    await page.goto(editorUrl);
    await page.getByLabel('Net light model').selectOption(model);
    await page.getByRole('button', { name: 'Browse presets' }).click();
    const category = page.locator('#preset-category');
    const preview = page.locator('#preset-preview');
    const download = page.locator('#preset-download');
    for (const [group, titles] of groups) {
      await category.selectOption(group);
      for (const title of titles) {
        await page.getByRole('button', { name: title, exact: true }).click();
        await expect(preview).toHaveAttribute('width', String(width * 10));
        const pending = page.waitForEvent('download');
        await download.click();
        const bytes = await readFile(await (await pending).path());
        const gif = parseGIF(Uint8Array.from(bytes).buffer);
        const frames = decompressFrames(gif, true);
        expect([gif.lsd.width, gif.lsd.height]).toEqual([width, 12]);
        expect(frames.length).toBeGreaterThan(18);
        expect(frames.length).toBeLessThanOrEqual(120);
        expect(new Set(frames.map(frame => frame.patch.join(','))).size).toBeGreaterThan(10);
      }
    }
    await page.locator('#preset-placement').selectOption('replace');
    await page.locator('#preset-load').click();
    await expect(page.locator('#frame-count')).toHaveText('48 frames');
  });
}
