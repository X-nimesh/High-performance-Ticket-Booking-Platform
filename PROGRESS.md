# Progress Log

- **Last updated:** 2026-12-13
- **Branch:** `main`
- **Current milestone:** Local booking transaction, row lock, idempotency, booking history, and frontend cleanup
- **Booking engine:** Implemented locally with a TypeORM transaction and `pessimistic_write` lock

## Current snapshot

| Area                            | State                                                              |
| ------------------------------- | ------------------------------------------------------------------ |
| Monorepo and tooling            | Working                                                            |
| NestJS/Fastify API              | Working local API                                                  |
| React/Vite frontend             | Working console focused on booking                                 |
| Browser session                 | Name, email, and session ID in `localStorage`                      |
| Users API                       | `POST /api/users/session` upserts by session ID                    |
| Event catalogue                 | `GET /api/events` returns events with nested ticket types          |
| Swagger                         | `/api/docs` and `/api/docs-json` served by `@nestjs/swagger`       |
| PostgreSQL schema               | Users, events, ticket types, and bookings tables exist             |
| TypeORM migrations              | Initial migration applied locally                                  |
| Entity compatibility            | Re-exports keep the split event/ticket entities compiling          |
| Demo seed data                  | Guarded local events/ticket types via `pnpm seed`                  |
| Booking endpoint                | `POST /api/bookings` implemented with transaction and row lock     |
| Booking history                 | `GET /api/bookings?sessionId=...` scoped to the browser session    |
| Idempotency                     | Unique key; same-payload replay returns the existing booking       |
| Double-booking prevention       | Covered by integration tests and a standalone local script         |
| Integration tests               | 15 passed, 1 suite                                                 |
| Local double-booking script     | `pnpm test:double-booking`; 2/1 and 10/1 concurrency checks pass   |
| Unit tests                      | 4 suites, 8 tests passed                                           |
| Observability/reliability stack | Removed; one console request-duration line remains                 |
| Lint                            | Passing; API and web                                               |
| Frontend E2E                    | Not run; no desktop browser was connected                          |
| Terraform                       | Production proposal + free-account sandbox; validated, not applied |
| AWS deployment                  | None                                                               |

## Completed

### 2026-12-10 — initial scaffold

- pnpm workspace with NestJS/Fastify and React/Vite.
- PostgreSQL connectivity, health endpoints, Docker Compose, and CI workflows.
- Terraform modules and documentation.

### 2026-12-11 — frontend console

- Responsive booking console with identity, booking, response, and history panels.
- Real HTTP results rendered without fabricated success.
- Accessibility basics and request/response inspection.

### 2026-12-12 — TypeORM and database schema

- Added TypeORM runtime wiring, a CLI data source, guarded migrations, and integration
  tests.
- Nimesh added the users, events, ticket types, and bookings entities and the initial
  migration.
- The initial migration is applied locally: `typeorm_migrations`, `users`, `events`,
  `ticket_types`, and `bookings` exist.

### 2026-12-12 — persistent session and simplification

- Added `POST /api/users/session` to upsert a user by browser session ID.
- Added a `UsersModule` under `apps/api/src/modules/users`.
- Changed the frontend from `sessionStorage` to `localStorage`.
- The identity form now saves locally only after the users endpoint succeeds.
- Removed Pino, Prometheus, Grafana, OpenTelemetry, rate limiting, overload protection,
  request deadlines, metrics, runbooks, monitoring configuration, and k6 workloads.
- Replaced request logging with a single console line:
  `METHOD /path STATUS DURATIONms`.
- Removed the Terraform observability module and related variables.
- Docker Compose now bind-mounts the repository for Nest watch mode and Vite HMR, with
  named volumes for container-native `node_modules`.

### 2026-12-12 — guarded demo seeder

- Added `apps/api/src/database/seeds/seed.ts` using a standalone TypeORM `DataSource` and
  parameterised SQL.
- Added `scripts/seed.sh`, `pnpm seed`, and the API-level `seed` script.
- The seeder inserts two demo events and three ticket types with fixed UUIDs. It is
  idempotent, does not seed bookings, and does not reset ticket inventory on re-runs.

### 2026-12-13 — Swagger and event catalogue

- Added `GET /api/events` to return events with nested ticket types, ordered by event start
  time and ticket price.
- Added `EventRepository`, `EventsService`, `EventsModule`, and unit tests.
- Added Swagger UI at `/api/docs` and the OpenAPI JSON at `/api/docs-json` using
  `@nestjs/swagger` 11.4.8 and `@fastify/static` 10.1.12.
- Changed the frontend to load events and ticket types from `GET /api/events`.
- Added compatibility re-exports for the split event/ticket entity layout. The canonical
  `//no-ai` entity definitions were not changed. Nimesh approved keeping these shims.

### 2026-12-13 — booking implementation and frontend cleanup

- Replaced the booking placeholder with `QueryRunner.startTransaction()` and a
  `pessimistic_write` lock on the selected ticket type.
- Added event/ticket-type matching, inventory checks, seat decrement, booking insert, and
  rollback on failure.
