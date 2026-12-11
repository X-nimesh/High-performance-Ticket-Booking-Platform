# Runbook: High lock contention

## Trigger

- `DatabaseQueryLatencyP95High`: query p95 above the provisional 100 ms threshold.
- Booking latency rises while query volume is stable.
- `lock_timeout` errors, deadlocks, or blocked sessions appear in logs.

## Impact

Lock waits hold pool connections, raise p95 latency, and can push requests past the
response deadline. Retries during contention can amplify load. This is especially risky
around inventory rows, where a naive retry can duplicate work.

## First 10 minutes

1. Quantify the query latency and error pattern:

   ```promql
   histogram_quantile(0.95, sum by (le, operation) (rate(db_query_duration_seconds_bucket[5m])))
   ```

   ```promql
   sum(rate(http_requests_total{status_code=~"5.."}[5m]))
   ```

2. Inspect blocked and blocking sessions:

   ```sql
   SELECT blocked.pid AS blocked_pid,
          blocking.pid AS blocking_pid,
          blocked.wait_event_type,
          blocked.wait_event,
          now() - blocked.query_start AS blocked_duration,
          left(blocked.query, 160) AS blocked_query,
          left(blocking.query, 160) AS blocking_query
   FROM pg_stat_activity blocked
   JOIN pg_stat_activity blocking
     ON blocking.pid = ANY(pg_blocking_pids(blocked.pid))
   WHERE cardinality(pg_blocking_pids(blocked.pid)) > 0
   ORDER BY blocked_duration DESC;
   ```

3. Inspect lock waits and long transactions:

   ```sql
   SELECT pid, now() - xact_start AS xact_age, state, wait_event_type, wait_event,
          left(query, 160) AS query
   FROM pg_stat_activity
   WHERE xact_start IS NOT NULL
   ORDER BY xact_age DESC
   LIMIT 20;
   ```

4. Check the application logs for lock and statement timeouts:

   ```bash
   docker compose logs --since 30m backend | grep -Ei 'lock timeout|deadlock|statement timeout|40P01|55P03'
   ```

5. Confirm the configured timeouts (provisional values):

   ```bash
   grep -E 'DB_STATEMENT_TIMEOUT_MS|DB_LOCK_TIMEOUT_MS' .env .env.example
   ```

6. Correlate with a deploy, schema change, index change, or a specific event/ticket causing
   a hot row.

7. Determine whether the blocked transaction is doing external I/O while holding locks.
   A transaction that waits on a non-database dependency while holding inventory locks is
   a design problem, not just a database tuning problem.

## Mitigation options (policy reserved for Nimesh)

- Roll back the change that altered the transaction or index.
- Shed load through approved admission control while the blocking transaction drains.
- Terminate a confirmed blocker only with approval and after capturing evidence.
- Do not add retries, change isolation levels, or reorder locking without the booking
  owner's decision; these can change correctness.
- Do not drop indexes or run DDL on a hot table during an incident without a reviewed
  plan.

## Metrics and dashboards

- PostgreSQL Pool: query p95, waiting, utilization
- Booking Performance: booking p95/p99, DB query p95
- Node.js Runtime: event loop lag and CPU (secondary effects)
- Application Errors: timeout and 5xx rates

## Follow-up

- Capture the blocking query, lock mode, transaction age, and affected relation.
- Document whether the contention is expected for the chosen concurrency strategy.
- Add a concurrent test that reproduces the conflict pattern.
- Update [ADR 0005](../decisions/0005-booking-transaction-and-concurrency.md) only through
  a human decision.

## References

- [ADR 0005](../decisions/0005-booking-transaction-and-concurrency.md)
- [Runbook: connection pool exhaustion](db-pool-exhaustion.md)
- [Runbook: booking latency](booking-latency.md)
