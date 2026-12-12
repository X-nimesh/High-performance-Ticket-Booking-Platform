# AI Handoff

> Read [AGENTS.md](AGENTS.md) first. This handoff does not override the ownership boundary.

- **Last updated:** 2026-12-12
- **Branch:** `main`
- **Current state:** persistent browser session, users API, simplified runtime
- **Booking engine:** `POST /api/bookings` returns `501` by design

## What is complete

- NestJS/Fastify API under `apps/api`.
- React/Vite console under `apps/web`.
- PostgreSQL 16 via TypeORM.
- Users, events, ticket types, and bookings entities and the initial migration.
- `POST /api/users/session` upserts a browser-session user by `sessionId`.
- Frontend saves name, email, and session ID in `localStorage`, calls the users endpoint,
  and sends the customer object with booking requests.
- Health endpoints and integration tests.
- One console line per request: method, path, status, and duration.
- Docker Compose for PostgreSQL, API, and frontend.
- Terraform scaffold for a proposed AWS deployment; never applied.
- CI workflows for PR validation, container build/scan, and manual gated deployment.

## What is intentionally missing

- Booking transaction, inventory mutation, locking, and double-booking prevention.
- Durable idempotency and replay/conflict semantics.
- Payment behaviour.
- Booking correctness/concurrency tests.
- Production capacity, migration compatibility, approval, canary, and rollback decisions.
- Real AWS resources, GitHub Actions runs, benchmarks, and SLO evidence.

The reserved marker is in `apps/api/src/modules/bookings/bookings.service.ts`:

```typescript
// #nimesh_here
// TODO: Implement the booking transaction, inventory update, idempotency handling,
// and double-booking protection in the database.
// TODO: Record metrics at the appropriate business transaction boundaries.
// #nimesh_end_here
```

## Guardrails

1. Do not implement the booking transaction without explicit permission from Nimesh.
2. Do not change the user-owned `//no-ai` entity files without permission.
3. Preserve every `#nimesh_here` / `#nimesh_end_here` marker.
4. Do not fabricate benchmarks, deployments, human reviews, or SLO attainment.
5. Do not apply Terraform or create AWS resources.
6. Keep the runtime simple unless Nimesh asks for observability or reliability work.
7. Update `PROGRESS.md`, `docs/AI_USAGE.md`, and `docs/HUMAN_IMPLEMENTATION.md` after
   substantive changes.

## Verification notes

- Unit, integration, type-check, and build checks pass except repository lint, which is
  blocked by unused imports in the user-owned `apps/api/src/database/entities/base.entity.ts`.
- A local compiled API returned `200` for `/api/health/ready` and
  `/api/users/session`, and `501` for `/api/bookings`.
- No browser E2E test has been added for the `localStorage` flow.

## Next useful steps

1. Review the schema constraints and the users session contract.
2. Add a browser E2E test for saving and restoring the local session.
3. Implement the booking transaction in the reserved service.
4. Add concurrency and idempotency tests once the transaction exists.
5. Review Terraform before planning it in a controlled account.
