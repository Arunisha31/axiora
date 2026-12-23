#!/bin/sh
set -eu

frontend_url="${AXIORA_FRONTEND_URL:-http://localhost:5173}"
frontend_url="${frontend_url%/}"

/opt/keycloak/bin/kc.sh start-dev --import-realm &
keycloak_pid=$!

trap 'kill "$keycloak_pid" 2>/dev/null || true' EXIT INT TERM

for attempt in $(seq 1 60); do
  if /opt/keycloak/bin/kcadm.sh config credentials \
    --server http://127.0.0.1:8080 \
    --realm master \
    --user "${KC_BOOTSTRAP_ADMIN_USERNAME:-admin}" \
    --password "${KC_BOOTSTRAP_ADMIN_PASSWORD:-admin-dev-only}" >/dev/null 2>&1; then
    break
  fi
  sleep 2
done

/opt/keycloak/bin/kcadm.sh update realms/axiora \
  -s "attributes.frontendBaseUrl=${frontend_url}" >/dev/null

client_uuid=$(
  /opt/keycloak/bin/kcadm.sh get clients -r axiora -q clientId=axiora-frontend \
    --fields id --format csv --noquotes | tail -n 1
)

if [ -n "${client_uuid}" ]; then
  /opt/keycloak/bin/kcadm.sh update "clients/${client_uuid}" -r axiora \
    -s "rootUrl=${frontend_url}" \
    -s "baseUrl=${frontend_url}" \
    -s "redirectUris=[\"${frontend_url}/*\"]" \
    -s "webOrigins=[\"${frontend_url}\"]" >/dev/null
fi

trap - EXIT INT TERM
wait "$keycloak_pid"
