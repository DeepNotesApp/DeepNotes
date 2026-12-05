# The client as static files, the way Cloudflare serves it (prerendered public pages).
# For tests only: e2e/static-server.mjs (mounted by compose.yml) stands in for Workers static assets.
# Only the files that decide what gets installed. A change to the source leaves
# this layer as it was, and so the install below it (the slow part) is reused.
FROM node:22-bookworm AS manifests
WORKDIR /src
COPY ./ ./
RUN mkdir /out \
  && find . -type f \( -name package.json -o -name pnpm-lock.yaml -o -name pnpm-workspace.yaml -o -name .npmrc \) -not -path '*/node_modules/*' -exec cp --parents {} /out \; \
  && cp -r --parents patches /out

FROM node:22-bookworm AS builder

RUN npm install -g pnpm@9.15.9

WORKDIR /build
COPY --from=manifests /out ./
RUN --mount=type=cache,id=pnpm-store,sharing=shared,target=/pnpm-store \
  pnpm install --frozen-lockfile --store-dir /pnpm-store --filter deepnotes --filter @deepnotes/client...

# Build settings come after the install, so changing one does not redo it
ARG STAGING=${STAGING}
ARG HOST=${HOST}
ARG APP_SERVER_URL=${APP_SERVER_URL}
ARG CLIENT_PORT=${CLIENT_PORT}
ARG REALTIME_SERVER_URL=${REALTIME_SERVER_URL}
ARG COLLAB_SERVER_URL=${COLLAB_SERVER_URL}

COPY ./ ./
RUN pnpm turbo run build --filter @deepnotes/client...
WORKDIR /build/apps/client
RUN pnpm run build:static

FROM node:22-alpine
WORKDIR /app
COPY --from=builder /build/apps/client/dist/static ./static
COPY --from=builder /build/apps/client/wrangler.jsonc ./wrangler.jsonc
CMD ["node", "static-server.mjs"]
