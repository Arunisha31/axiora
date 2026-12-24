#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
ENV_FILE="$PROJECT_DIR/.env"

cd "$PROJECT_DIR"

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker is not installed." >&2
  exit 1
fi

if ! docker compose version >/dev/null 2>&1; then
  echo "Docker Compose is not available. Install the docker-compose-plugin package." >&2
  exit 1
fi

set_env_value() {
  local key="$1"
  local value="$2"
  local tmp

  tmp="$(mktemp "$PROJECT_DIR/.env.tmp.XXXXXX")"
  if [[ -f "$ENV_FILE" ]]; then
    awk -v key="$key" '
      index($0, key "=") != 1 { sub(/\r$/, "", $0); print }
    ' "$ENV_FILE" > "$tmp"
  fi
  printf '%s=%s\n' "$key" "$value" >> "$tmp"
  chmod 600 "$tmp"
  mv -f "$tmp" "$ENV_FILE"
}

existing_password=""
if [[ -f "$ENV_FILE" ]]; then
  existing_password="$(sed -n 's/^POSTGRES_PASSWORD=//p' "$ENV_FILE" | head -n 1 | tr -d '\r')"
fi

if [[ -n "$existing_password" && "$existing_password" =~ ^[A-Za-z0-9_-]+$ ]]; then
  postgres_password="$existing_password"
else
  if [[ -n "$existing_password" ]]; then
    echo "Replacing POSTGRES_PASSWORD because it contains characters unsafe for the Compose database URL."
  fi
  postgres_password="$(openssl rand -hex 24)"
  set_env_value "POSTGRES_PASSWORD" "$postgres_password"
  echo "Generated a PostgreSQL password and saved it to $ENV_FILE."
fi

set_env_value "POSTGRES_PASSWORD" "$postgres_password"

if [[ -z "$(sed -n 's/^KEYCLOAK_ADMIN=//p' "$ENV_FILE" | head -n 1)" ]]; then
  set_env_value "KEYCLOAK_ADMIN" "admin"
fi
if [[ -z "$(sed -n 's/^KEYCLOAK_ADMIN_PASSWORD=//p' "$ENV_FILE" | head -n 1)" ]]; then
  set_env_value "KEYCLOAK_ADMIN_PASSWORD" "$(openssl rand -hex 24)"
fi

sudo docker compose up -d --build

KEYCLOAK_ADMIN="$(sed -n 's/^KEYCLOAK_ADMIN=//p' "$ENV_FILE" | head -n 1 | tr -d '\r')"
KEYCLOAK_ADMIN_PASSWORD="$(sed -n 's/^KEYCLOAK_ADMIN_PASSWORD=//p' "$ENV_FILE" | head -n 1 | tr -d '\r')"
KEYCLOAK_ADMIN="$KEYCLOAK_ADMIN" KEYCLOAK_ADMIN_PASSWORD="$KEYCLOAK_ADMIN_PASSWORD" \
  bash "$SCRIPT_DIR/configure-keycloak.sh"

echo "Waiting for PostgreSQL..."
for _ in $(seq 1 60); do
  if sudo docker compose exec -T postgres pg_isready -U axiora -d axiora >/dev/null 2>&1; then
    break
  fi
  sleep 1
done

if ! sudo docker compose exec -T postgres pg_isready -U axiora -d axiora >/dev/null 2>&1; then
  echo "PostgreSQL did not become ready. Check: sudo docker compose logs postgres" >&2
  exit 1
fi

# This also synchronizes the password when an existing Docker volume is reused.
sudo docker compose exec -T postgres psql -U axiora -d axiora \
  -c "ALTER USER axiora WITH PASSWORD '$postgres_password';" >/dev/null

echo "Setup complete."
echo "PostgreSQL password: $ENV_FILE"
