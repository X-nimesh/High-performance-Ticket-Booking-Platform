# AI Usage and Verification Record

## Purpose

This document records what AI assistance generated, what was actually verified, and what
remains human-owned. It is a factual log, not a claim of production readiness.

- **Date:** 2026-12-12
- **Assistant:** OpenCode
- **Model:** DeepSeek V4.1 Flash Free (`opencode/deepseek-v4.1-flash-free`)
- **Workspace:** `/Users/nimesh/Projects/techKraft-booking-platform`

## Ownership boundary

AI assistance generated the transport, session plumbing, frontend, tests, documentation,
CI workflows, and Terraform scaffold. AI assistance did **not** implement:

- the booking transaction, inventory mutation, seat allocation, or double-booking
  prevention;
- payment behaviour;
- locking, retry, caching, or isolation policy inside the booking engine;
- production capacity, sizing, migration compatibility, approval, or rollback policy;
- any AWS deployment or GitHub Actions run;
- business metric recording.

The booking endpoint intentionally returns `501`. Its marker is preserved in
`apps/api/src/modules/bookings/bookings.service.ts`.

## Generated or changed in this pass

| Area               | Files                                                                                          |
| ------------------ | ---------------------------------------------------------------------------------------------- |
| Session API        | `apps/api/src/modules/users/**`                                                                |
| Runtime wiring     | `apps/api/src/app.module.ts`, `main.ts`, `configure-application.ts`, `config/configuration.ts` |
| Database wrapper   | `apps/api/src/database/database.module.ts`, `typeorm-options.ts`, test                         |
| Frontend session   | `apps/web/src/bookingSession.ts`, `api.ts`, `components/BookingConsole.tsx`, `App.tsx`         |
| Tests              | `apps/api/test/health.integration.spec.ts`                                                     |
| Simplicity cleanup | removed observability/reliability modules, monitoring, runbooks, k6, and related docs          |
| Infrastructure     | removed the Terraform observability module and its references                                  |
| Documentation      | README, progress, handoff, architecture, deployment, human guide, this file                    |

The user-owned entity files were not edited. `base.entity.ts` still contains unused
imports, so repository lint remains blocked on that file.

## Verification performed

Environment: macOS (darwin arm64), Node v24, pnpm v11, Docker Desktop, local PostgreSQL 16.

| Command                                                        | Result                                                       |
| -------------------------------------------------------------- | ------------------------------------------------------------ |
| `CI=true pnpm install --lockfile-only`                         | Passed; unused dependencies removed from the lockfile        |
| `CI=true pnpm typecheck`                                       | Passed for API and web                                       |
| `CI=true pnpm test`                                            | Passed; 2 suites, 6 tests                                    |
| `DATABASE_URL=... CI=true pnpm test:integration`               | Passed; 1 suite, 8 tests                                     |
| `CI=true pnpm build`                                           | Passed; Nest and Vite production builds                      |
| `DATABASE_URL=... pnpm --filter @techkraft/api migration:show` | Passed; initial migration applied                            |
| `docker compose --profile app up -d --build`                   | Passed; API and frontend rebuilt and started                 |
| `GET /api/health/ready` (compiled API and container)           | `200`; database up                                           |
| `POST /api/users/session` (compiled API and container)         | `200`; user inserted then updated by session ID              |
| `POST /api/users/session` invalid payload                      | `400`; DTO validation                                        |
| `POST /api/users/session` duplicate email, other session       | `409`; unique email conflict                                 |
| `POST /api/bookings` (compiled API and container)              | `501`; reserved boundary                                     |
| Console request timing                                         | `POST /api/users/session 200 33ms` observed                  |
| `terraform fmt -recursive` and `terraform validate`            | Passed after removing the observability module               |
| `CI=true pnpm lint`                                            | Failed only on unused imports in user-owned `base.entity.ts` |

The local PostgreSQL database contains `typeorm_migrations`, `users`, `events`,
`ticket_types`, and `bookings`.

## Not verified

- No automated browser E2E test for the `localStorage` session flow.
- No booking success, conflict, idempotency, or concurrency test.
- No AWS plan, apply, drift detection, or deployment.
- No GitHub Actions workflow execution.
- No benchmark or production traffic.
- No SLO or availability attainment claim.

## Honesty rules applied

- A local `200` is not production readiness.
- A `501` is not a working booking feature.
- Terraform validation is not deployment proof.
- Empty business data is not correctness evidence.
- No fabricated benchmark, dashboard, deployment, or human review is presented.
