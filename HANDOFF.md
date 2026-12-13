# AI Handoff

> Read [AGENTS.md](AGENTS.md) first. This handoff records the current local state and does
> not claim production readiness.

- **Last updated:** 2026-12-13
- **Branch:** `main`
- **Current state:** local booking transaction, row lock, idempotency, session booking list, Swagger, event catalogue
- **Booking engine:** implemented at Nimesh's explicit request for this exercise

## What is complete

- NestJS/Fastify API under `apps/api`.
- React/Vite console under `apps/web`.
- PostgreSQL 16 via TypeORM.
- Users, events, ticket types, and bookings entities and the initial migration.
- `POST /api/users/session` upserts a browser-session user by `sessionId`.
- Frontend saves name, email, and session ID in `localStorage`, calls the users endpoint,
  and sends the customer object with booking requests.
- `GET /api/events` returns events with nested ticket types.
- The booking form loads events and ticket types from `GET /api/events`; sold-out ticket
  types are disabled.
- `POST /api/bookings` uses a TypeORM `QueryRunner` transaction and a
  `pessimistic_write` lock on the selected ticket type.
- Booking writes support idempotency replay/conflict handling, inventory checks, and
  rollback on failure.
- `GET /api/bookings?sessionId=...` returns the session's recent bookings.
- The frontend refreshes events and the server booking list after a successful booking.
- Swagger UI at `/api/docs` and OpenAPI JSON at `/api/docs-json`.
- Health endpoints, integration tests, the concurrent last-seat test, and the concurrent
  same-idempotency-key replay test.
- Standalone local double-booking check: `pnpm test:double-booking`.
- Guarded local/demo seeder for events and ticket types (`ALLOW_DB_SEED=true pnpm seed`).
- One console line per request: method, path, status, and duration.
- Docker Compose for PostgreSQL, API, and frontend.
- Terraform scaffold for a proposed AWS deployment; never applied.
- Separate `infra/terraform/environments/free-account` sandbox: one EC2 instance, one
  public subnet, Docker bootstrap, SSM access, and an optional AWS Budget. It excludes
  ALB/NAT/ECS/RDS/CloudFront and is not guaranteed to be zero-cost.
- CI workflows for PR validation, container build/scan, and manual gated deployment.

## Main booking implementation

The main path is in `apps/api/src/modules/bookings/bookings.service.ts`:

1. Normalize the request and check the idempotency key.
2. Start a TypeORM transaction with `queryRunner.startTransaction()`.
3. Lock the selected `ticket_types` row with `pessimistic_write`.
4. Verify the ticket type belongs to the selected event.
5. Re-check the idempotency key after the lock, so a concurrent same-key request resolves
   as a replay if the winner committed while this request waited.
6. Check and decrement `available_seats`.
7. Upsert the browser-session user.
8. Insert the booking with the unique idempotency key.
9. Commit, or roll back on any failure.

`bookings.unit_price` is an integer column, so the service stores minor units (cents).
Changing that representation is a separate human-owned schema decision.

The HTTP boundary is `apps/api/src/modules/bookings/bookings.controller.ts`. The frontend
is `apps/web/src/components/BookingConsole.tsx`. The performance/concurrency notes are in
`docs/PERFORMANCE.md`.

## Entity compatibility

The event entity is canonical in `apps/api/src/modules/events/entity/events.entity.ts`.
The ticket type entity remains canonical in
`apps/api/src/modules/bookings/entities/ticketTypes.entity.ts`.

Two re-exports keep the existing `//no-ai` imports compiling:

- `apps/api/src/modules/events/entity/ticketTypes.entity.ts`
- `apps/api/src/modules/bookings/entities/events.entity.ts`

The canonical entity definitions were not changed. Nimesh approved keeping these shims.
Remove them when the entity move is completed; do not introduce duplicate entity classes for
the same table.

## Still human-owned or not claimed

- Payment behaviour.
- Production sizing, connection-pool tuning, indexes, isolation-level changes, retry
  policy, and capacity decisions.
- Migration compatibility, approval, canary, and rollback policy.
- Event visibility, filtering, and ordering policy.
- Browser E2E coverage.
- Real AWS resources, GitHub Actions runs, benchmarks, and SLO evidence.

The `#nimesh_here` markers remain in the booking service/controller and event read path for
future human review.

## Guardrails

1. Do not change user-owned `//no-ai` entity files without permission.
2. Preserve every `#nimesh_here` / `#nimesh_end_here` marker.
3. Do not fabricate benchmarks, deployments, human reviews, or SLO attainment.
4. Do not apply Terraform or create AWS resources.
5. Keep the runtime simple unless Nimesh asks for observability or reliability work.
6. Update `PROGRESS.md`, `docs/AI_USAGE.md`, and `docs/HUMAN_IMPLEMENTATION.md` after
   substantive changes.

## Verification notes

- `pnpm typecheck` passed; API and web.
- `pnpm test` passed; 4 suites, 8 tests.
- `pnpm build` passed; Nest and Vite production builds.
- `pnpm --filter @techkraft/api migration:show` passed; initial migration applied.
- `pnpm test:integration` passed; 15 tests in 1 suite.
- The concurrent last-seat test returned one `201` and one `409`, left
  `available_seats = 0`, and created one booking row.
- The concurrent same-key test returned two `201` responses with the same booking ID, one
  replay, zero remaining seats, and one booking row.
- `pnpm test:double-booking` passed: 2 requests for 1 seat returned one `201`, one `409`,
  zero remaining seats, and one booking row.
- `REQUESTS=10 TOTAL_SEATS=1 pnpm test:double-booking` passed: one `201`, nine `409`, zero
  remaining seats, and one booking row.
- The standalone script removed its temporary event, ticket type, users, and bookings.
- `POST /api/bookings` against the Docker API returned `201` and decremented inventory.
- `GET /api/bookings?sessionId=...` returned the session booking.
- `GET /api/docs` and `GET /api/docs-json` returned `200`.
- Vite and proxied `/api/events` returned `200`.
- `terraform fmt -check -recursive infra/terraform` passed; both the production and
  free-account environments passed `terraform validate`. The free-account `user-data.sh`
  passed `bash -n`; it was not executed on an instance. No plan or apply was run.
- `pnpm lint` passed; the user-owned `//no-ai`
  `apps/api/src/database/entities/base.entity.ts` cleanup landed separately. AI did not
  edit that file in this pass.
- No browser E2E test was run because no desktop browser was connected to the session.
- Terraform has not been planned or applied.

## Next useful steps

1. Review the booking transaction and decide the production schema/index/isolation policy.
2. Decide event visibility, filtering, ordering, and response fields; remove the
   compatibility shims when the entity move is complete.
3. Add browser E2E coverage for session save/restore, event selection, booking success,
   conflict, and the server booking list.
4. Run `pnpm test:double-booking` after any booking/locking change.
5. Review the free-account sandbox plan/cost and the full production Terraform before
   planning either in a controlled account.
