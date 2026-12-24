# Production deployment verification and rollback

GitHub Actions deploys a tested version tag from `main`. Cloudflare Builds continues to create PR previews.

## Verify a release

1. Open the **Deploy version tag** run in GitHub Actions. Check that validation and deployment succeeded.
2. Read the run summary for the tag, commit, production URL, and Cloudflare deployments link. The smoke check matches the live release marker and JavaScript and CSS assets against the tagged checkout and checks that the homepage loads.
3. Record the successful run and deployed revision on the originating PR or issue. Move the `current-release` marker only after verification and maintainer authorization.

If verification fails, the deployment may already be serving traffic. Open the linked Cloudflare Deployments page, compare the active version and the live [release marker](https://govee-net-lights-gif-maker.pcooley.workers.dev/release.json) with the expected release, and decide whether to roll back.

## Roll back a release

1. In Cloudflare, open **Workers & Pages → govee-net-lights-gif-maker → Deployments**. Find the last version with a verified release run and confirm its version ID and release message. A build or a version upload alone does not establish that a version was healthy.
2. Open the version’s menu and select **Rollback**. Confirm that Cloudflare shows the selected version serving 100% of production traffic.
3. Check that [release.json](https://govee-net-lights-gif-maker.pcooley.workers.dev/release.json) reports the known-good tag and commit. Open the production editor in a fresh tab and verify a sample GIF import and export. If the target predates release markers, verify its active Cloudflare version ID and smoke-test the editor.
4. Record the recovered Cloudflare version ID, deployed tag or commit, and smoke-test result on the incident or release issue. Update the movable `current-release` tag if needed, with maintainer authorization. Preserve the immutable version tags.

Cloudflare may block rollback if a required binding no longer exists or a Durable Object class migration changed between versions. A version rollback also leaves stored data in place. If blocked, correct the issue on `main` and deploy a new tested version tag. See [Cloudflare rollback limits](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/#limits).

## Diagnose AI inspiration separately

The release check makes no live AI calls. The editor and GIF export can work even when the optional AI inspiration service is degraded. For an AI-specific report, use Cloudflare Worker request logs if available and look for `/api/prompt-inspiration` status codes. HTTP 429 means the IP limit or daily quota was reached. HTTP 502 means the model returned unusable output. HTTP 503 means the service or one of its bindings was unavailable. The editor can fall back to built-in ideas in all three cases.

### Hosted editor smoke

Set `NETLIGHT_SMOKE_URL` to an HTTPS Cloudflare preview URL and run
`npm run test:browser -- tests/hosted-editor.spec.mjs`. The tag workflow runs
the same smoke on the public origin after verifying both hosts. A smoke failure
fails the release verification and retains the trace. Follow the rollback steps
above if the deployed release needs to be restored.

Run `npm run test:worker-runtime` for the isolated inspiration HTTP and SQLite
checks. The suite uses local workerd and synthetic inference.
