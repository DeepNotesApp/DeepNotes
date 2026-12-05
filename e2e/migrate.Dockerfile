# Builds the test database with the real migration runner (pnpm db:migrate),
# then exits. Every dependency comes from pnpm-lock.yaml.
# Only the files that decide what gets installed. A change to the source leaves
# this layer as it was, and so the install below it (the slow part) is reused.
FROM node:22-bookworm AS manifests
WORKDIR /src
COPY ./ ./
RUN mkdir /out \
  && find . -type f \( -name package.json -o -name pnpm-lock.yaml -o -name pnpm-workspace.yaml -o -name .npmrc \) -not -path '*/node_modules/*' -exec cp --parents {} /out \; \
  && cp -r --parents patches /out

FROM node:22-bookworm

RUN npm install -g pnpm@9.15.9

WORKDIR /build
COPY --from=manifests /out ./
RUN --mount=type=cache,id=pnpm-store,sharing=shared,target=/pnpm-store \
  pnpm install --frozen-lockfile --store-dir /pnpm-store --filter @deeplib/data...

COPY ./ ./
RUN pnpm --filter @deeplib/data... run build

WORKDIR /build/packages/@deeplib/data
CMD ["node", "dist/migrate-cli.js"]
