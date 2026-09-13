#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_ROOT="$(cd "${SCRIPT_DIR}/../../.." && pwd)"
ENV_DIR="${ENV_DIR:-/opt/lahi/secrets}"
ENV_FILE="${ENV_FILE:-${ENV_DIR}/lahi-api-qa.env}"
AWS_REGION="${AWS_REGION:-us-east-1}"
API_PORT="${API_PORT:-8080}"
API_IMAGE="${API_IMAGE:?API_IMAGE is required}"
API_HOSTNAME="${API_HOSTNAME:?API_HOSTNAME is required}"

mkdir -p "${ENV_DIR}"

if [[ -n "${SECRET_ID:-}" ]]; then
  SECRET_JSON="$(aws secretsmanager get-secret-value \
    --region "${AWS_REGION}" \
    --secret-id "${SECRET_ID}" \
    --query 'SecretString' \
    --output text)"

  printf '%s' "${SECRET_JSON}" | jq -r '
    to_entries
    | map("\(.key)=\(.value|tostring)")
    | .[]
  ' > "${ENV_FILE}"
fi

export API_ENV_FILE="${ENV_FILE}"
export API_IMAGE
export API_HOSTNAME
export API_PORT

docker compose \
  -f "${APP_ROOT}/ops/aws/qa/docker-compose.api.yml" \
  pull

docker compose \
  -f "${APP_ROOT}/ops/aws/qa/docker-compose.api.yml" \
  up -d --remove-orphans

curl --fail --silent "http://127.0.0.1:${API_PORT}/api/health" >/dev/null
