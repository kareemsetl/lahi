#!/usr/bin/env bash

set -euo pipefail

REPO_DIR="${REPO_DIR:-/opt/lahi/lahi-frontend}"
REPO_URL="${REPO_URL:-}"
REPO_BRANCH="${REPO_BRANCH:-qa}"

dnf update -y
dnf install -y docker git jq amazon-ssm-agent
systemctl enable --now docker amazon-ssm-agent
usermod -aG docker ec2-user

mkdir -p /opt/lahi/secrets /opt/lahi
chown -R ec2-user:ec2-user /opt/lahi

if [[ -n "${REPO_URL}" && ! -d "${REPO_DIR}/.git" ]]; then
  sudo -u ec2-user git clone --branch "${REPO_BRANCH}" "${REPO_URL}" "${REPO_DIR}"
fi
