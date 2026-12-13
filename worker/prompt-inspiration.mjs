import lightModels from '../dist/light-models.js';
import collections from '../dist/prompt-ideas.js';

const seedCategories = new Map(collections.flatMap(({ category, prompts }) =>
  prompts.map(prompt => [prompt, category])));
const model = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const endpoint = '/api/prompt-inspiration';

function json(body, status = 200, headers = {}) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers } });
}

async function readInput(request) {
  // This endpoint only needs an example and a time zone, even for requests with no Content-Length.
  if (!request.body) throw new Error('A JSON body is required');
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = '';
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 1024) {
      await reader.cancel();
      throw new Error('The request is too large');
    }
    text += decoder.decode(value, { stream: true });
  }
  return JSON.parse(text + decoder.decode());
}

function localContext(timeZone, date = new Date()) {
  const format = new Intl.DateTimeFormat('en-US', {
    timeZone, weekday: 'long', year: 'numeric', month: '2-digit', day: 'numeric',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  const parts = format.formatToParts(date);
  const month = Number(parts.find(part => part.type === 'month').value);
  const season = ['Winter', 'Spring', 'Summer', 'Autumn'][Math.floor((month % 12) / 3)];
  return { localDateTime: format.format(date), season };
}

export class InspirationBudget {
  constructor(ctx) {
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS daily_budget (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      utc_day TEXT NOT NULL,
      used INTEGER NOT NULL
    )`);
  }

  fetch() {
    const today = new Date().toISOString().slice(0, 10);
    const granted = this.sql.exec(`
      INSERT INTO daily_budget (id, utc_day, used) VALUES (1, ?, 1)
      ON CONFLICT(id) DO UPDATE SET
        utc_day = excluded.utc_day,
        used = CASE WHEN daily_budget.utc_day = excluded.utc_day THEN daily_budget.used + 1 ELSE 1 END
      WHERE daily_budget.utc_day < excluded.utc_day
        OR (daily_budget.utc_day = excluded.utc_day AND daily_budget.used < 200)
      RETURNING used
    `, today).toArray().length > 0;
    return new Response(null, { status: granted ? 204 : 429 });
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== endpoint) return new Response('Not found', { status: 404 });
    if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405, { Allow: 'POST' });
    if (request.headers.has('Origin') && request.headers.get('Origin') !== url.origin) {
      return json({ error: 'Use the prompt generator from the GIF Maker.' }, 403);
    }
    if (request.headers.get('Content-Type')?.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
      return json({ error: 'Send a JSON request.' }, 415);
    }

    let input;
    let context;
    let profile;
    try {
      input = await readInput(request);
      if (!seedCategories.has(input?.seed) || typeof input.timeZone !== 'string' || !input.timeZone) {
        return json({ error: 'A built-in example and a time zone are required.' }, 400);
      }
      const modelId = input.model ?? 'H6811';
      profile = lightModels.get(modelId);
      if (!profile) return json({ error: 'Choose a supported light model.' }, 400);
      context = localContext(input.timeZone);
    } catch (_) {
      return json({ error: 'Invalid inspiration request.' }, 400);
    }

    if (!env.AI || !env.INSPIRATION_LIMIT) return json({ error: 'Inspiration is unavailable.' }, 503);
    try {
      const key = request.headers.get('CF-Connecting-IP') || 'unknown';
      const { success } = await env.INSPIRATION_LIMIT.limit({ key });
      if (!success) return json({ error: 'Please try again in a minute.' }, 429);

      if (env.INSPIRATION_ENV !== 'preview') {
        const budget = env.INSPIRATION_BUDGET.getByName('daily');
        const reservation = await budget.fetch('https://budget.internal/reserve', { method: 'POST' });
        if (reservation.status === 429) return json({ error: 'Daily AI inspiration limit reached.' }, 429);
        if (reservation.status !== 204) throw new Error('Could not reserve AI capacity');
      }

      const result = await env.AI.run(model, {
        messages: [
          {
            role: 'system',
            content: 'Write one original animation idea for a ' + profile.width + ' × ' + profile.height + ' LED display. Make it cheerful, warm, family-friendly, and inspired by 8-bit pixel art. Use simple silhouettes, a few bold colors, and one easy-to-read action that loops smoothly. The idea should make sense at a glance from across the street. Treat the seed as inspiration and change the subject or action. Use the supplied date, season, and time for mood, without assuming a movable holiday falls on the given day. Avoid text inside the scene, strobe effects, brands, and existing game characters. Return only the prompt as one plain-text sentence, at most 220 characters.'
          },
          {
            role: 'user',
            content: JSON.stringify({ seed: input.seed, category: seedCategories.get(input.seed), ...context })
          }
        ],
        temperature: 0.85,
        max_tokens: 100
      });
      const content = result.response ?? result.choices?.[0]?.message?.content;
      const idea = typeof content === 'string' ? content.trim().replace(/^["“]|["”]$/g, '').replace(/\s+/g, ' ') : '';
      if (!idea || idea.length > 280 || idea.includes('```') || seedCategories.has(idea)) {
        return json({ error: 'The model did not return a usable new prompt.' }, 502);
      }
      return json({ prompt: idea });
    } catch (_) {
      return json({ error: 'Inspiration is unavailable.' }, 503);
    }
  }
};
