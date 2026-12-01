#!/usr/bin/env bash
# Builds the production images, runs the stack without internet access and drives
# it with a real browser. Needs only Docker. Output goes to e2e/output.
#   bash e2e/run.sh            build and test
#   E2E_NO_BUILD=1 bash e2e/run.sh   reuse the images from the last build
#   E2E_KEEP=1 bash e2e/run.sh       leave the stack running afterwards
set -euo pipefail
cd "$(dirname "$0")"

export E2E_USER="$(id -u):$(id -g)"
export E2E_OUTPUT="${E2E_OUTPUT:-$PWD/output}"
mkdir -p "$E2E_OUTPUT"
rm -f "$E2E_OUTPUT"/*.png "$E2E_OUTPUT"/*.log "$E2E_OUTPUT"/state.json

compose() { docker compose -p deepnotes-e2e -f compose.yml --profile test "$@"; }

finish() {
  status=$?
  compose logs --no-color --timestamps >"$E2E_OUTPUT/stack.log" 2>&1 || true
  if [ -z "${E2E_KEEP:-}" ]; then
    compose down -v --remove-orphans >/dev/null 2>&1 || true
  fi
  echo "Logs: $E2E_OUTPUT/stack.log"
  exit "$status"
}

compose down -v --remove-orphans >/dev/null 2>&1 || true
if [ -z "${E2E_NO_BUILD:-}" ]; then
  compose build
fi
trap finish EXIT

compose up -d --wait postgres keydb app-server realtime-server collab-server scheduler client

browser() { compose run --rm -T browser node "$1"; }

browser basic.js
browser key-arrives-last.js

# Server errors fail the run even when the browser did not notice them
errors() {
  compose logs --no-color app-server realtime-server collab-server scheduler client 2>&1 |
    sed 's/\x1b\[[0-9;]*m//g' |
    grep -E '\[ERROR\]|"level":(50|60)|TypeError|RangeError|ReferenceError|Unhandled|Failed to clean' || true
}
found="$(errors)"
if [ -n "$found" ]; then
  echo "FAIL server logs contain errors:"
  echo "$found" | cut -c1-250 | head -30
  exit 1
fi
echo "ok   no errors in the server logs"
