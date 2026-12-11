# Service Level Objectives

## Status

This document separates three things:

1. **Assignment-defined targets** that the solution must design toward.
2. **Proposed operational SLOs** that are suggestions for Nimesh to accept, change, or
   reject.
3. **Measurement methodology and current evidence**, which is limited to local scaffold
   checks.

No production traffic has been observed. Nothing in this document proves that the system
meets any target. The 99.99% availability target and the 500 ms booking latency target are
assignment constraints, not measured results. Zero double-booking is a correctness
requirement, not a percentage that can be inferred from an empty counter.

## Service scope

In scope:

- `POST /api/bookings` — create a booking.
- `GET /api/health/ready` — readiness for load-balancer admission.
- `GET /api/health/live` — process liveness.
- `GET /api/metrics` — internal monitoring only; excluded from user-facing SLIs.

Out of scope for user-facing SLOs:

- Frontend static assets (CDN availability may be tracked separately).
- Observability pipeline availability.
- Database maintenance windows (must be explicitly declared if excluded).
- Expected business rejections such as validation failures or sold-out responses.

## Definitions

- **SLI** — a quantitative measure of service behaviour, computed from telemetry.
- **SLO** — a target range for an SLI over a window.
- **Error budget** — the amount of unreliability the SLO permits.
- **Good event** — a request that satisfies the SLI definition.
- **Total event** — a request eligible for the SLI.

## Assignment-defined targets

| Target          | Definition                                                       | Window                              | Status                                   |
| --------------- | ---------------------------------------------------------------- | ----------------------------------- | ---------------------------------------- |
| Availability    | 99.99% of eligible API requests are non-5xx                      | Rolling 30 days                     | Assignment constraint; not verified      |
| Booking latency | p95 of successful `POST /api/bookings` < 500 ms                  | Rolling 30 days (reported at 5m/1h) | Assignment constraint; not verified      |
| Double-booking  | Zero confirmed duplicate allocations for the same inventory unit | Continuous invariant                | Correctness requirement; not implemented |

### Error budget for 99.99%

| Window   | Total time      | 0.01% budget  |
| -------- | --------------- | ------------- |
| 30 days  | 43,200 minutes  | 4.32 minutes  |
| 31 days  | 44,640 minutes  | 4.464 minutes |
| 365 days | 525,600 minutes | 52.56 minutes |

A 4.32-minute monthly budget is extremely tight. Any rollout, database failover, or
dependency outage can consume it. The architecture does not guarantee this target; the
budget is a design constraint that must be validated with real traffic and failure tests.

## SLI specifications

### 1. API availability

**Definition:** proportion of eligible HTTP requests that do not return a 5xx response.

```promql
# Good request ratio over 5 minutes (technical availability)
sum(rate(http_requests_total{
  job="api",
  route!~"/api/health.*|/api/metrics"
}[5m]))
-
sum(rate(http_requests_total{
  job="api",
  route!~"/api/health.*|/api/metrics",
  status_code=~"5.."
}[5m]))
/
clamp_min(
  sum(rate(http_requests_total{
    job="api",
    route!~"/api/health.*|/api/metrics"
  }[5m])),
  0.001
)
```

Simplified 5xx ratio:

```promql
sum(rate(http_requests_total{job="api", status_code=~"5.."}[5m]))
/
clamp_min(sum(rate(http_requests_total{job="api"}[5m])), 0.001)
```

Notes:

- Expected business responses (`400`, `409`, `422`, `429`) are **not** availability
  failures, but they are tracked separately on the Application Errors dashboard.
- `503` from admission control or the response deadline is a technical failure for this
  SLI because the user did not receive the requested service.
- `501` from the unimplemented booking endpoint is a 5xx and would count as a failure in
  the scaffold. That is intentional: the endpoint is not a working service.
- Health and metrics requests are excluded from the user-facing ratio. Readiness has a
  separate proposed SLI below.
