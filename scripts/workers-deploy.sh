#!/usr/bin/env bash
# Deploys the Cloudflare Workers and the client under another set of names.
#
#   bash scripts/workers-deploy.sh staging [client|app|realtime|collab|scheduler]...
#
# Reads the servers' settings from an env file (default .env.prod) and uploads
# them as secrets. Needs `wrangler login` (or CLOUDFLARE_API_TOKEN) and the
# Hyperdrive id of the environment in HYPERDRIVE_ID.
set -euo pipefail

cd "$(dirname "$0")/.."
export PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH"

ENVIRONMENT="${1:?usage: workers-deploy.sh staging|production [piece...]}"
shift
PIECES=("$@")
[ ${#PIECES[@]} -eq 0 ] && PIECES=(app realtime collab client)

ENV_FILE="${ENV_FILE:-.env.prod}"
ZONE=deepnotes.app
EXTRA_CLIENT_HOSTS=
# NO_DOMAINS=1 deploys the Workers without attaching any hostname

# One level under the zone: the free certificate does not cover two
case "$ENVIRONMENT" in
  staging)
    CLIENT_HOST=staging.$ZONE
    APP_HOST=staging-api.$ZONE
    REALTIME_HOST=staging-realtime.$ZONE
    COLLAB_HOST=staging-collab.$ZONE
    SUFFIX=-staging
    ;;
  production)
    # The names the VPS answers to today, so nothing in the world changes
    CLIENT_HOST=$ZONE
    EXTRA_CLIENT_HOSTS="www.$ZONE client.$ZONE"
    APP_HOST=app-server.$ZONE
    REALTIME_HOST=realtime-server.$ZONE
    COLLAB_HOST=collab-server.$ZONE
    SUFFIX=
    ;;
  *) echo "unknown environment: $ENVIRONMENT"; exit 1 ;;
esac

# Durable Objects are created near the database (Render, Virginia)
LOCATION_HINT="${DO_LOCATION_HINT:-enam}"

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

# Writes a copy of a Worker's config with the names, domain and settings of the
# environment, and a JSON file of the secrets it needs from $ENV_FILE
prepare() {
  node scripts/workers-prepare.mjs "$@"
}

deploy_worker() {
  local piece="$1" dir="apps/$1-worker"
  local host_var="$(tr a-z A-Z <<<"$piece")_HOST"
  local host_name="${!host_var:-}"
  [ -n "${NO_DOMAINS:-}" ] && host_name=

  (
    cd "$dir"
    pnpm --filter @deeplib/workers build >/dev/null
    ENVIRONMENT=$ENVIRONMENT SUFFIX=$SUFFIX HOST_NAME="$host_name" \
      CLIENT_URL="https://$CLIENT_HOST" LOCATION_HINT=$LOCATION_HINT \
      HYPERDRIVE_ID="${HYPERDRIVE_ID:-}" ENV_FILE="../../$ENV_FILE" \
      SECRETS_OUT="$tmp/$piece.json" PIECE=$piece \
      node ../../scripts/workers-prepare.mjs
    pnpm exec wrangler deploy -c wrangler.generated.jsonc --secrets-file "$tmp/$piece.json"
    rm -f wrangler.generated.jsonc
  )
}

for piece in "${PIECES[@]}"; do
  case "$piece" in
    client)
      (
        cd apps/client
        # As the app Worker (workers-prepare.mjs): with false, whoever registers is
        # sent to log in without a word about the mail they must open first
        send_emails=false
        [ "$ENVIRONMENT" = production ] && send_emails=true
        SEND_EMAILS=$send_emails HOST=$ZONE CLIENT_PORT=443 \
          APP_SERVER_URL="https://$APP_HOST/trpc" \
          REALTIME_SERVER_URL="wss://$REALTIME_HOST" \
          COLLAB_SERVER_URL="wss://$COLLAB_HOST" \
          pnpm run build:static
        # Staging copies of the pages must not compete with production in search
        if [ "$ENVIRONMENT" = staging ]; then
          printf '\n/*\n  X-Robots-Tag: noindex, nofollow\n' >> dist/static/_headers
        fi
        domains=(--domain "$CLIENT_HOST")
        for extra in $EXTRA_CLIENT_HOSTS; do domains+=(--domain "$extra"); done
        [ -n "${NO_DOMAINS:-}" ] && domains=()
        pnpm exec wrangler deploy --name "deepnotes-client$SUFFIX" "${domains[@]}"
      )
      ;;
    app|realtime|collab|scheduler) deploy_worker "$piece" ;;
    *) echo "unknown piece: $piece"; exit 1 ;;
  esac
done
