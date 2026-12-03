# Runs the app Worker in workerd (what Cloudflare runs), for the browser test in
# e2e/. Production deploys with `wrangler deploy`, not with this image.
# Every dependency comes from pnpm-lock.yaml. Never add unpinned installs.
FROM node:22-bookworm

RUN npm install -g pnpm@9.15.9

WORKDIR /build
COPY ./ ./
RUN --mount=type=cache,id=pnpm-store,sharing=locked,target=/pnpm-store \
  pnpm install --frozen-lockfile --store-dir /pnpm-store --filter @deepnotes/app-worker... \
  && pnpm --filter @deeplib/workers run build

WORKDIR /build/apps/app-worker
ENV WRANGLER_SEND_METRICS=false CI=1
# The test stack passes its settings as environment variables, which wrangler
# reads from .dev.vars
CMD ["sh", "-c", "env | grep -E '^(ACCESS_SECRET|REFRESH_SECRET|HOST|CLIENT_URL|STRIPE_[A-Z_]+|USER_[A-Z_]+|GROUP_[A-Z_]+|EMAIL_CASE_SENSITIVITY_EXCEPTIONS|SEND_EMAILS|BREVO_[A-Z_]+|MAILJET_[A-Z_]+|SES_[A-Z_]+|LEGACY_APP_SERVER_URL|POSTGRES_[A-Z_]+)=' > .dev.vars && exec pnpm exec wrangler dev --ip 0.0.0.0 --port ${APP_SERVER_PORT:-3000}"]
