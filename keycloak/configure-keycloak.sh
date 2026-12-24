#!/usr/bin/env bash
set -euo pipefail

realm="${KEYCLOAK_REALM:-axiora}"
admin="${KEYCLOAK_ADMIN:-admin}"
password="${KEYCLOAK_ADMIN_PASSWORD:-}"

if [[ -z "$password" ]]; then
  echo "KEYCLOAK_ADMIN_PASSWORD is required" >&2
  exit 2
fi

kcadm="/opt/keycloak/bin/kcadm.sh"
for attempt in $(seq 1 60); do
  if "$kcadm" config credentials \
    --server http://127.0.0.1:8080 --realm master \
    --user "$admin" --password "$password" --client admin-cli >/dev/null 2>&1; then
    break
  fi
  if [[ "$attempt" == "60" ]]; then
    echo "Keycloak did not become ready or admin credentials were rejected" >&2
    exit 1
  fi
  sleep 2
done

ensure_role() {
  local role="$1"
  if "$kcadm" get "roles/$role" -r "$realm" >/dev/null 2>&1; then
    echo "Role $role already exists"
  else
    "$kcadm" create roles -r "$realm" \
      -s "name=$role" -s "description=AXIORA application role $role" >/dev/null
    echo "Created role $role"
  fi
}

ensure_role ORG_ADMIN
ensure_role HR
ensure_role RECEPTIONIST
ensure_role DOCTOR
ensure_role NURSE
ensure_role MANAGER

"$kcadm" update "realms/$realm" -s 'eventsListeners=["jboss-logging","axiora-role-sync"]' >/dev/null

ensure_dev_user() {
  local username="$1"
  local role="$2"
  local dev_password="$3"
  local email="$4"
  if [[ -z "$dev_password" ]]; then
    echo "Skipping development account $username (password not configured)"
    return
  fi

  if ! "$kcadm" get "users?username=$username&exact=true" -r "$realm" --format csv --fields username 2>/dev/null |
    tail -n +2 | tr -d '\r"' | grep -Fqx "$username"; then
    "$kcadm" create users -r "$realm" \
      -s "username=$username" -s "email=$email" -s "emailVerified=true" \
      -s "enabled=true" >/dev/null
  fi

  "$kcadm" set-password -r "$realm" --username "$username" \
    --new-password "$dev_password" --temporary false >/dev/null

  local assigned_role="$role"
  if [[ "${AXIORA_DEV_AUTO_ASSIGN_REQUESTED_ROLE:-false}" == "true" ]]; then
    local user_json
    local requested_role
    user_json="$("$kcadm" get "users?username=$username&exact=true" -r "$realm")"
    requested_role="$(printf '%s' "$user_json" | sed -n 's/.*"requestedRole":\[["]*\([^",]*\)["]*\].*/\1/p' | head -n 1)"
    case "$requested_role" in
      HR|RECEPTIONIST|DOCTOR|NURSE|MANAGER) assigned_role="$requested_role" ;;
      ORG_ADMIN|"") ;;
      *) echo "Ignoring unsupported requested role '$requested_role' for $username" >&2 ;;
    esac
  fi

  "$kcadm" add-roles -r "$realm" --uusername "$username" --rolename "$assigned_role" >/dev/null
  echo "Provisioned development account $username with role $assigned_role"
}

ensure_dev_user "${AXIORA_DEV_ORG_ADMIN_USERNAME:-axiora.admin}" ORG_ADMIN "${AXIORA_DEV_ORG_ADMIN_PASSWORD:-}" "${AXIORA_DEV_ORG_ADMIN_USERNAME:-axiora.admin}@example.local"
ensure_dev_user "${AXIORA_DEV_HR_USERNAME:-axiora.hr}" HR "${AXIORA_DEV_HR_PASSWORD:-}" "${AXIORA_DEV_HR_USERNAME:-axiora.hr}@example.local"
ensure_dev_user "${AXIORA_DEV_RECEPTIONIST_USERNAME:-axiora.receptionist}" RECEPTIONIST "${AXIORA_DEV_RECEPTIONIST_PASSWORD:-}" "${AXIORA_DEV_RECEPTIONIST_USERNAME:-axiora.receptionist}@example.local"
ensure_dev_user "${AXIORA_DEV_DOCTOR_USERNAME:-axiora.doctor}" DOCTOR "${AXIORA_DEV_DOCTOR_PASSWORD:-}" "${AXIORA_DEV_DOCTOR_USERNAME:-axiora.doctor}@example.local"
ensure_dev_user "${AXIORA_DEV_NURSE_USERNAME:-axiora.nurse}" NURSE "${AXIORA_DEV_NURSE_PASSWORD:-}" "${AXIORA_DEV_NURSE_USERNAME:-axiora.nurse}@example.local"
ensure_dev_user "${AXIORA_DEV_MANAGER_USERNAME:-axiora.manager}" MANAGER "${AXIORA_DEV_MANAGER_PASSWORD:-}" "${AXIORA_DEV_MANAGER_USERNAME:-axiora.manager}@example.local"
