#!/usr/bin/env bash
set -euo pipefail

username="${1:-}"
role="${2:-}"
realm="${KEYCLOAK_REALM:-axiora}"
admin="${KEYCLOAK_ADMIN:-admin}"
password="${KEYCLOAK_ADMIN_PASSWORD:-admin-dev-only}"

case "$role" in
  ORG_ADMIN|HR|RECEPTIONIST|DOCTOR|NURSE|MANAGER) ;;
  *) echo "Role must be one of ORG_ADMIN, HR, RECEPTIONIST, DOCTOR, NURSE, MANAGER" >&2; exit 2 ;;
esac
if [[ -z "$username" ]]; then
  echo "Usage: $0 <existing-username> <role>" >&2
  exit 2
fi

docker compose exec -T keycloak /opt/keycloak/bin/kcadm.sh config credentials \
  --server http://localhost:8080 --realm master --user "$admin" --password "$password" --client admin-cli >/dev/null

user_id="$(docker compose exec -T keycloak /opt/keycloak/bin/kcadm.sh get "users?username=$username&exact=true" -r "$realm" --format csv --fields id 2>/dev/null | tail -n +2 | tr -d '\r\"' | head -n 1)"
if [[ -z "$user_id" ]]; then
  echo "Existing Keycloak user '$username' not found" >&2
  exit 1
fi

docker compose exec -T keycloak /opt/keycloak/bin/kcadm.sh add-roles -r "$realm" --uusername "$username" --rolename "$role"
echo "Assigned development role $role to $username"
