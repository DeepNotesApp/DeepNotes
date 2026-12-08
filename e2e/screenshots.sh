#!/usr/bin/env bash
# Takes the desktop screenshots of the app for the homepage, in every theme, and
# copies them to apps/client/public/screenshots. Needs only Docker, like
# run.sh, and runs the same isolated stack (so locally it takes the same disk
# and time as the browser test: leave that to CI when possible, see below).
#
#   bash e2e/screenshots.sh                      dark and light
#   E2E_THEMES=dark bash e2e/screenshots.sh      only one
#   E2E_SCREENSHOTS_DEST=/some/dir bash ...      write somewhere else
#
# Pictures come out of the Playwright container on purpose: fonts and
# antialiasing differ between machines, so only that environment is used. In CI
# the "Homepage screenshots" workflow does the same and uploads them as an
# artifact for review. Nothing commits them: after changing a scene, copy the
# artifact's screenshots/ into apps/client/public/screenshots (the self-test,
# browser/selftest-scene.js, fails until then).
set -euo pipefail
cd "$(dirname "$0")"

DEST="${E2E_SCREENSHOTS_DEST:-../apps/client/public/screenshots}"
export E2E_OUTPUT="${E2E_OUTPUT:-$PWD/output}"

E2E_SCREENSHOTS=1 bash run.sh

mkdir -p "$DEST"
# Only replace what this run made, so a partial run keeps the other pictures
cp "$E2E_OUTPUT"/screenshots/*.webp "$E2E_OUTPUT"/screenshots/manifest.json "$DEST"/
echo "Screenshots: $DEST"
