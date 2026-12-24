import assert from 'node:assert/strict';
import test from 'node:test';
import worker from './worker.mjs';

const assets = { fetch: request => new Response(new URL(request.url).pathname, {
  headers: { 'Content-Type': 'text/html', Vary: 'Accept-Encoding' }
}) };
const fetch = (path, accept, method = 'GET') => worker.fetch(new Request('https://example.test' + path, {
  method, headers: accept === undefined ? undefined : { Accept: accept }
}), { ASSETS: assets });

test('negotiates explicit Markdown, defaults to HTML and honors quality', async () => {
  for (const [accept, expected] of [
    ['text/markdown', 'text/markdown'], ['text/html,application/xhtml+xml,*/*;q=0.8', 'text/html'],
    ['*/*', 'text/html'], [undefined, 'text/html'], ['text/markdown;q=0', 'text/html'],
    ['text/markdown;q=0.4, text/html;q=0.8', 'text/html'],
    ['text/markdown;q=0.8, text/html;q=0.4', 'text/markdown'],
    ['text/markdown;q=0.8, */*', 'text/html'], ['text/markdown, text/html', 'text/html']
  ]) {
    const response = await fetch('/', accept);
    assert.equal(response.headers.get('Content-Type').split(';')[0], expected, accept);
    assert.match(response.headers.get('Vary'), /(?:^|,\s*)Accept$/);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
  }
});

test('keeps representations separate in either order, with approved usage signals', async () => {
  for (const order of [['text/html', 'text/markdown'], ['text/markdown', 'text/html']]) {
    for (const accept of order) {
      const response = await fetch('/', accept);
      if (accept === 'text/html') {
        assert.equal(await response.text(), '/');
        assert.equal(response.headers.get('Vary'), 'Accept-Encoding, Accept');
      } else {
        assert.equal(response.headers.get('Content-Signal'), 'search=yes, ai-input=yes');
        assert.match(await response.text(), /Export GIF/);
      }
    }
  }
  assert.equal(await (await fetch('/', 'text/markdown', 'HEAD')).text(), '');
});

test('keeps assets, discovery, and the API outside negotiation', async () => {
  for (const path of ['/studio.js', '/robots.txt', '/sitemap.xml', '/release.json']) {
    const response = await fetch(path, 'text/markdown');
    assert.equal(await response.text(), path);
    assert.equal(response.headers.get('Vary'), 'Accept-Encoding');
  }
  const api = await fetch('/api/prompt-inspiration', 'text/markdown');
  assert.equal(api.status, 405);
  assert.match(api.headers.get('Content-Type'), /^application\/json/);
});
