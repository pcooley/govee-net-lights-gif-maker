import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

test('checks the deployed homepage and named assets against the release files', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'verify-production-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const files = {
    'release.json': '{"tag":"v1.2.3","commit":"example"}',
    'index.html': '<title>Netlight Studio</title>',
    'studio.js': 'console.log("studio");',
    'studio.css': 'body { color: white; }',
    'vendor/decoder.js': 'console.log("decoder");',
    'gif.js': 'console.log("gif");'
  };
  await mkdir(join(directory, 'vendor'));
  await Promise.all(Object.entries(files).map(([name, body]) => writeFile(join(directory, name), body)));

  function verify(overrides = {}) {
    const responses = { ...files, ...overrides };
    const mockFetch = `
      const responses = ${JSON.stringify(responses)};
      globalThis.fetch = async url => {
        const path = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
        if (!Object.hasOwn(responses, path) || responses[path] === null) return new Response(null, { status: 404 });
        return new Response(responses[path]);
      };
    `;
    return spawnSync(process.execPath, [
      '--import', 'data:text/javascript,' + encodeURIComponent(mockFetch),
      fileURLToPath(new URL('./verify-production.mjs', import.meta.url)),
      'https://example.invalid/', directory
    ], { encoding: 'utf8' });
  }

  const matching = verify();
  assert.equal(matching.status, 0, matching.stderr);
  assert.match(matching.stdout, /4 JavaScript and CSS assets/);

  const stale = verify({ 'release.json': '{"tag":"older"}' });
  assert.equal(stale.status, 1);
  assert.match(stale.stderr, /example\.invalid: release\.json does not match/);
  const missing = verify({ 'vendor/decoder.js': null });
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /vendor\/decoder\.js returned HTTP 404/);

  const altered = verify({ 'studio.css': 'body { color: red; }' });
  assert.equal(altered.status, 1);
  assert.match(altered.stderr, /studio\.css does not match the expected release/);
});
