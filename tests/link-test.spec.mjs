import { test, expect } from '@playwright/test';
import { gzipSync } from 'node:zlib';

const preview = new URL('../dist/link-test.html', import.meta.url).href;

for (const [model, width, frameCount] of [['H6810', 20, 8], ['H6811', 40, 20], ['H6811', 40, 60]]) {
  test('opens ' + frameCount + ' frames from a fragment', async ({ page }) => {
    const animation = {
      palette: { A: '#FF1260' },
      background: [],
      frames: Array.from({ length: frameCount }, (_, i) => [[i % width, 4, 'A']])
    };
    const payload = JSON.stringify({ model, fps: 4, frameCount, animation });
    const hash = '#animation=v1.' + gzipSync(payload).toString('base64url');
    await page.goto(preview + hash);
    await expect(page.getByRole('status')).toContainText(model + ' · ' + width + ' × 12 · ' + frameCount + ' frames');
    await expect(page).toHaveURL(preview);
    await page.getByRole('button', { name: 'Play' }).click();
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
    expect(await page.evaluate(() => localStorage.length)).toBe(0);
  });
}

test('rejects a truncated animation link', async ({ page }) => {
  await page.goto(preview + '#animation=v1.H4sIAAA');
  await expect(page.getByRole('status')).toContainText('Could not open');
  await expect(page.getByRole('button')).toHaveCount(0);
});
