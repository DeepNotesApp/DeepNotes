# Every dependency comes from pnpm-lock.yaml. Never add unpinned installs.
FROM node:24-bookworm AS builder

RUN npm install -g pnpm@9.15.9

WORKDIR /build
COPY ./ ./
RUN pnpm install --frozen-lockfile --filter deepnotes --filter @deepnotes/scheduler...
RUN pnpm --filter @deepnotes/scheduler run bundle

# Runtime dependencies, installed on the same base image as the runner
FROM node:24-alpine AS deps

RUN npm install -g pnpm@9.15.9

WORKDIR /build
COPY ./ ./
RUN pnpm install --frozen-lockfile --prod --filter @deepnotes/scheduler...

FROM node:24-alpine AS runner

COPY --from=deps /build /app
WORKDIR /app/apps/scheduler
COPY --from=builder /build/apps/scheduler/dist/ ./
# Fail the image build if a package left out of the bundle can't be loaded
RUN node -e "['knex','pg'].forEach(require)"
# Start commands written for the earlier image layout still find the entry script
RUN ln -s /app/apps/scheduler/index.js /app/index.js
CMD node index.js
