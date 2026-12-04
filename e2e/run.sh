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

# Every run rebuilds images of several GB. Docker Desktop's disk file on Windows
# only ever grows, and a full C: hangs WSL, so refuse to start when space is
# short, and keep Docker's own cache bounded.
MIN_FREE_GB="${E2E_MIN_FREE_GB:-30}"
for mount in /mnt/c /; do
  [ -d "$mount" ] || continue
  free_gb=$(df -Pk "$mount" | awk 'NR==2 { print int($4 / 1048576) }')
  if [ "$free_gb" -lt "$MIN_FREE_GB" ]; then
    echo "Only ${free_gb} GB free on $mount (needs $MIN_FREE_GB). Free some space, or run 'docker builder prune -af'." >&2
    exit 1
  fi
done
docker builder prune -f --keep-storage "${E2E_CACHE_GB:-15}GB" >/dev/null 2>&1 || true

mkdir -p "$E2E_OUTPUT"
rm -f "$E2E_OUTPUT"/*.png "$E2E_OUTPUT"/*.log "$E2E_OUTPUT"/state.json

# E2E_WORKERS=all runs what production runs: the static client and the app,
# realtime and collab Workers together, with no Redis and no Node server
if [ "${E2E_WORKERS:-}" = all ]; then
  export E2E_CLIENT=static E2E_APP=worker E2E_REALTIME=worker E2E_COLLAB=worker
fi

# E2E_CLIENT=static tests the client built as static files (what Cloudflare serves)
CLIENT=client
PROFILES=(--profile test)
if [ "${E2E_CLIENT:-}" = static ]; then
  CLIENT=client-static
  PROFILES+=(--profile static)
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

# E2E_APP=worker serves the app server from a Cloudflare Worker, in workerd
APP=app-server
if [ "${E2E_APP:-}" = worker ]; then
  APP=app-worker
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
  # Rebuilt images leave the old ones behind without a name
  docker image prune -f >/dev/null 2>&1 || true
  docker builder prune -f --keep-storage "${E2E_CACHE_GB:-15}GB" >/dev/null 2>&1 || true
  echo "Logs: $E2E_OUTPUT/stack.log"
  exit "$status"
}

compose down -v --remove-orphans >/dev/null 2>&1 || true
if [ -z "${E2E_NO_BUILD:-}" ]; then
  # Only what this run starts: the other images are of no use to it
  compose build $APP $REALTIME $COLLAB scheduler "$CLIENT" browser
fi
trap finish EXIT

if [ -n "${E2E_NO_REDIS:-}" ]; then
  # Every backend in Postgres and no Redis at all: anything that still needs
  # it fails loudly, because nothing listens on its address
  export LOCK_BACKEND=postgres PAGE_UPDATES_BACKEND=postgres \
    DATA_CACHE_BACKEND=none PUBSUB_BACKEND=postgres \
    AWARENESS_BACKEND=postgres RATE_LIMIT_BACKEND=postgres
  compose up -d --wait postgres
  compose up -d --wait --no-deps $APP $REALTIME $COLLAB scheduler "$CLIENT"
else
  compose up -d --wait postgres keydb $APP $REALTIME $COLLAB scheduler "$CLIENT"
fi

browser() { compose run --rm -T -e E2E_WAIT_FILE browser node "$@"; }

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
  compose restart -t 1 $APP $REALTIME $COLLAB >/dev/null 2>&1
  compose up -d --wait --no-deps $APP $REALTIME $COLLAB >/dev/null 2>&1
}

# These three use accounts of their own, so they run side by side. Their
# output is kept apart and shown in order afterwards.
legacy=Legacy.Case@Example.com
hash_of() { echo "hmac('$1', 'e2e-email-secret', 'sha256')"; }

legacy_email() {
  # Registration always lowercases, so turn the new account into an old one
  browser legacy-email.js register
  sql "update users set email_hash = $(hash_of "$legacy")
    where email_hash = $(hash_of "${legacy,,}")" >/dev/null
  browser legacy-email.js login
}

parallel_pids=()
parallel_names=()
parallel() {
  local name="$1"
  shift
  ("$@") >"$E2E_OUTPUT/$name.out" 2>&1 &
  parallel_pids+=($!)
  parallel_names+=("$name")
}
parallel_wait() {
  local failed=0
  for i in "${!parallel_pids[@]}"; do
    wait "${parallel_pids[$i]}" || failed=1
    cat "$E2E_OUTPUT/${parallel_names[$i]}.out"
  done
  [ "$failed" = 0 ] || exit 1
}

basic_flow() {
  browser basic.js
  browser key-arrives-last.js
}

parallel basic basic_flow
parallel account browser account.js
parallel legacy-email legacy_email
parallel_wait

# Page history and key rotation only happen after a while, so move the dates back
page_id="$(sed -n 's|.*"pageUrl": ".*/pages/\([^"?#]*\).*|\1|p' "$E2E_OUTPUT/state.json")"
page="from pages where id = '$page_id'"

sql "update users set plan = 'pro';
  update pages set next_snapshot_date = now() - interval '1 minute',
    next_snapshot_update_index = 0" >/dev/null
reload_servers
snapshot_saved() {
  test "$(sql "select count(*) from page_snapshots where page_id = '$page_id'")" -ge 1
}
# The browser stays open until this file shows up (see read.js). The client
# drops the server's request for a snapshot when the collab message beats the
# page key, so a miss is tried again before it counts as a failure.
for attempt in 1 2 3; do
  rm -f "$E2E_OUTPUT/snapshot-saved"
  (eventually snapshot_saved && touch "$E2E_OUTPUT/snapshot-saved") &
  watcher=$!
  E2E_WAIT_FILE=/output/snapshot-saved browser read.js
  wait $watcher || true
  snapshot_saved && break
  echo "no snapshot on attempt $attempt"
  sql "update pages set next_snapshot_date = now() - interval '1 minute',
    next_snapshot_update_index = 0" >/dev/null
  reload_servers
done
check "a page snapshot was saved" eventually snapshot_saved

keys() {
  sql "select md5(encrypted_symmetric_keyring) $page"
  sql "select md5(string_agg(md5(encrypted_symmetric_key), ',' order by id))
    from page_snapshots where page_id = '$page_id'"
}
old_keys="$(keys)"
sql "update pages set next_key_rotation_date = now() - interval '1 minute'" >/dev/null
reload_servers
# The browser rotates after the page opens and stays open until it is done
rm -f "$E2E_OUTPUT/key-rotated"
keys_changed() {
  new_keys="$(keys)"
  [ "$(sed -n 1p <<<"$old_keys")" != "$(sed -n 1p <<<"$new_keys")" ] &&
    [ "$(sed -n 2p <<<"$old_keys")" != "$(sed -n 2p <<<"$new_keys")" ]
}
(eventually keys_changed && touch "$E2E_OUTPUT/key-rotated") &
watcher=$!
E2E_WAIT_FILE=/output/key-rotated browser read.js 'Note after key rotation'
wait $watcher || true
eventually keys_changed || true
check "the page key was rotated" \
  test "$(sed -n 1p <<<"$old_keys")" != "$(sed -n 1p <<<"$new_keys")"
check "the snapshot keys were re-encrypted" \
  test "$(sed -n 2p <<<"$old_keys")" != "$(sed -n 2p <<<"$new_keys")"

# From the database alone, with the new keys
reload_servers
browser read.js

# Stripe's webhook: a signed event changes the plan, a badly signed one doesn't
sql "update users set plan = 'basic';
  update users set customer_id = 'cus_e2e' where id = (select id from users limit 1)" >/dev/null
reload_servers
webhook_status() { browser stripe-webhook.js "$@" | tail -1; }
plan() { sql "select plan from users where customer_id = 'cus_e2e'"; }
check "a badly signed Stripe event is refused" \
  test "$(webhook_status upgrade bad)" != 200
check "a refused Stripe event changes nothing" test "$(plan)" = basic
check "a signed Stripe event is accepted" test "$(webhook_status upgrade)" = 200
check "the subscription upgrades the plan" eventually test "$(plan)" = pro
check "the cancelation is accepted" test "$(webhook_status cancel)" = 200
check "the cancelation downgrades the plan" eventually test "$(plan)" = basic

# Server errors fail the run even when the browser did not notice them
errors() {
  compose logs --no-color $APP $REALTIME $COLLAB scheduler client 2>&1 |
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
