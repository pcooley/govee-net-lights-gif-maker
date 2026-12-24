#!/bin/sh
set -eu

# Fail with a clear message rather than a syntax error inside dist/ when the
# interpreter is too old. .nvmrc records the version CI uses.
major=$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)
case $major in
  ''|*[!0-9]*) major=0 ;;
esac
if [ "$major" -lt 26 ]; then
  echo "Node.js 26 or later is required (found $(node -v 2>/dev/null || echo 'no node')). Run 'nvm use' to select the version in .nvmrc." >&2
  exit 1
fi

find dist worker -type f \( -name '*.js' -o -name '*.mjs' \) \
  -exec sh -c 'for file do node --check "$file" || exit 1; done' sh {} +
python3 scripts/validate-assets.py
python3 scripts/check-discovery.py
node --test experiments/homepage-markdown/worker.test.mjs scripts/compatibility.test.mjs scripts/project-codec.test.mjs scripts/compact-art.test.mjs worker/prompt-inspiration.test.mjs worker/animation-preview.test.mjs worker/animation-preview-storage.test.mjs scripts/verify-production.test.mjs
