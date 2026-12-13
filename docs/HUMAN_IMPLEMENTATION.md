# Human Implementation Guide

## Current state

| Area                            | State                                                                                    |
| ------------------------------- | ---------------------------------------------------------------------------------------- |
| API transport                   | Working NestJS/Fastify app                                                               |
| Frontend console                | Working React console; shows real HTTP results and server-backed bookings                |
| Browser session                 | `localStorage` plus `POST /api/users/session`                                            |
| Users table                     | Persisted by session ID                                                                  |
| Event catalogue                 | `GET /api/events` returns events with nested ticket types                                |
| Swagger                         | `/api/docs` and `/api/docs-json` generated from controllers                              |
| Frontend event picker           | Event/ticket selectors load from `GET /api/events`; sold-out options are disabled        |
| Health                          | Liveness and database-backed readiness                                                   |
| Booking endpoint                | `POST /api/bookings` implemented with a TypeORM transaction and row lock                 |
| Booking history                 | `GET /api/bookings?sessionId=...` scoped to the browser session                          |
| Booking transaction/concurrency | `pessimistic_write` lock on the selected ticket type; rollback on failure                |
| Idempotency                     | Unique key; same-payload replay returns the existing booking; different payload -> `409` |
| Payments                        | None                                                                                     |
| Migration runner                | TypeORM configured; guarded expand-only runner                                           |
| Entity layout                   | Event entity in `modules/events`; ticket type in `modules/bookings`; compatibility shims |
| Demo seed data                  | Guarded local events/ticket types via `pnpm seed`                                        |
| AWS deployment                  | Terraform scaffold only; not applied                                                     |

The booking implementation exists because Nimesh explicitly requested it for this exercise.
The reserved markers remain for review, and the production policy decisions below are still
open.

## What Nimesh still owns

1. Booking schema constraints, indexes, status values, and money representation.
2. Production isolation level, locking/conditional-write strategy, deadlock handling, and
   retry policy.
3. Production inventory semantics and database-level invariant enforcement.
4. Idempotency expiry, cleanup, replay/conflict policy at production scale, and interaction
   with retries.
5. Payment behaviour.
6. Crash/restart, multi-instance, and invariant-removal tests.
7. Migration compatibility, approval, canary, and rollback policy.
8. Event visibility, filtering, ordering, and response-exposure policy.
9. Production sizing, pooling, autoscaling, capacity, indexes, and cost.
10. AWS account/state/TLS/DNS/security decisions and deployment.

The `users` session endpoint is implemented. It is not authentication.

## Current booking implementation

`apps/api/src/modules/bookings/bookings.service.ts`:

1. Normalizes the request and validates the positive quantity.
2. Checks the unique idempotency key outside the transaction for a replay.
3. Opens a TypeORM `QueryRunner` and calls `startTransaction()`.
4. Locks the selected `ticket_types` row with `pessimistic_write`.
5. Verifies the ticket type belongs to the selected event.
6. Checks `available_seats >= quantity`.
7. Upserts the browser-session user.
8. Decrements `available_seats` and inserts the booking.
9. Commits, or rolls back on any failure.

`bookings.unit_price` is an integer column, so the service stores minor units (cents).
Changing that representation is a separate schema decision.

The HTTP boundary is `bookings.controller.ts`. `GET /api/bookings` requires a `sessionId`
and returns up to 20 bookings for that session. The session ID is not authentication.

## Event catalogue

`GET /api/events` reads the existing events and ticket types. It returns events ordered by
start time with each event's ticket types ordered by price. It is a simple read model; it
does not reserve inventory or perform a booking transaction.

The frontend uses this endpoint for its event and ticket-type selectors. The first event
with available inventory is selected automatically, and ticket types with zero available
seats are disabled. The response is not a guarantee that inventory will still be available
when a booking is attempted.

Decide whether the endpoint should filter past events, hide unpublished events, limit the
response, round or format prices, expose `totalSeats`, or return a narrower ticket-type
shape. Preserve the markers in `events.repo.ts` and `events.service.ts` until that work is
complete.

## Schema review points

- `ticket_types.price` is `decimal(10,2)` while `bookings.unit_price` is `int`. The current
  service stores minor units. Decide whether to keep that convention or migrate the column.
- `ticket_types.available_seats` has no non-negative check. The service checks before
  decrementing, but a database constraint would provide defence in depth.
- `bookings.status` has no enum/check constraint.
- Cascade deletes on bookings, users, and ticket types need a deliberate policy.
- Decide whether `events.ends_at` is nullable and how it is validated.
- Confirm indexes for booking history, ticket-type event lookup, and event ordering.
- Decide whether the row lock is sufficient for the production isolation and retry policy.

Do not rely on application checks alone for a production oversell guarantee. The database
should enforce or detect the invariant.

## Required further evidence

The current integration tests cover:

- a successful booking and inventory decrement;
- idempotent replay with the same payload;
- idempotency-key conflict with a different payload;
- event/ticket-type mismatch;
- a sold-out ticket type;
- a session-scoped booking list;
- two concurrent requests for the last seat: one `201`, one `409`, zero remaining seats,
  and one booking row;
- two concurrent requests with the same idempotency key: both `201`, same booking ID, one
  replay, zero remaining seats, and one booking row.

The standalone local check exercises the running API and Docker Compose PostgreSQL:

