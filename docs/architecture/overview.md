# Architecture Overview

## Logical components

```mermaid
flowchart LR
  Browser[React frontend] -->|HTTPS| Edge[CloudFront / nginx]
  Edge --> API[API instances]
  API -->|SQL| PG[(PostgreSQL)]
  API -->|/api/metrics| Prom[Prometheus]
  API -->|OTLP traces| Collector[OpenTelemetry Collector]
  Prom --> Graf[Grafana]
  Collector -. local debug exporter .-> Logs[Collector logs]
  GHA[GitHub Actions] -->|OIDC| AWS[AWS account]
  AWS --> ECR[ECR]
  AWS --> ECS[ECS Fargate]
  AWS --> RDS[(RDS PostgreSQL)]
  AWS --> CF[CloudFront + S3]
```

## Runtime boundaries

- **AI-owned:** HTTP transport, validation, readiness/liveness, metrics registry and
  instrumentation, database pool wrapper, timeouts/overload/rate-limit hooks, logging,
  tracing bootstrap, Docker/Compose, monitoring configuration, Terraform, CI workflows.
- **Human-owned (Nimesh):** booking schema, transaction boundary, inventory mutation,
  concurrency control, isolation level, idempotency semantics, retries inside the
  transaction, payment behaviour, consistency checks, business metric recording,
  correctness and concurrency tests, production decisions.

The API deliberately exposes `POST /api/bookings` as a compiling contract that throws
`NotImplementedException`. This prevents an AI-generated implementation from creating
false evidence of correctness.

## API source layout

Nest feature modules live under `apps/api/src/modules`; cross-cutting infrastructure stays
at the `src` root.

```text
apps/api/src/
├── modules/
│   ├── bookings/       Booking transport shell and reserved human-owned boundary
│   └── health/         Liveness and database-backed readiness
├── config/             Environment configuration
├── database/           DataSource, pool wrapper, migrations, shared entities
├── observability/      Logging, metrics, tracing, business metric interfaces
├── reliability/        Timeout, backpressure, rate-limit hooks
├── app.module.ts
├── configure-application.ts
└── main.ts
```

New domains such as `users` belong under `modules/` after their schema and contract are
defined. Shared infrastructure must not be placed inside a feature module.

## Request path

1. Fastify receives the request.
2. Rate limit hook (excluding health/metrics).
3. Overload admission check (provisional concurrency cap).
4. Request response deadline (provisional).
5. HTTP metrics hooks record active requests and duration.
6. Nest route and validation run.
7. Handlers access PostgreSQL through the TypeORM `DataSource` exposed by
   `DatabaseService` (query duration always recorded; pool state polled every few seconds).
8. Pino emits structured request logs.
9. If enabled, OpenTelemetry instruments HTTP, Fastify, TypeORM's `pg` driver, and exports
   OTLP/HTTP.

## Frontend console

`apps/web` is a static React/Vite client. It calls `/api/health/ready`, captures a
browser-session customer name and email in `sessionStorage`, submits the booking DTO with
that customer object to `/api/bookings`, and renders the real HTTP status, latency,
request ID, response body, and request payload. It keeps a session-only request history
and shows the current `501` as an expected scaffold state. The customer object is
transport data, not authentication. It does not invent events, inventory, prices,
availability, or successful bookings, and it does not implement business states that the
human-owned contract has not defined.

## Local topology

- PostgreSQL container (profile `app`)
- API container (profile `app`)
- Optional second API container for shared-database benchmarks (profile `multi`)
- Frontend container (profile `app`)
- Prometheus, Grafana, and OTel Collector (profile `monitoring`)

Normal development can run only PostgreSQL in Docker and the API/frontend with
`pnpm dev`.

## Proposed AWS topology

See [aws-proposed.md](aws-proposed.md). The Terraform is a proposal only: it has not
been planned against an account or deployed. Availability is not guaranteed by the
architecture document.

## Assumptions and non-goals

- No microservices, Kafka, Kubernetes, Redis, WebSockets, or external payment provider.
- No durable trace store is provisioned locally or in AWS.
- No caching layer is implemented.
- Multi-region and disaster recovery are not implemented.
- Metrics endpoint is internal-only: the ALB blocks `/api/metrics*`; Prometheus must
  reach it inside the VPC.
