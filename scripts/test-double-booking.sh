#!/usr/bin/env bash
set -euo pipefail

# Local double-booking check.
#
# Creates a temporary event and ticket type, fires concurrent booking requests for the
# same inventory, and verifies that the number of confirmed bookings cannot exceed the
# seats that were available.
#
# This is a local correctness check. It is not a load test and does not measure production
# throughput or capacity.
#
# Usage (from repository root):
#   pnpm test:double-booking
#   REQUESTS=10 TOTAL_SEATS=1 pnpm test:double-booking
#   BASE_URL=http://127.0.0.1:3000 REQUESTS=5 TOTAL_SEATS=2 pnpm test:double-booking
#
# Requirements:
#   - API is running and reachable at BASE_URL.
#   - PostgreSQL is running through docker compose (service "postgres").
#   - curl and node are available.
#
# Temporary rows are removed on exit. Set KEEP_TEST_DATA=true to keep them for inspection.

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [[ -f .env ]]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi

BASE_URL="${BASE_URL:-http://127.0.0.1:3000}"
BASE_URL="${BASE_URL%/}"
REQUESTS="${REQUESTS:-2}"
TOTAL_SEATS="${TOTAL_SEATS:-1}"
POSTGRES_SERVICE="${POSTGRES_SERVICE:-postgres}"
POSTGRES_USER="${POSTGRES_USER:-booking}"
POSTGRES_DB="${POSTGRES_DB:-booking}"
KEEP_TEST_DATA="${KEEP_TEST_DATA:-false}"

if ! [[ "$REQUESTS" =~ ^[1-9][0-9]*$ ]]; then
  echo "REQUESTS must be a positive integer." >&2
  exit 1
fi
if ! [[ "$TOTAL_SEATS" =~ ^[1-9][0-9]*$ ]]; then
  echo "TOTAL_SEATS must be a positive integer." >&2
  exit 1
fi
if (( REQUESTS < TOTAL_SEATS )); then
  echo "REQUESTS must be greater than or equal to TOTAL_SEATS." >&2
  exit 1
fi
if (( REQUESTS > 20 )); then
  echo "REQUESTS is capped at 20 for this local check." >&2
  exit 1
fi

if ! command -v curl >/dev/null 2>&1; then
  echo "curl is required." >&2
  exit 1
fi
if ! command -v node >/dev/null 2>&1; then
  echo "node is required." >&2
  exit 1
fi

RUN_ID="$(node -e 'console.log(require("node:crypto").randomUUID())')"
EVENT_ID="$(node -e 'console.log(require("node:crypto").randomUUID())')"
TICKET_TYPE_ID="$(node -e 'console.log(require("node:crypto").randomUUID())')"
TMP_DIR="$(mktemp -d)"
SUCCESS=0
CONFLICT=0
OTHER=0
EVENT_CREATED=false
TICKET_TYPE_CREATED=false

psql_exec() {
  docker compose --profile app exec -T "$POSTGRES_SERVICE" psql \
    -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 "$@"
}

cleanup() {
  set +e

  if [[ "$KEEP_TEST_DATA" == "true" ]]; then
    echo "Keeping temporary test rows: event=$EVENT_ID ticket_type=$TICKET_TYPE_ID" >&2
    rm -rf "$TMP_DIR"
    return
  fi

  if [[ "$TICKET_TYPE_CREATED" == "true" ]]; then
    psql_exec -c "DELETE FROM bookings WHERE ticket_type_id = '$TICKET_TYPE_ID';" >/dev/null 2>&1
    psql_exec -c "DELETE FROM users WHERE session_id LIKE 'double-booking-$RUN_ID-%';" >/dev/null 2>&1
    psql_exec -c "DELETE FROM ticket_types WHERE id = '$TICKET_TYPE_ID';" >/dev/null 2>&1
  fi
  if [[ "$EVENT_CREATED" == "true" ]]; then
    psql_exec -c "DELETE FROM events WHERE id = '$EVENT_ID';" >/dev/null 2>&1
  fi
  if [[ -n "${TMP_DIR:-}" && -d "$TMP_DIR" ]]; then
    rm -rf "$TMP_DIR"
  fi
}
trap cleanup EXIT

fail() {
  echo "FAIL: $*" >&2
  exit 1
}

echo "=== Double-booking check ==="
echo "API: $BASE_URL"
echo "Requests: $REQUESTS"
echo "Seats: $TOTAL_SEATS"

ready=false
for _ in $(seq 1 30); do
  if curl -fsS --connect-timeout 2 --max-time 3 "$BASE_URL/api/health/ready" >/dev/null 2>&1; then
    ready=true
    break
  fi
  sleep 1
