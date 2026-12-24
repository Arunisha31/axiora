#!/usr/bin/env bash
set -euo pipefail

exec docker compose exec -T keycloak bash /opt/axiora/configure-keycloak.sh
