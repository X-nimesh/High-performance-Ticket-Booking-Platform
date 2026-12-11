# Runbook: Booking latency

## Trigger

- `BookingLatencyP95High`: `POST /api/bookings` p95 above 500 ms for 10 minutes.
- `EventLoopLagHigh`: p99 event loop lag above the provisional 50 ms threshold.
- User reports of slow or timing-out bookings.

## Important distinction

Until Nimesh implements the booking transaction, `POST /api/bookings` returns `501`
immediately. A `501` response time is **not** booking latency. Do not present scaffold
measurements as booking performance.

## Impact

Slow bookings increase client retries, pool occupancy, and the chance of conflicting
writes. If the response deadline fires after a commit, the client may not know the booking
succeeded.

## First 10 minutes

1. Confirm the request volume is sufficient for a meaningful percentile. A p95 from a
   handful of requests is noise.

2. Break down latency by route and status:

   ```promql
   histogram_quantile(
     0.95,
     sum by (le, route) (rate(http_request_duration_seconds_bucket[5m]))
   )
   ```

   ```promql
   histogram_quantile(
     0.95,
     sum by (le) (rate(db_query_duration_seconds_bucket[5m]))
   )
   ```

3. Compare database time with total request time. If DB time is flat but HTTP p95 rises,
   suspect event-loop saturation, GC, logging, or connection acquisition.

4. Check runtime and pool signals:

   ```promql
   max(nodejs_eventloop_lag_p99_seconds{job="api"})
   max(db_pool_waiting_requests{job="api"})
   max(db_pool_utilization_ratio{job="api"})
   rate(nodejs_gc_duration_seconds_sum{job="api"}[5m])
   ```

5. Inspect slow request logs and any deadline/admission responses:

   ```bash
   docker compose logs --since 30m backend | grep -E 'deadline|concurrency|duration'
   ```

6. Check for lock waits and long-running statements at the database:

   ```sql
   SELECT pid, now() - query_start AS duration, wait_event_type, wait_event, state,
          left(query, 200) AS query
   FROM pg_stat_activity
   WHERE state <> 'idle'
   ORDER BY duration DESC
   LIMIT 20;
   ```

   ```sql
   SELECT blocked.pid AS blocked_pid, blocking.pid AS blocking_pid,
          left(blocked.query, 120) AS blocked_query,
          left(blocking.query, 120) AS blocking_query
   FROM pg_stat_activity blocked
   JOIN pg_stat_activity blocking
     ON blocking.pid = ANY(pg_blocking_pids(blocked.pid))
   WHERE cardinality(pg_blocking_pids(blocked.pid)) > 0;
   ```

7. Check whether a recent deploy changed query shape, pool size, timeouts, or indexing.

## Mitigation options (policy reserved for Nimesh)

- Roll back a change that correlates with the regression.
- Reduce load or shed work through approved admission limits.
- Address a confirmed lock or query-plan problem only with an approved database change.
- Do not raise timeouts or pool sizes as a first response; they can hide saturation and
  worsen database pressure.
- Do not add caching without an ADR update and a correctness analysis.

## Metrics and dashboards

- Booking Performance: p95/p99, DB query p95, business counters
- API Overview: route latency and active requests
- PostgreSQL Pool: waiting, utilization, query rate
- Node.js Runtime: event loop lag, CPU, heap, GC

## Follow-up

- Record the p95/p99, request volume, pool state, and database plan evidence.
- Attribute time to application, database, or network.
- If the 500 ms target is unrealistic for the chosen design, escalate to Nimesh; do not
  silently redefine the SLO.

## References

- [Performance](../PERFORMANCE.md)
- [SLO](../SLO.md)
- [Runbook: connection pool exhaustion](db-pool-exhaustion.md)
- [Runbook: high lock contention](high-lock-contention.md)
