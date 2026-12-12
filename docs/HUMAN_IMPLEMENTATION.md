# Human Implementation Guide

## Current state

| Area                            | State                                          |
| ------------------------------- | ---------------------------------------------- |
| API transport                   | Working NestJS/Fastify app                     |
| Frontend console                | Working React console; shows real HTTP results |
| Browser session                 | `localStorage` plus `POST /api/users/session`  |
| Users table                     | Persisted by session ID                        |
| Health                          | Liveness and database-backed readiness         |
| Booking endpoint                | `POST /api/bookings` returns `501`             |
| Booking transaction/concurrency | None                                           |
| Idempotency                     | Contract field only                            |
| Payments                        | None                                           |
| Migration runner                | TypeORM configured; guarded expand-only runner |
| AWS deployment                  | Terraform scaffold only; not applied           |

## What Nimesh owns

1. Booking schema constraints, indexes, status values, and money representation.
2. Transaction boundary, isolation level, locking/conditional-write strategy, and
   deadlock handling.
3. Inventory mutation and sold-out semantics.
4. Idempotency scope, storage, expiry, conflict semantics, and retry policy.
5. Payment behaviour.
6. Correctness, concurrency, crash, and idempotency tests.
7. Migration compatibility, approval, and rollback policy.
8. Production sizing, pooling, autoscaling, and capacity.
9. AWS account/state/TLS/DNS/security decisions and deployment.

The `users` session endpoint is implemented. It is not authentication. The booking
transaction still needs to decide whether to use the persisted user ID or keep the
customer snapshot in the request.

## Schema review points

- `ticket_types.price` is `decimal(10,2)` while `bookings.unit_price` is `int`. Record the
  intended unit and make it consistent.
- `ticket_types.available_seats` has no non-negative check.
- `bookings.status` has no enum/check constraint.
- Cascade deletes on bookings, users, and ticket types need a deliberate policy.
- Decide whether `events.ends_at` is nullable and how it is validated.
- Confirm indexes for booking lookup and idempotency.

Do not rely on application checks alone for oversell prevention. The database must enforce
or detect the invariant.

## Implement the booking transaction

In `apps/api/src/modules/bookings/bookings.service.ts`, replace
`NotImplementedException` with the human-owned transaction. Preserve the marker until the
work is complete.

Decide:

- what is read and written inside the transaction;
- what locks or conditional writes are used;
- what isolation level is required;
- what happens on conflict, deadlock, serialization failure, or timeout;
- whether the idempotency record is written in the same transaction as the booking;
- how duplicate requests are detected before allocating inventory;
- what is returned for a replay versus a conflict;
- what happens if the process dies after commit but before the response.

## Add correctness tests

Required evidence:

- concurrent requests for one remaining ticket: exactly one succeeds and inventory never
  goes negative;
- idempotent replay allocates once and returns a stable outcome;
- key conflict with a different payload returns the defined conflict;
- crash/restart leaves no partial booking;
- multi-instance test against a shared PostgreSQL database;
- invariant-removal test that fails when concurrency control is removed.

A short local run with zero observed double bookings is not proof.

## Migration policy

TypeORM is the migration runner. The initial migration is applied locally. Define:

- expand/contract sequencing;
- how migrations are tested;
- what is forbidden during a rolling deployment;
- how a failed migration is handled;
- how drift is detected;
- who approves contract/destructive changes.

Commands:

```bash
pnpm --filter @techkraft/api migration:show
pnpm --filter @techkraft/api migration:create src/database/migrations/Name
pnpm --filter @techkraft/api migration:generate src/database/migrations/Name
```

`scripts/migrate.sh` fails closed unless `ALLOW_DB_MIGRATIONS=true` and
`MIGRATION_KIND=expand` are set. Do not run destructive DDL from CI by default.

## Infrastructure and deployment

- Review every Terraform module, especially security groups, IAM, secrets, TLS, NAT, RDS,
  and autoscaling.
- Configure remote state with encryption and locking.
- Set `github_repo`, certificates, domains, CIDRs, sizing, and retention.
- Create the GitHub `production` environment with required reviewers.
- Run `terraform plan` in a controlled account before any apply.
- Never claim the architecture guarantees a specific availability figure.

## Acceptance checklist

- [ ] Schema and constraints reviewed.
- [ ] Booking transaction commits atomically or not at all.
- [ ] Concurrent same-inventory test proves no oversell.
- [ ] Idempotent replay allocates once.
- [ ] Crash/restart test shows no partial booking.
- [ ] Integration/concurrency tests run in CI against PostgreSQL.
- [ ] Migration compatibility and rollback policy approved.
- [ ] Terraform reviewed and planned.
- [ ] GitHub environment and OIDC role configured.
- [ ] Documentation updated with real results.

## Marker inventory

| File                                                | Purpose                                                |
| --------------------------------------------------- | ------------------------------------------------------ |
| `apps/api/src/modules/bookings/bookings.service.ts` | Booking transaction and business metric recording      |
| `infra/terraform/environments/production/main.tf`   | Provisional pool values                                |
| `infra/terraform/modules/networking/main.tf`        | NAT topology/cost                                      |
| `infra/terraform/modules/ecs/main.tf`               | Task sizing and autoscaling thresholds                 |
| `infra/terraform/modules/rds/main.tf`               | Sizing, IOPS, backup/recovery, Multi-AZ cost           |
| `infra/terraform/modules/iam/main.tf`               | GitHub OIDC subject restriction                        |
| `scripts/migrate.sh`                                | Migration compatibility, approval, and rollback policy |

## What not to do

- Do not implement booking logic by guessing at product semantics.
- Do not add Redis, Kafka, Kubernetes, WebSockets, or microservices without explicit
  permission.
- Do not claim zero double bookings from a short local run.
- Do not apply Terraform or deploy automatically as part of finishing the scaffold.
- Do not remove or relocate reserved markers into AI-owned code.
