#!/usr/bin/env bash
# Runs all tests, including those that need Postgres, against a throwaway
# container (the database is built by `pnpm db:migrate`).
# Run `pnpm install` first; the script builds the packages itself.
set -euo pipefail
cd "$(dirname "$0")/.."

# The tests and the migrator run from the built packages: a new clone or
# worktree has none, and an old build would test old code
pnpm run repo:build

# The homepage screenshot scenes, and whether their pictures are up to date
node e2e/browser/selftest-scene.js

# Its own name for each run: two worktrees may test at the same time
PG=deepnotes-test-postgres-$$

cleanup() { docker rm -fv "$PG" >/dev/null 2>&1 || true; }
cleanup
trap cleanup EXIT

docker run -d --name "$PG" -p 127.0.0.1::5432 \
  -e POSTGRES_PASSWORD=test-password -e POSTGRES_DB=deepnotes \
  postgres:15.3 >/dev/null

# Postgres only listens on TCP once its first start has finished
docker exec "$PG" bash -c 'for i in $(seq 120); do
  pg_isready -h 127.0.0.1 -U postgres -d deepnotes -q && exit 0; sleep 0.5
done; exit 1'

port() { docker port "$1" "$2" | head -1 | sed 's/.*://'; }

export INTEGRATION_TESTS=true \
  POSTGRES_HOST=127.0.0.1 POSTGRES_PORT="$(port "$PG" 5432)" \
  POSTGRES_USER=postgres POSTGRES_PASSWORD=test-password \
  POSTGRES_DATABASE=deepnotes POSTGRES_SSL=false

# The schema comes from the migrations, as everywhere else
pnpm run db:migrate

pnpm exec vitest run "$@"
