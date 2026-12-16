#!/bin/sh
set -eu

find dist worker -type f \( -name '*.js' -o -name '*.mjs' \) \
  -exec sh -c 'for file do node --check "$file" || exit 1; done' sh {} +
python3 scripts/validate-assets.py
python3 scripts/check-discovery.py
node --test scripts/project-codec.test.mjs worker/prompt-inspiration.test.mjs scripts/verify-production.test.mjs
playwright test tests --workers=1
