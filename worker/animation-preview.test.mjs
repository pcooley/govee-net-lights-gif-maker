import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { prepareAnimationPreview } from './animation-preview.mjs';
import projectCodec from '../dist/project-codec.js';
import compactArt from '../dist/compact-art.js';

const animation = JSON.parse(readFileSync(new URL('../docs/fixtures/compact-current/camera-pan.json', import.meta.url)));
const input = { model: 'H6811', fps: 4, frameCount: 120, animation };

test('packs the preview losslessly at the requested settings', async () => {
  for (const [model, width, height] of [['H6811', 40, 12], ['H70B8', 32, 48]]) {
    const result = prepareAnimationPreview({ ...input, model });
    assert.equal(result.ok, true);
    assert.equal(result.durationSeconds, 30);
    const frames = await projectCodec.unpack(result.pixels, { width, height });
    assert.deepEqual(frames, compactArt.renderCompactArt(animation, width, height));
  }
});

test('points chat to the field it can repair', () => {
  const broken = structuredClone(input);
  broken.animation.tracks[0].keys[0][3] = 'missing';
  assert.equal(prepareAnimationPreview(broken).error.path, 'animation.tracks[0].keys[0][3]');
  broken.animation.tracks[0].keys[0][3] = animation.tracks[0].keys[0][3];
  assert.equal(prepareAnimationPreview(broken).ok, true);
  assert.equal(prepareAnimationPreview({ ...input, fps: 99 }).error.path, 'fps');
  assert.equal(prepareAnimationPreview({ ...input, frameCount: 119 }).error.path, 'animation.frameCount');
});
