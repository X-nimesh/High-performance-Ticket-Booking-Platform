# Reliability

## Purpose

Describe the failure modes the scaffold anticipates, the controls that exist, and the
policies that remain human-owned. Reliability claims are limited to what has actually been
verified. No production availability has been measured.

## Reliability principles

- Fail fast on invalid configuration.
- Bound every wait: request, connection, statement, lock, and shutdown.
- Separate liveness from readiness.
- Shed load explicitly instead of queueing without limit.
- Keep correctness in the database transaction, not in process memory.
- Preserve evidence; do not retry blindly after an ambiguous commit.
- Alert on symptoms users feel, plus leading indicators.
- Never claim that a passing test proves production reliability.

## Failure modes and current handling

| Failure             | Detection                           | Current behaviour                                    | Gap                                                |
| ------------------- | ----------------------------------- | ---------------------------------------------------- | -------------------------------------------------- |
| Process crash       | ECS/task health, `up` metric        | ECS restarts the task; ALB removes unhealthy targets | No crash-loop-specific alert                       |
| Database down       | Readiness 503, pool errors          | Readiness fails; requests that reach the DB fail     | No retry/buffering; booking semantics unknown      |
| Slow database       | Query p95, pool waiting             | Statement/lock timeouts bound waits                  | Timeout values are provisional                     |
| Pool exhaustion     | Waiting/utilization gauges          | Requests wait up to connection timeout, then fail    | No global connection budget enforced               |
| Overload            | 503 rate, active requests           | Admission cap rejects excess with `Retry-After`      | Client retry policy not defined                    |
| Slow handler        | Response deadline                   | `503` after deadline                                 | Work is not cancelled; may commit later            |
| Bad deploy          | Target health, circuit breaker      | ECS rolls back the task definition                   | Database changes are not rolled back               |
| AZ failure          | ALB/RDS health                      | Multi-AZ-capable RDS; tasks can reschedule           | Single NAT gateway by default; not tested          |
| Rate abuse          | 429 metric                          | Per-IP rate limit                                    | IP-based limits can punish NAT clients             |
| Secret rotation     | Readiness/logs                      | Pool may hold old credentials until restart          | Rotation procedure not defined                     |
| Trace backend loss  | Collector/exporter metrics          | Tracing disabled by default; local debug exporter    | No durable backend or buffer                       |
| Metrics scrape loss | `up{job="api"} == 0`                | Alert after 2 minutes                                | No Alertmanager routing                            |
| Double booking      | Consistency counter, reconciliation | Not implemented                                      | Entire booking correctness boundary is human-owned |

## Implemented controls

### Configuration

`validateEnvironment` rejects an invalid `DATABASE_URL` and negative/non-numeric values
for known numeric settings. Configuration is loaded once and cached. The application
fails to start on invalid structure rather than silently using a bad value.

### Timeouts

| Control                   | Default     | Scope                            |
| ------------------------- | ----------- | -------------------------------- |
| Request response deadline | 15 s        | Non-health/metrics HTTP requests |
| Pool connection timeout   | 5 s         | Acquiring a PostgreSQL client    |
| Statement timeout         | 5 s         | PostgreSQL per connection        |
| Lock timeout              | 2 s         | PostgreSQL per connection        |
| Shutdown grace            | 20 s        | SIGTERM/SIGINT drain             |
| ALB idle timeout          | AWS default | Not configured by this scaffold  |

All values are provisional. The response deadline is not transaction cancellation; the
booking implementation must decide whether and how to propagate cancellation.

### Admission and rate limiting

- Global per-IP rate limit: 100 requests per 60 seconds by default.
- Per-instance in-flight cap: 200 by default, returning `503` + `Retry-After: 1`.
- Health and metrics bypass both to keep monitoring and orchestration working.
- These are process-local, not a global queue. Multiple instances each maintain their own
  counters.

### Graceful shutdown

On SIGTERM/SIGINT the app logs, stops accepting work via `app.close()`, shuts down
tracing, and exits. A force-exit timer sets a non-zero exit after the grace period. ECS
`stopTimeout` is 30 seconds and the ALB deregistration delay is 30 seconds. These are
scaffold values and must be checked for consistency with real request durations.

