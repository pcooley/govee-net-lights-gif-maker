# GIF Maker for Govee Net Lights

The test-only GIF decoder decision and independent browser comparison are documented in [GIF decoder maintenance](docs/gif-decoder.md).

Create custom animated GIFs for Govee H6811 (40 × 12) and H6810 (20 × 12) Net Lights and import them into Govee Home’s DIY mode. The model picker also offers experimental Curtain Lights and Lightwall profiles.

## Get started

1. Open [Netlight Studio](https://netlightstudio.com).
2. Draw on the canvas and add frames to create an animation.
3. Click **Export GIF** and save the file to the device running Govee Home.
4. In Govee Home, open your light’s **DIY** editor and import the GIF.

Choose your model in the header. The editor starts with H6811 and remembers your last choice and each model’s timeline in the current browser. Export a GIF when you’re ready to transfer it to another device.

To run the editor locally, download or clone this repository and open `dist/index.html` in a browser. No build step is required.

## Validate changes

Use Node.js 26 or later and Python 3.12 or later. `.nvmrc` and `.python-version` pin the versions CI validates and releases with, so `nvm use` and `pyenv local` select them; `package.json` records the Node range. If the manager reports the pinned version is not installed, run `nvm install` or `pyenv install 3.12` first — otherwise `python3` fails outright, because the committed `.python-version` overrides the interpreter it would use. Node 24 and earlier still run the editor and the scripts, but they are outside the tested range and `npm run validate` stops early below 26. Python 3.11 reaches end of life in October 2027 and 3.10 is already past it, so 3.12 is the floor. Install the test tools once with `npm ci` and `npx playwright install chromium --only-shell`. On Linux, add `--with-deps` to install Chromium's system dependencies if needed.

Run `npm run validate` from the repository root. GitHub runs both phases for pull requests and tagged releases. The import and GIF export tests use a deterministic fixture and run without a live AI service or physical lights.

For a quick check, run `npm run validate:fast` after installing dependencies.
It covers syntax, static assets, discovery, and Node tests without Chromium.
Use the focused browser command after installing Chromium.

| Change | Focused command |
| --- | --- |
| Renderer or animation schema | `node --test scripts/compact-art.test.mjs` |
| Saved projects and migration | `npm run test:browser -- tests/project-storage.spec.mjs -g "migration retries"` |
| GIF import or export | `npm run test:browser -- tests/import-gif.spec.mjs tests/net-model.spec.mjs` |
| Inspiration Worker | `node --test worker/prompt-inspiration.test.mjs` |

Run `npm run validate` before opening a PR. CI keeps the full browser suite.
For a browser failure in CI, use the spec and test title printed in the log with
`npm run test:browser -- <spec> -g "<test title>"`. The failure artifact contains
the first failed attempt's trace.

## Production releases

See [production verification and rollback](docs/production-releases.md).

## Optional project support link

To enable **Support this project**, set the `href` on the `project-support` link in `dist/index.html` to the verified HTTPS Buy Me a Coffee checkout URL. An absent or empty `href` hides the link. The site uses a plain outbound link and does not embed the provider's scripts.

## Experimental curtain profiles

The editor exports native-size GIFs for the following profiles. Physical playback, import limits, and orientation still require verification in Govee Home. The H70B4 and H70B5 grids are inferred from the published LED counts. The H70BC grid is an assumption.

| Model | Grid (columns × rows) |
| --- | --- |
| H70B1, H70B3 | 20 × 26 |
| H70B4 | 40 × 26 |
| H70B5 | 60 × 26 |
| H70B6 | 30 × 32 |
| H70B8 | 32 × 48 |
| H70BC | 20 × 20 |

## License

[MIT](LICENSE)

### Browser projects and backups

Recent projects belong to this browser profile and site. Use **Download project JSON** to back up a project or move it to another browser. Choose **Download project for older apps** for older Studio versions. The import menu accepts both versions. Project files include drafts and pasted AI responses, so review them before sharing.

Studio saves projects individually in IndexedDB and estimates their combined size in the footer, including draft text but excluding database overhead and old backups. The 50 MB reminder never deletes projects. **Request persistent storage** asks the browser to protect site data from automatic eviction. It cannot protect against clearing site data or losing the device. If saving fails, download the current project before leaving.

The first visit copies valid legacy browser projects and verifies each copy before recording its migration marker. Original localStorage data stays untouched for rollback throughout this release series. Older builds only see their previous snapshots. New edits and deletions apply to IndexedDB. Close old Studio tabs before migrating. A pending edit during reload may temporarily use sessionStorage in that tab.

Project file v2 stores the timeline in the frames field as codec v1. Color zero means off. Each frame starts on a byte boundary. Palette indexes use the high nibble first with zero padding, or one byte for up to 256 values. Larger palettes use RGB24. Background compaction compares raw bytes, gzip and gzip of bytewise differences (XOR with the preceding frame, first frame unchanged). Browsers without native compression write raw frames. Browsers missing native gzip decoding load the vendored pako 3.0.3 inflate bundle on demand (npm package pako, dist/browser/pako_inflate.umd.min.js, source map comment removed). See dist/vendor/pako-LICENSE.txt. AI prompt and response formats remain independent.

### Search discovery

Edit `dist/robots.txt` and `dist/sitemap.xml` together. Only the public homepage belongs in the sitemap. The API exclusion is advisory and does not replace Worker controls. Leave Cloudflare AI preferences unchanged. Run `python3 scripts/check-discovery.py` locally or append a preview URL to check HTTP responses. Preview files must reference production. The tag workflow also checks https://netlightstudio.com/ after deployment. If the live rules conflict, compare the served file with the release asset and check Cloudflare managed robots settings before changing policy. To roll back, revert the discovery change and release the tested revision.

The inspiration model decision and failed-call allowance handling are recorded in [AI inspiration model review](docs/ai-inspiration-model.md).

### Experimental compact AI animations

Animation prompts automatically use the current compact sprite format. Existing
literal animations and preview compact files still import without choosing a
version. Under export options, **Download animation JSON** preserves the edited
timeline using the newest lossless supported representation. **Animation JSON
for older apps** is optional. Project backups remain separate. See the
[format contract, limits, and examples](docs/compact-animation-v2.md).

### Import an AI animation file

Choose **Create with AI → Choose animation JSON file**, or drop one JSON file
into that box. Check the response preview and settings, then append or replace.
Pasted JSON still works. Files use the selected display and the existing speed
rules; project backups belong in **Recent projects → Import project JSON**.
The outer limit is 4 MB; compact animation data retains its 256 KiB limit. To ask a capable chat for a downloadable file, choose
**Advanced story settings → Technical settings → AI reply delivery → JSON file
(if supported)**. See [file formats, limits and timing](docs/animation-file-import.md).
