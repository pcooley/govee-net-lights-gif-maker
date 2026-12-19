# GIF decoder maintenance decision

Reviewed December 17, 2026 for #118. Keep gifuct-js pinned to 2.1.2 as a test-only dependency. The npm registry reports that version as latest, published November 4, 2021, with no formal deprecation flag. Release inactivity is a maintenance risk. Current export verification still passes.

| Choice | Behavior and tradeoff | Decision |
| --- | --- | --- |
| gifuct-js 2.1.2 | Node API exposes dimensions, delays, RGBA patches, disposal and application extensions. Existing tests inspect loop metadata as well as pixels. | Retain the exact pin and existing assertions. |
| Chromium WebCodecs ImageDecoder | Maintained with the browser. Independently decodes pixels, dimensions and duration. Requires a browser and lacks the GIF application blocks used by loop assertions. | Add an independent CI comparison. |
| Repository-owned decoder | Requires maintaining LZW, color tables, interlacing, transparency, disposal and malformed-input handling. A metadata-only parser cannot verify pixels. | Avoid adding a second custom decoder. |

The new tests compare every RGBA pixel, frame count, dimensions and per-frame delays for 20 × 12, 40 × 12 and 32 × 48 exports. Fixtures include off LEDs, contrasting colors and moving edge pixels. Existing tests for imports, social exports, curtains, presets and net models retain their assertions, including loop metadata.

This comparison covers the encoder's full-frame output and is not a general certification for arbitrary GIFs. The pin and transitive parser stay in development dependencies. CI verifies that dist/ imports neither. Run npm run validate with Node 26 for the complete browser suite.

Revisit on decoder disagreement, a relevant security advisory, failure on the supported Node version, or a maintained alternative that preserves both pixel and metadata verification with less upkeep. Dependabot continues to monitor the pin.

Sources checked

- https://registry.npmjs.org/gifuct-js
- https://github.com/matt-way/gifuct-js
- https://developer.mozilla.org/en-US/docs/Web/API/ImageDecoder
- https://www.w3.org/TR/webcodecs/
