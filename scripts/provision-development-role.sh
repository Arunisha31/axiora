#!/usr/bin/env bash
set -euo pipefail

username="${1:-}"
role="${2:-}"
realm="${KEYCLOAK_REALM:-axiora}"
admin="${KEYCLOAK_ADMIN:-}"
password="${KEYCLOAK_ADMIN_PASSWORD:-}"

read_env_value() {
  local key="$1"
  local env_file="$2"
  [[ -f "$env_file" ]] || return 0
  local value
  value="$(sed -n "s/^${key}=//p" "$env_file" | head -n 1 | tr -d '\r')"
  value="${value%\"}"
  value="${value#\"}"
  value="${value%\'}"
  value="${value#\'}"
  printf '%s' "$value"
}

if [[ -z "$admin" ]]; then
  admin="$(read_env_value KEYCLOAK_ADMIN "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/.env")"
fi
if [[ -z "$password" ]]; then
  password="$(read_env_value KEYCLOAK_ADMIN_PASSWORD "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/.env")"
fi
admin="${admin:-admin}"

if [[ -z "$admin" || -z "$password" ]]; then
  echo "KEYCLOAK_ADMIN and KEYCLOAK_ADMIN_PASSWORD are required" >&2
  exit 2
fi

case "$role" in
  ORG_ADMIN|HR|RECEPTIONIST|DOCTOR|NURSE|MANAGER) ;;
  *) echo "Role must be one of ORG_ADMIN, HR, RECEPTIONIST, DOCTOR, NURSE, MANAGER" >&2; exit 2 ;;
esac
if [[ -z "$username" ]]; then
  echo "Usage: $0 <existing-username> <role>" >&2
  exit 2
fi

for attempt in $(seq 1 60); do
  if docker compose exec -T keycloak /opt/keycloak/bin/kcadm.sh config credentials \
    --server http://127.0.0.1:8080 --realm master --user "$admin" --password "$password" --client admin-cli >/dev/null 2>&1; then
    break
  fi
  if [[ "$attempt" == "60" ]]; then
    echo "Keycloak did not become ready or admin credentials were rejected" >&2
    exit 1
  fi
  sleep 2
done

if ! docker compose exec -T keycloak /opt/keycloak/bin/kcadm.sh get "users?username=$username&exact=true" -r "$realm" --format csv --fields username 2>/dev/null |
  tail -n +2 | tr -d '\r"' | grep -Fqx "$username"; then
  echo "Existing Keycloak user '$username' not found" >&2
  exit 1
fi

docker compose exec -T keycloak /opt/keycloak/bin/kcadm.sh add-roles -r "$realm" --uusername "$username" --rolename "$role" >/dev/null
echo "Assigned development role $role to $username"
