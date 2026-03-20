#!/bin/bash
set -e
cd "$(dirname "$0")"

# Detect environment from hostname or default to local
HOST=$(hostname)
if [[ "$HOST" == *"lahi-qa"* ]]; then
  ENV_FILE=".env_qa"
  COMPOSE_FILES="-f docker-compose.yml"
  PRJ_NAME="lahi-qa"
elif [[ "$HOST" == *"lahi-prod"* ]]; then
  ENV_FILE=".env_prod"
  COMPOSE_FILES="-f docker-compose.yml"
  PRJ_NAME="lahi-prod"
else
  ENV_FILE=".env_local"
  COMPOSE_FILES="-f docker-compose.yml -f docker-compose.local.yml"
  PRJ_NAME="lahi-local"
fi

export COMPOSE_PROJECT_NAME="$PRJ_NAME"

echo "Environment: $ENV_FILE"
echo "Project: $PRJ_NAME"
echo ""

cp "$ENV_FILE" .env
docker compose $COMPOSE_FILES up -d --build

echo ""
echo "Waiting for Airflow to start..."
sleep 10

echo ""
echo "======================================"
echo "Airflow UI: http://localhost:8080"
echo "Login: airflow / airflow"
echo "======================================"
echo ""
echo "View logs:"
echo "  docker logs $PRJ_NAME-airflow-webserver-1"
echo "  docker logs $PRJ_NAME-airflow-scheduler-1"