### Health

- `GET /api/health/live` returns process liveness and uptime; it does not check the
  database. This avoids a database blip killing otherwise recoverable tasks.
- `GET /api/health/ready` runs `SELECT 1` and returns `503` if it fails. The ALB uses it,
  so a task with no database connectivity is removed from service.
- Health requests are excluded from rate limiting and access logs, but still contribute to
  HTTP metrics.

### Database pool

- Bounded pool, idle timeout, connection timeout, application name.
- Pool error listener logs unexpected idle-client errors.
- Pool gauges refreshed every 5 seconds.
- Raw pool exported for the human transaction boundary.
- No query retry, no transaction retry, no circuit breaker inside the booking engine.

### Tracing and logs

- Pino JSON logs with request IDs and redaction.
- OTel auto-instrumentation for HTTP/Fastify/pg when explicitly enabled.
- OTLP/HTTP export to a configurable endpoint.
- Collector has a memory limiter and batch processor; local exporter is `debug`.
- No sampling policy, durable backend, or trace-based alerting.

### Deployment

- Immutable commit-SHA image tags.
- ECS rolling deployment with `minimum_healthy_percent=100`,
  `maximum_percent=200`.
- Deployment circuit breaker with rollback.
- Readiness health check before traffic.
- Manual, environment-gated GitHub Actions workflow using OIDC.
- Expand-only migration guard that fails closed until a runner is configured.

## Retry and failure isolation

`apps/api/src/reliability/policies.ts` defines `RetryPolicy` and
`FailureIsolationPolicy` interfaces. They are contracts only. No retry, circuit breaker,
bulkhead, or fallback is applied to booking or database calls. This is deliberate: a
naive retry can duplicate a booking. Nimesh must decide:

- which errors are retryable;
- whether retries occur inside or outside the transaction;
- the maximum attempts, backoff, and jitter;
- how idempotency interacts with retries;
- whether dependency failure should open a circuit and for how long.

## Backup, recovery, and continuity

- RDS backup retention defaults to 7 days and deletion protection is enabled in the
  Terraform proposal.
- Multi-AZ is enabled by default in the proposal.
- Final snapshot is enabled unless explicitly disabled.
- No restore drill, PITR test, cross-region copy, or RTO/RPO target exists.
- S3/CloudFront frontend recovery depends on bucket versioning, which is **not** enabled.
- Terraform state is local by default; remote state is a human decision.

These are proposals, not verified recovery capabilities.

## Observability coverage

| Signal                           | Available       | Notes                           |
| -------------------------------- | --------------- | ------------------------------- |
| Request count/status/duration    | Yes             | Route templates, bounded labels |
| In-flight requests               | Yes             | Per method                      |
| Process CPU/memory/event loop/GC | Yes             | prom-client defaults            |
| Pool state/query duration        | Yes             | Polled/observed                 |
| Business outcomes                | Interfaces only | Human-owned recording           |
| Traces                           | Opt-in          | No durable backend              |
| Logs                             | Yes             | Redaction configured            |
| Alert routing                    | No              | Prometheus rules only           |

## Reliability testing

Existing automated tests cover:

- configuration parsing and validation;
- metrics behavior and HTTP hook labels;
- health integration against PostgreSQL (when a database is available).

Not covered:

- concurrent booking correctness (human-owned);
- failover or network partition;
- process kill during a transaction;
- secret rotation;
- sustained overload;
- full deployment and rollback.

## Reserved policies

- Retry, timeout, isolation, and cancellation policy.
- Pool/connection budget and database capacity.
- Backup retention, PITR, RTO/RPO, and restore testing.
- Multi-AZ/NAT/WAF/egress posture.
- Alert routing, paging, and on-call.
- Rollback, canary, and release approval.
- Whether the 99.99% target is achievable and at what cost.

## References

- [SLO](SLO.md)
- [Scalability](SCALABILITY.md)
- [Deployment](DEPLOYMENT.md)
- [Runbooks](runbooks/README.md)
- `apps/api/src/reliability/`, `apps/api/src/main.ts`
- [ADR 0010](decisions/0010-scaling-and-capacity.md)
