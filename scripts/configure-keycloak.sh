#!/usr/bin/env bash
set -euo pipefail

realm="${KEYCLOAK_REALM:-axiora}"
admin="${KEYCLOAK_ADMIN:-admin}"
password="${KEYCLOAK_ADMIN_PASSWORD:-admin-dev-only}"

docker compose exec -T keycloak /opt/keycloak/bin/kcadm.sh config credentials \
  --server http://localhost:8080 --realm master --user "$admin" --password "$password" --client admin-cli >/dev/null

for role in ORG_ADMIN HR RECEPTIONIST DOCTOR NURSE MANAGER; do
  if docker compose exec -T keycloak /opt/keycloak/bin/kcadm.sh get "roles/$role" -r "$realm" >/dev/null 2>&1; then
    echo "Role $role already exists"
  else
    docker compose exec -T keycloak /opt/keycloak/bin/kcadm.sh create "roles" -r "$realm" \
      -s "name=$role" -s "description=AXIORA application role $role" >/dev/null
    echo "Created role $role"
  fi
done