```bash
pnpm test:double-booking
REQUESTS=10 TOTAL_SEATS=1 pnpm test:double-booking
```

It creates a temporary event and ticket type, fires concurrent requests, asserts the
success/conflict counts and final inventory, and removes its rows on exit. It is a
correctness check, not a load test. `REQUESTS` is capped at 20; `KEEP_TEST_DATA=true` keeps
the temporary rows for inspection.

Still needed for a production claim:

- crash/restart test showing no partial booking;
- multi-instance test against a shared PostgreSQL database;
- invariant-removal test that fails when concurrency control is removed;
- load/throughput/latency evidence appropriate to the target;
- database constraint tests for negative inventory and status;
- browser E2E test.

A local run with zero observed double bookings is not general proof.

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

## Seed data

`pnpm seed` runs a small TypeORM `DataSource` script because TypeORM has no built-in
seeder command. It requires `ALLOW_DB_SEED=true` and `DATABASE_URL`.

```bash
set -a; source .env; set +a
ALLOW_DB_SEED=true pnpm seed
```

The seeder inserts two local demo events and three ticket types with fixed UUIDs. It does
not insert bookings. Re-running it does not duplicate rows and does not reset
`available_seats`. The seed values are local fixtures, not real inventory or pricing data.
The frontend reads these rows through `GET /api/events`; an empty database produces an
empty event picker. Do not run the seeder against production. Update or remove the fixture
definitions if the schema or demo scenario changes.

## Entity compatibility shims

The event entity is canonical in `apps/api/src/modules/events/entity/events.entity.ts`.
The ticket type entity remains canonical in
`apps/api/src/modules/bookings/entities/ticketTypes.entity.ts`.

Two re-exports keep existing imports working:

- `apps/api/src/modules/events/entity/ticketTypes.entity.ts` re-exports the bookings
  ticket-type entity.
- `apps/api/src/modules/bookings/entities/events.entity.ts` re-exports the events entity.

The canonical `//no-ai` definitions were not changed. Nimesh approved keeping these shims
so type-checking and TypeORM CLI commands work. Do not create duplicate entity classes with
the same table mapping. Remove the shims when the entity move is completed.

## Infrastructure and deployment

- Review every Terraform module, especially security groups, IAM, secrets, TLS, NAT, RDS,
  and autoscaling.
- Configure remote state with encryption and locking.
- Set `github_repo`, certificates, domains, CIDRs, sizing, and retention.
- Create the GitHub `production` environment with required reviewers.
- Run `terraform plan` in a controlled account before any apply.
- Never claim the architecture guarantees a specific availability figure.
- `infra/terraform/environments/free-account` is a separate single-EC2 sandbox, not the
  production architecture. It avoids ALB/NAT/ECS/RDS/CloudFront but is not guaranteed to
  be zero-cost. Review the budget alert and free-tier status before applying.

## Acceptance checklist

- [x] Booking transaction commits atomically or not at all.
- [x] Concurrent same-inventory test proves no oversell in the tested scenario.
- [x] Idempotent replay allocates once.
- [x] Same-key/different-payload conflict returns `409`.
- [x] Session-scoped booking history is available.
- [x] Integration/concurrency tests run locally against PostgreSQL.
- [x] Standalone `pnpm test:double-booking` check passes for 2/1 and 10/1 requests.
- [ ] Schema and constraints reviewed.
- [ ] Money representation and status values approved.
- [ ] Event catalogue visibility, filtering, ordering, and response fields reviewed.
- [ ] Compatibility shims reviewed or removed.
- [ ] Crash/restart test shows no partial booking.
- [ ] Multi-instance test against shared PostgreSQL.
- [ ] Browser E2E test covers the `localStorage` flow.
- [ ] Migration compatibility and rollback policy approved.
- [ ] Terraform reviewed and planned.
- [ ] GitHub environment and OIDC role configured.
- [ ] Documentation updated with real results.

## Marker inventory

| File                                                   | Purpose                                                |
| ------------------------------------------------------ | ------------------------------------------------------ |
| `apps/api/src/modules/bookings/bookings.service.ts`    | Booking transaction and business metric recording      |
| `apps/api/src/modules/bookings/bookings.controller.ts` | Session booking list boundary                          |
| `apps/api/src/modules/events/events.repo.ts`           | Event visibility, filtering, and ordering policy       |
| `apps/api/src/modules/events/events.service.ts`        | Event read-model policy                                |
| `infra/terraform/environments/production/main.tf`      | Provisional pool values                                |
| `infra/terraform/modules/networking/main.tf`           | NAT topology/cost                                      |
| `infra/terraform/modules/ecs/main.tf`                  | Task sizing and autoscaling thresholds                 |
| `infra/terraform/modules/rds/main.tf`                  | Sizing, IOPS, backup/recovery, Multi-AZ cost           |
| `infra/terraform/modules/iam/main.tf`                  | GitHub OIDC subject restriction                        |
| `scripts/migrate.sh`                                   | Migration compatibility, approval, and rollback policy |

## What not to do

- Do not change the money representation or schema without a deliberate migration decision.
- Do not treat seeded events or ticket types as real inventory, availability, or pricing.
- Do not add Redis, Kafka, Kubernetes, WebSockets, or microservices without explicit
  permission.
- Do not claim zero double bookings from a short local run.
- Do not apply Terraform or deploy automatically as part of finishing the scaffold.
- Do not remove or relocate reserved markers into AI-owned code.
