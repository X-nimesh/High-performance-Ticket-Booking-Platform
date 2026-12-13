# AI Usage and Verification Record

## Purpose

This document records what AI assistance generated, what was actually verified, and what
remains human-owned. It is a factual log, not a claim of production readiness.

- **Date:** 2026-12-13
- **Assistant:** OpenCode
- **Model:** DeepSeek V4.1 Flash (`opencode-go/deepseek-v4.1-flash`)
- **Workspace:** `/Users/nimesh/Projects/techKraft-booking-platform`

## Ownership boundary

AI assistance generated the transport, session plumbing, frontend, event read endpoint,
Swagger wiring, tests, documentation, CI workflows, and Terraform scaffold.

Nimesh explicitly requested the local booking implementation for this exercise. AI
assistance therefore implemented:

- the booking transaction and inventory mutation;
- pessimistic row locking on the selected ticket type;
- double-booking prevention at the application level;
- idempotency replay/conflict handling;
- session-scoped booking history;
- the PostgreSQL integration, concurrent last-seat, and concurrent same-key tests;
- the frontend booking success state and server booking list.

This does **not** mean the production policy decisions are settled. AI assistance did not
decide or implement:

- payment behaviour;
- production sizing, connection-pool tuning, indexes, isolation-level changes, retry
  policy, or capacity;
- migration compatibility, approval, canary, or rollback policy;
- event visibility, filtering, or ordering policy;
- business metric recording;
- any AWS deployment or GitHub Actions run.

The `#nimesh_here` markers remain in the booking service/controller and event read path for
future human review. The `//no-ai` entity and migration files were not edited.

## Generated or changed in this pass

| Area               | Files                                                                                                              |
| ------------------ | ------------------------------------------------------------------------------------------------------------------ |
| Booking engine     | `apps/api/src/modules/bookings/bookings.service.ts`                                                                |
| Booking HTTP       | `apps/api/src/modules/bookings/bookings.controller.ts`                                                             |
| Booking validation | `apps/api/src/modules/bookings/dto/create-booking.dto.ts`                                                          |
| Tests              | `apps/api/test/health.integration.spec.ts`, `scripts/test-double-booking.sh`                                       |
| Frontend data      | `apps/web/src/api.ts`                                                                                              |
| Frontend console   | `apps/web/src/components/BookingConsole.tsx`, `components/ResponsePanel.tsx`, `status.ts`, `App.tsx`, `styles.css` |
| Performance notes  | `docs/PERFORMANCE.md`                                                                                              |
| Status/handoff     | `README.md`, `PROGRESS.md`, `HANDOFF.md`, this file                                                                |
| Human guide        | `docs/HUMAN_IMPLEMENTATION.md`                                                                                     |
| Architecture       | `docs/architecture/overview.md`                                                                                    |
| Decision records   | `docs/decisions/**`                                                                                                |
| Module map         | `apps/api/src/modules/README.md`                                                                                   |
| Repo instructions  | `AGENTS.md` current implementation boundary                                                                        |
| Session API        | `apps/api/src/modules/users/**`                                                                                    |
| Runtime wiring     | `apps/api/src/app.module.ts`, `main.ts`, `configure-application.ts`, `config/configuration.ts`                     |
| Database wrapper   | `apps/api/src/database/database.module.ts`, `typeorm-options.ts`, test                                             |
| Event catalogue    | `apps/api/src/modules/events/**`, compatibility re-exports under `apps/api/src/modules/**`                         |
| Swagger            | `apps/api/src/main.ts`, controller metadata, `@nestjs/swagger` and `@fastify/static`                               |
| Simplicity cleanup | removed observability/reliability modules, monitoring, runbooks, k6, and related docs                              |
| Infrastructure     | removed the Terraform observability module and its references                                                      |
| Free sandbox       | `infra/terraform/environments/free-account/**` (single EC2, Docker bootstrap, optional budget)                     |
| Docker dev reload  | `docker-compose.yml`, API/web Dockerfile development targets                                                       |
| Demo seeder        | `apps/api/src/database/seeds/seed.ts`, `scripts/seed.sh`, package scripts                                          |

`pnpm-workspace.yaml` explicitly ignores the `@scarf/scarf` build script, a telemetry
package pulled in by the Swagger toolchain.

The canonical user-owned `//no-ai` entity definitions were not edited. The split
event/ticket entity imports are kept working by two compatibility re-exports:

- `apps/api/src/modules/events/entity/ticketTypes.entity.ts` re-exports the existing
  bookings ticket-type entity.
- `apps/api/src/modules/bookings/entities/events.entity.ts` re-exports the events entity.

The second path was the deleted user-owned events entity path. Recreating it as a re-export
touches that path, so the change was explicitly reviewed with Nimesh before keeping it. The
canonical definitions remain unchanged, and the shims can be removed when the entity move
is completed.

