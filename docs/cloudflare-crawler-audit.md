# Production AI crawler audit (#111)

Baseline from the production `netlightstudio.com` Cloudflare zone, December 19,
2026 (Pacific time). The dashboard counts below cover its rolling 24-hour view.

## Settings and observations

- The zone is on Free. AI Crawl Control and its Search, Training, and Agent
  policies are available. All three policies and the four personal-agent
  overrides shown in Security Settings were set to Allow. Bot Preference Sync
  was enabled. Bot Fight Mode and AI Labyrinth were off.
- The zone showed no custom security, rate limiting, or separately configured
  managed rules. Cloudflare's default protection was active. The Worker also
  has application-level AI request budget controls independent of zone rules.
- AI Crawl Control showed two allowed requests each for Bytespider, Claude-User,
  GPTBot, and PerplexityBot. The apex robots entry showed six successful reads,
  zero unsuccessful reads, and no violations under the current filters.
- Security Analytics showed about 1.77k requests, about 1.73k edge-served,
  36 forwarded to origin, and one mitigated. The sampled block was attributed
  to Browser Integrity Check. Forwarded traffic is a routing count; use origin
  response status or Worker logs to identify errors. The sampled event does
  not establish a crawler policy block or provide a complete origin error
  census.
- The live apex robots file served `search=yes, ai-input=yes`, left
  `ai-train` unspecified, disallowed `/api/`, and linked the sitemap. Its
  response showed no extra managed directives. The sitemap remained readable.

## Decision

| Traffic | Proposed action | Examples and rationale |
| --- | --- | --- |
| Search and AI discovery | Keep Allow | Googlebot, Bingbot, OAI-SearchBot, and PerplexityBot. Preserve indexing and referral traffic. |
| User-directed fetch | Keep Allow | Claude-User and ChatGPT-User. Preserve access initiated by a visitor. |
| Training only | Keep Allow pending owner direction | GPTBot and Bytespider were observed at low volume. Reassess if the owner wants enforceable training restrictions or sustained traffic becomes material. |
| Mixed search and training | Keep Allow pending owner direction | Confirm each operator's actual classification and whether it has a separate training control. Blocking a shared identity can remove search access as well. |

No production policy changes were applied. The baseline therefore also records
the retained configuration. Cloudflare’s [policy reference](https://developers.cloudflare.com/bots/additional-configurations/block-ai-bots/)
explains that Training Disallow with Bot Preference Sync also enforces an edge
block for training-only crawlers and exempts mixed-purpose search/training
crawlers from that edge block. Review the resulting robots directives before
using it with the site's [Content Signals policy](content-signals.md).

## Verification and rollback

A future change should affect one approved crawler group at a time. Save
the old selections, compare matched pre/post time windows, and use observed
crawler traffic and Security Events (action and service) to confirm actual
edge enforcement. Compare origin status and Worker responses separately.
Check the public homepage, CSS and JavaScript, editor and live robots and
sitemap after every change. Keep the Worker AI request budget in place.
A request with a spoofed crawler user agent does not establish verified-bot
behavior.

For rollback, restore the affected policy or individual action from the
baseline. Restore Bot Preference Sync to enabled if it was changed, then
verify the live robots body, sitemap, editor, and a fresh comparable window
of crawler traffic. This audit requires no configuration rollback.
