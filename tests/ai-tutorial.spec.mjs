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
