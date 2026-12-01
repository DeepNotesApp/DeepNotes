# Every dependency comes from pnpm-lock.yaml. Never add unpinned installs.
FROM node:24-bookworm AS builder

RUN npm install -g pnpm@9.15.9

WORKDIR /build
COPY ./ ./
RUN pnpm install --frozen-lockfile --filter deepnotes --filter @deepnotes/collab-server...
RUN pnpm --filter @deepnotes/collab-server run bundle

# Runtime dependencies, installed on the same base image as the runner
FROM node:24-alpine AS deps

RUN npm install -g pnpm@9.15.9

WORKDIR /build
COPY ./ ./
RUN pnpm install --frozen-lockfile --prod --filter @deepnotes/collab-server...

FROM node:24-alpine AS runner

RUN npm install -g pm2@6.0.14

COPY --from=deps /build /app
WORKDIR /app/apps/collab-server
COPY --from=builder /build/apps/collab-server/dist/ ./
# Fail the image build if a package left out of the bundle can't be loaded
RUN node -e "['knex','pg','ws'].forEach(require)"
# Start commands written for the earlier image layout still find the entry script
RUN ln -s /app/apps/collab-server/index.js /app/index.js
CMD pm2 start index.js -i max && pm2 logs
