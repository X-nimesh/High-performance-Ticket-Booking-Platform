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

- **AI-owned:** HTTP transport, DTO validation, browser-session endpoint, readiness and
  liveness, database connection wrapper, React console, Docker/Compose, Terraform, CI
  workflows.
- **Human-owned (Nimesh):** booking schema decisions, transaction boundary, inventory
  mutation, concurrency control, isolation level, idempotency semantics, retries inside the
  transaction, payment behaviour, correctness tests, and production decisions.

The API exposes `POST /api/bookings` as a compiling contract that throws
`NotImplementedException`. The UI shows the real `501`; it does not fake success.

## API source layout

```text
apps/api/src/
├── modules/
│   ├── bookings/       Booking transport shell and reserved transaction
│   ├── users/          Browser-session user upsert
│   └── health/         Liveness and database-backed readiness
├── config/             Environment configuration
├── database/           DataSource, wrapper, migrations, shared base entity
├── app.module.ts
├── configure-application.ts
└── main.ts
```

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
4. The booking route validates the transport contract and reaches the reserved service,
   which returns `501`.
5. The Fastify `onResponse` hook prints method, path, status, and duration to the console.

## Frontend console

`apps/web` is a static React/Vite client. It calls `/api/health/ready`, saves customer name,
email, and a generated session ID in `localStorage`, upserts that identity through
`POST /api/users/session`, and includes the customer object in booking requests. It renders
the real HTTP status, latency, request ID, response body, and request payload.

The local values are convenience state, not authentication. The UI does not invent events,
inventory, prices, availability, or successful bookings.

## Local topology

- PostgreSQL container (profile `app`)
- API container (profile `app`)
- Frontend container (profile `app`)

Normal development can run only PostgreSQL in Docker and the API/frontend with `pnpm dev`.

## Proposed AWS topology

See [aws-proposed.md](aws-proposed.md). The Terraform is a proposal only: it has not been
planned against an account or deployed. Availability is not guaranteed by the architecture
document.

## Assumptions and non-goals

- No microservices, Kafka, Kubernetes, Redis, WebSockets, or external payment provider.
- No monitoring, tracing, metrics, or SLO stack.
- No caching layer.
- No multi-region or disaster recovery implementation.
