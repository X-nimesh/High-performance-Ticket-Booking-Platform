# Human Implementation Guide

## Current state

The scaffold compiles, runs, exposes health and metrics, builds Docker images, and passes
its automated checks. The booking engine is deliberately unimplemented.

| Area                            | State                                                    |
| ------------------------------- | -------------------------------------------------------- |
| API transport                   | Working NestJS/Fastify app                               |
| Frontend console                | Working React console; calls the real API, no fake data  |
| Frontend E2E/accessibility      | None                                                     |
| Health                          | Liveness and database-backed readiness work              |
| Metrics                         | HTTP, runtime, pool, query, business counters registered |
| Booking endpoint                | `POST /api/bookings` returns `501`                       |
| Booking schema                  | None                                                     |
| Booking transaction/concurrency | None                                                     |
| Idempotency                     | Contract field only                                      |
| Business metric recording       | Interfaces only                                          |
| Payments                        | None                                                     |
| Migration runner                | Fails closed                                             |
| AWS deployment                  | Terraform validated only; not applied                    |
| Production SLO evidence         | None                                                     |

## What Nimesh owns

The following are non-negotiable human decisions and implementations:

1. Booking schema, keys, constraints, and indexes.
2. Transaction boundary, isolation level, locking/conditional-write strategy, and
   deadlock handling.
3. Inventory mutation and sold-out semantics.
4. Idempotency scope, storage, expiry, conflict semantics, and retry policy.
5. Payment behaviour (not implemented).
6. Business metric recording at transaction boundaries.
7. Correctness, concurrency, crash, and idempotency tests.
8. Migration tool, compatibility strategy, and rollback.
9. Production sizing, pool/pooler strategy, autoscaling, and capacity.
10. SLO acceptance, alert routing, approval, canary, and rollback policy.
11. AWS account/state/TLS/DNS/security decisions and deployment.

## Implementation order

### 1. Design the schema and invariants

Before writing endpoints:

- Define event, ticket type/inventory, booking, and idempotency records.
- Decide the unit of inventory (seat, ticket type quantity, reservation holder).
- Define the invariant: what must always be true after any concurrent history?
- Add database constraints that make invalid states impossible where possible.
- Decide statuses and transitions (confirmed, cancelled, expired, failed).
- Keep money/payment fields out until payments are designed.

Do not rely on application checks alone for oversell prevention. The database must be
able to enforce or detect the invariant.

### 2. Implement the transaction

In `apps/api/src/bookings/bookings.service.ts`, replace the `NotImplementedException`
with the human-owned transaction. The file currently contains:

```typescript
// #nimesh_here
// TODO: Implement the booking transaction, inventory update, idempotency handling,
// and double-booking protection in the database.
// TODO: Record metrics at the appropriate business transaction boundaries.
// #nimesh_end_here
```

Preserve those markers until the work is complete. Use the exported `DatabaseService`
pool/client to build the boundary explicitly. Decide:

- What is read and written inside the transaction?
- What locks or conditional writes are used?
- What isolation level is required?
- What happens on conflict, deadlock, serialization failure, or timeout?
- Is the idempotency record written in the same transaction as the booking?
- How is a duplicate request detected before allocating inventory?
- What is the response when the request is a replay versus a conflict?
- What happens if the process dies after commit but before the response is sent?

### 3. Implement idempotency

- Choose the key scope (per event? per client? per account?).
- Store it durably with a unique constraint.
- Define the payload fingerprint or conflict check.
- Store enough to replay the original response safely.
- Define TTL/cleanup and whether expired keys can be reused.
- Ensure concurrent same-key requests cannot both allocate.
- Never use the key as a metric label or log value.

### 4. Record business metrics

Inject `BUSINESS_METRICS` / `BusinessMetrics` and record only after the transaction
outcome is known:

- `recordBookingSuccess()`
- `recordBookingFailure(reason)` with the bounded enum
- `recordInventoryConflict()`
- `recordPaymentFailure()`
- `recordIdempotencyHit()`
- `recordTransactionRetry()`
- `recordInventoryConsistencyViolation()`

Use low-cardinality labels only. Do not add user IDs, booking IDs, raw URLs, or keys.

### 5. Add correctness tests

Required evidence (examples):

- **Concurrent same inventory:** N simultaneous requests for one remaining ticket; exactly
  one succeeds and inventory never goes negative.
- **Idempotent replay:** the same key twice returns the same outcome and allocates once.
- **Key conflict:** same key + different payload produces the defined conflict.
- **Crash/restart:** kill the process during the transaction; no partial booking is
  visible; a retry behaves correctly.
- **Multi-instance:** run the concurrency test across two API instances sharing PostgreSQL.
- **Conflict metrics:** inventory conflicts increment the expected counter.
- **Invariant removal test:** demonstrate the test fails if the concurrency control is
  removed.

