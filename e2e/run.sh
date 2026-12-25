#!/usr/bin/env bash
# Builds the Workers and the client on this machine (pnpm, from the lockfile),
# runs them in plain Node containers without internet access, and drives the
# stack with a real browser. Needs Node, pnpm and Docker. Output goes to
# e2e/output.
#   bash e2e/run.sh            build and test
#   E2E_NO_BUILD=1 bash e2e/run.sh   reuse the last build (and the images)
#   E2E_KEEP=1 bash e2e/run.sh       leave the stack running afterwards
#   bash e2e/screenshots.sh          take the homepage screenshots instead
#   E2E_LOOKS=1 bash e2e/run.sh      photograph every screen (browser/looks.js)
set -euo pipefail
cd "$(dirname "$0")"

# The Workers run from this checkout (their .dev.vars and .wrangler are
# overwritten), so a developer's own are protected: CI is where this runs
if [ -z "${CI:-}" ] && [ -z "${E2E_LOCAL:-}" ]; then
  echo "This runs in CI (it rewrites the Workers' .dev.vars and .wrangler, and uses much Docker disk)." >&2
  echo "To run it here anyway: E2E_LOCAL=1 bash e2e/run.sh" >&2
  exit 1
fi

export E2E_USER="$(id -u):$(id -g)"
# The containers see the repository at the same path as this machine does: the
# commands pnpm installs name absolute paths inside node_modules
export E2E_REPO="$(cd .. && pwd)"
export E2E_OUTPUT="${E2E_OUTPUT:-$PWD/output}"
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

mkdir -p "$E2E_OUTPUT" output
rm -f "$E2E_OUTPUT"/*.png "$E2E_OUTPUT"/*.log "$E2E_OUTPUT"/{state,sharing}.json

# What production runs: the static client and the app, realtime, collab and
# scheduler Workers in workerd, with Postgres only.
APP=app-worker
REALTIME=realtime-worker
COLLAB=collab-worker
SCHEDULER=scheduler-worker
CLIENT=client-static
PROFILES=(--profile test)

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
  # The Docker images (the browser, and the plain Node, Postgres and Alpine
  # ones the stack runs in) are fetched while the code builds
  (compose build browser && compose pull --ignore-buildable --quiet) \
    >"$E2E_OUTPUT/images.log" 2>&1 &
  images=$!

  # What production runs, built as CI builds it: from the lockfile, then the
  # Workers' own helpers, the database migrator, and the static client with the
  # addresses of this stack baked in (the same ones as in compose.yml)
  (
    cd ..
    pnpm install --frozen-lockfile
    pnpm --filter @deeplib/workers run build
    pnpm --filter @deeplib/data... run build
    pnpm exec turbo run build --filter @deepnotes/client...
    HOST=localhost CLIENT_PORT=3003 \
      APP_SERVER_URL=http://localhost:3000/trpc \
      REALTIME_SERVER_URL=ws://localhost:3001 \
      COLLAB_SERVER_URL=ws://localhost:3002 \
      UI_KIT="${E2E_LOOKS:-}" \
      pnpm --filter @deepnotes/client run build:static
  )

  wait $images || { cat "$E2E_OUTPUT/images.log"; exit 1; }
fi
trap finish EXIT

compose up -d --wait postgres
# The schema, built the way production's is
compose run --rm --no-deps -T migrate
compose up -d --wait --no-deps $APP $REALTIME $COLLAB $SCHEDULER "$CLIENT"

browser() { compose run --rm -T -e E2E_WAIT_FILE browser node "$@"; }

# Homepage screenshots instead of the tests: the same stack, see screenshots.sh
if [ -n "${E2E_SCREENSHOTS:-}" ]; then
  browser screenshots.js
  exit
fi

# Pictures of the whole interface, to compare a branch with another
if [ -n "${E2E_LOOKS:-}" ]; then
  browser looks.js
  exit
fi

sql() {
  compose exec -T postgres psql -U postgres -d deepnotes -v ON_ERROR_STOP=1 -tAc "$1"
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
  compose restart -t 1 $APP $REALTIME $COLLAB >/dev/null 2>&1
  compose up -d --wait --no-deps $APP $REALTIME $COLLAB >/dev/null 2>&1
}

# These use accounts of their own, so they run side by side. Their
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

# Editing together is a paid feature: two of the three accounts are upgraded
# between the steps
sharing() {
  browser sharing.js register
  for email in $(sed -n 's|.*"email": "\([^"]*\)".*|\1|p' "$E2E_OUTPUT/sharing.json"); do
    sql "update users set plan = 'pro' where email_hash = $(hash_of "$email")" >/dev/null
  done
  browser sharing.js
}

parallel basic basic_flow
parallel sharing sharing
parallel offline browser offline.js
parallel account browser account.js
parallel presence browser presence.js
parallel tabs browser tabs.js
parallel wake browser wake.js
parallel phone browser phone.js
parallel fit browser fit.js
parallel legacy-email legacy_email
parallel_wait

# The daily check of the live site (.github/workflows/canary.yml), with an account
# made as the live one is: by the account CLI (`pnpm cli`), straight in the
# database. After the other flows, so that the CLI tries its keys on accounts the
# Workers made.
canary() {
  local email=canary@deepnotes.invalid password=e2e/output/canary-password
  rm -f "$E2E_REPO/$password"
  # In a container, where the database is
  compose run --rm --no-deps -T -w "$E2E_REPO" migrate \
    node_modules/.bin/tsx apps/manager/account/main.ts create "$email" \
    --env local --env-path e2e/test.env --password-file "$password" --yes
  compose run --rm -T -e CANARY_EMAIL="$email" \
    -e CANARY_PASSWORD="$(cat "$E2E_REPO/$password")" \
    -e E2E_OUTPUT_DIR=/output browser node canary.js
}
canary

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

# Stripe's webhook, as the Worker takes it: it checks the signature on the raw
# body. The event is one that needs no call to Stripe, which this stack cannot
# reach (the integration tests cover the plan changes): the end of a
# subscription that is not the one the user's Pro comes from.
sql "update users set plan = 'pro';
  update users set customer_id = 'cus_e2e' where id = (select id from users limit 1)" >/dev/null
reload_servers
webhook_status() { browser stripe-webhook.js "$@" | tail -1; }
plan() { sql "select plan from users where customer_id = 'cus_e2e'"; }
check "a badly signed Stripe event is refused" test "$(webhook_status bad)" != 200
check "a signed Stripe event is accepted" test "$(webhook_status)" = 200
check "another subscription's end leaves the plan alone" test "$(plan)" = pro

# The scheduler Worker, in workerd: GET /run (only on in this stack) runs the
# cron jobs once and answers 500 when one of them fails
run_jobs() { compose exec -T network wget -qO- -T 60 http://127.0.0.1:3004/run; }
check "the scheduler Worker runs its jobs" test "$(run_jobs)" = ok

# Server errors fail the run even when the browser did not notice them
errors() {
  compose logs --no-color $APP $REALTIME $COLLAB $SCHEDULER "$CLIENT" 2>&1 |
    sed 's/\x1b\[[0-9;]*m//g' |
    grep -E '\[ERROR\]|Client error|CSP report|"level":(50|60)|TypeError|RangeError|ReferenceError|[Uu]nhandled|Failed to clean' || true
}
found="$(errors)"
if [ -n "$found" ]; then
  echo "FAIL server logs contain errors:"
  echo "$found" | cut -c1-250 | head -30
  exit 1
fi
echo "ok   no errors in the server logs"
