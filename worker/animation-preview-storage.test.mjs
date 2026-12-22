import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { prepareAnimationPreview } from './animation-preview.mjs';
import { readAnimationPreview, storeAnimationPreview } from './animation-preview-storage.mjs';
import projectCodec from '../dist/project-codec.js';

test('retries preserve link and expiry, while expired and unknown links stay unavailable', async () => {
  using sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(new URL('./animation-preview-migrations/0001_previews.sql', import.meta.url), 'utf8'));
  const db = {
    prepare: sql => ({ bind: (...args) => ({ first: async () => sqlite.prepare(sql).get(...args) }) })
  };
  const animation = JSON.parse(readFileSync(new URL('../docs/fixtures/compact-current/camera-pan.json', import.meta.url)));
  const preview = prepareAnimationPreview({ model: 'H6811', fps: 4, frameCount: 120, animation });
  const [first, retry] = await Promise.all([
    storeAnimationPreview(db, 'owner', preview, 100),
    storeAnimationPreview(db, 'owner', preview, 101)
  ]);
  assert.deepEqual(retry, first);
  const other = await storeAnimationPreview(db, 'another-owner', preview, 100);
  assert.notEqual(other.token, first.token);
  const stored = await readAnimationPreview(db, first.token, first.expiresAt - 1);
  assert.equal(stored.durationSeconds, 30);
  assert.deepEqual(await projectCodec.fromFile(stored.pixels, { width: 40, height: 12 }),
    await projectCodec.unpack(preview.pixels, { width: 40, height: 12 }));
  assert.equal(await readAnimationPreview(db, first.token, first.expiresAt), null);
  assert.equal(await readAnimationPreview(db, 'unknown', 100), null);
  const refreshed = await storeAnimationPreview(db, 'owner', preview, first.expiresAt);
  assert.notEqual(refreshed.token, first.token);
  assert.equal(await readAnimationPreview(db, first.token, first.expiresAt), null);
});
