#!/bin/sh
set -eu

npm run validate:fast
npm run test:browser -- tests
