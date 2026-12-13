# GIF Maker for Govee Net Lights

Create custom 40 × 12 animated GIFs for Govee H6811 Net Lights and import them into Govee Home’s DIY mode.

## Get started

1. Download or clone this repository and open `dist/index.html` in a browser. No build step is required.
2. Draw on the canvas and add frames to create an animation.
3. Click **Export GIF** and save the file to the device running Govee Home.
4. In Govee Home, open **Net Lights → DIY** and import the GIF.

The editor saves your work in the current browser. Export a GIF when you’re ready to transfer it to another device.

## Validate changes

Use Node.js 22 or later and Python 3. Install the test tools once with `npm ci` and `npx playwright install chromium --only-shell`. On Linux, add `--with-deps` to install Chromium's system dependencies if needed.

Run `npm run validate` from the repository root. GitHub runs the same command for pull requests and tagged releases. The import and GIF export tests use a deterministic fixture and run without a live AI service or physical lights.

## Automatic code review

The [Codex review workflow](.github/workflows/codex-review.yml) runs for ready, same-repository PRs into `main` when the repository owner opens, reopens, or updates them. It posts advisory feedback on the reviewed commit. Fork PRs can still get a manual review.

Set the repository Actions secret `OPENAI_API_KEY` to an OpenAI API project key to enable the workflow. This uses API billing independent of Copilot and the ChatGPT subscription. Without the secret, the workflow reports a skip. After setup, open a PR or push a new commit to an open PR and look for **Automatic Codex review**. If native Codex reviews are later enabled, use one automatic review path to avoid duplicate reviews.

## Production releases

See [production verification and rollback](docs/production-releases.md).

## License

[MIT](LICENSE)
