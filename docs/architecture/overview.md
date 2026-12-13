# Architecture Overview

## Logical components

```mermaid
flowchart LR
  Browser[React frontend] -->|HTTPS| Edge[CloudFront / nginx]
  Edge --> API[API instances]
  API -->|SQL| PG[(PostgreSQL)]
  GHA[GitHub Actions] -->|OIDC| AWS[AWS account]
  AWS --> ECR[ECR]
  AWS --> ECS[ECS Fargate]
  AWS --> RDS[(RDS PostgreSQL)]
  AWS --> CF[CloudFront + S3]
```

## Runtime boundaries

- **AI-generated with Nimesh's explicit request:** HTTP transport, DTO validation,
  browser-session endpoint, event read endpoint, readiness and liveness, database
  connection wrapper, Swagger documentation, React console, Docker/Compose, Terraform, CI
  workflows, and the local booking transaction.
- **Still human-owned (Nimesh):** production booking schema/index/isolation/retry policy,
  payment behaviour, migration compatibility, approval/canary/rollback policy, event
  visibility/filtering policy, production capacity, and AWS deployment decisions.

`POST /api/bookings` opens a TypeORM transaction, locks the selected ticket type row with
`pessimistic_write`, checks inventory, decrements seats, inserts the booking, and commits.
`GET /api/bookings?sessionId=...` returns the session's recent bookings. The UI shows the
actual server response and does not fake success.

The `#nimesh_here` markers remain in the booking service/controller and event read path for
future human review. The canonical `//no-ai` entity and migration files were not edited.

## API source layout

```text
apps/api/src/
├── modules/
│   ├── bookings/       Booking transaction, row lock, and session booking history
│   ├── events/         Read-only event and ticket-type catalogue
│   ├── users/          Browser-session user upsert
│   └── health/         Liveness and database-backed readiness
├── config/             Environment configuration
├── database/           DataSource, wrapper, migrations, shared base entity
├── app.module.ts
├── configure-application.ts
└── main.ts
```

The event entity is canonical under `modules/events`; the ticket-type entity remains under
`modules/bookings`. Compatibility re-exports keep the existing `//no-ai` imports compiling
without changing the canonical entity definitions. Nimesh approved these shims.

The API prints one console line per request:

```text
POST /api/users/session 200 18ms
```

There is no metrics registry, tracing pipeline, structured-log stack, rate limiter, or
backpressure layer.

## Request path

1. Fastify receives the request.
2. Nest runs the route and DTO validation.
3. The users endpoint upserts a browser-session user by `sessionId`.
4. The event endpoint reads events and their ticket types from PostgreSQL.
5. The booking route starts a TypeORM transaction, locks the selected ticket type row,
   validates inventory, decrements seats, inserts the booking, and commits. The transaction
   is rolled back on any failure.
6. The session booking endpoint reads the bookings belonging to the supplied browser session.
7. The Fastify `onResponse` hook prints method, path, status, and duration to the console.

Swagger UI is generated from the controllers and served at `/api/docs`; the document is at
`/api/docs-json`. It is documentation only, not an authorization boundary or API gateway.

## Frontend console

`apps/web` is a static React/Vite client. It calls `/api/health/ready`, saves customer name,
email, and a generated session ID in `localStorage`, upserts that identity through
`POST /api/users/session`, and includes the customer object in booking requests. It loads
events and ticket types from `GET /api/events` for the booking selectors and reads the
session's server bookings from `GET /api/bookings?sessionId=...`. It renders the real HTTP
status, latency, request ID, response body, and request payload.

The local values are convenience state, not authentication. The UI does not invent events,
inventory, prices, availability, or successful bookings. Seeded event rows are local demo
fixtures, and sold-out ticket types are shown as disabled options.

## Local topology

- PostgreSQL container (profile `app`)
- API container (profile `app`)
- Frontend container (profile `app`)

Normal development can run only PostgreSQL in Docker and the API/frontend with `pnpm dev`.

## Proposed AWS topology

See [aws-proposed.md](aws-proposed.md). The Terraform is a proposal only: it has not been
planned against an account or deployed. Availability is not guaranteed by the architecture
document.

A separate `infra/terraform/environments/free-account` sandbox exists for a low-cost
single-EC2 demo with Docker and an optional budget alert. It is not the production
topology, has no managed database/TLS/backups/HA, and is not guaranteed to be zero-cost.

## Assumptions and non-goals

- No microservices, Kafka, Kubernetes, Redis, WebSockets, or external payment provider.
- No monitoring, tracing, metrics, or SLO stack.
- No caching layer.
- No multi-region or disaster recovery implementation.
- Swagger is documentation only; it is not authentication or a production API gateway.
