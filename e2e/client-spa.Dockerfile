# The client as static files, the way Cloudflare serves it (no server rendering).
# For tests only: e2e/spa-server.mjs (mounted by compose.yml) stands in for Workers static assets.
FROM node:22-bookworm AS builder

ARG STAGING=${STAGING}
ARG HOST=${HOST}
ARG APP_SERVER_URL=${APP_SERVER_URL}
ARG CLIENT_PORT=${CLIENT_PORT}
ARG REALTIME_SERVER_URL=${REALTIME_SERVER_URL}
ARG COLLAB_SERVER_URL=${COLLAB_SERVER_URL}

RUN npm install -g pnpm@9.15.9

WORKDIR /build
COPY ./ ./
RUN --mount=type=cache,id=pnpm-store,sharing=locked,target=/pnpm-store \
  pnpm install --frozen-lockfile --store-dir /pnpm-store --filter deepnotes --filter @deepnotes/client...
RUN pnpm turbo run build --filter @deepnotes/client...
WORKDIR /build/apps/client
RUN pnpm run build:spa

FROM node:22-alpine
WORKDIR /app
COPY --from=builder /build/apps/client/dist/spa ./spa
CMD ["node", "spa-server.mjs"]
