import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { projectAction } from './helpers/recent-projects.mjs';

const editor = new URL('../dist/index.html', import.meta.url).href;
const fixture = id => JSON.parse(readFileSync(new URL(
  '../docs/fixtures/compatibility/' + id + '.json', import.meta.url
), 'utf8'));

async function checkProject(page, expected) {
  const actual = await page.evaluate(async () => {
    await projectsReady;
    return {
      model: modelId, fps, selected, width: model.width, height: model.height,
      frameCount: frames.length, samples: frames.map(frame => frame.slice(0, 2))
    };
  });
  const { draft, ...settings } = expected;
  expect(actual).toEqual(settings);
  if (draft) await expect(page.locator('#art-prompt')).toHaveValue(draft);
}

for (const id of ['backup-v1', 'backup-v2']) {
  test('imports frozen ' + id, async ({ page }) => {
    const { payload, expected } = fixture(id);
    await page.goto(editor);
    await projectAction(page, 'import');
    await page.locator('#project-file').setInputFiles({
      name: id + '.netlight.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(payload))
    });
    await page.locator('#import-project-form [type=submit]').click();
    await expect(page.locator('#import-project-dialog')).toBeHidden();
    await checkProject(page, expected);
  });
}

test('migrates frozen browser storage without altering the original', async ({ page }) => {
  const { payload, expected } = fixture('browser-storage');
  const source = JSON.stringify(payload);
  await page.addInitScript(value => localStorage.setItem('netlight-studio-recent-projects-v1', value), source);
  await page.goto(editor);
  await checkProject(page, expected);
  expect(await page.evaluate(() => localStorage.getItem('netlight-studio-recent-projects-v1'))).toBe(source);
});

test('opens the frozen legacy link and explicitly saves it', async ({ page }) => {
  const { payload, expected } = fixture('legacy-link');
  await page.goto(editor + payload);
  await expect(page.locator('#link-dialog')).toContainText('H6811 · 40 × 12 · 2 frames · 4 FPS');
  await page.getByRole('button', { name: 'Save as new project', exact: true }).click();
  await expect(page.locator('#link-dialog')).toBeHidden();
  await checkProject(page, { ...expected, selected: 0 });
});
