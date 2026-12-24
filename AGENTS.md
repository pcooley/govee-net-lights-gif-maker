# GIF Maker for Govee Net Lights

The app lives in `dist/`. Cloudflare serves that directory and runs the AI inspiration endpoint in `worker/prompt-inspiration.mjs`. The H6811 display is 40 × 12 pixels and the H6810 display is 20 × 12 pixels.

## Issues and pull requests

- Start with the linked GitHub issue. Use its expected outcome and acceptance criteria to define the scope.
- Branch from the latest `origin/main` and open the PR into `main`. Use the repository PR template and link the issue without an automatic closing keyword. Close release-related issues after production verification.
- Record the local checks, the Cloudflare preview, and what you verified. Include screenshots for relevant UI changes. For changes to GIF export, timing, or calibration, record the H6811 import and playback result or mark hardware verification as pending.
- GitHub requires **Validate release site** and **Workers Builds: govee-net-lights-gif-maker** on `main`. Hand the PR to the maintainer for review and merge.

## Local validation

Start with `npm run validate:fast` for static checks and Node suites without Chromium. For storage and GIF changes, use `npm run test:browser -- <spec> -g "<test title>"`. For renderer or Worker changes, use the focused Node commands in the [README](README.md#validate-changes).

Run `npm run validate` from the repository root. The [README](README.md#validate-changes) covers one-time setup. The command checks JavaScript syntax and static assets, runs Worker tests, and exercises AI JSON import, Timeline playback, and GIF export in headless Chromium. GitHub runs the same checks on PRs and version tags. It also checks the Node major first and stops with a clear message below 26, so select the version in `.nvmrc` with `nvm use` rather than working around a `SyntaxError` in `dist/`.

Check any changed behavior outside this coverage in the browser or Cloudflare preview.

## Dependency updates

Dependabot checks npm and GitHub Actions weekly. Patch and minor updates arrive as one grouped pull request per ecosystem; major updates arrive individually so they get their own review. The configuration and its reasoning live in [.github/dependabot.yml](.github/dependabot.yml).

- Merge routine patch and minor pull requests once **Validate release site** and **Workers Builds** pass and the preview builds. Read the lockfile diff, not only the manifest line.
- Review a major update on its own: read the release notes, confirm the checks and the preview still pass, and record what changed in the pull request.
- A merged dependency change does not reach production by itself. `dist/` is served statically, so a bump only reaches production if it touches the deploy toolchain — `wrangler` — and only through the next version tag. Routine bumps do not need a release of their own; ship them with the next release that carries a user-facing change.
- `wrangler` and the test dependencies are all in `package.json`, so Dependabot tracks every pinned version in one place.

## Production releases

- Cloudflare Builds creates PR previews. GitHub Actions deploys production when the maintainer publishes a new immutable `vMAJOR.MINOR.PATCH` tag on a tested commit reachable from `main`.
- The [tag deployment workflow](.github/workflows/deploy-tag.yml) reruns validation, deploys the exact tagged commit, and verifies the live homepage and release marker. Publish a version tag only when the maintainer explicitly requests a production release.
- Confirm the workflow run passed and the tag and commit match [production's release marker](https://govee-net-lights-gif-maker.pcooley.workers.dev/release.json). Record the run and deployed revision on the issue or PR.
- `current-release` is a tag that tracks the verified live version. Move it only after production verification and with maintainer authorization. Creating or moving it does not start a deployment.

## Code Review Rules

- Flag reproducible regressions in either model’s animation import, Timeline operations, or GIF dimensions and frame count.
- Flag changes that can bypass input validation, the production AI request budget, or credential boundaries.
- Flag release changes that can deploy a different revision from the tested version tag or report success before verifying the live revision.
