# GIF Maker for Govee Net Lights

Create custom animated GIFs for Govee H6811 (40 × 12) and H6810 (20 × 12) Net Lights and import them into Govee Home’s DIY mode. The model picker also offers experimental Curtain Lights and Lightwall profiles.

## Get started

1. Open [Netlight Studio](https://netlightstudio.com).
2. Draw on the canvas and add frames to create an animation.
3. Click **Export GIF** and save the file to the device running Govee Home.
4. In Govee Home, open your light’s **DIY** editor and import the GIF.

Choose your model in the header. The editor starts with H6811 and remembers your last choice and each model’s timeline in the current browser. Export a GIF when you’re ready to transfer it to another device.

To run the editor locally, download or clone this repository and open `dist/index.html` in a browser. No build step is required.

## Validate changes

Use Node.js 22 or later and Python 3. Install the test tools once with `npm ci` and `npx playwright install chromium --only-shell`. On Linux, add `--with-deps` to install Chromium's system dependencies if needed.

Run `npm run validate` from the repository root. GitHub runs the same command for pull requests and tagged releases. The import and GIF export tests use a deterministic fixture and run without a live AI service or physical lights.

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
