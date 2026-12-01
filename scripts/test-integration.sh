#!/usr/bin/env bash
# Runs all tests, including those that need KeyDB and Postgres, against
# throwaway containers. Run `pnpm install` and `pnpm run repo:build` first.
set -euo pipefail
cd "$(dirname "$0")/.."

PG=deepnotes-test-postgres
KEYDB=deepnotes-test-keydb

cleanup() { docker rm -f "$PG" "$KEYDB" >/dev/null 2>&1 || true; }
cleanup
trap cleanup EXIT

docker run -d --name "$PG" -p 127.0.0.1::5432 \
  -e POSTGRES_PASSWORD=test-password -e POSTGRES_DB=deepnotes \
  -v "$PWD/postgres-init.sql:/docker-entrypoint-initdb.d/init.sql:ro" \
  postgres:15.3 >/dev/null
docker run -d --name "$KEYDB" -p 127.0.0.1::6379 \
  eqalpha/keydb:alpine_x86_64_v6.3.3 \
  keydb-server --requirepass test-password >/dev/null

# Postgres only listens on TCP once the init script has finished
docker exec "$PG" bash -c 'for i in $(seq 120); do
  pg_isready -h 127.0.0.1 -U postgres -d deepnotes -q && exit 0; sleep 0.5
done; exit 1'
docker exec "$KEYDB" sh -c 'for i in $(seq 60); do
  keydb-cli -a test-password ping 2>/dev/null | grep -q PONG && exit 0; sleep 0.5
done; exit 1'

port() { docker port "$1" "$2" | head -1 | sed 's/.*://'; }

INTEGRATION_TESTS=true \
  KEYDB_HOSTS="127.0.0.1:$(port "$KEYDB" 6379)" KEYDB_PASSWORD=test-password \
  POSTGRES_HOST=127.0.0.1 POSTGRES_PORT="$(port "$PG" 5432)" \
  POSTGRES_USER=postgres POSTGRES_PASSWORD=test-password \
  POSTGRES_DATABASE=deepnotes POSTGRES_SSL=false \
  pnpm exec vitest run "$@"
