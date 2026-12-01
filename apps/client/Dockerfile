# Every dependency comes from pnpm-lock.yaml. Never add unpinned installs.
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
# The web client imports a plugin that only src-capacitor declares
RUN pnpm install --frozen-lockfile --filter deepnotes --filter @deepnotes/client... --filter @deepnotes/client-capacitor...
RUN pnpm turbo run build --filter @deepnotes/client...
WORKDIR /build/apps/client
RUN pnpm run build:ssr
RUN pnpm tsup

# Runtime dependencies, installed on the same base image as the runner
FROM node:22-alpine AS deps

RUN npm install -g pnpm@9.15.9

WORKDIR /build
COPY ./ ./
# The web client imports a plugin that only src-capacitor declares
RUN pnpm install --frozen-lockfile --prod --filter @deepnotes/client... --filter @deepnotes/client-capacitor...

FROM node:22-alpine AS runner

RUN npm install -g pm2@6.0.14

COPY --from=deps /build /app
WORKDIR /app/apps/client/ssr
COPY --from=builder /build/apps/client/dist/ssr ./
RUN sed -i 's/"use strict";//g' ./index.cjs
# Fail the image build if the serializer is incompatible with this Node.js version
RUN node -e "require('msgpackr').pack('x'.repeat(100))"
# Start commands written for the earlier image layout still find the entry script
RUN ln -s /app/apps/client/ssr/index.cjs /app/index.cjs
CMD pm2 start ./index.cjs -i max && pm2 logs
