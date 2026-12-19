import { expect, test } from '@playwright/test';

const editorUrl = new URL('../dist/index.html', import.meta.url).href;
const tutorialKey = 'netlight-studio.ai-tutorial';
const validReply = JSON.stringify({
  palette: { A: '#44aaff' }, background: [], frames: [[[0, 0, 'A']], [[1, 0, 'A']]]
});

test.beforeEach(async ({ page }) => {
  await page.route(/^https?:/, route => route.abort());
  await page.goto(editorUrl);
});

test('guides a first-time visitor through AI import and remembers completion', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const guide = page.locator('#ai-tutorial');
  const heading = guide.getByRole('heading');
  const description = page.getByRole('textbox', { name: 'What should appear and how should it move?' });
  await expect(heading).toHaveText('Describe what you want to see');
  await expect(description).toHaveAccessibleDescription(/red balloon/);
  await description.fill('A blue dot moves one space');
  await guide.getByRole('button', { name: 'Next: Copy the prompt' }).click();
  await page.getByRole('button', { name: 'Copy AI prompt', exact: true }).click();
  await expect(heading).toHaveText('Send the prompt to your AI chat');
  await page.reload();
  await expect(heading).toHaveText('Send the prompt to your AI chat');
  await expect(page.getByRole('link', { name: 'ChatGPT', exact: true })).toBeVisible();

  await guide.getByRole('button', { name: 'I copied the response' }).click();
  const response = page.getByLabel('AI response JSON');
  const check = page.getByRole('button', { name: 'Check response' });
  await response.fill('invalid JSON');
  await check.click();
  await expect(heading).toHaveText('Paste and check the response');
  await response.fill(validReply);
  await check.click();
  await expect(heading).toHaveText('Add the animation to your project');
  await page.reload();
  await expect(heading).toHaveText('Paste and check the response');
  await expect(response).toHaveValue(validReply);
  await check.click();
  await page.getByRole('button', { name: 'Remove existing frames and import' }).click();
  await expect(heading).toHaveText('Save the GIF');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export GIF' }).click();
  expect((await download).suggestedFilename()).toMatch(/\.gif$/);
  await expect(guide).toBeHidden();
  await page.reload();
  await expect(guide).toBeHidden();
  await expect.poll(() => page.evaluate(key => localStorage.getItem(key), tutorialKey)).toBe('complete');
});

test('pauses outside Create with AI and remembers skip until restarted', async ({ page }) => {
  const guide = page.locator('#ai-tutorial');
  await page.getByRole('button', { name: 'Draw by hand' }).click();
  await expect(guide).toBeHidden();
  await page.getByRole('button', { name: 'Create with AI' }).click();
  await expect(guide).toBeVisible();
  const description = page.getByRole('textbox', { name: 'What should appear and how should it move?' });
  await description.fill('Keep this draft');
  await guide.getByRole('button', { name: 'Skip tutorial' }).click();
  await expect(guide).toBeHidden();
  await page.reload();
  await expect(guide).toBeHidden();
  await page.getByRole('link', { name: 'Restart AI tutorial' }).click();
  await expect(guide.getByRole('heading')).toHaveText('Describe what you want to see');
  await expect(description).toHaveValue('Keep this draft');
});

