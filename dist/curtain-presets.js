'use strict';

const curtainPresetCatalog = {
  'Curtain Lights': [
    ['Falling Stars', 'Golden stars drop down the full height of the curtain.', 'stars'],
    ['Curtain Aurora', 'Blue and green ribbons sweep across the curtain.', 'aurora'],
    ['Hello Curtain', 'A bright HELLO scrolls across the middle of the curtain.', 'hello']
  ]
};

function buildCurtainPreset(scene, width, height) {
  if (scene === 'hello') {
    const message = buildScrollMessage('HELLO');
    const effect = scrollEffects.Winter[1];
    return Array.from({ length: scrollFrameCount(message, presetFps, width) }, (_, frame) =>
      buildScrollFrame(message, presetColors.w, effect, 1, presetFps, frame, width, height));
  }
  const count = scene === 'stars' ? height + 3 : 36;
  return Array.from({ length: count }, (_, frame) => {
    const pixels = Array(width * height).fill(0);
    if (scene === 'stars') {
      for (let i = 0; i < 9; i++) {
        const x = 2 + Math.floor(i * (width - 4) / 9);
        const y = (frame + i * 7) % count - 2;
        for (const [dx, dy] of [[0, -1], [-1, 0], [0, 0], [1, 0], [0, 1]]) {
          if (y + dy >= 0 && y + dy < height) {
            pixels[(y + dy) * width + x + dx] = dx || dy ? presetColors.a : presetColors.w;
          }
        }
      }
    } else {
      for (let x = 0; x < width; x++) {
        const phase = 2 * Math.PI * (x / width + frame / count);
        const y = Math.round(height * (0.45 + Math.sin(phase) * 0.23));
        pixels[(y - 1) * width + x] = presetColors.b;
        pixels[y * width + x] = presetColors.t;
        pixels[(y + 1) * width + x] = presetColors.l;
      }
    }
    return pixels;
  });
}
