# Compact animation interchange v2

This format describes reusable art and motion, separately from saved-project storage.
New animation prompts automatically use the latest supported writer. Users never
choose versions. Unversioned v1 animations, named v1, and version-only preview v2
remain supported by automatic dispatch. Still-image prompts keep their row contract.

The executable schema builder is `compactArtSchema` in `dist/compact-art.js`.
`compact-animation-v2.schema.json` is its 120-frame H6811 instance; generated
prompts specialize dimensions, exact requested frame count, and palette cap.
Schema validation alone cannot check references, rectangular rows, key order,
work budgets, or run bounds. The renderer checks those before expansion.

## Why sprites

Reusable rows save repeated horizontal patterns but still require positioning
each row repeatedly. Rectangular sprites reuse a whole silhouette, permit pose
switches, and keep arms attached to a body. Only sprites are introduced. Literal
horizontal runs remain available in `background`; exceptional moving art can use
a sprite active for just one frame. No second row dictionary or expression
language is needed.

## Contract

Required fields are `format: "netlight-studio-animation"`, `version: 2`, `palette`, `frameCount`, `background`, `sprites`,
and `tracks`. Optional fields are `groups` and `camera`. Unknown fields and
versions are errors. Palette keys are A–L, each a six-digit #RRGGBB color.
The active display determines dimensions and the existing import flow determines
playback FPS. Neither is embedded or silently changed by this format.

- `background` uses existing `[x,y,"pixels"]` runs, entirely within the display.
  Dots turn LEDs off. Later runs overwrite earlier ones. Only pixels identical
  throughout the story belong here. Background is fixed in screen space.
- `sprites` maps names to nonempty, equal-width rows of palette letters/dots.
  Each sprite has its own rectangular dimensions, independent of display size.
  Names start with an ASCII letter and have up to 32 letters, digits, `_` or `-`.
- `tracks` paint in array order over a fresh copy of background on each frame.
  Each requires `from`, `to`, and `keys`. Active ranges are **1-based inclusive**
  frame numbers. Outside its range a track is absent, including after full exit.
- Track keys are `[frame,x,y,"spriteName"]`. They must be strictly increasing,
  start at `from`, and remain in the active range (or first repeat period).
  Positions are integer transformed-bounding-box top-left coordinates. Negative
  and fully off-screen positions are valid. Sprite references must exist.
- `interpolation` is `step` by default. Hold x/y and pose until the next key.
  `linear` interpolates x/y between adjacent keys, then rounds with `Math.round`
  (half toward positive infinity, so -0.5 becomes 0). Poses always change exactly
  at the next key, without blending. Hold the last key until `to`.
- `transparent` defaults to true. Sprite dots skip underlying pixels. With false,
  dots explicitly erase to off. A black palette color is opaque in either case.
- Clip by default. Optional `wrap` is `none`, `x`, `y`, or `both`. Each selected
  axis wraps modulo the display size, including negative coordinates. Oversized
  wrapped sprites may overlap themselves; later source pixels in row-major order
  win. Only intentionally looping scenery should wrap; characters should exit.

## Motion extensions

- `mirror` defaults to false and flips the source horizontally. Optional `turn`
  is 0 (default), 90, 180 or 270 degrees clockwise **after** mirroring. Rotation
  takes place inside the source pixel rectangle; then the transformed bounding
  box is placed at x/y. For source `(sx,sy)` in width W, height H, first set
  `mx = mirror ? W-1-sx : sx`. Rotated coordinates are `(mx,sy)` for 0,
  `(H-1-sy,mx)` for 90, `(W-1-mx,H-1-sy)` for 180, and `(sy,W-1-mx)` for 270.
  This specifies the pivot without fractional pixel centers. Arbitrary rotation,
  scaling and zoom use separately drawn poses, not executable transforms.
- `period`, if supplied, is a positive integer no larger than the active range.
  Evaluate keys at `from + ((frame-from) % period)`; keys must fit the first
  period. Stop at `to` even if the final cycle is partial. Endpoints are not
  duplicated and interpolation never automatically bridges the repeat seam.
- `groups` maps names to `{keys, interpolation?}`. Keys are `[frame,x,y]`, start
  at frame 1, and span at most `frameCount`. A track's optional `group` names one
  shared offset. Groups cannot contain or reference groups. No recursion.