- Percentiles from Prometheus histograms are estimates based on bucket boundaries; they
  are not exact per-request measurements.

### 2. Booking latency

**Definition:** p95 of `POST /api/bookings` duration for successful responses (`2xx`).

```promql
histogram_quantile(
  0.95,
  sum by (le) (
    rate(http_request_duration_seconds_bucket{
      job="api",
      method="POST",
      route="/api/bookings",
      status_code=~"2.."
    }[5m])
  )
)
```

Notes:

- Including failed requests would mix validation speed and database wait. The primary SLO
  uses successful bookings; error latency is still monitored.
- Until bookings are implemented, there are no `2xx` samples. The endpoint returns `501`,
  so no booking latency SLO can be evaluated.
- The histogram buckets are `[0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10]`
  seconds. The 500 ms boundary aligns with the target.
- A low request volume makes p95 unstable. The latency alert requires sustained traffic
  and a 10-minute `for` duration for that reason.

### 3. Double-booking correctness

**Definition:** for every inventory unit, the number of confirmed allocations equals the
available/allocated accounting invariant defined by the human-owned schema. The required
value is zero duplicate allocations.

This is **not** measured by the absence of a counter. The `inventory_consistency_violation_total`
counter is an alerting aid that the human-owned transaction must increment when it detects
a violation. Correctness is established by:

- database constraints and the transaction design;
- concurrent tests against the same inventory;
- reconciliation queries over bookings and inventory;
- crash/restart and retry tests;
- an invariant check that fails when the concurrency control is removed.

A local run with zero observed double bookings is not proof of correctness. A zero counter
with no recorded samples is not proof either.

## Proposed operational SLOs (not assignment-defined)

These are suggestions for Nimesh. They are not accepted targets and have no production
evidence.

| Proposed SLO                   | SLI                                 | Rationale                              | Status                            |
| ------------------------------ | ----------------------------------- | -------------------------------------- | --------------------------------- |
| Readiness availability 99.9%   | `GET /api/health/ready` returns 200 | Load-balancer admission health         | Proposed                          |
| Readiness latency p95 < 100 ms | readiness duration                  | Database round-trip plus overhead      | Proposed                          |
| Database query p95 < 100 ms    | `db_query_duration_seconds`         | Early warning for pool/lock issues     | Proposed                          |
| Error-budget fast burn         | 5m/1h 5xx ratio > 14.4× budget      | Page before the monthly budget is gone | Proposed                          |
| Metrics scrape success 99%     | `up{job="api"} == 1`                | Observability coverage                 | Proposed                          |
| Trace export success 99%       | collector/exporter metrics          | Diagnosis coverage                     | Proposed; backend not provisioned |

Proposed targets must not be presented as agreed. In particular, the 100 ms DB query
threshold is a diagnostic threshold, not an SLO.

## Error budget policy (proposed structure)

A typical multi-window burn structure for a 99.99% SLO (0.01% budget) is:

| Burn rate | Long window | Short window | Action                       |
| --------- | ----------- | ------------ | ---------------------------- |
| 14.4×     | 1 hour      | 5 minutes    | Page immediately             |
| 6×        | 6 hours     | 30 minutes   | Page or high-priority ticket |
| 1×        | 3 days      | 6 hours      | Ticket and review            |

The current `alerts.yml` implements a provisional fast-burn rule at 14.4× over 5 minutes
with a 2-minute `for`. It does not implement the full multi-window policy. Whether to
freeze releases, require approval, or accept budget burn is reserved for Nimesh.

Do not silence a burn alert or widen a window to make a release look healthy.

## Measurement methodology

- **Collection:** Prometheus scrapes `/api/metrics` every 15 seconds in local Compose.
  Production scraping must occur inside the VPC; the ALB blocks `/api/metrics*`.
- **Aggregation:** rate over 5 minutes for alerting; 30-day ratio for the availability
  objective. Per-process metrics must not be summed as if a pool maximum were global.
