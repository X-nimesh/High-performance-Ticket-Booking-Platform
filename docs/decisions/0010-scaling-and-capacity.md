# ADR 0010: Scaling, capacity, and connection pooling

- **Status:** Proposed
- **Date:** 2026-12-10
- **Owners:** Nimesh (decision), AI assistance (scaffold notes)
- **Supersedes:** none

## Context

The API is stateless apart from PostgreSQL, so horizontal scaling is possible in
principle. Every API task opens its own pool, however, and a rising task count multiplies
database connections. Booking contention can also make latency worse as concurrency
increases. The assignment requires a scalability story, but production sizing,
autoscaling thresholds, pool limits, and performance optimisations are human-owned.

## Requirements

- Horizontal API scaling without sticky sessions.
- A bounded total connection count that respects PostgreSQL and RDS limits.
- Backpressure instead of unbounded queueing.
- Evidence-based capacity decisions; no fabricated throughput numbers.
- The booking correctness mechanism must remain valid across all instances.
- Autoscaling must not amplify database overload.
- Capacity for the assignment targets: p95 booking latency under 500 ms and 99.99%
  availability, with the caveat that these are targets, not verified results.

## Alternatives considered

1. **Per-task application pool with fixed maximum.** Simple, but total connections grow
   linearly with task count.
2. **Small per-task pool plus more tasks.** Improves isolation but increases connection
   churn and total connections.
3. **RDS Proxy or an external pooler.** Centralizes connections, but adds cost and a
   managed dependency; not provisioned by the scaffold.
4. **Vertical scaling only.** Simple, but creates a single large failure/cost unit.
5. **Queue-based write smoothing.** Not permitted without changing the broker/microservice
   constraint, and it changes client semantics.

## Position of the AI-generated scaffold

- API instances are stateless; the frontend is static.
- The TypeORM/pg pool maximum defaults to 10 per instance and is configurable
  (`DB_POOL_MAX`); total capacity is `instances × DB_POOL_MAX` plus operational
  connections.
- Per-instance admission control defaults to 200 in-flight requests and returns `503`
  with `Retry-After`; the request deadline defaults to 15 seconds.
- Pool waiting, utilization, query latency, event loop lag, CPU, and memory are exposed.
- ECS autoscaling targets CPU and memory at provisional thresholds (default 70%, min 2,
  max 10). These are explicitly scaffolding defaults.
- No performance optimisation, cache, queue, or capacity claim has been made.
- RDS Proxy is not provisioned.

## Decision (reserved for Nimesh)

**Reserved.** Nimesh must decide task sizing/count, autoscaling metrics and thresholds,
pool size and pooling architecture, RDS capacity, and whether the API needs any
performance optimisation.

## Rationale (reserved for Nimesh)

**Reserved.** Record measured saturation points, connection math, cost, and the
relationship between concurrency and booking conflicts. Local k6 results cannot be
presented as production capacity.

## Consequences

- Scaling out can exhaust database connections if pool sizes are not coordinated.
- Scaling out can increase contention and latency for the same inventory unless the
  booking mechanism is designed for it.
- Admission control protects the process but rejects work; client retry/backoff semantics
  must be defined.
- The current provisional values must not be treated as production policy.

## References

- [Performance](../PERFORMANCE.md), [Scalability](../SCALABILITY.md)
- `apps/api/src/config/configuration.ts`
- `infra/terraform/modules/ecs/main.tf`
- [ADR 0005](0005-booking-transaction-and-concurrency.md)
