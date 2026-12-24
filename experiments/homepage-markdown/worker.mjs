import inspiration from '../../worker/prompt-inspiration.mjs';
import { homepage } from './homepage.mjs';

function prefersMarkdown(accept) {
  const qualities = new Map();
  for (const range of (accept ?? '').split(',')) {
    const [type, ...parameters] = range.toLowerCase().split(';').map(part => part.trim());
    if (!['text/markdown', 'text/html', 'text/*', '*/*'].includes(type)) continue;
    const parameter = parameters.find(part => /^q\s*=/.test(part));
    const quality = parameter?.split('=')[1].trim();
    const value = quality === undefined ? 1 : /^(?:0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/.test(quality)
      ? Number(quality) : 0;
    qualities.set(type, Math.max(qualities.get(type) ?? 0, value));
  }
  // An explicit Markdown range opts in. HTML wins ties and generic requests.
  return (qualities.get('text/markdown') ?? 0) >
    (qualities.get('text/html') ?? qualities.get('text/*') ?? qualities.get('*/*') ?? 0);
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/prompt-inspiration') return inspiration.fetch(request, env);
    if (pathname !== '/' || !['GET', 'HEAD'].includes(request.method)) return env.ASSETS.fetch(request);

    let response;
    if (prefersMarkdown(request.headers.get('Accept'))) {
      response = new Response(request.method === 'HEAD' ? null : homepage, {
        headers: {
          'Content-Type': 'text/markdown; charset=utf-8',
          'Content-Signal': 'search=yes, ai-input=yes',
          'X-Content-Type-Options': 'nosniff'
        }
      });
    } else {
      const asset = await env.ASSETS.fetch(request);
      response = new Response(asset.body, asset);
    }
    if (!response.headers.get('Vary')?.split(',').some(value => /^(accept|\*)$/i.test(value.trim()))) {
      response.headers.append('Vary', 'Accept');
    }
    // Do not let the experiment populate a shared homepage cache.
    response.headers.set('Cache-Control', 'no-store');
    return response;
  }
};
