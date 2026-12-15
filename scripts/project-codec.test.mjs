import test from 'node:test';
import assert from 'node:assert/strict';
import codec from '../dist/project-codec.js';
import models from '../dist/light-models.js';
import { gzipSync } from 'node:zlib';

test('lossless on every grid, sparse motion, palette boundaries and dense RGB', async () => {
  for (const profile of models.values()) {
    const n = profile.width * profile.height;
    for (const count of [2,120]) {
      for (const colors of [1,16,17,256,257,0xffffff]) {
        const frames = Array.from({length:count}, (_, f) => Array.from({length:n}, (_, i) =>
          colors === 0xffffff ? Math.imul(f*n+i, 2654435761) & colors : (f*n+i) % colors));
        const raw = codec.pack(frames, profile);
        assert.equal(raw.bits, colors <= 16 ? 4 : colors <= 256 ? 8 : 24);
        const best = await codec.compress(raw);
        assert.ok(best.data.length <= raw.data.length);
        assert.deepEqual(await codec.fromFile(codec.portable(best), profile), frames);
      }
    }
  }
});

test('packed rows, bounded decompression and malformed input', async () => {
  const profile = {width:3,height:1};
  const raw = codec.pack([[0,1,2],[2,1,0]], profile);
  assert.deepEqual([...raw.data], [1,32,33,0]);
  for (const bad of [{codec:3},{palette:[0,1]},{palette:[0,1,1]},{palette:[0,1,-1]},
    {bits:3},{count:121},{encoding:'other'},{data:new Uint8Array(3)},{data:new Uint8Array([0,1,0,0])}]) {
    await assert.rejects(codec.unpack({...raw,...bad}, profile));
  }
  const net = models.get('H6811');
  const sparse = codec.pack([Array(480).fill(0),Array(480).fill(0)], net);
  await assert.rejects(codec.unpack({...sparse, encoding:'gzip',data:gzipSync(Buffer.alloc(1000000))}, net));
  await assert.rejects(codec.unpack({...sparse, encoding:'gzip'}, net));
  await assert.rejects(codec.unpack(sparse, models.get('H6810')));
  assert.deepEqual(await codec.unpack({...sparse, encoding:'xor-gzip',data:gzipSync(sparse.data)},net),
    [Array(480).fill(0),Array(480).fill(0)]);
});

test('fallback opens gzip projects and enforces the same size limit', async () => {
  const profile = models.get('H6811');
  const frames = Array.from({length:120}, (_, i) => Array(480).fill(i % 3));
  const raw = codec.pack(frames, profile);
  const compressed = await codec.compress(raw);
  assert.notEqual(compressed.encoding, 'raw');
  const native = globalThis.DecompressionStream;
  try {
    globalThis.DecompressionStream = undefined;
    assert.equal(await codec.compress(raw), raw);
    assert.deepEqual(await codec.fromFile(codec.portable(compressed), profile), frames);
    await assert.rejects(codec.unpack({...compressed, data:compressed.data.slice(0,-1)}, profile));
    await assert.rejects(codec.unpack({...compressed, data:gzipSync(Buffer.alloc(1000000))}, profile));
  } finally {
    globalThis.DecompressionStream = native;
  }
});
