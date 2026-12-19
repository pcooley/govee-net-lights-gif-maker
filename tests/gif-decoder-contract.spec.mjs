import { readFile, readdir } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
import { parseGIF, decompressFrames } from 'gifuct-js';

// Chromium's native decoder supplies an independently maintained comparison.
for (const [width, height] of [[20,12], [40,12], [32,48]]) {
  test(`gifuct agrees with the browser decoder for ${width} × ${height}`, async ({ page }) => {
    await page.goto(new URL('../dist/index.html', import.meta.url).href);
    const bytes = await page.evaluate(({ width, height }) => {
      const frames = Array.from({ length: 3 }, (_, f) => Array.from({ length: width * height }, (_, p) =>
        p % width === f || p === width * height - 1 - f ? 0xff8822 : (p % 3 ? 0 : 0x44aaff)));
      return Array.from(encodeGif(frames, width, height, 6));
    }, { width, height });
    const gif = parseGIF(Uint8Array.from(bytes).buffer);
    const decoded = decompressFrames(gif, true);
    const native = await page.evaluate(async bytes => {
      const decoder = new ImageDecoder({ data: Uint8Array.from(bytes), type: 'image/gif' });
      try {
        await decoder.completed;
        await decoder.tracks.ready;
        const frames = [];
        for (let i = 0; i < decoder.tracks.selectedTrack.frameCount; i++) {
          const { image } = await decoder.decode({ frameIndex: i });
          try {
            const canvas = document.createElement('canvas');
            canvas.width = image.displayWidth; canvas.height = image.displayHeight;
            const ctx = canvas.getContext('2d'); ctx.drawImage(image, 0, 0);
            frames.push({ width: canvas.width, height: canvas.height, delay: image.duration / 1000,
              rgba: Array.from(ctx.getImageData(0, 0, canvas.width, canvas.height).data) });
          } finally { image.close(); }
        }
        return frames;
      } finally { decoder.close(); }
    }, bytes);
    expect(native).toHaveLength(3);
    expect(decoded).toHaveLength(native.length);
    expect([gif.lsd.width, gif.lsd.height]).toEqual([width, height]);
    for (let i = 0; i < native.length; i++) {
      expect([native[i].width, native[i].height]).toEqual([width, height]);
      expect(decoded[i].delay).toBe(native[i].delay);
      expect(Array.from(decoded[i].patch)).toEqual(native[i].rgba);
    }
    expect(native.reduce((sum, frame) => sum + frame.delay, 0)).toBe(500);
  });
}

test('the decoder stays pinned and outside the browser payload', async () => {
  const root = new URL('../', import.meta.url);
  const pkg = JSON.parse(await readFile(new URL('package.json', root), 'utf8'));
  expect(pkg.devDependencies['gifuct-js']).toBe('2.1.2');
  expect(pkg.dependencies?.['gifuct-js']).toBeUndefined();
  const files = await readdir(new URL('dist/', root), { recursive: true });
  for (const file of files.filter(file => /\.(?:html|js|mjs)$/.test(file))) {
    expect(await readFile(new URL('dist/' + file, root), 'utf8'), file).not.toMatch(/gifuct-js|js-binary-schema-parser/);
  }
});