The user-owned `base.entity.ts` unused-import cleanup landed separately, and `pnpm lint`
now passes for the API and web. AI did not edit that `//no-ai` file in this pass. The
previous unused import in `bookings.service.ts` was removed when the booking implementation
replaced the placeholder.

The demo seeder inserts local fixture events and ticket types only. It does not seed
bookings and does not represent real inventory, pricing, or availability. The seeder uses a
standalone TypeORM `DataSource` with no entities and was verified independently.

## Verification performed

Environment: macOS (darwin arm64), Node v24, pnpm v11, Docker Desktop, local PostgreSQL 16.

### 2026-12-13 booking pass

| Command / check                                      | Result                                                                 |
| ---------------------------------------------------- | ---------------------------------------------------------------------- |
| `pnpm typecheck`                                     | Passed; API and web                                                    |
| `pnpm test`                                          | Passed; 4 suites, 8 tests                                              |
| `pnpm build`                                         | Passed; Nest and Vite production builds                                |
| `pnpm --filter @techkraft/api migration:show`        | Passed; initial migration applied                                      |
| `pnpm test:integration`                              | Passed; 15 tests in 1 suite                                            |
| Concurrent last-seat integration test                | One `201`, one `409`, `available_seats = 0`, one booking row           |
| Concurrent same-key integration test                 | Two `201`, same booking ID, one replay, `available_seats = 0`, one row |
| `pnpm test:double-booking` (2 requests / 1 seat)     | One `201`, one `409`, 0 remaining, 1 booking row                       |
| `REQUESTS=10 TOTAL_SEATS=1 pnpm test:double-booking` | One `201`, nine `409`, 0 remaining, 1 booking row                      |
| Temporary script data cleanup                        | Verified 0 test events, ticket types, users, or bookings remain        |
| `terraform fmt -check -recursive infra/terraform`    | Passed                                                                 |
| `terraform validate` (production)                    | Passed; no plan or apply                                               |
| `terraform validate` (free-account)                  | Passed; no plan or apply                                               |
| `bash -n` on free-account `user-data.sh`             | Passed; not executed on an instance                                    |
| `POST /api/bookings` against Docker API              | `201`; booking created, inventory decremented, idempotency key stored  |
| `GET /api/bookings?sessionId=...` against Docker API | `200`; session booking returned with event and ticket names            |
| `GET /api/docs` and `GET /api/docs-json`             | `200`; bookings paths and `sessionId` query parameter present          |
| Vite `/` and proxied `/api/events`                   | `200`                                                                  |
| Targeted ESLint on AI-touched API and web files      | Passed                                                                 |
| `pnpm lint`                                          | Passed; API and web (user-owned `base.entity.ts` cleanup landed)       |

The manual Docker booking used for verification was deleted afterwards, and the demo ticket
inventory was restored. The integration suite and `scripts/test-double-booking.sh` create
and remove their own test events, ticket types, users, and bookings.

### Previously verified

| Command                                                  | Result                                                   |
| -------------------------------------------------------- | -------------------------------------------------------- |
| `ALLOW_DB_SEED=true pnpm seed`                           | Passed; 2 demo events and 3 ticket types inserted        |
| `pnpm seed` without `ALLOW_DB_SEED=true`                 | Refused; exit code 1                                     |
| Repeat seed and row count                                | 2 events / 3 ticket types; no duplicates                 |
| Seed rerun after setting one ticket to 199 seats         | Preserved `available_seats=199`; fixture restored to 200 |
| `terraform fmt -recursive` and `terraform validate`      | Passed after removing the observability module           |
| `POST /api/users/session` (compiled API and container)   | `200`; user inserted then updated by session ID          |
| `POST /api/users/session` invalid payload                | `400`; DTO validation                                    |
| `POST /api/users/session` duplicate email, other session | `409`; unique email conflict                             |

The local PostgreSQL database contains `typeorm_migrations`, `users`, `events`,
`ticket_types`, and `bookings`.

## Not verified

- No browser E2E test for the `localStorage` session flow, event selectors, booking success,
  conflict, or server booking list; no desktop browser was connected to the session.
- No crash/restart test, multi-instance deployment test, or invariant-removal test.
- No load, throughput, latency-percentile, or capacity test. The integration concurrency
  test and `pnpm test:double-booking` are correctness checks, not production traffic or a
  load test.
- No AWS plan, apply, drift detection, or deployment.
- No GitHub Actions workflow execution.
- No SLO or availability attainment claim.

## Honesty rules applied

- A local `200` is not production readiness.
- A successful local booking is not proof of production capacity.
- A concurrent test or local double-booking script with zero observed oversell is not a
  general proof of correctness; it is evidence for the specific scenario that was run.
- A generated Swagger document is not API correctness or authorization proof.
- Seeded events and ticket types are demo fixtures, not production data.
- Terraform validation is not deployment proof.
- The free-account sandbox avoids the most expensive managed services but is not a
  guarantee of zero AWS cost; free-tier eligibility is account/region/time dependent.
- No fabricated benchmark, dashboard, deployment, or human review is presented.
