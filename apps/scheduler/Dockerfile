# Every dependency comes from pnpm-lock.yaml. Never add unpinned installs.
FROM node:22-bookworm AS builder

RUN npm install -g pnpm@9.15.9

WORKDIR /build
COPY ./ ./
RUN --mount=type=cache,id=pnpm-store,sharing=locked,target=/pnpm-store \
  pnpm install --frozen-lockfile --store-dir /pnpm-store --filter deepnotes --filter @deepnotes/scheduler...
RUN pnpm --filter @deepnotes/scheduler run bundle

# Runtime dependencies, installed on the same base image as the runner
FROM node:22-alpine AS deps

RUN npm install -g pnpm@9.15.9

WORKDIR /build
COPY ./ ./
RUN --mount=type=cache,id=pnpm-store,sharing=locked,target=/pnpm-store \
  pnpm install --frozen-lockfile --store-dir /pnpm-store --prod --filter @deepnotes/scheduler...

FROM node:22-alpine AS runner

COPY --from=deps /build /app
WORKDIR /app/apps/scheduler
COPY --from=builder /build/apps/scheduler/dist/ ./
# Fail the image build if a package left out of the bundle can't be loaded,
# or if the serializer is incompatible with this Node.js version
RUN node -e "['knex','pg'].forEach(require); require('msgpackr').pack('x'.repeat(100))"
# Start commands written for the earlier image layout still find the entry script
RUN ln -s /app/apps/scheduler/index.js /app/index.js
CMD node index.js
