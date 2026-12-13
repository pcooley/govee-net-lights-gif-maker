# Code review guidance

Focus review comments on reproducible user-facing defects, security risks, and release failures. Explain the affected behavior and point to the relevant change.

- For animation and GIF changes, check 40 × 12 geometry, frame count and timing, palette handling, and Timeline append or replace behavior.
- For the AI Worker, check input validation, enforcement of the production request budget before inference, and protection of credentials and user data.
- For release automation, check that PRs use Cloudflare previews and production deploys the tested version tag from main. Changes to deployment checks should verify the live tag and commit.
- For changes affecting H6811 playback or calibration, flag missing hardware evidence when local and browser checks cannot establish the outcome.
