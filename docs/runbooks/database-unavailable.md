# Runbook: Database unavailable

## Trigger

- `/api/health/ready` returns `503` with `checks.database = down`.
- API logs show connection refused, authentication failure, DNS failure, or timeouts.
- `ApiTargetDown` because readiness keeps failing.
- RDS failover, maintenance, or storage/connection-limit event.

## Impact

The API cannot confirm bookings. Liveness may still return `200`, so the load balancer
and ECS readiness checks are the important signals. If the database is unavailable after a
commit, clients may retry; idempotency determines whether that is safe.

## First 10 minutes

1. Distinguish application failure from database failure:

   ```bash
   curl -sS -i http://localhost:3000/api/health/live
   curl -sS -i http://localhost:3000/api/health/ready
   curl -sS http://localhost:3000/api/metrics | grep -E 'db_pool|http_requests_total'
   ```

2. Check connectivity from the application environment (do not print the password):

   ```bash
   # Local
   docker compose --profile app ps postgres
   docker compose --profile app exec postgres pg_isready -U booking -d booking

   # AWS (example; task/instance identifiers vary)
   aws rds describe-db-instances --db-instance-identifier techkraft-booking-postgres \
     --query 'DBInstances[0].{status:DBInstanceStatus,multiAZ:MultiAZ,endpoint:Endpoint.Address}'
   aws ecs describe-services --cluster <cluster> --services <service> \
     --query 'services[0].{running:runningCount,events:events[0:5]}'
   ```

3. Check security groups and routing. The RDS security group should allow `5432` only
   from the ECS task security group. Confirm the task is in a private subnet with a NAT
   route if it needs AWS APIs.

4. Check the database logs and events:

   ```bash
   aws logs tail /aws/rds/instance/techkraft-booking-postgres/postgresql --since 30m
   aws rds describe-events --source-identifier techkraft-booking-postgres --duration 60
   ```

5. Check for connection-limit exhaustion versus a network/credential failure. A sudden
   "too many connections" after scaling is different from a failover.

6. Check whether a secret rotation, password change, or parameter-group change occurred.

## Mitigation options (policy reserved for Nimesh)

- Wait for an RDS Multi-AZ failover to complete and verify the endpoint.
- Roll back an application change that caused connection storms or bad credentials.
- Restore connectivity only with approved security-group/network changes.
- Fail over or restore from backup only with an explicit recovery decision.
- Do not increase connection limits, change timeouts, or restart the database repeatedly
  without understanding the cause.

## Metrics and dashboards

- API readiness endpoint and target health
- PostgreSQL Pool: total/idle/waiting (may drop to zero or spike)
- Application Errors: 503 rate
- RDS CloudWatch: CPU, connections, storage, failover events

## Follow-up

- Record the outage window and whether any booking outcome was ambiguous.
- Verify recovery with a read and a controlled booking test that Nimesh approves.
- Check that retries/idempotency behaved correctly during the outage.
- Update the recovery objectives only through a human decision.

## References

- [Reliability](../RELIABILITY.md)
- [ADR 0004](../decisions/0004-postgresql-system-of-record.md)
- [Runbook: connection pool exhaustion](db-pool-exhaustion.md)
- `apps/api/src/modules/health/health.controller.ts`
