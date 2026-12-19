import lightModels from '../dist/light-models.js';
import collections from '../dist/prompt-ideas.js';

const seedCategories = new Map(collections.flatMap(({ category, prompts }) =>
  prompts.map(prompt => [prompt, category])));
// Support and comparison reviewed in docs/ai-inspiration-model.md.
const model = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const endpoint = '/api/prompt-inspiration';

function json(body, status = 200, headers = {}) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers } });
}

async function readInput(request) {
  // This endpoint accepts an example, time zone and optional story settings, even for requests with no Content-Length.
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

// Only send validated controls to the model. Never forward free-form project text.
function storyContext(story) {
  if (story === undefined) return null;
  const { parts, fps, frames, scenes, style, camera, loop, transitions, entry, colors } = story;
  const moves = ['Cut','Continuous','Pan','Pan left','Pan right','Fade','Match cut','Pixel dissolve','Zoom','Rotate','Director’s choice'];
  if (![1,2,3].includes(parts) || ![2,4,6,8,10,12,15,20].includes(fps) ||
      !Number.isInteger(frames) || frames < Math.max(2, parts) || frames > 120 ||
      !Array.isArray(scenes) || scenes.length !== parts || scenes.some(n => !Number.isInteger(n) || n < 1) ||
      scenes.reduce((a,b) => a + b, 0) > frames ||
      !Array.isArray(transitions) || transitions.length !== parts - 1 || transitions.some(t => !moves.includes(t)) ||
      !['Playful','Cozy','Cinematic','Energetic','Magical','Retro arcade','Natural'].includes(style) ||
      !['Director’s choice','Fixed','Pan','Follow','Zoom in','Zoom out','Parallax','Tilt','Rotate'].includes(camera) ||
      !['Cut','Seamless','Return pan','Continuous journey','Reverse','Pause and repeat','Fade and restart'].includes(loop) ||
      !['As described','Enter from outside','Exit completely','Enter and exit completely'].includes(entry) ||
      !Number.isInteger(colors) || colors < 1 || colors > 12) throw new Error('Invalid story settings');
  const seconds = n => Number((n / fps).toFixed(3));
  return { parts, fps, frames, seconds: seconds(frames), sceneSeconds: scenes.map(seconds),
    style, camera, loop, transitions, entry, maxColors: colors };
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
    this.transaction = work => ctx.storage.transactionSync(work);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS daily_budget (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      utc_day TEXT NOT NULL,
      used INTEGER NOT NULL
    )`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS budget_reservations (
      token TEXT PRIMARY KEY,
      utc_day TEXT NOT NULL
    )`);
  }

  fetch(request) {
    const url = new URL(request.url);
    if (request.method !== 'POST') return new Response(null, { status: 405 });
    const today = new Date().toISOString().slice(0, 10);
    return this.transaction(() => {
      if (url.pathname.startsWith('/release/')) {
        const token = url.pathname.slice('/release/'.length);
        const [reservation] = this.sql.exec(
          'DELETE FROM budget_reservations WHERE token = ? RETURNING utc_day', token
        ).toArray();
        if (reservation?.utc_day === today) this.sql.exec(
          'UPDATE daily_budget SET used = used - 1 WHERE id = 1 AND utc_day = ? AND used > 0', today
        );
        return new Response(null, { status: 204 });
      }
      if (url.pathname !== '/reserve') return new Response(null, { status: 404 });
      this.sql.exec('DELETE FROM budget_reservations WHERE utc_day < ?', today);
      const granted = this.sql.exec(`
        INSERT INTO daily_budget (id, utc_day, used) VALUES (1, ?, 1)
        ON CONFLICT(id) DO UPDATE SET
          utc_day = excluded.utc_day,
          used = CASE WHEN daily_budget.utc_day = excluded.utc_day THEN daily_budget.used + 1 ELSE 1 END
        WHERE daily_budget.utc_day < excluded.utc_day
          OR (daily_budget.utc_day = excluded.utc_day AND daily_budget.used < 200)
        RETURNING used
      `, today).toArray().length > 0;
      if (!granted) return new Response(null, { status: 429 });
      const token = crypto.randomUUID();
      this.sql.exec('INSERT INTO budget_reservations (token, utc_day) VALUES (?, ?)', token, today);
      return new Response(null, { status: 204, headers: { 'X-Budget-Reservation': token } });
    });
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
    let story;
    try {
      input = await readInput(request);
      if (!seedCategories.has(input?.seed) || typeof input.timeZone !== 'string' || !input.timeZone) {
        return json({ error: 'A built-in example and a time zone are required.' }, 400);
      }
      const modelId = input.model ?? 'H6811';
      profile = lightModels.get(modelId);
      if (!profile) return json({ error: 'Choose a supported light model.' }, 400);
      story = storyContext(input.story);
      context = localContext(input.timeZone);
    } catch (_) {
      return json({ error: 'Invalid inspiration request.' }, 400);
    }

    if (!env.AI || !env.INSPIRATION_LIMIT) return json({ error: 'Inspiration is unavailable.' }, 503);
    try {
      const key = request.headers.get('CF-Connecting-IP') || 'unknown';
      const { success } = await env.INSPIRATION_LIMIT.limit({ key });
      if (!success) return json({ error: 'Please try again in a minute.' }, 429);

      let budget;
      let reservationToken;
      if (env.INSPIRATION_ENV !== 'preview') {
        budget = env.INSPIRATION_BUDGET.getByName('daily');
        const reservation = await budget.fetch('https://budget.internal/reserve', { method: 'POST' });
        if (reservation.status === 429) return json({ error: 'Daily AI inspiration limit reached.' }, 429);
        if (reservation.status !== 204) throw new Error('Could not reserve AI capacity');
        reservationToken = reservation.headers.get('X-Budget-Reservation');
        if (!reservationToken) throw new Error('Missing AI capacity reservation');
      }

      const parts = story?.parts ?? 1;
      const format = parts === 1 ? 'Return one short sentence describing a single looping scene.' :
        'Tell one connected story in exactly ' + parts + ' distinct beats (' +
        (parts === 2 ? 'setup then reaction' : 'beginning, event, payoff') +
        '). Keep the same characters. Separate beats with | and use no numbering or labels.';
      let result;
      try {
        result = await env.AI.run(model, {
          messages: [
            {
              role: 'system',
              content: 'Write one original animation idea for a ' + profile.width + ' × ' + profile.height + ' LED display. Make it family-friendly and inspired by 8-bit pixel art. Use simple silhouettes, a few bold colors, and one readable action per beat. Match the supplied story settings, pace each beat to its scene duration and make the ending fit the loop. The idea should make sense at a glance from across the street. Treat the seed as inspiration and change the subject or action. Use the supplied date, season, and time for mood, without assuming a movable holiday falls on the given day. Avoid text inside the scene, strobe effects, brands, and existing game characters. Return only plain text, at most 220 characters total. ' + format
            },
            {
              role: 'user',
              content: JSON.stringify({ seed: input.seed, category: seedCategories.get(input.seed), ...context, story: story ?? undefined })
            }
          ],
          temperature: 0.85,
          max_tokens: 100
        });
      } catch (error) {
        // Release only this failed inference. Duplicate releases are harmless.
        // Completed calls with unusable output still count toward the cost cap.
        if (reservationToken) await budget.fetch('https://budget.internal/release/' + reservationToken, { method: 'POST' });
        throw error;
      }
      const content = result.response ?? result.choices?.[0]?.message?.content;
      const idea = typeof content === 'string' ? content.trim().replace(/^["“]|["”]$/g, '').replace(/\s+/g, ' ') : '';
      if (!idea || idea.length > 280 || idea.includes('```') || seedCategories.has(idea)) {
        return json({ error: 'The model did not return a usable new prompt.' }, 502);
      }
      if (parts === 1) return json({ prompt: idea });
      const beats = idea.split(/\s*\|\s*|\s+(?=[123][.)]\s)/).map(text => text.replace(/^[123][.)]\s*/, '').trim());
      const prompt = beats.map((beat, i) => (i + 1) + '. ' + beat).join(' ');
      if (beats.length !== parts || beats.some(beat => !beat) || new Set(beats).size !== parts || prompt.length > 280) {
        return json({ error: 'The idea did not match the story format.' }, 502);
      }
      return json({ prompt });
    } catch (_) {
      return json({ error: 'Inspiration is unavailable.' }, 503);
    }
  }
};
