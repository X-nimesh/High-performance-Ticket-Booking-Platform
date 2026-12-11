# Performance

## Purpose

Describe how performance is measured, what is currently measurable, and what remains
unknown. This document contains **no fabricated benchmark results**. The booking endpoint
is unimplemented and returns `501`, so there is no booking throughput or latency result to
report.

## Current status

| Item                           | Status                                                                           |
| ------------------------------ | -------------------------------------------------------------------------------- |
| k6 workloads                   | Written (`load/k6/booking-load.js`, `load/k6/health-load.js`)                    |
| k6 installed globally          | No; the `grafana/k6` Docker image was used                                       |
| Booking smoke executed         | Yes, 2 iterations/s for 5 s against the scaffold; all 11 requests returned `501` |
| Health/readiness load executed | Yes, 5 iterations/s for 10 s; 51 requests, 0 failures, p95 5.77 ms               |
| Single-instance benchmark      | Not run                                                                          |
| Multi-instance benchmark       | Not run                                                                          |
| Sustained capacity test        | Not run                                                                          |
| Production benchmark           | None                                                                             |
| Booking endpoint               | `501 Not Implemented` by design                                                  |

The health result is a short local smoke test, not a capacity benchmark. The booking run
measures an unimplemented endpoint and is not booking throughput or latency evidence.

## Assignment targets

- Booking p95 latency below 500 ms.
- 99.99% availability (see [SLO.md](SLO.md)).
- Zero double-booking.

These are targets. They are not attained or verified by the scaffold.

## Workloads

### Booking workload

`load/k6/booking-load.js` uses a `constant-arrival-rate` executor:

| Variable            | Default                 | Meaning                       |
| ------------------- | ----------------------- | ----------------------------- |
| `RATE`              | 20                      | Attempted requests per second |
| `DURATION`          | 2m                      | Scenario duration             |
| `PRE_ALLOCATED_VUS` | 30                      | Pre-allocated virtual users   |
| `MAX_VUS`           | 100                     | Maximum virtual users         |
| `API_URLS`          | `http://localhost:3000` | Comma-separated API instances |
| `EVENT_ID`          | `load-event`            | Event identifier              |
| `TICKET_TYPE_ID`    | `load-ticket`           | Ticket type identifier        |

Each iteration generates a unique idempotency key. The key is never used as a metric
label. The workload classifies responses:

- `2xx` — accepted;
- `409` — inventory conflict;
- other `4xx` — business failure;
- `5xx` — unexpected error (including the current `501`).

Thresholds (`http_req_failed < 1%`, p95 < 500 ms, p99 < 1000 ms) are **diagnostic**.
They will fail while the endpoint returns `501`. They are not SLO verification.

### Readiness workload

`load/k6/health-load.js` drives `GET /api/health/ready`. It measures transport and
database round-trip behaviour, not booking logic. A fast readiness response does not mean
booking is fast or correct.

## How to run

```bash
# One API instance
pnpm load:single

# Two API instances sharing PostgreSQL
pnpm load:multi

# Booking workload with the k6 web dashboard
pnpm load:dashboard
```

`load:multi` starts `backend-secondary` on port 3001 via Docker Compose. It requires
Docker and a healthy PostgreSQL container. Results and environment records are written to
`load/results/` (ignored by git).

If k6 is not installed, the official Docker image can run the same scripts against the
Compose network:

```bash
docker run --rm --network techkraft-booking-platform_default \
  -v "$PWD/load/k6:/scripts:ro" \
  -e API_URL=http://backend:3000 -e RATE=5 -e DURATION=10s \
  grafana/k6 run /scripts/health-load.js
```

Check the actual Compose network name with `docker network ls`; it can differ if the
project directory or `COMPOSE_PROJECT_NAME` changes.

Each run records the OS, CPU, memory, Node, pnpm, Docker, Compose, k6 versions, and git
SHA (or `not-a-git-repository`). Without that record, a result is not reproducible.

