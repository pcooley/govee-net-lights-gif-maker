import assert from 'node:assert/strict';
import test from 'node:test';
import collections from '../dist/prompt-ideas.js';
import worker, { InspirationBudget } from './prompt-inspiration.mjs';
import { DatabaseSync } from 'node:sqlite';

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
        return { fetch: async (url) => {
          if (String(url).includes('/release/')) {
            calls.released = (calls.released || 0) + 1;
            return new Response(null, { status: 204 });
          }
          calls.budget++;
          return new Response(null, { status: reservation, headers: reservation === 204 ? { 'X-Budget-Reservation': 'test-reservation' } : {} });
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

test('unavailable inference returns 503 and refunds only its own reservation', async () => {
  const { env, calls } = bindings();
  env.AI.run = async model => {
    calls.ai++;
    assert.equal(model, '@cf/meta/llama-3.3-70b-instruct-fp8-fast');
    throw new Error('Model unavailable');
  };
  assert.equal((await worker.fetch(request(), env)).status, 503);
  assert.deepEqual(calls, { budget: 1, ai: 1, released: 1 });
  env.INSPIRATION_ENV = 'preview';
  assert.equal((await worker.fetch(request(), env)).status, 503);
  assert.deepEqual(calls, { budget: 1, ai: 2, released: 1 });
});

test('completed invalid output stays charged and a refund failure stays unavailable', async () => {
  const { env, calls } = bindings();
  env.AI.run = async () => ({ response: '' });
  assert.equal((await worker.fetch(request(), env)).status, 502);
  assert.equal(calls.released, undefined);
  env.AI.run = async () => { throw new Error('Unavailable'); };
  env.INSPIRATION_BUDGET.getByName = () => ({ fetch: async url => {
    if (String(url).includes('/release/')) throw new Error('Refund unavailable');
    return new Response(null, { status: 204, headers: { 'X-Budget-Reservation': 'failed-refund' } });
  } });
  assert.equal((await worker.fetch(request(), env)).status, 503);
});

function budgetDatabase() {
  const db = new DatabaseSync(':memory:');
  const ctx = { storage: {
    sql: { exec(sql, ...values) {
      const rows = db.prepare(sql).all(...values);
      return { toArray: () => rows };
    } },
    transactionSync(work) {
      db.exec('BEGIN');
      try { const value = work(); db.exec('COMMIT'); return value; }
      catch (error) { db.exec('ROLLBACK'); throw error; }
    }
  } };
  return { db, budget: new InspirationBudget(ctx) };
}
const budgetRequest = path => new Request('https://budget.internal/' + path, { method: 'POST' });

test('reservation refunds are idempotent, isolated and keep the 200-call ceiling', () => {
  const { db, budget } = budgetDatabase();
  try {
    const tokens = Array.from({ length: 200 }, () => {
      const response = budget.fetch(budgetRequest('reserve'));
      assert.equal(response.status, 204);
      return response.headers.get('X-Budget-Reservation');
    });
    assert.equal(new Set(tokens).size, 200);
    assert.equal(budget.fetch(budgetRequest('reserve')).status, 429);
    budget.fetch(budgetRequest('release/not-a-reservation'));
    assert.equal(budget.fetch(budgetRequest('reserve')).status, 429);
    budget.fetch(budgetRequest('release/' + tokens[10]));
    budget.fetch(budgetRequest('release/' + tokens[10]));
    assert.equal(db.prepare('SELECT used FROM daily_budget').get().used, 199);
    assert.equal(budget.fetch(budgetRequest('reserve')).status, 204);
    assert.equal(budget.fetch(budgetRequest('reserve')).status, 429);
    assert.equal(budget.fetch(new Request('https://budget.internal/reserve')).status, 405);
    assert.equal(budget.fetch(budgetRequest('other')).status, 404);
  } finally { db.close(); }
});

test('old-day refunds cannot decrement the current budget and existing counts survive', () => {
  const { db, budget } = budgetDatabase();
  try {
    budget.fetch(budgetRequest('reserve'));
    const today = new Date().toISOString().slice(0, 10);
    db.prepare('UPDATE daily_budget SET used = 199').run();
    db.prepare('INSERT INTO budget_reservations VALUES (?, ?)').run('yesterday', '2000-01-01');
    budget.fetch(budgetRequest('release/yesterday'));
    assert.equal(db.prepare('SELECT used FROM daily_budget').get().used, 199);
    assert.equal(budget.fetch(budgetRequest('reserve')).status, 204);
    assert.equal(budget.fetch(budgetRequest('reserve')).status, 429);
    assert.equal(db.prepare('SELECT utc_day FROM daily_budget').get().utc_day, today);
    db.prepare("UPDATE daily_budget SET utc_day = '2000-01-01'").run();
    assert.equal(budget.fetch(budgetRequest('reserve')).status, 204);
    assert.equal(db.prepare('SELECT used FROM daily_budget').get().used, 1);
  } finally { db.close(); }
});
