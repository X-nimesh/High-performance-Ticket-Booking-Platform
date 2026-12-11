# Monitoring Stack

## Start and stop

```bash
pnpm monitoring:up    # app + monitoring profiles, OTEL_ENABLED=true
pnpm monitoring:down  # stop all profiles
```

Monitoring is optional. `pnpm dev` and the API do not require Prometheus, Grafana, or
the collector.

## URLs

| Service               | URL                                                  | Configuration                                |
| --------------------- | ---------------------------------------------------- | -------------------------------------------- |
| Prometheus            | http://localhost:9090                                | `infra/monitoring/prometheus/prometheus.yml` |
| Alert rules           | http://localhost:9090/rules                          | `infra/monitoring/prometheus/alerts.yml`     |
| Grafana               | http://localhost:3001 (override with `GRAFANA_PORT`) | `infra/monitoring/grafana/provisioning`      |
| Grafana login         | `admin` / `GRAFANA_ADMIN_PASSWORD`                   | default local password `admin`               |
| OTel Collector health | http://localhost:13133                               | collector health extension                   |
| OTLP HTTP             | http://localhost:4318                                | collector receiver                           |
| OTLP gRPC             | http://localhost:4317                                | collector receiver                           |
| API metrics           | http://localhost:3000/api/metrics                    | internal; exclude from public routing        |

Grafana is configured for anonymous viewer access in local Compose only. Do not copy
that setting to a shared environment.

## Prometheus scraping

The API is scraped at `/api/metrics` from the Compose network. The endpoint supports an
optional bearer token through `METRICS_AUTH_TOKEN`; Prometheus config contains a
commented `authorization` block and expects a mounted token file if enabled.

Prometheus does not scrape `backend-secondary` by default. For a multi-instance
benchmark, start the `multi` profile and add the second target to the API job. Metrics
are per process; do not sum pool maximums as if they were a single global pool.

## Dashboards

Provisioned from `infra/monitoring/grafana/dashboards`:

1. **API Overview** — request rate, 5xx ratio, p95, active requests, route/status
   breakdown, unmatched requests.
2. **Booking Performance** — booking p95/p99, DB query p95, and business counters.
   Business panels are empty until the human-owned transaction records them.
3. **Node.js Runtime** — CPU, RSS, heap, event loop lag, GC time, uptime.
4. **PostgreSQL Connection Pool** — total/idle/waiting/maximum connections, utilization,
   query p95 and query rate.
5. **Application Errors** — 4xx/5xx rates, 503s, route/status errors, business failures,
   consistency violations.

All dashboard queries use real Prometheus metric names emitted by this application. No
panel data is seeded or fabricated.

## Metric catalog

| Metric                                  | Type      | Labels                           |
| --------------------------------------- | --------- | -------------------------------- |
| `http_requests_total`                   | counter   | `method`, `route`, `status_code` |
| `http_response_status_total`            | counter   | `status_code`                    |
| `http_request_duration_seconds`         | histogram | `method`, `route`, `status_code` |
| `http_active_requests`                  | gauge     | `method`                         |
| `db_query_duration_seconds`             | histogram | `operation`                      |
| `db_pool_total_connections`             | gauge     | —                                |
| `db_pool_idle_connections`              | gauge     | —                                |
| `db_pool_waiting_requests`              | gauge     | —                                |
| `db_pool_max_connections`               | gauge     | —                                |
| `db_pool_utilization_ratio`             | gauge     | —                                |
| `booking_success_total`                 | counter   | —                                |
| `booking_failure_total`                 | counter   | `reason`                         |
| `inventory_conflict_total`              | counter   | —                                |
| `payment_failure_total`                 | counter   | —                                |
| `idempotency_hit_total`                 | counter   | —                                |
| `transaction_retry_total`               | counter   | —                                |
| `inventory_consistency_violation_total` | counter   | —                                |

prom-client default metrics provide process CPU, resident memory, heap, event loop lag,
and GC metrics. Route labels use Fastify route templates, never raw URLs. No user IDs,
booking IDs, or idempotency keys are metric labels.

## Business metrics

The business counter interfaces and metric objects are registered, but AI-owned code
never increments them. Empty panels are expected until Nimesh records events at the
transaction boundary. Absence of recorded violations is not proof of correctness.

## Tracing

`OTEL_ENABLED=false` by default. `monitoring:up` sets it true and points the API at
`http://otel-collector:4318`. The local collector uses the `debug` exporter: traces are
visible in collector logs, but there is no durable trace store. A production OTLP
backend is reserved for human decision.

## Alerting

Prometheus evaluates `alerts.yml`; Alertmanager is not included. The SNS topic in AWS is
also unsubscribed by default. Notification routing, paging policy, and Alertmanager
deployment are human decisions.

## Limitations

- The full Compose stack was started and health-checked; Grafana provisioning was verified
  through its API, and all 49 dashboard PromQL expressions were evaluated successfully
  against Prometheus. Panels were not inspected in a browser.
- Prometheus alert expressions were syntax-checked with `promtool`; they have not fired
  against production data.
- The local load workload receives `501` until the booking engine is implemented.
