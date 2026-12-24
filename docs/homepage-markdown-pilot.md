# Homepage Markdown pilot (#112)

## Finding and recommendation

On December 23, 2026 (Pacific time), the public homepage returned
`200 text/html` to an explicit `Accept: text/markdown` request. Its body was
36,183 bytes and included editor controls, hidden elements, and dialog markup.
The last production zone audit recorded Cloudflare Free. Cloudflare lists
[Markdown for Agents](https://developers.cloudflare.com/fundamentals/reference/markdown-for-agents/)
for Pro, Business, Enterprise, and SSL for SaaS customers at no added conversion
charge. The managed converter's actual output for this site remains unverified.
In an eligible zone, use the Cloudflare playground and compare the converted
body with the sample before considering any managed setting change.

Proceed with the isolated curated pilot. Defer production rollout until a
hosted trial shows that an agent can correctly describe choosing a model,
creating an animation, previewing and exporting it. The curated text has no
hidden dialogs, project data, or inference dependency. It adds maintenance
when editor terminology changes. The isolated pilot uses local Worker compute.
A future hosted worker-first route adds requests and compute under
[Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/).
Keep the production HTML delivery path until the benefit justifies that cost.

## Try the pilot

From the repository root with dependencies installed:

```sh
node --test experiments/homepage-markdown/worker.test.mjs
npx wrangler dev --config experiments/homepage-markdown/wrangler.jsonc
curl -i -H 'Accept: text/markdown' http://localhost:8787/
curl -i -H 'Accept: text/html' http://localhost:8787/
```

[Curated sample](../experiments/homepage-markdown/homepage.mjs) includes the
canonical link and the four editor steps. Expected Markdown headers are
`Content-Type: text/markdown; charset=utf-8`, `Vary: Accept`,
`Cache-Control: no-store`, and `Content-Signal: search=yes, ai-input=yes`.
HTML remains the default for browser requests and quality ties. Both
representations bypass shared caching. The signal intentionally omits
`ai-train`, matching the [site policy](content-signals.md).

The local config has no AI binding or production credentials. The inspiration
API uses the existing handler and fails closed if inference is requested.
Only the homepage is negotiated. The tests and local Wrangler HTTP checks verified both request orders and
that assets, discovery, and the API escape negotiation. The local Markdown
response was 639 bytes. Before rollout, check an
actual hosted cache and open the HTML editor plus an animation-link fixture in
a browser. Stopping the local pilot is sufficient rollback for this PR.
