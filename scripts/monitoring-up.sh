#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

# The observability stack is optional. This command starts the local application and
# monitoring profiles together, with tracing pointed at the collector.
GRAFANA_PORT="${GRAFANA_PORT:-3001}" \
OTEL_ENABLED="${OTEL_ENABLED:-true}" \
  docker compose --profile app --profile monitoring up -d --wait

cat <<EOF

Local stack started.

  Frontend        http://localhost:8080
  API             http://localhost:3000
  API liveness    http://localhost:3000/api/health/live
  API readiness   http://localhost:3000/api/health/ready
  Metrics         http://localhost:3000/api/metrics   (treat as internal)
  Prometheus      http://localhost:9090
  Grafana         http://localhost:${GRAFANA_PORT}               (admin / GRAFANA_ADMIN_PASSWORD, default "admin")
  OTLP HTTP       http://localhost:4318
  OTLP gRPC       http://localhost:4317
  Collector health http://localhost:13133

Stop with: pnpm monitoring:down
EOF