test('completes a one-idea animation without the tutorial at 320 pixels', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 320, height: 800 });
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: 'Skip tutorial' }).click();
  const idea = page.getByRole('textbox', { name: 'What should appear and how should it move?' });
  const copy = page.getByRole('button', { name: 'Copy AI prompt', exact: true });
  await idea.fill('A blue dot moves across the net');
  for (const control of [page.locator('[data-story="parts"]'), page.locator('[data-story="seconds"]'), page.locator('#advanced > summary'), copy]) {
    await page.keyboard.press('Tab');
    await expect(control).toBeFocused();
  }
  await expect(copy).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Enter');
  await expect(page.locator('#copy-feedback')).toContainText('Prompt copied');
  const prompt = await page.evaluate(() => navigator.clipboard.readText());
  expect(prompt).toContain('A blue dot moves across the net');
  expect(prompt).toContain('exactly 30 frames');

  await page.getByRole('button', { name: 'I already have a response' }).click();
  const reply = page.getByLabel('AI response JSON');
  await expect(reply).toBeFocused();
  const fixture = JSON.parse(validReply);
  fixture.frames = Array.from({ length: 30 }, (_, x) => [[x, 0, 'A']]);
  await reply.fill(JSON.stringify(fixture));
  await page.keyboard.press('Tab');
  const check = page.getByRole('button', { name: 'Check response' });
  await expect(check).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#review-title')).toBeFocused();
  await expect(page.locator('#replace-effect')).toContainText('30 frames · 6 FPS · 5 s');

  const replace = page.locator('#replace-art');
  for (const control of [copy, check, page.locator('#load-art'), replace, page.locator('#play'), page.locator('#export')]) {
    expect((await control.boundingBox()).height).toBeGreaterThanOrEqual(44);
  }
  await page.keyboard.press('Tab');
  await expect(page.locator('#response-play')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#response-play')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Enter');
  await expect(page.locator('#response-play')).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('Tab');
  await expect(page.locator('#load-art')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(replace).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#canvas-title')).toBeFocused();
  await expect(page.locator('#play')).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('Tab');
  await expect(page.locator('.editor').getByRole('button', { name: 'Back to choices' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('#play')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#play')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Enter');

  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  expect(await copy.evaluate(button => {
    const { color, backgroundColor } = getComputedStyle(button);
    const luminance = cssColor => cssColor.match(/\d+/g).map(Number).slice(0, 3)
      .map(value => value / 255).map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
      .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
    const [dark, light] = [luminance(color), luminance(backgroundColor)].sort((a, b) => a - b);
    return (light + 0.05) / (dark + 0.05);
  })).toBeGreaterThanOrEqual(4.5);
  const download = page.waitForEvent('download');
  await page.locator('#export').click();
  expect((await download).suggestedFilename()).toMatch(/\.gif$/);
  await page.getByRole('button', { name: 'Edit frames' }).click();
  await expect(page.getByRole('button', { name: 'Draw by hand' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Create with AI' }).click();
  await expect(idea).toHaveValue('A blue dot moves across the net');
  await expect(reply).toHaveValue(JSON.stringify(fixture));
});

test('opens a direct-paste review and preserves the reply across tab switches and reload', async ({ page }) => {
  const jump = page.getByRole('button', { name: 'I already have a response' });
  await jump.focus();
  await page.keyboard.press('Enter');
  const reply = page.getByLabel('AI response JSON');
  await expect(reply).toBeFocused();
  await reply.fill(validReply);
  await reply.evaluate(field => field.setSelectionRange(7, 16));
  const tab = await page.context().newPage();
  await tab.bringToFront();
  await page.bringToFront();
  await expect(reply).toBeFocused();
  expect(await reply.evaluate(field => [field.selectionStart, field.selectionEnd])).toEqual([7, 16]);
  await tab.close();

  const check = page.getByRole('button', { name: 'Check response' });
  await check.click();
  const review = page.locator('#apply-prompt-step');
  await expect(review).toBeVisible();
  const secondTab = await page.context().newPage();
  await secondTab.bringToFront();
  await page.bringToFront();
  await expect(review).toBeVisible();
  await expect(reply).toHaveValue(validReply);
  expect(await reply.evaluate(field => [field.selectionStart, field.selectionEnd])).toEqual([7, 16]);
  await secondTab.close();
  await page.reload();
  await expect(reply).toHaveValue(validReply);
  await expect(review).toBeHidden();
  await check.click();
  await expect(review).toBeVisible();
  await expect(page.locator('#review-warning')).toBeEmpty();
});
