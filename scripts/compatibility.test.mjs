import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const context = vm.createContext({ TextEncoder, WIDTH: 40, HEIGHT: 12, LIMIT: 120 });
for (const file of ['compact-art', 'prompt-art']) {
  vm.runInContext(readFileSync(new URL('../dist/' + file + '.js', import.meta.url), 'utf8'), context);
}

for (const id of ['literal-animation', 'compact-animation']) {
  test('reads historical pixels for ' + id, () => {
    const source = new URL('../docs/fixtures/compatibility/' + id + '.json', import.meta.url);
    const { payload, expected } = JSON.parse(readFileSync(source, 'utf8'));
    const actual = context.loadPromptArt(JSON.stringify(payload), expected.width, expected.height);
    assert.equal(actual.length, expected.frameCount);
    for (const [index, frame] of expected.samples.entries()) {
      assert.deepEqual(Array.from(actual[index]), [...frame, ...Array(expected.width * expected.height - frame.length).fill(0)]);
    }
  });
}