- **Latency:** histogram quantiles over the declared buckets. Report request volume
  alongside every percentile; a percentile without volume is not evidence.
- **Availability:** 5xx / total eligible requests. Exclude expected 4xx only with a
  documented mapping; do not exclude all 4xx blindly.
- **Correctness:** database reconciliation and concurrency tests, not counters alone.
- **Load testing:** Grafana k6 against a real HTTP stack. Current booking workload
  receives `501`; see [PERFORMANCE.md](PERFORMANCE.md). Local load is not production
  traffic and does not verify availability.
- **Frontend:** CDN metrics are not connected to this SLO document.

## Alerting structure

| Severity        | Examples                                                                 | Expected response                |
| --------------- | ------------------------------------------------------------------------ | -------------------------------- |
| Critical / page | Availability fast burn, inventory consistency violation, API target down | Immediate investigation          |
| Page            | Booking p95 > 500 ms, pool waiting, deployment failure                   | Investigate within minutes       |
| Warning         | Pool utilization > 90%, event loop lag, DB query p95 > 100 ms            | Investigate during working hours |
| Ticket          | Error-budget slow burn, capacity trend                                   | Planned review                   |

The repository provides Prometheus rules only. Alertmanager, paging integrations, SNS
subscriptions, and escalation policy are not configured. Those are human decisions.

## Expected business errors

These are normal outcomes and should be labeled consistently:

| Status        | Meaning                                    | Availability impact                          |
| ------------- | ------------------------------------------ | -------------------------------------------- |
| `400`         | Validation failure                         | None                                         |
| `401` / `403` | Authentication/authorization               | None for this assignment's auth model        |
| `404`         | Unknown resource                           | None                                         |
| `409`         | Inventory conflict / idempotency conflict  | None; tracked as business failure            |
| `422`         | Unprocessable booking request              | None                                         |
| `429`         | Rate limited                               | None for availability, but a capacity signal |
| `503`         | Overload, deadline, dependency unavailable | Counts against availability                  |
| `5xx` other   | Technical failure                          | Counts against availability                  |

The exact mapping of booking outcomes to status codes is reserved for Nimesh.

## Reporting

- Dashboards: API Overview, Booking Performance, Node.js Runtime, PostgreSQL Connection
  Pool, Application Errors.
- Alert rules: `http://<prometheus>/rules`; local file
  `infra/monitoring/prometheus/alerts.yml`.
- Monthly review should include achieved availability, request volume, p95/p99, error
  budget consumed, incidents, and any correctness evidence.

No report has been produced because no production telemetry exists.

## Limitations and honesty

- No production deployment, traffic, or incident history exists.
- Dashboards have not been validated against live production data.
- Business counters are empty until the human-owned transaction records them.
- Zero recorded consistency violations does not prove zero double bookings.
- Terraform validation does not prove availability, failover, or capacity.
- Local load tests are synthetic and cannot be used to claim the 99.99% target.
- The frontend, CDN, DNS, TLS, and AWS control plane are not covered by the API SLIs.

## Human review checklist

- [ ] Accept or change the 99.99% availability definition and eligible request set.
- [ ] Accept or change the 500 ms booking p95 population and percentile method.
- [ ] Define the double-booking invariant in terms of the final schema.
- [ ] Decide whether health/metrics requests are excluded from availability.
- [ ] Approve or reject the proposed operational SLOs.
- [ ] Define maintenance windows and exclusions, if any.
- [ ] Approve the error-budget policy, freeze rules, and release gates.
- [ ] Configure Alertmanager/paging and on-call ownership.
- [ ] Validate the PromQL against production label sets.
- [ ] Confirm how expected business errors map to status codes.
- [ ] Record the first real measurement and its limitations.

## References

- [Reliability](RELIABILITY.md)
- [Performance](PERFORMANCE.md)
- [Scalability](SCALABILITY.md)
- [Monitoring README](../infra/monitoring/README.md)
- [Runbooks](runbooks/README.md)
