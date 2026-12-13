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

test('autoplays a separate sample and remembers a pause when switching modes', async ({ page }) => {
  await page.goto(editorUrl);
  const preview = page.locator('#starter-canvas');
  const frame = () => preview.evaluate(canvas => canvas.toDataURL());
  const firstFrame = await frame();
  await expect.poll(frame).not.toBe(firstFrame);
  await expect(page.locator('#play')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#frame-count')).toHaveText('1 frame');
  await page.getByRole('button', { name: 'Blank frame' }).click();
  await page.getByRole('button', { name: 'Pause example' }).click();
  const pausedFrame = await frame();
  await page.getByRole('button', { name: 'Browse presets' }).click();
  await expect(preview).toBeHidden();
  await page.getByRole('button', { name: 'Create with AI' }).click();
  await expect(page.getByRole('button', { name: 'Play example' })).toBeVisible();
  expect(await frame()).toBe(pausedFrame);
  await page.getByLabel('Net light model').selectOption('H6810');
  await expect(preview).toHaveAttribute('width', '200');
  await page.getByLabel('Net light model').selectOption('H6811');
  await page.reload();
  await expect(page.locator('#frame-count')).toHaveText('2 frames');
});

test('offers manual playback for visitors who prefer reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(editorUrl);
  await expect(page.getByRole('button', { name: 'Play example' })).toBeVisible();
  await page.getByRole('button', { name: 'Play example' }).click();
  await expect(page.getByRole('button', { name: 'Pause example' })).toBeVisible();
});
