# AI inspiration model review

Reviewed December 17, 2026 for #121. Keep @cf/meta/llama-3.3-70b-instruct-fp8-fast. The current model page lists it, and Cloudflare's May 8 deprecation announcement explicitly identifies this fast variant as remaining active. No retirement date for this variant was found on that page or in the announcement.

## Comparison and decision

| Model | Published USD per million input / output tokens | Relevant behavior |
| --- | --- | --- |
| Llama 3.3 70B fp8 fast | 0.293 / 2.253 | Existing non-reasoning integration. The 100-token output limit, short ideas and distinct story beats are covered by application tests. |
| GLM-4.7 Flash | 0.0605 / 0.40 | Current Cloudflare-recommended alternative with reasoning support. Lower token prices warrant evaluation of reasoning cost and short-output behavior. |

A live side-by-side check used the public Cloudflare AI Playground with identical system instructions from the existing single-scene prompt. Both used Balanced settings. The synthetic input contained a fox-in-snow seed, Winter category and a December 17 evening timestamp. No user project content or credentials were supplied.

- Llama proposed a rabbit hopping under a starry sky. The playground displayed duplicated streamed words, beginning "AA rabbit rabbit hops hops". Without a raw API response this cannot be attributed to the model or the playground renderer.
- GLM proposed "A penguin happily hops across snowy ground in a pixel loop under moonlight." It changed the subject and gave a simple action within the text limit.
- Llama text appeared before GLM completed. The playground exposed no comparable elapsed-time counters or the production temperature 0.85 and max_tokens 100 controls. This one sample does not establish a quantitative latency ranking.

The evidence supports retaining the existing supported pin. Published rates favor GLM, while its production quality, reasoning cost and latency remain unmeasured. For an illustrative 400 input / 100 output tokens, the rates imply USD 0.0003425 for Llama and USD 0.0000642 for GLM, excluding extra reasoning tokens and platform billing details. These are calculations, not observed charges.

Before switching models, compare non-streaming responses at the exact production settings on one-, two- and three-part fixtures. Record text validity, distinct beats, character counts, clarity, wall time, token usage and cost. Revisit on a retirement notice, sustained unavailability, repeated contract failures or a measured better alternative.

## Failure handling and daily allowance

The browser falls back to built-in ideas on 503 without overwriting an authored draft. Production reserves capacity before inference. Each reservation now has a private UUID and UTC day in the existing SQLite Durable Object. A thrown inference releases only its reservation in a synchronous transaction. Duplicate and unknown releases cannot decrement the count. Old-day releases cannot reduce today's usage. Existing daily counts survive and successful reservations still stop at 200.

Completed inference with invalid text stays charged because work was performed. Per-IP throttling still applies to failures. A failed refund leaves the reservation counted and the endpoint unavailable. No automatic retry or alternate paid inference is introduced.

The reservations table uses CREATE TABLE IF NOT EXISTS in the existing object. No namespace or migration change is required. Old records are pruned on the next day's reservation. Roll back by reverting this PR and releasing a tested revision. The old counter remains usable and the additional table can remain in storage.

Sources checked

- https://developers.cloudflare.com/workers-ai/models/llama-3.3-70b-instruct-fp8-fast/
- https://developers.cloudflare.com/changelog/post/2026-05-08-planned-model-deprecations/
- https://developers.cloudflare.com/workers-ai/models/glm-4.7-flash/
- https://playground.ai.cloudflare.com/compare
