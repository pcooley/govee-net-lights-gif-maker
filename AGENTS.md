# GIF Maker for Govee Net Lights

The app lives in `dist/`. Cloudflare serves that directory and runs the AI inspiration endpoint in `worker/prompt-inspiration.mjs`. The H6811 display is 40 × 12 pixels.

## Issues and pull requests

- Start with the linked GitHub issue. Use its expected outcome and acceptance criteria to define the scope.
- Branch from the latest `origin/main` and open the PR into `main`. Use the repository PR template and link the issue without an automatic closing keyword. Close release-related issues after production verification.
- Record the local checks, the Cloudflare preview, and what you verified. Include screenshots for relevant UI changes. For changes to GIF export, timing, or calibration, record the H6811 import and playback result or mark hardware verification as pending.
- GitHub requires **Validate release site** and **Workers Builds: govee-net-lights-gif-maker** on `main`. Hand the PR to the maintainer for review and merge.

## Local validation

Use Node.js 22 or later. Run these commands from the repository root:

```bash
find dist worker -type f \( -name '*.js' -o -name '*.mjs' \) \
  -exec sh -c 'for file do node --check "$file" || exit 1; done' sh {} +
node --test worker/prompt-inspiration.test.mjs
git diff --check
```

Check the changed user flow in the browser or Cloudflare preview. The [release checks workflow](.github/workflows/release-checks.yml) also verifies the static asset references and Wrangler configuration.

## Production releases

- Cloudflare Builds creates PR previews. GitHub Actions deploys production when the maintainer publishes a new immutable `vMAJOR.MINOR.PATCH` tag on a tested commit reachable from `main`.
- The [tag deployment workflow](.github/workflows/deploy-tag.yml) reruns validation, deploys the exact tagged commit, and verifies the live homepage and release marker. Publish a version tag only when the maintainer explicitly requests a production release.
- Confirm the workflow run passed and the tag and commit match [production's release marker](https://govee-net-lights-gif-maker.pcooley.workers.dev/release.json). Record the run and deployed revision on the issue or PR.
- `current-release` is a tag that tracks the verified live version. Move it only after production verification and with maintainer authorization. Creating or moving it does not start a deployment.
