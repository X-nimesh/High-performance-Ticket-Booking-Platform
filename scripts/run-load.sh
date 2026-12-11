#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

MODE="${1:-single}"
if [[ "$MODE" != "single" && "$MODE" != "multi" ]]; then
  echo "Usage: scripts/run-load.sh [single|multi]" >&2
  exit 1
fi

if ! command -v k6 >/dev/null 2>&1; then
  echo "k6 is required. Install Grafana k6: https://grafana.com/docs/k6/latest/set-up/install-k6/" >&2
  exit 1
fi

mkdir -p load/results
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"

if [[ "$MODE" == "multi" ]]; then
  echo "Ensuring a second API instance shares the same PostgreSQL database..."
  OTEL_ENABLED="${OTEL_ENABLED:-false}" \
    docker compose --profile app --profile multi up -d --wait postgres backend backend-secondary
  API_URLS="${API_URLS:-http://localhost:3000,http://localhost:3001}"
else
  API_URLS="${API_URLS:-${API_URL:-http://localhost:3000}}"
fi

ENV_FILE="load/results/environment-${MODE}-${STAMP}.txt"
SUMMARY_FILE="load/results/summary-${MODE}-${STAMP}.json"

bash scripts/record-environment.sh >"$ENV_FILE"

echo "Mode:      $MODE"
echo "API URLs:  $API_URLS"
echo "Env file:  $ENV_FILE"
echo "Summary:   $SUMMARY_FILE"
echo "Note: until bookings are implemented, 501 responses are expected and are not"
echo "      evidence of booking throughput or correctness."

exec k6 run \
  -e API_URLS="$API_URLS" \
  -e MODE="$MODE" \
  -e RATE="${RATE:-20}" \
  -e DURATION="${DURATION:-2m}" \
  -e PRE_ALLOCATED_VUS="${PRE_ALLOCATED_VUS:-30}" \
  -e MAX_VUS="${MAX_VUS:-100}" \
  -e EVENT_ID="${EVENT_ID:-load-event}" \
  -e TICKET_TYPE_ID="${TICKET_TYPE_ID:-load-ticket}" \
  --summary-export="$SUMMARY_FILE" \
  load/k6/booking-load.js
