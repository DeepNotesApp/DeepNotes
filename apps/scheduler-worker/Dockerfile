# Runs the scheduler Worker in workerd (what Cloudflare runs), for the browser
# test in e2e/. Production deploys with `wrangler deploy`, not with this image.
# Every dependency comes from pnpm-lock.yaml. Never add unpinned installs.
FROM node:22-bookworm

RUN npm install -g pnpm@9.15.9

WORKDIR /build
COPY ./ ./
RUN --mount=type=cache,id=pnpm-store,sharing=shared,target=/pnpm-store \
  pnpm install --frozen-lockfile --store-dir /pnpm-store --filter @deepnotes/scheduler-worker... \
  && pnpm --filter @deeplib/workers run build

WORKDIR /build/apps/scheduler-worker
ENV WRANGLER_SEND_METRICS=false CI=1
# The test stack passes its settings as environment variables, which wrangler
# reads from .dev.vars. RUN_ENDPOINT turns on GET /run, which runs every job
# once (a deployed Worker has no such route).
CMD ["sh", "-c", "{ env | grep -E '^(ACCESS_SECRET|EMAIL_CASE_SENSITIVITY_EXCEPTIONS|USER_[A-Z_]+|GROUP_[A-Z_]+|POSTGRES_[A-Z_]+)='; echo RUN_ENDPOINT=1; } > .dev.vars && exec pnpm exec wrangler dev --ip 0.0.0.0 --port ${SCHEDULER_PORT:-3004} --inspector-port 9233"]
