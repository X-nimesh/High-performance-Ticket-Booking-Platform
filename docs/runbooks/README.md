# Runbooks

Operational procedures for the TechKraft booking platform. These runbooks describe
**investigation** steps and list mitigation options. They do not make production policy
decisions. Any action that changes capacity, isolation, retries, rollback policy, or data
must be approved by Nimesh.

## Required incidents

| #   | Runbook                                             | Primary signal                                          | Severity       |
| --- | --------------------------------------------------- | ------------------------------------------------------- | -------------- |
| 1   | [Failed deployment](failed-deployment.md)           | `ApiTargetDown`, unhealthy targets, stalled ECS rollout | Page           |
| 2   | [API error rate](api-error-rate.md)                 | 5xx ratio, availability fast burn                       | Page           |
| 3   | [Booking latency](booking-latency.md)               | Booking p95 > 500 ms, event loop lag                    | Page           |
| 4   | [Connection pool exhaustion](db-pool-exhaustion.md) | Pool waiting > 0, utilization > 90%                     | Page / warning |
| 5   | [High lock contention](high-lock-contention.md)     | DB query p95, lock waits, deadlocks                     | Warning / page |
| 6   | [Inventory consistency](inventory-consistency.md)   | Consistency violation counter, suspected double booking | Critical       |
| 7   | [Database unavailable](database-unavailable.md)     | Readiness 503, connection failures, RDS failover        | Page           |

## Common first steps

```bash
# Local containers and health
docker compose --profile app --profile monitoring ps
curl -sS http://localhost:3000/api/health/live
curl -sS http://localhost:3000/api/health/ready

# API logs (local)
docker compose logs -f backend

# Metrics snapshot (treat as internal)
curl -sS http://localhost:3000/api/metrics | head -100

# Prometheus rules and targets
open http://localhost:9090/rules
open http://localhost:9090/targets
```

For AWS, replace local commands with the equivalent `aws logs tail`, `aws ecs
describe-services`, and `aws elbv2 describe-target-health` calls described in each
runbook. Never paste secrets or full connection strings into an incident channel.

## Rules

- Do not claim a service is correct because a counter is absent. Business counters are
  only populated by the human-owned transaction boundary.
- Do not claim local load tests prove production availability.
- Do not run destructive SQL, contract migrations, or `terraform destroy` during an
  incident without explicit human approval.
- Preserve evidence (logs, metric queries, timestamps) before retrying or restarting.
- Record the remediation actually taken and its effect in the incident notes.

## Escalation and ownership

Nimesh owns booking correctness, capacity, rollback policy, and production changes. AI
assistance can help collect evidence and draft queries but must not approve remediation.