A run with zero observed double bookings is not proof. The test must make the failure mode
reachable and assert the invariant.

### 6. Choose and implement the migration runner

`scripts/migrate.sh` intentionally fails closed. Add the chosen runner at the marked
location and define:

- expand/contract sequencing;
- how migrations are tested;
- what is forbidden during a rolling deployment;
- how a failed migration is handled;
- how drift is detected;
- who approves contract/destructive changes.

Do not run destructive DDL from CI by default.

### 7. Decide reliability and capacity policy

Review and replace provisional values:

- request deadline and cancellation semantics;
- admission cap and rate limit;
- pool max and total connection budget;
- statement/lock timeouts;
- retry, backoff, and failure-isolation policy;
- ECS task sizing, autoscaling metrics/thresholds/cooldowns;
- RDS class, storage, replicas, backup/PITR, recovery targets;
- SLO acceptance and error-budget policy.

`apps/api/src/reliability/policies.ts` defines the interfaces; nothing applies them to
booking today. Do not add retries inside the transaction without deciding their safety.

### 8. Review infrastructure and deployment

- Review every Terraform module, especially security groups, IAM, secrets, TLS, NAT, RDS,
  and autoscaling.
- Configure remote state with encryption and locking.
- Set `github_repo`, certificates, domains, CIDRs, sizing, and retention.
- Create the GitHub `production` environment with required reviewers.
- Configure repository variables listed in [DEPLOYMENT.md](DEPLOYMENT.md).
- Decide migration/approval/rollback policy.
- Run `terraform plan` in a controlled account before any apply.
- Never claim the architecture guarantees 99.99% availability.

### 9. Re-verify and update documentation

Run the commands in [AI_USAGE.md](AI_USAGE.md) and update that file, this guide, and
[PROGRESS.md](../PROGRESS.md) with actual results. Add real benchmark numbers only if you
ran them, with environment and limitations. Extend the frontend with a real success and
conflict state only after the booking contract exists, then add E2E and accessibility
coverage.

## Acceptance checklist

- [ ] Schema and constraints exist and are reviewed.
- [ ] Booking transaction commits atomically or not at all.
- [ ] Concurrent same-inventory test proves no oversell.
- [ ] Idempotent replay allocates once and returns a stable outcome.
- [ ] Crash/restart test shows no partial booking.
- [ ] Business metrics recorded at the transaction boundary with bounded labels.
- [ ] Integration/concurrency tests run in CI against PostgreSQL.
- [ ] Migration runner and expand/contract process implemented.
- [ ] Reliability values and retry policy decided.
- [ ] Capacity/pool/autoscaling values measured or explicitly provisional.
- [ ] SLOs accepted; alert routing/paging configured.
- [ ] Terraform reviewed and planned; state/TLS/DNS/secrets resolved.
- [ ] GitHub environment and OIDC role configured; workflows executed.
- [ ] Documentation updated with real results and remaining risks.

## Marker inventory

AI assistance must preserve these markers. Remove or update them only as part of the
human implementation.

| File                                              | Marker purpose                                                                 |
| ------------------------------------------------- | ------------------------------------------------------------------------------ |
| `apps/api/src/bookings/bookings.service.ts`       | Booking transaction, idempotency, double-booking prevention, business metrics  |
| `infra/terraform/environments/production/main.tf` | Provisional runtime/pool/timeout/rate-limit values                             |
| `infra/terraform/modules/networking/main.tf`      | NAT topology/cost; VPC endpoint/egress decision                                |
| `infra/terraform/modules/ecs/main.tf`             | Task sizing/platform/rollout percentages; autoscaling thresholds and cooldowns |
| `infra/terraform/modules/rds/main.tf`             | Sizing, IOPS, backup/recovery, maintenance, Multi-AZ cost                      |
| `infra/terraform/modules/iam/main.tf`             | GitHub OIDC subject restriction                                                |
| `infra/terraform/modules/observability/main.tf`   | Alarm thresholds, routing, paging, duplication with Prometheus                 |
| `scripts/migrate.sh`                              | Migration tool and compatibility strategy                                      |

## What not to do

- Do not implement booking logic by guessing at product semantics.
- Do not add Redis, Kafka, Kubernetes, WebSockets, or microservices without changing the
  constraints and recording the decision.
- Do not add a cache to make an unmeasured latency problem disappear.
- Do not claim zero double bookings from a counter or a short local run.
- Do not apply Terraform or deploy automatically as part of "finishing the scaffold".
- Do not remove or relocate reserved markers into AI-owned code.

## References

- [ADR index](decisions/README.md)
- [SLO](SLO.md)
- [Reliability](RELIABILITY.md)
- [Deployment](DEPLOYMENT.md)
- [Runbooks](runbooks/README.md)
- [AI usage and verification](AI_USAGE.md)
