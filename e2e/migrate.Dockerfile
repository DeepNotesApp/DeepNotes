# Builds the test database with the real migration runner (pnpm db:migrate),
# then exits. Every dependency comes from pnpm-lock.yaml.
FROM node:22-bookworm

RUN npm install -g pnpm@9.15.9

WORKDIR /build
COPY ./ ./
RUN --mount=type=cache,id=pnpm-store,sharing=shared,target=/pnpm-store \
  pnpm install --frozen-lockfile --store-dir /pnpm-store --filter @deeplib/data... \
  && pnpm --filter @deeplib/data... run build

WORKDIR /build/packages/@deeplib/data
CMD ["node", "dist/migrate-cli.js"]