- Added browser-session user upsert inside the booking transaction.
- Stored `bookings.unit_price` as minor units because the existing column is an integer.
- Added idempotency replay/conflict handling using the unique `idempotency_key`.
- Added `GET /api/bookings?sessionId=...` for session-scoped booking history.
- Added integration tests for success, inventory decrement, replay, payload conflict,
  event mismatch, sold-out tickets, session-scoped reads, concurrent last-seat requests,
  and concurrent same-key replay.
- Reworked the frontend to show server-backed bookings, refresh events after a successful
  booking, and display a real success/conflict result.
- Removed the request-lifecycle, ownership, and boundary long-form sections from the
  frontend; the relevant explanation now lives in the README and documentation.
- Updated Swagger metadata for the booking endpoints.
- Added `scripts/test-double-booking.sh` and `pnpm test:double-booking` for a standalone
  local concurrency check against the running API and PostgreSQL.
- Removed the stale `501`/ownership copy from the response panel.
- Added `infra/terraform/environments/free-account`, a separate single-EC2 cost-aware
  sandbox with Docker bootstrap, SSM access, and an optional AWS Budget alert.
- The free-account sandbox intentionally excludes ALB, NAT Gateway, ECS Fargate, RDS,
  CloudFront, and S3. It is not the production architecture and is not guaranteed to be
  zero-cost.

## Verification record

### Verified on 2026-12-13

| Command                                              | Result                                                                 |
| ---------------------------------------------------- | ---------------------------------------------------------------------- |
| `pnpm typecheck`                                     | Passed; API and web                                                    |
| `pnpm test`                                          | Passed; 4 suites, 8 tests                                              |
| `pnpm build`                                         | Passed; Nest and Vite production builds                                |
| `pnpm --filter @techkraft/api migration:show`        | Passed; initial migration applied                                      |
| `pnpm test:integration`                              | Passed; 15 tests in 1 suite                                            |
| Last-seat concurrency test                           | One `201`, one `409`, `available_seats = 0`, one booking row           |
| Concurrent same-key idempotency test                 | Two `201`, same booking ID, one replay, `available_seats = 0`, one row |
| `pnpm test:double-booking` (2 requests / 1 seat)     | One `201`, one `409`, 0 remaining, 1 booking row                       |
| `REQUESTS=10 TOTAL_SEATS=1 pnpm test:double-booking` | One `201`, nine `409`, 0 remaining, 1 booking row                      |
| Temporary script data cleanup                        | Verified 0 test events, ticket types, users, or bookings remain        |
| `POST /api/bookings` against Docker API              | `201`; booking created, inventory decremented, idempotency key stored  |
| `GET /api/bookings?sessionId=...` against Docker API | `200`; session booking returned with event/ticket names                |
| `GET /api/docs` and `GET /api/docs-json`             | `200`; bookings paths and `sessionId` query parameter present          |
| Vite `/` and proxied `/api/events`                   | `200`                                                                  |
| Targeted ESLint on AI-touched API and web files      | Passed                                                                 |
| `pnpm lint`                                          | Passed; API and web (user-owned `base.entity.ts` cleanup landed)       |
| `terraform fmt -check -recursive infra/terraform`    | Passed                                                                 |
| `terraform validate` (production)                    | Passed; no plan or apply                                               |
| `terraform validate` (free-account)                  | Passed; no plan or apply                                               |
| `bash -n` on free-account `user-data.sh`             | Passed; not executed on an instance                                    |

The manual Docker booking performed during verification was removed afterwards, and the
demo ticket inventory was restored. The integration suite creates and removes its own test
event, ticket types, users, and bookings.

### Previously verified

| Command                                                  | Result                                         |
| -------------------------------------------------------- | ---------------------------------------------- |
| `ALLOW_DB_SEED=true pnpm seed`                           | Passed; 2 events and 3 ticket types inserted   |
| `pnpm seed` without `ALLOW_DB_SEED=true`                 | Refused; exit code 1                           |
| Repeat seed and row count                                | 2 events / 3 ticket types; no duplicates       |
| `terraform fmt -recursive` and `terraform validate`      | Passed after removing the observability module |
| `POST /api/users/session` (compiled API and container)   | `200`; user inserted and updated by session ID |
| `POST /api/users/session` duplicate email, other session | `409`; unique email conflict                   |

## Human-owned work remaining

1. Review the schema constraints, indexes, status values, and money representation.
2. Decide whether to move `bookings.unit_price` from integer minor units to a decimal
   column, and add the corresponding migration if wanted.
3. Decide whether to add indexes for booking lookup, session history, and event ordering.
4. Review the transaction isolation level, deadlock/retry policy, and connection-pool
   sizing for a production target.
5. Decide event visibility, filtering, and ordering; remove the compatibility shims when
   the entity move is complete.
6. Add a browser E2E test for the `localStorage` session flow, event selectors, booking
   success, conflict, and server booking list.
7. Decide the migration compatibility, approval, canary, and rollback policy.
8. Review the production Terraform and free-account sandbox, check free-tier eligibility and
   cost, and plan in a controlled account before any apply.
9. Configure GitHub environments/OIDC and run the deployment workflows.

## Related records

- [README](README.md)
- [AI usage](docs/AI_USAGE.md)
- [Human implementation guide](docs/HUMAN_IMPLEMENTATION.md)
- [Performance-critical path](docs/PERFORMANCE.md)
- [Deployment](docs/DEPLOYMENT.md)
