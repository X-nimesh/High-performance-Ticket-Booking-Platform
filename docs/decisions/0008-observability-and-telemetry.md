# ADR 0008: Observability and telemetry

- **Status:** Proposed
- **Date:** 2026-12-10
- **Owners:** Nimesh (decision), AI assistance (scaffold implementation)
- **Supersedes:** none

## Context

The assignment requires Pino logging, Prometheus metrics, Grafana dashboards, and
OpenTelemetry tracing. Correctness and latency claims are otherwise unfalsifiable. The
observability stack must be useful for diagnosing bookings without leaking identifiers or
creating unbounded cardinality, and it must not invent business evidence.

## Requirements

- Structured JSON logs with request correlation and secret redaction.
- Prometheus metrics for HTTP count/duration/status, in-flight requests, process
  CPU/memory, event loop lag, GC, PostgreSQL pool state, and query duration.
- Route-template labels only; no user IDs, booking IDs, raw URLs, or idempotency keys.
- Business metric interfaces for successful/failed bookings, inventory conflicts, payment
  failures, idempotency hits, transaction retries, and consistency violations.
- Business metrics recorded only by the human-owned transaction boundary.
- Metrics endpoint reachable only inside the monitoring network.
- OTLP tracing with a configurable exporter; no fabricated trace backend.
- Optional local stack; normal development must not require it.

## Alternatives considered

1. **Prometheus + Grafana + OpenTelemetry + Pino.** Mandated by the assignment; strong
   ecosystem fit with NestJS/Fastify/pg.
2. **Vendor SaaS observability only.** Lower operational burden, but adds cost and a
   vendor dependency not requested by the assignment.
3. **Logs only.** Cheap but cannot answer latency/error-budget questions reliably.
4. **Metrics only.** Good for SLOs, weak for request-level diagnosis without traces.
5. **Durable trace store in local Compose.** Better debugging, but adds storage and
   infrastructure the assignment does not require locally.

## Position of the AI-generated scaffold

- Pino via `nestjs-pino`; redacts authorization, cookies, idempotency keys, and
  payment-like fields; ignores health/metrics access logs.
- `MetricsService` registers default process metrics plus HTTP, database, pool, and
  business counters. Business counters are never incremented by AI code.
- Fastify hooks record route-template HTTP metrics and in-flight gauges.
- `DatabaseService` records query duration and polls pool gauges every five seconds.
- `/api/metrics` supports an optional bearer token and is blocked at the ALB.
- OpenTelemetry auto-instrumentation is opt-in (`OTEL_ENABLED=false` locally); the local
  collector uses the `debug` exporter.
- Prometheus alert rules and five Grafana dashboards use real metric names.
- Alertmanager, durable trace storage, and SNS subscriptions are not configured.

## Decision (reserved for Nimesh)

**Reserved.** Nimesh must decide the production telemetry backend, retention, sampling,
paging path, and whether the proposed SLOs in [SLO.md](../SLO.md) are accepted.

## Rationale (reserved for Nimesh)

**Reserved.** Record the cost/operability trade-offs and the evidence used to choose the
backend and retention.

## Consequences

- Empty business panels are expected until the transaction boundary records events.
- Absence of `inventory_consistency_violation_total` samples does not prove correctness.
- High-cardinality labels are explicitly prohibited; adding them requires review.
- Local dashboards and alerts have not been validated against production traffic.

## References

- `apps/api/src/observability/`, `apps/api/src/database/database.module.ts`
- `infra/monitoring/prometheus/alerts.yml`
- `infra/monitoring/grafana/dashboards/`
- [SLO](../SLO.md), [Reliability](../RELIABILITY.md)
