# Scalability

## Purpose

Explain how the scaffold can scale, where it cannot, and which capacity decisions remain
with Nimesh. No scaling claim is made: no load test has been run and the booking engine is
unimplemented.

## Current shape

```text
Browser → CDN/nginx → N stateless API tasks → one PostgreSQL primary
                              ↓
                        ECS/ALB metrics
```

- The API holds no session state; authentication/session design is not implemented.
- The frontend is static and can be served from a CDN at the edge.
- All durable booking state belongs in PostgreSQL.
- API instances share the database and must therefore cooperate on correctness.
- Metrics are per process; Prometheus scrapes each target.

## Scaling dimensions

| Dimension       | Mechanism                            | Current scaffold                                                      | Main constraint                          |
| --------------- | ------------------------------------ | --------------------------------------------------------------------- | ---------------------------------------- |
| API compute     | Increase ECS task count/CPU/memory   | ECS service, min 2 / max 10, CPU+memory target tracking (provisional) | Database connections and contention      |
| HTTP edge       | ALB / CloudFront                     | Public ALB; private S3 + CloudFront for frontend                      | TLS/DNS/WAF decisions                    |
| Database reads  | Vertical scale or read replicas      | Single RDS primary                                                    | Replica routing not implemented          |
| Database writes | Vertical scale, tuning, partitioning | Single RDS primary                                                    | Booking correctness and write contention |
| Connections     | Pool sizing or a pooler              | Per-task pool, default max 10                                         | PostgreSQL/RDS connection limits         |
| Background work | Not implemented                      | None                                                                  | No broker/queue permitted                |
| Caching         | Not implemented                      | None                                                                  | Correctness and invalidation             |

## Connection math

Total application connections are approximately:

```text
total_connections ≈ api_instances × DB_POOL_MAX
                  + migration/operational connections
                  + monitoring/administrative connections
```

With the provisional defaults (`min 2`, `max 10`, `DB_POOL_MAX=10`), the application can
open 20–100 connections before operational connections. This must be checked against the
RDS instance's `max_connections`, reserved superuser connections, and any other clients.
Autoscaling to 10 tasks multiplies the pool by ten; this is a common way to turn an API
scaling event into a database outage.

The correct pool/pooler strategy is reserved for Nimesh. RDS Proxy is not provisioned.
See [ADR 0010](decisions/0010-scaling-and-capacity.md).

## Statelessness and correctness

Horizontal scaling is only safe if:

- no correctness decision depends on in-process memory;
- idempotency state is durable and shared;
- the concurrency control works across connections and instances;
- retries do not create duplicate allocations;
- a task restart cannot lose a confirmed booking;
- metrics are aggregated per instance rather than assumed global.

None of these is implemented yet. The scaffold deliberately does not add a cache or
in-memory lock, because either would create a false impression of safety.

## Backpressure

Implemented controls (provisional):

- Per-IP rate limit, 100 requests per 60 seconds by default, excluding health/metrics.
- Per-instance admission cap, 200 in-flight requests by default; excess returns `503`
  with `Retry-After`.
- Response deadline, 15 seconds by default; sends `503` if the handler has not responded.
- Pool connection timeout, 5 seconds by default.
- PostgreSQL `statement_timeout` 5 seconds and `lock_timeout` 2 seconds by default.
- Bounded body size (1 MiB) and a 20-second shutdown grace period.

These protect a process but do not create capacity. A rejected request is still a failed
user request. The response deadline is not transaction cancellation: database work may
continue after the client receives `503`, which is why idempotency matters.

## Database scaling considerations

Options that Nimesh may evaluate:

1. **Vertical RDS scaling.** Simple, but a larger failure/cost unit and still a single
   writer.
2. **Read replicas.** Help read-heavy event browsing; do not solve booking write
   contention and introduce replica-lag semantics.
3. **Connection pooling/proxy.** Reduces connection count per task, adds a managed
   dependency and a new failure mode.
4. **Partitioning or archival.** Useful for large booking history; requires a schema and
   maintenance plan.
5. **Caching.** Only for data that is not authoritative for booking decisions; see
   [ADR 0007](decisions/0007-caching-strategy.md).

No option is selected by AI assistance.

## Capacity planning process

1. Define the traffic model: read/write ratio, booking attempts per second, peak-to-average
   ratio, conflict rate, payload sizes, and retention.
2. Establish a reproducible environment and seed deterministic inventory.
3. Measure the current saturation point with k6, reporting percentile + volume + errors.
4. Attribute saturation to API CPU, event loop, database CPU, locks, I/O, or network.
5. Choose headroom for failure of one AZ/task and for burst traffic.
6. Re-measure after changing one variable at a time.
7. Record the result and its environment. Do not extrapolate linearly from a laptop to
   production.
8. Revisit after schema/index changes or a change in conflict behaviour.

The process is defined; the numbers are not. Any capacity number in this repository is
provisional scaffolding.

## AWS autoscaling (proposed)

- ECS target tracking on average CPU and memory, both default 70%.
- Minimum 2, maximum 10 tasks, cooldowns 60 seconds.
- No request-count, latency, or queue-based scaling policy.
- No scale-to-zero; the API must remain available.
- ALB health checks use `/api/health/ready`; ECS container health uses liveness.

Scaling on CPU can lag a database bottleneck and can make it worse. Scaling policy,
thresholds, cooldowns, and maximums are reserved for Nimesh and marked in Terraform.

## Multi-AZ and availability

The proposed VPC spans two AZs and RDS is Multi-AZ-capable. The default single NAT gateway
is a cost trade-off and is **not** AZ-resilient. ECS tasks can be placed across private
subnets, but the Terraform does not guarantee balanced placement or a specific availability
figure. No failover has been tested.

## Limitations

- No production traffic, autoscaling event, or failover test.
- No schema/index/query plans yet, so write-path capacity is unknown.
- No load test executed; k6 was not installed in the authoring environment.
- No read replica, pooler, cache, or queue.
- No multi-region or disaster recovery.
- The frontend CDN is provisioned as a proposal only; it has not been applied.
- The booking endpoint returns `501`; its current scalability is irrelevant to future
  booking throughput.

## Reserved decisions

- Task sizing, desired count, autoscaling metrics/thresholds/cooldowns.
- Pool size and pooler architecture; total connection budget.
- RDS class, storage, IOPS, replicas, backup/recovery targets.
- Whether to add caching, partitioning, read replicas, or a queue (subject to constraints).
- Production capacity targets and headroom policy.
- Whether the architecture can support the 99.99% target and at what cost.

## References

- [Performance](PERFORMANCE.md)
- [SLO](SLO.md)
- [ADR 0010](decisions/0010-scaling-and-capacity.md)
- `infra/terraform/modules/ecs/main.tf`
- [Runbook: connection pool exhaustion](runbooks/db-pool-exhaustion.md)
