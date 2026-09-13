#!/usr/bin/env bash
# Provision the LAHI Lightsail instance from the CLI. Safe to re-run: every
# step checks whether the resource already exists.
#
#   ops/lightsail/create-instance.sh
#
# Env overrides: AWS_REGION, INSTANCE_NAME, BUNDLE_ID (small_3_0 = 2 GB, ~$12/mo;
# micro_3_0 = 1 GB, ~$7/mo), BLUEPRINT_ID, KEY_NAME, AZ.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
AWS_REGION="${AWS_REGION:-$(aws configure get region || echo us-east-2)}"
INSTANCE_NAME="${INSTANCE_NAME:-lahi-qa}"
STATIC_IP_NAME="${STATIC_IP_NAME:-${INSTANCE_NAME}-ip}"
KEY_NAME="${KEY_NAME:-${INSTANCE_NAME}-key}"
BUNDLE_ID="${BUNDLE_ID:-small_3_0}"
BLUEPRINT_ID="${BLUEPRINT_ID:-ubuntu_24_04}"
AZ="${AZ:-${AWS_REGION}a}"
KEY_FILE="${HOME}/.ssh/${KEY_NAME}.pem"

export AWS_REGION

echo "▶ Region ${AWS_REGION}, instance ${INSTANCE_NAME}, bundle ${BUNDLE_ID}"

# 1. SSH key pair
if [ ! -f "${KEY_FILE}" ]; then
  if aws lightsail get-key-pair --key-pair-name "${KEY_NAME}" >/dev/null 2>&1; then
    echo "✗ Key pair ${KEY_NAME} exists in Lightsail but ${KEY_FILE} is missing locally." >&2
    echo "  Delete it (aws lightsail delete-key-pair --key-pair-name ${KEY_NAME}) or set KEY_NAME." >&2
    exit 1
  fi
  echo "▶ Creating key pair ${KEY_NAME}"
  aws lightsail create-key-pair --key-pair-name "${KEY_NAME}" \
    --query 'privateKeyBase64' --output text > "${KEY_FILE}"
  chmod 600 "${KEY_FILE}"
else
  echo "✓ Key pair ${KEY_NAME} already at ${KEY_FILE}"
fi

# 2. Instance
if aws lightsail get-instance --instance-name "${INSTANCE_NAME}" >/dev/null 2>&1; then
  echo "✓ Instance ${INSTANCE_NAME} already exists"
else
  echo "▶ Creating instance ${INSTANCE_NAME}"
  aws lightsail create-instances \
    --instance-names "${INSTANCE_NAME}" \
    --availability-zone "${AZ}" \
    --blueprint-id "${BLUEPRINT_ID}" \
    --bundle-id "${BUNDLE_ID}" \
    --key-pair-name "${KEY_NAME}" \
    --user-data "$(cat "${SCRIPT_DIR}/cloud-init.sh")" \
    --tags key=project,value=lahi >/dev/null
fi

echo "▶ Waiting for instance to be running"
until [ "$(aws lightsail get-instance-state --instance-name "${INSTANCE_NAME}" --query 'state.name' --output text)" = "running" ]; do
  sleep 5
done

# 3. Static IP
if ! aws lightsail get-static-ip --static-ip-name "${STATIC_IP_NAME}" >/dev/null 2>&1; then
  echo "▶ Allocating static IP ${STATIC_IP_NAME}"
  aws lightsail allocate-static-ip --static-ip-name "${STATIC_IP_NAME}" >/dev/null
fi
ATTACHED_TO="$(aws lightsail get-static-ip --static-ip-name "${STATIC_IP_NAME}" --query 'staticIp.attachedTo' --output text)"
if [ "${ATTACHED_TO}" != "${INSTANCE_NAME}" ]; then
  echo "▶ Attaching static IP"
  aws lightsail attach-static-ip --static-ip-name "${STATIC_IP_NAME}" --instance-name "${INSTANCE_NAME}" >/dev/null
fi
PUBLIC_IP="$(aws lightsail get-static-ip --static-ip-name "${STATIC_IP_NAME}" --query 'staticIp.ipAddress' --output text)"

# 4. Firewall: SSH, HTTP, HTTPS
aws lightsail put-instance-public-ports --instance-name "${INSTANCE_NAME}" --port-infos \
  'fromPort=22,toPort=22,protocol=tcp' \
  'fromPort=80,toPort=80,protocol=tcp' \
  'fromPort=443,toPort=443,protocol=tcp' >/dev/null

echo "▶ Waiting for cloud-init to finish (Docker install)"
SSH=(ssh -i "${KEY_FILE}" -o StrictHostKeyChecking=accept-new -o ConnectTimeout=10 "ubuntu@${PUBLIC_IP}")
for _ in $(seq 1 60); do
  if "${SSH[@]}" 'test -f /opt/lahi/.bootstrapped' 2>/dev/null; then break; fi
  sleep 10
done
"${SSH[@]}" 'docker --version && docker compose version'

cat <<SUMMARY

✅ Instance ready
   Name:       ${INSTANCE_NAME}
   Public IP:  ${PUBLIC_IP}
   SSH:        ssh -i ${KEY_FILE} ubuntu@${PUBLIC_IP}
   Default host for TLS: $(echo "${PUBLIC_IP}" | tr . -).sslip.io

Next: SITE_HOST=<hostname> ops/lightsail/deploy.sh
SUMMARY