done
if [[ "$ready" != "true" ]]; then
  fail "API is not ready at $BASE_URL/api/health/ready. Start it with pnpm dev:docker or pnpm dev:api."
fi

if ! psql_exec -tA -c "SELECT 1;" >/dev/null 2>&1; then
  fail "PostgreSQL is not reachable through docker compose service '$POSTGRES_SERVICE'. Start it with: docker compose --profile app up -d postgres"
fi

psql_exec -c "INSERT INTO \"events\" (\"id\", \"name\", \"description\", \"venue\", \"starts_at\", \"ends_at\") VALUES ('$EVENT_ID', 'Double-Booking Test $RUN_ID', 'Temporary local double-booking test event.', 'Local test', now() + interval '1 day', now() + interval '1 day');" >/dev/null
EVENT_CREATED=true
psql_exec -c "INSERT INTO \"ticket_types\" (\"id\", \"name\", \"price\", \"total_seats\", \"available_seats\", \"event_id\") VALUES ('$TICKET_TYPE_ID', 'Double-Booking Ticket $RUN_ID', 100.00, $TOTAL_SEATS, $TOTAL_SEATS, '$EVENT_ID');" >/dev/null
TICKET_TYPE_CREATED=true

echo "Temporary ticket type: $TICKET_TYPE_ID"
echo "Firing $REQUESTS concurrent booking requests..."

pids=()
for i in $(seq 1 "$REQUESTS"); do
  session_id="double-booking-$RUN_ID-$i"
  email="double-booking-$RUN_ID-$i@example.com"
  idempotency_key="double-booking-$RUN_ID-$i"
  payload="$TMP_DIR/payload.$i.json"

  cat >"$payload" <<JSON
{
  "eventId": "$EVENT_ID",
  "ticketTypeId": "$TICKET_TYPE_ID",
  "quantity": 1,
  "idempotencyKey": "$idempotency_key",
  "customer": {
    "name": "Double-Booking Test",
    "email": "$email",
    "sessionId": "$session_id"
  }
}
JSON

  curl -sS --connect-timeout 5 --max-time 20 \
    -o "$TMP_DIR/body.$i.json" \
    -w '%{http_code}' \
    -X POST "$BASE_URL/api/bookings" \
    -H 'Content-Type: application/json' \
    --data-binary "@$payload" \
    >"$TMP_DIR/status.$i" &
  pids+=("$!")
done

for pid in "${pids[@]}"; do
  wait "$pid" || true
done

for i in $(seq 1 "$REQUESTS"); do
  status="$(cat "$TMP_DIR/status.$i" 2>/dev/null || echo '')"
  case "$status" in
    201) SUCCESS=$((SUCCESS + 1)) ;;
    409) CONFLICT=$((CONFLICT + 1)) ;;
    *)
      OTHER=$((OTHER + 1))
      echo "Unexpected response for request $i: ${status:-<no status>}" >&2
      if [[ -s "$TMP_DIR/body.$i.json" ]]; then
        echo "Response body:" >&2
        cat "$TMP_DIR/body.$i.json" >&2
        echo >&2
      fi
      ;;
  esac
done

available="$(psql_exec -tA -c "SELECT available_seats FROM ticket_types WHERE id = '$TICKET_TYPE_ID';" | tr -d '[:space:]')"
booking_count="$(psql_exec -tA -c "SELECT COUNT(*) FROM bookings WHERE ticket_type_id = '$TICKET_TYPE_ID';" | tr -d '[:space:]')"

echo "Confirmed (201): $SUCCESS"
echo "Conflicts (409): $CONFLICT"
echo "Other responses: $OTHER"
echo "Remaining seats: $available"
echo "Booking rows: $booking_count"

if (( OTHER > 0 )); then
  fail "Some requests did not return 201 or 409."
fi
if (( SUCCESS != TOTAL_SEATS )); then
  fail "Expected $TOTAL_SEATS confirmed booking(s), got $SUCCESS."
fi
if (( CONFLICT != REQUESTS - TOTAL_SEATS )); then
  fail "Expected $((REQUESTS - TOTAL_SEATS)) conflict(s), got $CONFLICT."
fi
if [[ "$available" != "0" ]]; then
  fail "Expected 0 remaining seats, got '$available'."
fi
if [[ "$booking_count" != "$TOTAL_SEATS" ]]; then
  fail "Expected $TOTAL_SEATS booking row(s), got '$booking_count'."
fi

echo "PASS: inventory was not oversold."
echo "This is a local correctness check, not a production benchmark."
