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
  await expect(page.locator('#prompt-workflow canvas:visible')).toHaveCount(0);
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

  await page.getByLabel('Your Govee lights').selectOption('H6810');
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

test('phone choices, hints and sample state survive navigation without changing work', async ({ page }) => {
  await page.setViewportSize({width:320,height:568});
  const sideEffects = [];
  page.on('request', request => { if (request.url().includes('/api/')) sideEffects.push(request.url()); });
  page.on('download', () => sideEffects.push('download'));
  await page.goto(editorUrl);
  const sample = page.locator('#sample-label');
  await expect(sample).toBeVisible();
  const choices = page.locator('#creation-choices button');
  await expect(choices).toHaveCount(4);
  for (const button of await choices.all()) {
    await expect(button).toBeInViewport({ratio:1});
    expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(44);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.locator('#art-prompt').fill('A jumping fox');
  await expect(sample).toBeVisible();
  await page.locator('#jump-preview').click();
  await expect(page.locator('#canvas-title')).toBeFocused();
  await page.locator('.editor [data-back-to-modes]').click();
  await expect(page.locator('#prompt-mode')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('#preset-mode')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#preset-gallery button').first()).toBeVisible();
  await page.locator('#scroll-mode').click();
  await expect(page.locator('#scroll-message')).toBeEditable();
  await page.locator('#draw-mode').click();
  await expect(sample).toBeVisible();
  await page.locator('#clear').click();
  await expect(sample).toBeHidden();
  await page.locator('#undo').click();
  await expect(sample).toBeVisible();
  await page.locator('#add').click();
  await page.locator('#mode-hints').click();
  await page.locator('#prompt-mode').click();
  await page.reload();
  await expect(page.locator('#art-prompt')).toHaveValue('A jumping fox');
  await expect(page.locator('#frame-count')).toHaveText('19 frames');
  await expect(sample).toBeHidden();
  await expect(page.locator('#prompt-hint')).toBeHidden();
  await page.locator('#mode-hints').click();
  await expect(page.locator('#prompt-hint')).toBeVisible();
  expect(sideEffects).toEqual([]);
});
