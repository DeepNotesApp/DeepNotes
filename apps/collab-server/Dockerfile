# Every dependency comes from pnpm-lock.yaml. Never add unpinned installs.
FROM node:22-bookworm AS builder

RUN npm install -g pnpm@9.15.9

WORKDIR /build
COPY ./ ./
RUN --mount=type=cache,id=pnpm-store,sharing=shared,target=/pnpm-store \
  pnpm install --frozen-lockfile --store-dir /pnpm-store --filter deepnotes --filter @deepnotes/collab-server...
RUN pnpm --filter @deepnotes/collab-server run bundle

# Runtime dependencies, installed on the same base image as the runner
FROM node:22-alpine AS deps

RUN npm install -g pnpm@9.15.9

WORKDIR /build
COPY ./ ./
RUN --mount=type=cache,id=pnpm-store,sharing=shared,target=/pnpm-store \
  pnpm install --frozen-lockfile --store-dir /pnpm-store --prod --filter @deepnotes/collab-server...

FROM node:22-alpine AS runner

RUN npm install -g pm2@6.0.14

COPY --from=deps /build /app
WORKDIR /app/apps/collab-server
COPY --from=builder /build/apps/collab-server/dist/ ./
# Fail the image build if a package left out of the bundle can't be loaded,
# or if the serializer is incompatible with this Node.js version
RUN node -e "['knex','pg','ws'].forEach(require); require('msgpackr').pack('x'.repeat(100))"
# Start commands written for the earlier image layout still find the entry script
RUN ln -s /app/apps/collab-server/index.js /app/index.js
CMD pm2 start index.js -i max && pm2 logs
