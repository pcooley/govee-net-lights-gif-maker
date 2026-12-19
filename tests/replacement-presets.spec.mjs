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
    await page.getByLabel('Your Govee lights').selectOption(model);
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

test('device downloads follow the visible preview and preserve edited artwork', async ({page}) => {
  await page.setViewportSize({width:320,height:740});
  await page.goto(editorUrl);
  const el = id => page.locator('#' + id);
  await expect(el('timeline-info')).toContainText('Sample animation');
  await el('net-model').selectOption('H6810');
  await expect(el('timeline-info')).toContainText('H6810');
  await el('add').click();
  const original = await page.evaluate(() => frames);
  for (const source of ['preset','scroll','timeline']) {
    await el((source === 'timeline' ? 'prompt' : source) + '-mode').click();
    if (source === 'scroll') await el('scroll-message').fill('HI');
    const button = el(source === 'timeline' ? 'export' : source + '-download');
    await expect(page.locator('.delivery .primary:visible')).toHaveCount(1);
    await expect(el(source+'-info')).toContainText('H6810 · 20 × 12');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    const expected = await page.evaluate(source => {
      if (source === 'preset') return [selectedPreset.frames,presetFps];
      if (source === 'timeline') return [frames,fps];
      const {message,color,effect,intensity,rate,total} = scrollSettings;
      return [Array.from({length:total}, (_,i) => buildScrollFrame(message,color,effect,intensity,rate,i,WIDTH,HEIGHT)),rate];
    },source);
    const pending = page.waitForEvent('download');
    await button.click();
    const bytes = await readFile(await (await pending).path());
    const gif = parseGIF(Uint8Array.from(bytes).buffer);
    expect([gif.lsd.width,gif.lsd.height]).toEqual([20,12]);
    expect(gif.frames.some(f => f.application?.id === 'NETSCAPE2.0')).toBe(true);
    const decoded = decompressFrames(gif,true);
    expect(decoded).toHaveLength(expected[0].length);
    expect(decoded.reduce((sum,f)=>sum+f.delay,0)).toBe(Math.round(decoded.length*100/expected[1])*10);
    const pixels = decoded.map(f=>Array.from({length:240},(_,i)=>f.patch[i*4]*65536+f.patch[i*4+1]*256+f.patch[i*4+2]));
    expect(pixels).toEqual(expected[0]);
    await expect(el(source+'-delivery')).toContainText('Govee Home');
    await el(source+'-delivery').locator('[data-dismiss]').click();
    expect(await page.evaluate(() => frames)).toEqual(original);
  }
});