- `camera` has the same position-motion structure as a group. For each sprite,
  final position is track position + sampled group offset - sampled camera
  position. Background does not move. Use sprite tracks for moving scenery and
  independently keyed group offsets to produce parallax. Groups and camera use
  global frame time even when a track repeats. All components are rounded before
  addition. There is no implicit camera motion or automatic parallax factor.

Nothing adds frames or changes playback speed. Holds contain identical pixels
unless another explicitly active track moves. Zero-frame cuts are changes at
the next scene's first frame; they do not require empty transition frames. Loop
continuity must be deliberately authored within the requested frame budget.

## Limits and recovery

Limits apply before allocating the editable RGB timeline: 256 KiB UTF-8 payload
data, 2–120 frames, at most 240,000 expanded display pixels, 64 sprites, 96 pixels
per sprite side, 16,384 combined sprite pixels, 128 tracks, 16 groups, and 120
keys per track/group/camera. Coordinates are integers from -4096 to 4096.
Background permits at most 16,384 runs and 240,000 run pixels. Work is display
pixels × frames + background run pixels + sum of maximum referenced sprite area
× track active duration. At most 2,000,000 pixel visits are allowed. No external
URLs, formulas, scripts, recursive references, or unbounded repeats are accepted.

Errors identify paths such as `tracks[0].keys[2][3]`. Repair instructions retain
the v2 contract and direct the AI to correct the reported field. Invalid input
does not modify the current project. Import uses the existing check/review,
append/replace, undo, persistence, and GIF-export flows. Once imported, frames are
ordinary editable RGB frames; recipes are not retained as a second editor model.

## Examples and compatibility

`fixtures/compact/sled.json` is a complete 20-frame example. Other fixture files
cover walking poses, a static logo, a 90-frame snowman/fox story with a cut, and
a 120-frame pan. Golden tests specify expected pixels independently of the v2
renderer and compare equivalent v1 imports across supported displays.

`compactArtToV1(art,width,height)` expands valid input to ordinary v1 palette/run
JSON with identical rendered pixels. Saved projects keep their existing codec.
Existing v1 inbound links are unchanged. V2 link encoding is deliberately deferred
until manual import is evaluated; do not emit gzip, Base64 or v1 link recipes in
compact prompts. File import and direct chat transfer are separate issues #134
and #135.

Live generation evaluation is separate from deterministic CI. Compare identical
ideas, settings, model, and chat conditions. Record minified bytes, response
tokens (tokenizer named), prompt plus response tokens, time, first-pass validity,
truncation, repair attempts, and visual readability. Use at least the five fixture
ideas and retain raw results. The proposed target is ≥30% lower median response
tokens on repetitive motion without observed validity or visual regression.
Synthetic data can establish exact rendering and encoding savings, but cannot
establish AI validity or visual quality. These measurements remain a follow-up evaluation; the automatic default is enabled
per the amended product requirement, not based on measured live-provider quality.

## Version dispatch and compatibility

The public schemas are `/schemas/animation-v1.schema.json` and
`/schemas/animation-v2.schema.json`. Canonical examples are in
`docs/fixtures/compact-current/`; original preview examples remain frozen. Published version paths
and rendering semantics are immutable; incompatible future contracts require a
new numeric version and a new adapter. The preview schema snapshot is retained
in `compact-animation-v2-preview.schema.json`; its version-only files still load.
Unknown explicit families or versions fail before changing a project. Project
backups are directed to the existing project importer. Application releases,
project codecs, and share-link transport versions are independent of animation versions.

Animation JSON export always uses the edited RGB timeline as its authority. It
tries the current sprite writer, falling back automatically to named literal v1
when sprite budgets cannot preserve the timeline. Still images use named v1.
The optional “Animation JSON for older apps” action writes unversioned legacy
JSON. More than 12 colors require project JSON; exports never silently quantize.
Imported source JSON is retained in the saved response, but never rerendered over
subsequent edits. Saved-project encoding does not change.

Legacy input accepts up to 4 MB UTF-8, 65536 runs, 1000000 run pixels and 240000
expanded pixels. Compact input retains its 256 KiB and renderer budgets. Existing
share links retain their 4096-character/256 KiB transport caps and legacy
16384-run/240000-run-pixel caps; embedded animation headers use the same dispatcher.
