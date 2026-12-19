# Compact animation evaluation

## Deterministic fixture study

Five authored examples, H6811 40 × 12, 6 FPS. These measure representation size,
not live AI generation quality. All five also have pixel-golden tests on H6810
20 × 12 and H70B8 32 × 48. V1 is given every invariant pixel in shared background
and sparse horizontal runs, rather than deliberately repeating static drawings.
Both responses are minified; prompt counts include the actual generated schema
and the same resolved settings. Tokenizer: `o200k_base`, js-tiktoken 1.0.21.

| Fixture | Frames | v1 bytes | v2 bytes | v1 response tokens | v2 response tokens | v1 prompt + response | v2 prompt + response |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Sled | 20 | 845 | 443 | 441 | 155 | 1399 | 2644 |
| Walking poses | 20 | 1087 | 412 | 619 | 151 | 1577 | 2640 |
| Static logo and subject | 24 | 1358 | 401 | 784 | 159 | 1744 | 2650 |
| Snowman/fox cut | 90 | 6585 | 450 | 3868 | 172 | 4830 | 2665 |
| Camera pan | 120 | 18402 | 601 | 10905 | 236 | 11864 | 2726 |

Median per-example response-token reduction is 79.7%. Longer cases also reduce
total tokens, but the three short examples cost more total tokens because the
v2 instructions and schema are larger. The amended product requirement enables automatic compact prompts, especially
useful for long/repetitive scenes; this is not evidence of live-provider quality.
Further prompt simplification should preserve an unambiguous contract.

Run `node scripts/benchmark-compact.mjs /absolute/path/to/js-tiktoken/dist/index.js`
with js-tiktoken installed separately. No production dependency or live provider
call is added. The script records bytes, response tokens, and total tokens; its
inputs are the committed fixture builders and current prompt builder.

## What this does not establish

There were no live provider trials in this study. Generation time, first-pass
validity, response truncation, repair attempts, and AI-generated visual quality
are **not measured**. Authored fixture validity does not substitute for those
metrics. The 30% response-size target is met on these fixtures only; live-provider
quality remains unmeasured. See the contract's live evaluation protocol for follow-up. Physical H6811 import and playback remain pending.

Existing v1 links, still images, and saved projects are regression tested. V2
return links remain deferred; file import and direct transfer have separate
issues (#134 and #135).
