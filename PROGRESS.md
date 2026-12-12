# Progress Log

- **Last updated:** 2026-12-12
- **Branch:** `main`
- **Current milestone:** persistent browser session, users API, simplified runtime
- **Booking engine:** reserved for Nimesh; `POST /api/bookings` returns `501`

## Current snapshot

| Area                            | State                                                  |
| ------------------------------- | ------------------------------------------------------ |
| Monorepo and tooling            | Working                                                |
| NestJS/Fastify API              | Working transport shell                                |
| React/Vite frontend             | Working console                                        |
| Browser session                 | Name, email, and session ID in `localStorage`          |
| Users API                       | `POST /api/users/session` upserts by session ID        |
| PostgreSQL schema               | Users, events, ticket types, and bookings tables exist |
| TypeORM migrations              | Initial migration applied locally                      |
| Booking endpoint                | `501`; transaction remains human-owned                 |
| Double-booking prevention       | Not implemented or proven                              |
| Observability/reliability stack | Removed; one console request-duration line remains     |
| Terraform                       | Proposed scaffold; not planned or applied              |
| AWS deployment                  | None                                                   |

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
- Updated the frontend copy and docs to match the simplified runtime.

## Verification record

| Command                                                        | Result                                                   |
| -------------------------------------------------------------- | -------------------------------------------------------- |
| `CI=true pnpm typecheck`                                       | Passed (API and web)                                     |
| `CI=true pnpm test`                                            | Passed; 2 suites, 6 tests                                |
| `DATABASE_URL=... CI=true pnpm test:integration`               | Passed; 1 suite, 8 tests                                 |
| `CI=true pnpm build`                                           | Passed; Nest and Vite builds                             |
| `DATABASE_URL=... pnpm --filter @techkraft/api migration:show` | Passed; initial migration applied                        |
| `docker compose --profile app up -d --build`                   | Passed; PostgreSQL, API, and frontend containers healthy |
| `GET /api/health/ready` (local compiled API and container)     | `200`; database up                                       |
| `POST /api/users/session` (local compiled API and container)   | `200`; user inserted and updated by session ID           |
| `POST /api/users/session` invalid payload                      | `400`; DTO validation                                    |
| `POST /api/users/session` duplicate email, other session       | `409`; unique email conflict                             |
| `POST /api/bookings` (local compiled API and container)        | `501`; reserved boundary                                 |
| Console request line                                           | `POST /api/users/session 200 33ms` observed              |
| `terraform fmt -recursive` and `terraform validate`            | Passed after removing the observability module           |
| `CI=true pnpm lint`                                            | Blocked by unused imports in user-owned `base.entity.ts` |

The compiled API smoke run used `node dist/main.js` on port `3100`. The same checks were
then repeated against the rebuilt Docker stack on port `3000`; the frontend nginx container
also returned `200`. No browser interaction test has been run for the `localStorage` flow
because no desktop browser was connected to the session.

## Human-owned work remaining

1. Review the schema constraints, indexes, status values, and money representation.
2. Implement the booking transaction, inventory mutation, locking, and double-booking
   prevention.
3. Implement durable idempotency and replay/conflict semantics.
4. Add concurrency, replay, crash/restart, and multi-instance correctness tests.
5. Decide the migration compatibility, approval, and rollback policy.
6. Review Terraform and plan it in a controlled account before any apply.
7. Configure GitHub environments/OIDC and run the deployment workflows.
8. Add a frontend E2E test for the localStorage session flow and future booking states.

## Related records

- [README](README.md)
- [AI usage](docs/AI_USAGE.md)
- [Human implementation guide](docs/HUMAN_IMPLEMENTATION.md)
- [Deployment](docs/DEPLOYMENT.md)
