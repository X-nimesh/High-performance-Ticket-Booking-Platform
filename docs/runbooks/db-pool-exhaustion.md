# Runbook: Connection pool exhaustion

## Trigger

- `DatabasePoolWaitingRequests`: `max(db_pool_waiting_requests{job="api"}) > 0` for 2
  minutes.
- `DatabasePoolSaturated`: utilization above 90% for 5 minutes.
- Requests time out waiting for a database connection.

## Impact

Requests queue inside the process, latency rises, and the response deadline may fire
before the database work completes. If the handler continues after the response deadline,
database work can still commit, creating ambiguous client outcomes.

## First 10 minutes

1. Confirm the pool state across instances (metrics are per process; do not sum maximums
   as if there were one global pool):

   ```promql
   max by (instance) (db_pool_total_connections{job="api"})
   max by (instance) (db_pool_idle_connections{job="api"})
   max by (instance) (db_pool_waiting_requests{job="api"})
   max by (instance) (db_pool_utilization_ratio{job="api"})
   ```

2. Check whether query latency or lock waits are holding connections:

   ```promql
   histogram_quantile(0.95, sum by (le) (rate(db_query_duration_seconds_bucket[5m])))
   ```

3. Inspect database sessions and wait events:

   ```sql
   SELECT state, wait_event_type, wait_event, count(*)
   FROM pg_stat_activity
   GROUP BY 1, 2, 3
   ORDER BY count(*) DESC;
   ```

   ```sql
   SELECT pid, now() - query_start AS duration, state, wait_event_type, wait_event,
          left(query, 160) AS query
   FROM pg_stat_activity
   WHERE state <> 'idle'
   ORDER BY duration DESC
   LIMIT 20;
   ```

4. Verify the configured pool maximum and instance count:

   ```bash
   grep -E 'DB_POOL_MAX|MAX_CONCURRENT_REQUESTS' .env .env.example docker-compose.yml
   curl -sS http://localhost:3000/api/metrics | grep db_pool_max_connections
   ```

   Calculate `instances × DB_POOL_MAX` and compare it with the database connection limit
   and any reserved superuser/operational connections.

5. Check for a connection leak: pool total at maximum, no idle connections, and waiting
   requests that never drain after traffic stops. Do not restart repeatedly without
   capturing `pg_stat_activity` and heap evidence first.

6. Check readiness behavior. A saturated pool can make `/api/health/ready` slow or fail,
   which removes the instance from the load balancer. Decide whether that is desired
   (it is a policy question).

## Mitigation options (policy reserved for Nimesh)

- Reduce offered load or scale out only if database connections can absorb it.
- Roll back a change that introduced long-held transactions or extra queries.
- Terminate a confirmed runaway session only with approval and after capturing evidence.
- Increasing `DB_POOL_MAX` is not automatically safe; it can move the bottleneck into
  PostgreSQL. The final pool strategy is human-owned.
- Introducing RDS Proxy/external pooling is an architecture change requiring an ADR.

## Metrics and dashboards

- PostgreSQL Connection Pool dashboard: total, idle, waiting, maximum, utilization
- API Overview: active requests, 503 rate
- Booking Performance: DB query p95
- Application Errors: 503s

## Follow-up

- Record per-instance pool values, total connection math, and the database limit.
- Identify whether saturation was caused by load, lock waits, slow queries, or a leak.
- Add a regression test for connection release on error paths.
- Revisit [ADR 0010](../decisions/0010-scaling-and-capacity.md) with real evidence.

## References

- [Scalability](../SCALABILITY.md)
- [Runbook: high lock contention](high-lock-contention.md)
- [Runbook: database unavailable](database-unavailable.md)
- `apps/api/src/database/database.module.ts`
