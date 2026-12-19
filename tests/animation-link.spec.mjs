import { test, expect } from '@playwright/test';
import { gzipSync } from 'node:zlib';

const editor = new URL('../dist/index.html', import.meta.url).href;
function sample(model = 'H6811', frameCount = 60) {
  const frames = Array.from({ length: frameCount }, (_, i) => [[i % 20, 4, 'A']]);
  return { model, frameCount, fps: 4, animation: { palette: { A: '#FF1260' }, background: [], frames } };
}
function fragment(data) {
  return '#animation=v1.' + gzipSync(JSON.stringify(data)).toString('base64url');
}

test('plays a temporary preview and saves a separate project across models', async ({ page }) => {
  await page.goto(editor + fragment(sample()));
  const modal = page.locator('#link-dialog');
  await expect(modal).toContainText('H6811 · 40 × 12 · 60 frames · 4 FPS · 15 seconds');
  await expect(page).toHaveURL(editor);
  await modal.getByText('Play', { exact: true }).click();
  await expect(modal.getByText('Pause', { exact: true })).toBeVisible();
  await modal.getByText('Cancel').click();
  await page.locator('#add').click();
  const count = await page.locator('#frame-count').innerText();
  await page.goto(editor + fragment(sample('H6810', 8)));
  await expect(modal).toContainText('H6810 · 20 × 12');
  await expect(page.locator('#net-model')).toHaveValue('H6811');
  await modal.getByText('Save as new project').click();
  await expect(page.locator('#net-model')).toHaveValue('H6810');
  await page.reload();
  await expect(page.locator('#frame-count')).toHaveText('8 frames');
  await expect(page.locator('#speed')).toHaveValue('4');
  await page.locator('#net-model').selectOption('H6811');
  await expect(page.locator('#frame-count')).toHaveText(count);
});

test('rejects corrupt, oversized and invalid links without saving', async ({ page }) => {
  const invalid = sample('H6810', 8);
  invalid.animation.frames[0][0][0] = 20;
  for (const hash of [fragment(invalid), fragment(sample()).slice(0, -10),
    fragment({ ...sample(), fps: 99 }), fragment({ ...sample(), frameCount: 2 }),
    fragment({ ...sample(), extra: 'A'.repeat(300000) }), '#animation=v2.abc']) {
    await page.goto(editor + hash);
    await expect(page.locator('#link-dialog')).toContainText('Could not open');
    await expect(page.locator('#link-save')).toBeHidden();
    await page.keyboard.press('Escape');
  }
});

test('generates a link recipe only for ChatGPT', async ({ page }) => {
  await page.goto(editor);
  const instructions = await page.evaluate(() =>
    chatArtPrompt('snow', 20, 4, 'https://example.test/'));
  expect(instructions).toContain('https://example.test/#animation=v1.');
  expect(instructions).toContain('frameCount=20');
  expect(instructions).not.toContain('Put no text before');
  expect(await page.evaluate(() => chatArtPrompt('snow', 20, 4))).not.toContain('#animation=');
});

test('accepts a compact 120-frame story and rejects overflow', async ({ page }) => {
  await page.goto(editor + fragment(sample('H6811', 120)));
  await expect(page.locator('#link-dialog')).toContainText('120 frames');
  await page.keyboard.press('Escape');
  await page.goto(editor + fragment(sample('H6811', 121)));
  await expect(page.locator('#link-dialog')).toContainText('Could not open');
});

test('existing transport automatically dispatches named compact and literal animations',async({page})=>{
  const data=sample('H6811',8);
  for(const animation of [
    {...data.animation,format:'netlight-studio-animation',version:1},
    {format:'netlight-studio-animation',version:2,palette:{A:'#FFFFFF'},frameCount:8,background:[],sprites:{dot:['A']},tracks:[{from:1,to:8,keys:[[1,1,1,'dot']]}]}
  ]) {
    await page.goto(editor+fragment({...data,animation}));
    await expect(page.locator('#link-dialog')).toContainText('8 frames');
    await expect(page.locator('#link-save')).toBeVisible();
  }
});

test('future animation headers in existing links request an update without saving',async({page})=>{
  const data=sample('H6811',8);data.animation={...data.animation,format:'netlight-studio-animation',version:99};
  await page.goto(editor+fragment(data));
  await expect(page.locator('#link-dialog')).toContainText('Update Netlight Studio');
  await expect(page.locator('#link-save')).toBeHidden();
});
