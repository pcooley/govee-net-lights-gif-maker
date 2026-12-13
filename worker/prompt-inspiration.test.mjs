import assert from 'node:assert/strict';
import test from 'node:test';
import collections from '../dist/prompt-ideas.js';
import worker from './prompt-inspiration.mjs';

const url = 'https://example.com/api/prompt-inspiration';
const payload = { seed: collections[0].prompts[0], timeZone: 'UTC' };

function request(body = payload, headers = {}) {
  return new Request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body)
  });
}

function bindings({ allowed = true, reservation = 204 } = {}) {
  const calls = { budget: 0, ai: 0 };
  const env = {
    INSPIRATION_LIMIT: { limit: async () => ({ success: allowed }) },
    INSPIRATION_BUDGET: {
      getByName(name) {
        assert.equal(name, 'daily');
        return { fetch: async () => {
          calls.budget++;
          return new Response(null, { status: reservation });
        } };
      }
    },
    AI: { run: async () => {
      calls.ai++;
      return { response: 'A lantern glows as a fox skips through snow.' };
    } }
  };
  return { calls, env };
}

test('rejects invalid inputs before reserving budget or calling AI', async () => {
  const { env, calls } = bindings();
  assert.equal((await worker.fetch(new Request(url), env)).status, 405);
  assert.equal((await worker.fetch(request(payload, { Origin: 'https://other.example' }), env)).status, 403);
  assert.equal((await worker.fetch(request({ ...payload, seed: 'unknown' }), env)).status, 400);
  assert.equal((await worker.fetch(request({ ...payload, extra: 'A'.repeat(1024) }), env)).status, 400);
  assert.deepEqual(calls, { budget: 0, ai: 0 });
});

test('rejects requests over the IP or daily budget before inference', async () => {
  const ipLimit = bindings({ allowed: false });
  assert.equal((await worker.fetch(request(), ipLimit.env)).status, 429);
  assert.deepEqual(ipLimit.calls, { budget: 0, ai: 0 });
  const dailyLimit = bindings({ reservation: 429 });
  assert.equal((await worker.fetch(request(), dailyLimit.env)).status, 429);
  assert.deepEqual(dailyLimit.calls, { budget: 1, ai: 0 });
});

test('production requires a successful reservation, while preview keeps its existing flow', async () => {
  const { env, calls } = bindings();
  const response = await worker.fetch(request(), env);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.match((await response.json()).prompt, /lantern/);
  assert.deepEqual(calls, { budget: 1, ai: 1 });
  delete env.INSPIRATION_BUDGET;
  assert.equal((await worker.fetch(request(), env)).status, 503);
  env.INSPIRATION_ENV = 'preview';
  assert.equal((await worker.fetch(request(), env)).status, 200);
  assert.deepEqual(calls, { budget: 1, ai: 2 });
});
