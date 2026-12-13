import { test, expect } from '@playwright/test';

const editorUrl = new URL('../dist/index.html', import.meta.url).href;

test('uses the local month and the 80/20 boundary for starter presets', async ({ page }) => {
  await page.goto(editorUrl);
  const pick = (roll, month) => page.evaluate(({ roll, month }) => {
    const draws = [roll, 0];
    return chooseStarterPreset(month, () => draws.shift())[0];
  }, { roll, month });
  const titles = await page.evaluate(() => ({
    winter: presetCatalog.Winter[0][0],
    halloween: presetCatalog.Halloween[0][0]
  }));
  expect(await pick(.799, 12)).toBe(titles.winter);
  expect(await pick(.8, 12)).toBe(titles.halloween);
  expect(await pick(0, 10)).toBe(titles.halloween);
});

test('loads and autoplays the example on the main canvas and timeline', async ({ page }) => {
  await page.goto(editorUrl);
  const canvas = page.locator('#canvas');
  const play = page.locator('#play');
  const frame = () => canvas.evaluate(canvas => canvas.toDataURL());
  await expect(page.locator('#prompt-workflow canvas')).toHaveCount(0);
  await expect(page.locator('#frame-count')).toHaveText('18 frames');
  await expect(page.locator('#frames .frame')).toHaveCount(18);
  await expect(play).toHaveAttribute('aria-pressed', 'true');
  const firstFrame = await frame();
  await expect.poll(frame).not.toBe(firstFrame);

  await play.click();
  await page.getByRole('button', { name: 'Browse presets' }).click();
  await page.getByRole('button', { name: 'Create with AI' }).click();
  await expect(play).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'Blank frame' }).click();
  await page.reload();
  await expect(page.locator('#frame-count')).toHaveText('19 frames');
  await expect(play).toHaveAttribute('aria-pressed', 'false');

  await page.getByLabel('Net light model').selectOption('H6810');
  await expect(canvas).toHaveAttribute('width', '400');
  await expect(page.locator('#frame-count')).toHaveText('18 frames');
  await expect(play).toHaveAttribute('aria-pressed', 'true');
});

test('offers manual playback for visitors who prefer reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(editorUrl);
  const play = page.locator('#play');
  await expect(play).toHaveAttribute('aria-pressed', 'false');
  await play.click();
  await expect(play).toHaveAttribute('aria-pressed', 'true');
});
