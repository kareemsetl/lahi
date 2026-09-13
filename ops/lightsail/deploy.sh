#!/usr/bin/env bash
# Deploy the current working tree to the Lightsail box and (re)start the stack.
#
#   SITE_HOST=lahi.example.com ops/lightsail/deploy.sh
#
# SITE_HOST defaults to the <ip>.sslip.io hostname, which resolves to the box
# without any DNS setup and still gets a real certificate.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
AWS_REGION="${AWS_REGION:-$(aws configure get region || echo us-east-2)}"
INSTANCE_NAME="${INSTANCE_NAME:-lahi-qa}"
STATIC_IP_NAME="${STATIC_IP_NAME:-${INSTANCE_NAME}-ip}"
KEY_NAME="${KEY_NAME:-${INSTANCE_NAME}-key}"
KEY_FILE="${KEY_FILE:-${HOME}/.ssh/${KEY_NAME}.pem}"
REMOTE_DIR="/opt/lahi/app"
ETL_HOUR_UTC="${ETL_HOUR_UTC:-6}"
export AWS_REGION

PUBLIC_IP="${PUBLIC_IP:-$(aws lightsail get-static-ip --static-ip-name "${STATIC_IP_NAME}" --query 'staticIp.ipAddress' --output text)}"
SITE_HOST="${SITE_HOST:-$(echo "${PUBLIC_IP}" | tr . -).sslip.io}"
SSH=(ssh -i "${KEY_FILE}" -o StrictHostKeyChecking=accept-new "ubuntu@${PUBLIC_IP}")

echo "▶ Deploying to ${PUBLIC_IP} as https://${SITE_HOST}"

# 1. Sync source (build happens on the box so the image matches its CPU arch)
"${SSH[@]}" "mkdir -p ${REMOTE_DIR} /opt/lahi/data/landing"
rsync -az --delete \
  --exclude .git --exclude node_modules --exclude dist --exclude data --exclude .env \
  -e "ssh -i ${KEY_FILE} -o StrictHostKeyChecking=accept-new" \
  "${APP_ROOT}/" "ubuntu@${PUBLIC_IP}:${REMOTE_DIR}/"

# 2. Runtime config + data dir symlink (keeps the SQLite file outside the synced tree)
"${SSH[@]}" bash -s <<REMOTE
set -euo pipefail
cd ${REMOTE_DIR}
ln -sfn /opt/lahi/data data
printf 'SITE_HOST=%s\n' '${SITE_HOST}' > .env

echo "▶ Building image and starting web + caddy"
docker compose build --pull web
docker compose up -d --remove-orphans web caddy

echo "▶ Installing daily ETL cron (${ETL_HOUR_UTC}:00 UTC)"
mkdir -p /opt/lahi/logs
( crontab -l 2>/dev/null | grep -v 'lahi-etl' ; \
  echo "0 ${ETL_HOUR_UTC} * * * cd ${REMOTE_DIR} && docker compose run --rm etl >> /opt/lahi/logs/etl.log 2>&1 # lahi-etl" ) | crontab -

docker image prune -f >/dev/null
REMOTE

# 3. Health check through the public URL
echo "▶ Waiting for https://${SITE_HOST}/api/health"
for _ in $(seq 1 30); do
  if curl -fsS --max-time 10 "https://${SITE_HOST}/api/health" >/dev/null 2>&1; then
    echo "✅ Live: https://${SITE_HOST}"
    curl -s "https://${SITE_HOST}/api/health"; echo
    exit 0
  fi
  sleep 5
done
echo "✗ Health check did not pass yet. Check: ${SSH[*]} 'cd ${REMOTE_DIR} && docker compose logs --tail=50'" >&2
exit 1
