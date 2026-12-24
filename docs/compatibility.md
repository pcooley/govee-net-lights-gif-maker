# Released compatibility

Current Netlight Studio reads supported historical literal and compact animation
JSON, project backup v1/v2, legacy animation links, and pre-IndexedDB browser
projects. A readable artifact preserves its model dimensions, frame count,
timing and pixels. Project backups and browser migration also preserve the draft
and selected frame. A failed import should leave the active project intact.
Formats with unknown versions and malformed data are outside the read contract.
Opening a current project in an older editor is only supported through the
explicit legacy export where the project can be represented by that format.

The fixtures in `docs/fixtures/compatibility/` are reconstructed synthetic
examples based on the pinned released readers identified in each fixture. Their
expected pixels and settings are specified independently of the current writer.
The v1 fixtures encode known RGB bytes directly. The v2 backup uses known
palette indices in gzip-compressed rows. The legacy link uses the published v1
gzip envelope. Keep the fixture bytes frozen for routine changes. The corpus
covers representative H6811 inputs, with additional grid and codec coverage in
the existing renderer, model and project tests.

## Deliberate changes

Link the issue that identifies the affected contract, users, and approved
change. Record maintainer approval in PR review and explain the migration,
fallback, or clear failure outcome in the release notes. Cover the approved
behavior with a test and preserve the historical payload.

If the frozen expectation must change, add an entry to
`docs/compatibility-overrides.json` with `fixture` (the fixture filename without
extension), `before` and `after` SHA-256 values, `issue` (full GitHub issue URL),
and `recovery` (the fallback or migration). The check reports the required
digests. Each entry authorizes exactly one before/after pair through review.
Fixture deletion fails validation.

Run `node scripts/check-compatibility-fixtures.mjs origin/main` to check a local
change. PR CI checks against the exact base commit. Run
`node --test scripts/compatibility.test.mjs` for animation readers and
`npm run test:browser -- tests/released-compatibility.spec.mjs` for the browser
readers and migration.
