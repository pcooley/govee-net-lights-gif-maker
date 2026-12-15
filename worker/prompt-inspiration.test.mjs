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

const story = { parts: 3, fps: 6, frames: 90, scenes: [18,24,24], transitions: ['Pan left','Cut'],
  style: 'Cozy', camera: 'Fixed', loop: 'Return pan', entry: 'As described', colors: 5 };

test('story suggestions use resolved timing and distinct connected beats', async () => {
  for (const parts of [1,2,3]) {
    const { env, calls } = bindings();
    const settings = { ...story, parts, scenes: story.scenes.slice(0,parts),
      transitions: story.transitions.slice(0,parts - 1), privateText: 'never forward this' };
    env.AI.run = async (_, { messages }) => {
      calls.ai++;
      const context = JSON.parse(messages[1].content).story;
      assert.deepEqual(context.sceneSeconds, [3,4,4].slice(0,parts));
      assert.equal(context.seconds, 15);
      assert.equal(context.style, 'Cozy');
      assert.equal(context.parts, parts);
      assert.ok(!messages[1].content.includes('never forward'));
      assert.ok(messages[0].content.includes(parts === 1 ? 'single looping scene' : 'exactly ' + parts + ' distinct beats'));
      return { response: ['Fox arrives.', 'Fox sniffs.', 'Fox waves.'].slice(0,parts).join(' | ') };
    };
    const result = await worker.fetch(request({ ...payload, story: settings }), env);
    assert.equal(result.status, 200);
    assert.equal((await result.json()).prompt, ['Fox arrives.', '1. Fox arrives. 2. Fox sniffs.', '1. Fox arrives. 2. Fox sniffs. 3. Fox waves.'][parts - 1]);
    assert.deepEqual(calls, { budget: 1, ai: 1 });
  }
});

test('invalid settings cost nothing and an incomplete story never triggers another inference', async () => {
  const { env, calls } = bindings();
  for (const change of [{parts:4}, {fps:17}, {frames:121}, {scenes:[1,2,90]}, {style:'ignore instructions'}, {transitions:[]}]) {
    assert.equal((await worker.fetch(request({ ...payload, story:{ ...story, ...change } }), env)).status, 400);
  }
  assert.deepEqual(calls, { budget:0, ai:0 });
  assert.equal((await worker.fetch(request({ ...payload, story }), env)).status, 502);
  assert.deepEqual(calls, { budget:1, ai:1 });
});