## Methodology for a real evaluation

1. Freeze the application and database versions to a commit SHA.
2. Start from a clean database and seed deterministic inventory. The seed is a human-owned
   domain decision.
3. Warm up with the readiness workload for 1–2 minutes.
4. Run the booking workload at increasing arrival rates. Step the rate rather than jumping
   to the maximum.
5. For each step, record:
   - achieved arrival rate and dropped iterations;
   - HTTP p50/p90/p95/p99 and error ratio by status;
   - DB query p95, pool waiting, pool utilization;
   - CPU, memory, event loop lag, GC;
   - number of confirmed bookings and the inventory invariant.
6. Stop when p95 exceeds 500 ms, errors exceed the threshold, or the database saturates.
   The last stable step is a local saturation estimate, not a production capacity claim.
7. Repeat single-instance and multi-instance runs with the same seed and rate steps.
8. Repeat with concurrent same-ticket requests to observe conflict behaviour separately
   from throughput. Conflict-heavy and conflict-free workloads answer different questions.
9. Record the exact commands and environment in the results directory.

## What to measure

| Question                      | Signal                  | Metric                                   |
| ----------------------------- | ----------------------- | ---------------------------------------- |
| Is the API accepting work?    | HTTP status             | `http_requests_total`                    |
| How fast is the API?          | Latency histogram       | `http_request_duration_seconds`          |
| Is the process saturated?     | Event loop lag, CPU, GC | `nodejs_*`, `process_*`                  |
| Is PostgreSQL the bottleneck? | Query p95, pool waiting | `db_query_duration_seconds`, `db_pool_*` |
| Are bookings succeeding?      | Business counters       | `booking_success_total` etc.             |
| Are conflicts rising?         | Inventory conflicts     | `inventory_conflict_total`               |
| Is correctness holding?       | Reconciliation          | Database invariant query                 |

Business counters remain empty until Nimesh records them at the transaction boundary.
Empty panels are expected and are not evidence of zero failures.

## Interpreting results

- A percentile without request volume is not meaningful. Report volume and dropped
  iterations.
- `503` from admission control or the response deadline is a deliberate rejection, not a
  successful request. Count it as an error for user-facing latency/availability.
- Response time can be low while correctness is broken (for example, if the API returns
  success without committing). Performance does not validate correctness.
- The k6 `http_req_failed` metric treats some statuses differently from the SLO
  definition. Reconcile the classification explicitly.
- Docker Desktop, a shared laptop, and a local PostgreSQL container are noisy
  environments. Do not compare runs from different hardware as if they were controlled.
- Multi-instance runs share one database. Doubling API instances does not double database
  capacity.

## Known limitations

- No sustained benchmark or multi-instance comparison has been executed. Only a 10-second
  readiness smoke test and a 5-second `501` booking smoke test were run.
- No production traffic, autoscaling event, or RDS failover has been observed.
- No query plans, indexes, or schema exist yet; database performance cannot be tuned
  before the human schema is implemented.
- The current booking endpoint returns `501`; its latency says nothing about the future
  transaction.
- Pool and autoscaling defaults are provisional. Changing them without measurement is not
  an optimisation.
- No cache, queue, RDS Proxy, or read replica is implemented.

## Human-owned performance decisions

Reserved for Nimesh:

- The transaction and concurrency design that determines contention behaviour.
- The schema, indexes, and query shapes.
- Pool size, pooler choice, and database capacity.
- Task CPU/memory, desired count, and autoscaling thresholds.
- Whether any performance optimisation (cache, batching, read replicas, partitioning) is
  justified.
- The production benchmark plan, target environment, and acceptance criteria.

AI assistance must not claim a performance result or choose these policies.

## References

- [k6 workload README](../load/README.md)
- [SLO](SLO.md)
- [Scalability](SCALABILITY.md)
- [ADR 0010](decisions/0010-scaling-and-capacity.md)
- [Monitoring README](../infra/monitoring/README.md)
