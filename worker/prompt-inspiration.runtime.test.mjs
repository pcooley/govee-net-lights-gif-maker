import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import collections from '../dist/prompt-ideas.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const config = JSON.parse(await readFile(new URL('../wrangler.jsonc', import.meta.url), 'utf8'));
const endpoint = '/api/prompt-inspiration';
const idea = 'A lantern glows as a fox skips through snow.';

// Run the production handler and SQLite Durable Object in workerd.
const { outputFiles: [bundle] } = await build({
  stdin: {
    resolveDir: root,
    contents: `
      import worker from ${JSON.stringify(config.main)};
      export * from ${JSON.stringify(config.main)};
      export default {
        async fetch(request, env) {
          let calls = 0;
          const result = await worker.fetch(request, {
            ...env,
            AI: { run: async () => { calls++; return { response: ${JSON.stringify(idea)} }; } },
            INSPIRATION_LIMIT: { limit: async () => ({ success: true }) }
          });
          const response = new Response(result.body, result);
          response.headers.set('X-Test-Inference-Calls', String(calls));
          return response;
        }
      };
    `
  },
  bundle: true, write: false, format: 'esm'
});
const durableObjects = Object.fromEntries(config.durable_objects.bindings.map(binding => [
  binding.name,
  {
    className: binding.class_name,
    useSQLite: config.migrations.some(migration => migration.new_sqlite_classes?.includes(binding.class_name))
  }
]));

function runtime(bindings) {
  return new Miniflare(convertV4MiniflareOptions({
    modules: true,
    script: bundle.text,
    compatibilityDate: config.compatibility_date,
    durableObjects: bindings
  }));
}

const url = new URL(endpoint, 'https://studio.test');
function submit(worker, seed = collections[0].prompts[0]) {
  return worker.dispatchFetch(url.href, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ seed, timeZone: 'UTC' })
  });
}

test('routes inspiration through workerd and enforces the SQLite budget', async t => {
  assert.ok(config.assets.run_worker_first.includes(endpoint), 'The asset router must forward this endpoint.');
  const worker = runtime(durableObjects);
  t.after(() => worker.dispose());
  assert.equal((await worker.dispatchFetch(url.href)).status, 405);

  const rejected = await submit(worker, 'unknown seed');
  assert.equal(rejected.status, 400);
  assert.equal(rejected.headers.get('X-Test-Inference-Calls'), '0');

  const response = await submit(worker);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('X-Test-Inference-Calls'), '1');
  assert.deepEqual(await response.json(), { prompt: idea });

  const namespace = await worker.getDurableObjectNamespace('INSPIRATION_BUDGET');
  const budget = namespace.get(namespace.idFromName('daily'));
  for (let i = 0; i < 199; i++) {
    assert.equal((await budget.fetch('https://budget.internal/reserve', { method: 'POST' })).status, 204);
  }
  const exhausted = await submit(worker);
  assert.equal(exhausted.status, 429);
  assert.equal(exhausted.headers.get('X-Test-Inference-Calls'), '0');
});

test('fails closed when the production budget binding is missing', async t => {
  const worker = runtime({});
  t.after(() => worker.dispose());
  const response = await submit(worker);
  assert.equal(response.status, 503);
  assert.equal(response.headers.get('X-Test-Inference-Calls'), '0');
});
