# Content Signals decision

Status: approved by the site owner, published in `dist/robots.txt`.
Related issue: [#110](https://github.com/pcooley/govee-net-lights-gif-maker/issues/110).
Definitions: [contentsignals.org](https://contentsignals.org/) and
[Cloudflare's managed robots.txt reference](https://developers.cloudflare.com/bots/additional-configurations/managed-robots-txt/).

Content Signals are machine-readable directives that categorize how a crawler may use
published content. They are voluntary preferences: a directive states intent and does not
block a request. Technical blocking is a separate control held by AI Crawl Control
(issue #111).

## The decision

| Signal | Value | Why |
| --- | --- | --- |
| `search` | `yes` | The site is a public, MIT-licensed tool. Indexing it and returning links with short excerpts is the intended way people find it. |
| `ai-input` | `yes` | A user asking an assistant how to build or import a Net Lights animation should get an answer grounded in this page. That serves the same public purpose as search. |
| `ai-train` | unspecified | The owner has not chosen a position on training. An omitted signal neither grants nor withholds permission, so this stays an open question rather than an accidental "yes". |

`ai-input` is broader than a single user request. It covers retrieving and feeding this
content into a model, including retrieval-augmented answers and grounding, and can reach
content the user did not name. It is therefore granted deliberately and separately from
`search`, not as a side effect of allowing indexing. It does not include training.

Because nothing is denied, the file carries no reservation-of-rights notice. A restriction,
if the owner adds one later, is an express reservation of rights under Article 4 of EU
Directive 2019/790; that is when the notice belongs in the file.

## Scope

The signals cover content this site publishes and controls:

- The editor at `/`, its scripts, styles, and images.
- This repository's documents, under the MIT license in `LICENSE`.
- The sitemap, which lists the canonical homepage only.

They do not cover, and this change publishes nothing about:

- **Projects saved in the browser.** Animations and stories live in IndexedDB
  (`netlight-studio`, see `dist/project-store.js`). They stay on the visitor's device and
  are never served from this origin, so no crawler can reach them and no signal applies.
- **The prompt endpoint.** `/api/prompt-inspiration` is excluded with `Disallow: /api/`. It
  returns generated text and stores no visitor-authored content. The IP limit and the
  Durable Object budget enforce its real cost; `robots.txt` is not the control there.

MIT licensing already permits reuse of the source. The signals add a statement about this
deployment's content specifically, not a new license.

## Why this lives in the repository

Cloudflare can manage robots.txt through Bot Preference Sync, but it only prepends managed
content when a Search, Agent, or Training policy is set to Block, Block on pages with ads,
or Disallow. This decision blocks nothing, so enabling it would add nothing today. Keeping
the single declaration in `dist/robots.txt` means:

- One source of truth, reviewed in git and validated in CI.
- No duplicate or conflicting `Content-Signal` directives. `scripts/check-discovery.py`
  requires exactly one, which also catches a managed block being prepended unexpectedly.
- No dashboard state to reproduce or forget.

If the owner later denies training, revisit the route at that point: either keep the file
authoritative and add `ai-train=no`, or move to Bot Preference Sync and remove the local
declaration so the two cannot disagree.

## Prior state

Before this change, production served:

```txt
User-agent: *
Disallow: /api/
Allow: /

Sitemap: https://netlightstudio.com/sitemap.xml
```

with `Content-Type: text/plain`, `Cache-Control: public, max-age=0, must-revalidate`, and
`cf-cache-status: HIT`. No `Content-Signal` directive existed, so every use was previously
unspecified.

## Verify

Local, before pushing:

```bash
python3 scripts/check-discovery.py
```

Production, after the release:

```bash
curl -sS https://netlightstudio.com/robots.txt
python3 scripts/check-discovery.py https://netlightstudio.com
```

The check asserts the wildcard group, homepage access, API exclusion, the sitemap, and that
`Content-Signal` appears exactly once inside the wildcard group with exactly
`search=yes, ai-input=yes`. It reads the URL rather than the file so production is checked
on its own.

Also confirm, in the same pass:

- The homepage still returns `200 text/html` and the editor and animation deep links open.
- `sitemap.xml` still returns one entry for the canonical homepage.
- `robots.txt` still returns `text/plain` and carries no `Vary: Accept`. If issue #112 turns
  on Markdown negotiation, recheck that robots.txt and the sitemap stay outside it.
- A stale cache would hide the change. `max-age=0, must-revalidate` makes Cloudflare
  revalidate, so a plain reload is enough; compare `content-length` before and after.

## Deliberately not adopted

- **`ai-train` value.** Left unspecified by decision, not by omission of work.
- **`content-use`** (`use=immediate`, `use=reference`, `use=full`). Cloudflare is testing
  this fourth field and injects `use=reference` into its managed output. It is experimental
  and outside the accepted scope of three signals.
- **Crawler blocking.** Tracked separately in issue #111 under AI Crawl Control. Signals
  express preference; they do not enforce.

## Rollback

Revert the commit that changed `dist/robots.txt`, let the release workflow deploy it, and
rerun `python3 scripts/check-discovery.py https://netlightstudio.com` to confirm the prior
content is served. Because this is a static asset, rollback is the same as reverting the
file and redeploying; there is no dashboard state to undo.

## Changing the decision later

1. Edit `dist/robots.txt` and its explanatory comment.
2. Update `EXPECTED_SIGNALS` in `scripts/check-discovery.py` so the check keeps matching.
3. Update the table above, then run `python3 scripts/check-discovery.py`.
4. Note the reason in the PR, and recheck production after the release.
