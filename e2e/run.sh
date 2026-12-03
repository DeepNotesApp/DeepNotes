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
# REDIS_SERVER=valkey tests with Valkey instead of KeyDB
export E2E_REDIS_SERVER="${REDIS_SERVER:-keydb}"
if [ "$E2E_REDIS_SERVER" = valkey ]; then
  export E2E_REDIS_IMAGE=valkey/valkey:9.0-alpine
fi
mkdir -p "$E2E_OUTPUT"
rm -f "$E2E_OUTPUT"/*.png "$E2E_OUTPUT"/*.log "$E2E_OUTPUT"/state.json

# E2E_CLIENT=spa tests the client built as static files (what Cloudflare serves)
CLIENT=client
PROFILES=(--profile test)
if [ "${E2E_CLIENT:-}" = spa ]; then
  CLIENT=client-spa
  PROFILES+=(--profile spa)
fi

# E2E_COLLAB=worker runs the collab server as a Cloudflare Worker (in workerd).
# It keeps everything in Postgres, so it only works without Redis.
COLLAB=collab-server
if [ "${E2E_COLLAB:-}" = worker ]; then
  COLLAB=collab-worker
  E2E_NO_REDIS=1
  PROFILES+=(--profile worker)
fi

# E2E_REALTIME=worker does the same for the realtime server
REALTIME=realtime-server
if [ "${E2E_REALTIME:-}" = worker ]; then
  REALTIME=realtime-worker
  E2E_NO_REDIS=1
  PROFILES+=(--profile worker)
fi

compose() { docker compose -p deepnotes-e2e -f compose.yml "${PROFILES[@]}" "$@"; }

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

if [ -n "${E2E_NO_REDIS:-}" ]; then
  # Every backend in Postgres and no Redis at all: anything that still needs
  # it fails loudly, because nothing listens on its address
  export LOCK_BACKEND=postgres PAGE_UPDATES_BACKEND=postgres \
    DATA_CACHE_BACKEND=none PUBSUB_BACKEND=postgres \
    AWARENESS_BACKEND=postgres RATE_LIMIT_BACKEND=postgres
  compose up -d --wait postgres
  compose up -d --wait --no-deps app-server $REALTIME $COLLAB scheduler "$CLIENT"
else
  compose up -d --wait postgres keydb app-server $REALTIME $COLLAB scheduler "$CLIENT"
fi

browser() { compose run --rm -T browser node "$@"; }

sql() {
  compose exec -T postgres psql -U postgres -d deepnotes -v ON_ERROR_STOP=1 -tAc "$1"
}

keydb() {
  [ -n "${E2E_NO_REDIS:-}" ] && return 0
  compose exec -T keydb "$E2E_REDIS_SERVER-cli" -a e2e-password "$@" 2>/dev/null
}

check() {
  title="$1"
  shift
  if "$@"; then
    echo "ok   $title"
  else
    echo "FAIL $title"
    exit 1
  fi
}

# For things the servers do a moment after the browser is done
eventually() {
  for _ in $(seq 30); do
    "$@" && return 0
    sleep 1
  done
  return 1
}

# Makes the servers read what was changed directly in the database
reload_servers() {
  for _ in $(seq 30); do
    [ -z "$(keydb --scan --pattern 'page-update-buffer:*')" ] && break
    sleep 1
  done
  check "all page updates are saved" test -z "$(keydb --scan --pattern 'page-update-buffer:*')"
  keydb flushall >/dev/null
  compose restart -t 1 app-server $REALTIME $COLLAB >/dev/null 2>&1
  compose up -d --wait --no-deps app-server $REALTIME $COLLAB >/dev/null 2>&1
}

browser basic.js
browser key-arrives-last.js
browser account.js

# Registration always lowercases, so turn the new account into an old one
browser legacy-email.js register
legacy=Legacy.Case@Example.com
hash_of() { echo "hmac('$1', 'e2e-email-secret', 'sha256')"; }
sql "update users set email_hash = $(hash_of "$legacy")
  where email_hash = $(hash_of "${legacy,,}")" >/dev/null
browser legacy-email.js login

# Page history and key rotation only happen after a while, so move the dates back
page_id="$(sed -n 's|.*"pageUrl": ".*/pages/\([^"?#]*\).*|\1|p' "$E2E_OUTPUT/state.json")"
page="from pages where id = '$page_id'"

sql "update users set plan = 'pro';
  update pages set next_snapshot_date = now() - interval '1 minute',
    next_snapshot_update_index = 0" >/dev/null
reload_servers
browser read.js
snapshot_saved() {
  test "$(sql "select count(*) from page_snapshots where page_id = '$page_id'")" -ge 1
}
check "a page snapshot was saved" eventually snapshot_saved

keys() {
  sql "select md5(encrypted_symmetric_keyring) $page"
  sql "select md5(string_agg(md5(encrypted_symmetric_key), ',' order by id))
    from page_snapshots where page_id = '$page_id'"
}
old_keys="$(keys)"
sql "update pages set next_key_rotation_date = now() - interval '1 minute'" >/dev/null
reload_servers
browser read.js 'Note after key rotation'
new_keys="$(keys)"
check "the page key was rotated" \
  test "$(sed -n 1p <<<"$old_keys")" != "$(sed -n 1p <<<"$new_keys")"
check "the snapshot keys were re-encrypted" \
  test "$(sed -n 2p <<<"$old_keys")" != "$(sed -n 2p <<<"$new_keys")"

# From the database alone, with the new keys
reload_servers
browser read.js

# Server errors fail the run even when the browser did not notice them
errors() {
  compose logs --no-color app-server $REALTIME $COLLAB scheduler client 2>&1 |
    sed 's/\x1b\[[0-9;]*m//g' |
    grep -E '\[ERROR\]|"level":(50|60)|TypeError|RangeError|ReferenceError|[Uu]nhandled|Failed to clean' || true
}
found="$(errors)"
if [ -n "$found" ]; then
  echo "FAIL server logs contain errors:"
  echo "$found" | cut -c1-250 | head -30
  exit 1
fi
echo "ok   no errors in the server logs"
