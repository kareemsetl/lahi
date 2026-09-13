#!/usr/bin/env bash
# Trigger the ETL on the box right now and stream its output.
#   ops/lightsail/run-etl.sh
set -euo pipefail
AWS_REGION="${AWS_REGION:-$(aws configure get region || echo us-east-2)}"
INSTANCE_NAME="${INSTANCE_NAME:-lahi-qa}"
KEY_FILE="${KEY_FILE:-${HOME}/.ssh/${INSTANCE_NAME}-key.pem}"
export AWS_REGION
PUBLIC_IP="${PUBLIC_IP:-$(aws lightsail get-static-ip --static-ip-name "${INSTANCE_NAME}-ip" --query 'staticIp.ipAddress' --output text)}"
ssh -i "${KEY_FILE}" "ubuntu@${PUBLIC_IP}" "cd /opt/lahi/app && docker compose run --rm etl 2>&1 | tee -a /opt/lahi/logs/etl.log"
