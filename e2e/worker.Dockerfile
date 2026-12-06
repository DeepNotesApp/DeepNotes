# Runs one of the Workers in workerd (what Cloudflare runs), for the browser
# test in e2e/. Production deploys with `wrangler deploy`, not with this image.
# One file for every Worker: compose.yml gives PACKAGE and DIR as build args,
# and DEV_VARS (the settings the Worker may see), WORKER_PORT and
# INSPECTOR_PORT as environment.
# Every dependency comes from pnpm-lock.yaml. Never add unpinned installs.
# Only the files that decide what gets installed. A change to the source leaves
# this layer as it was, and so the install below it (the slow part) is reused.
FROM node:22-bookworm AS manifests
WORKDIR /src
COPY ./ ./
RUN mkdir /out \
  && find . -type f \( -name package.json -o -name pnpm-lock.yaml -o -name pnpm-workspace.yaml -o -name .npmrc \) -not -path '*/node_modules/*' -exec cp --parents {} /out \; \
  && cp -r --parents patches /out

FROM node:22-bookworm

# The workspace package to install (e.g. @deepnotes/app-worker), and its folder
ARG PACKAGE
ARG DIR
RUN test -n "$PACKAGE" && test -n "$DIR"

RUN npm install -g pnpm@9.15.9

WORKDIR /build
COPY --from=manifests /out ./
RUN --mount=type=cache,id=pnpm-store,sharing=shared,target=/pnpm-store \
  pnpm install --frozen-lockfile --store-dir /pnpm-store --filter "${PACKAGE}..."

COPY ./ ./
RUN pnpm --filter @deeplib/workers run build

WORKDIR /build/${DIR}
ENV WRANGLER_SEND_METRICS=false CI=1
# The test stack passes its settings as environment variables, which wrangler
# reads from .dev.vars: only the ones in DEV_VARS (a regex alternation)
CMD ["sh", "-c", "env | grep -E \"^($DEV_VARS)=\" > .dev.vars && exec pnpm exec wrangler dev --ip 0.0.0.0 --port $WORKER_PORT --inspector-port $INSPECTOR_PORT"]
