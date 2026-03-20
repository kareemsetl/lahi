#!/bin/bash
set -e
cd "$(dirname "$0")"

# Detect environment from hostname or default to local
HOST=$(hostname)
if [[ "$HOST" == *"lahi-qa"* ]]; then
  COMPOSE_FILES="-f docker-compose.yml"
  PRJ_NAME="lahi-qa"
elif [[ "$HOST" == *"lahi-prod"* ]]; then
  COMPOSE_FILES="-f docker-compose.yml"
  PRJ_NAME="lahi-prod"
else
  COMPOSE_FILES="-f docker-compose.yml -f docker-compose.local.yml"
  PRJ_NAME="lahi-local"
fi

export COMPOSE_PROJECT_NAME="$PRJ_NAME"

echo "Stopping $PRJ_NAME..."
docker compose $COMPOSE_FILES down

echo "Stopped."
