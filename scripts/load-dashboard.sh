#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

if ! command -v k6 >/dev/null 2>&1; then
  echo "k6 is required. Install Grafana k6: https://grafana.com/docs/k6/latest/set-up/install-k6/" >&2
  exit 1
fi

mkdir -p load/results

export K6_WEB_DASHBOARD="${K6_WEB_DASHBOARD:-true}"
export K6_WEB_DASHBOARD_PERIOD="${K6_WEB_DASHBOARD_PERIOD:-2s}"
export K6_WEB_DASHBOARD_EXPORT="${K6_WEB_DASHBOARD_EXPORT:-load/results/web-dashboard.html}"

echo "Booking workload dashboard: http://127.0.0.1:5665"
echo "Until the human-owned booking engine is implemented, POST /api/bookings returns 501."
echo "That result measures the scaffold, not booking throughput."

exec k6 run \
  -e API_URLS="${API_URLS:-${API_URL:-http://localhost:3000}}" \
  -e RATE="${RATE:-20}" \
  -e DURATION="${DURATION:-2m}" \
  -e PRE_ALLOCATED_VUS="${PRE_ALLOCATED_VUS:-30}" \
  -e MAX_VUS="${MAX_VUS:-100}" \
  -e EVENT_ID="${EVENT_ID:-load-event}" \
  -e TICKET_TYPE_ID="${TICKET_TYPE_ID:-load-ticket}" \
  load/k6/booking-load.js
