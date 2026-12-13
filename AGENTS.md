# Agent Instructions — TechKraft Booking Platform

## Mission

Build and maintain a production-oriented ticket booking assignment scaffold for a
Senior Software Engineer role at TechKraft. The scaffold must demonstrate sound
engineering judgement around transactional correctness, CI/CD, and proposed AWS
infrastructure without taking ownership of business decisions that belong to Nimesh.

The runtime is intentionally simple. Do not reintroduce monitoring, tracing, metrics,
rate limiting, or backpressure infrastructure unless Nimesh explicitly asks for it.

## Mandatory stack

- NestJS with the Fastify adapter
- React (Vite + TypeScript)
- PostgreSQL
- TypeORM migrations
- pnpm workspaces
- Docker Compose for local development
- Terraform for proposed AWS infrastructure

Do not introduce microservices, Kafka, Kubernetes, Redis, WebSockets, or external
payment integrations without explicit permission.

## Ownership boundary (non-negotiable)

Nimesh owns the booking domain and every production performance-critical decision. AI
assistance must not implement the following without explicit permission:

- Booking transaction logic, inventory mutation, seat allocation, or double-booking
  prevention.
- Payment behaviour.
- Locking, retry, caching, or isolation policies inside the booking engine.
- Performance optimisations or production capacity/sizing decisions.
- Final architectural decisions, migration compatibility strategy, canary strategy,
  approval policy, or rollback policy.
- Fabricated benchmark results, deployments, human reviews, or architectural decisions.

**Current exception:** Nimesh explicitly requested the local booking transaction,
pessimistic locking, idempotency, and concurrency-test implementation for this exercise.
That exception is limited to the local scaffold described in the current implementation
boundary. Production schema/index/isolation/retry, payment, capacity, and release-policy
decisions remain reserved.

Use the exact markers:

```typescript
// #nimesh_here
// TODO: Record metrics at the appropriate business transaction boundaries.
// #nimesh_end_here
```

For Terraform:

```hcl
# #nimesh_here
# TODO: Review and configure production scaling parameters.
# #nimesh_end_here
```

Preserve every marker during edits. Never move reservation markers into AI-owned code
or claim that a reserved decision has been made.

Do not edit user-owned `//no-ai` entity/schema files without explicit permission. If a
verification failure comes from one of those files, report it instead of changing it.

## Scope priority

1. Correct ticket booking application.
2. Double-booking prevention and transactional correctness.
3. Automated integration and concurrency testing.
4. CI and Docker.
5. AWS and Terraform scaffolding.
6. Additional production architecture documentation.

Do not sacrifice correctness or assignment completion for optional infrastructure.
Infrastructure must remain optional for normal local development.

## Repository structure

```text
apps/
├── api/                 NestJS API, TypeORM data source, migrations, tests
└── web/                 React/Vite booking console
infra/
└── terraform/
    ├── modules/
    │   ├── networking/
    │   ├── ecs/
    │   ├── ecr/
    │   ├── rds/
    │   ├── frontend/
    │   └── iam/
    └── environments/
        └── production/
docs/
├── architecture/
├── decisions/
├── AI_USAGE.md
├── HUMAN_IMPLEMENTATION.md
└── DEPLOYMENT.md
scripts/
└── migrate.sh
```

## Observability

- The only runtime observability is one `console.log` per request containing method,
  path, status, and duration.
- Do not log request bodies, customer name/email, session IDs, authorization headers,
  cookies, idempotency keys, or payment-like fields.
- Do not add Pino, Prometheus, Grafana, OpenTelemetry, metrics endpoints, dashboards, or
  tracing.
- Do not add rate limiting, overload protection, request deadlines, retry middleware, or
  custom graceful-shutdown orchestration.
- Liveness/readiness checks and the PostgreSQL connection pool remain part of the app.

## Browser session

- The frontend stores name, email, and a generated session ID in `localStorage`.
- `POST /api/users/session` upserts a user by `sessionId` into the PostgreSQL `users`
  table.
- This is not authentication. Treat every browser value as untrusted input.
- The booking payload still carries the customer object. Nimesh owns the decision to use
  the persisted user ID or the snapshot inside the transaction.

## AWS infrastructure

Provide a minimal, proposed Terraform implementation. Create it; never apply it and
never create paid resources. Include VPC across multiple AZs, public ALB, private ECS
Fargate tasks, ECR, private Multi-AZ-capable RDS PostgreSQL, private S3 frontend bucket,
CloudFront with OAC, least-privilege security groups, IAM execution/application roles,
Secrets Manager, CloudWatch logs, configurable autoscaling, and health checks. Use
variables for environment-specific values; do not hardcode accounts, credentials,
certificates, domains, or secrets. Leave production sizing, scaling thresholds,
database capacity, cost trade-offs, pooling, recovery targets, and final decisions to
Nimesh. Run `terraform fmt` and `terraform validate` where tooling permits. State
clearly what was and was not validated. Never claim the architecture guarantees a
specific availability figure.

## CI/CD

- PR workflow: lockfile install, lint, type-check, unit tests, explicit expand-only
  migrations, PostgreSQL integration tests, frontend/backend builds, Terraform
  validation.
- Container workflow: API image build, immutable commit-SHA tags, dependency and
  container scanning.
- Deployment workflow: manual or explicitly gated production example using GitHub
  Actions OIDC (no long-lived keys), ECR publishing, ECS task definition update,
  rolling deployment, health verification, automatic rollback configuration, S3 and
  CloudFront frontend deployment, and explicit non-destructive migration handling.
- Never deploy automatically. Never execute destructive migrations. Never bypass failed
  tests. Leave migration compatibility, canary, approval, and rollback decisions to
  Nimesh.

## Documentation

- One ADR per required topic with context, requirements, alternatives, and reserved
  decision/rationale sections. Do not invent decisions for Nimesh.
- Deployment, architecture, AI usage, and human implementation documents.
- AI usage and human implementation status must include verification results and
  untested infrastructure.

## Verification and honesty rules

- Report actual command results. Do not claim a tool ran if it did not.
- Do not claim locally generated load is production traffic.
- Do not claim zero recorded consistency violations proves correctness.
- Do not claim the Terraform architecture was deployed or tested unless it was.
- Do not fabricate dashboards, metrics, benchmarks, deployments, or reviews.
- Every generated infrastructure, workflow, and test file is AI-assisted.
- Update `docs/AI_USAGE.md`, `docs/HUMAN_IMPLEMENTATION.md`, and `PROGRESS.md` with the
  real state of the repository after each substantive change.

## Local commands

```bash
pnpm install
pnpm dev                 # API + web
pnpm dev:api
pnpm dev:web
pnpm build
pnpm lint
pnpm typecheck
pnpm test
pnpm test:integration    # requires PostgreSQL
pnpm test:double-booking # requires the API and Docker Compose PostgreSQL
pnpm migrate             # requires explicit guard values
```

## Current implementation boundary

Nimesh explicitly requested the local booking implementation for this exercise. The
booking service now starts a TypeORM transaction, locks the selected ticket type with
`pessimistic_write`, checks and decrements inventory, inserts the booking, and commits or
rolls back. It also implements idempotency replay/conflict handling, a session-scoped
booking list, and PostgreSQL integration/concurrency tests. The `#nimesh_here` markers are
preserved for review. The database schema and migration were added by Nimesh and remain
user-owned; production schema/index/isolation/retry, payment, capacity, migration
compatibility, approval, canary, and rollback decisions remain human-owned.
