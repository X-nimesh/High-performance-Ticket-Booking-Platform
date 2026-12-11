# Agent Instructions — TechKraft Booking Platform

## Mission

Build and maintain a production-oriented ticket booking assignment scaffold for a
Senior Software Engineer role at TechKraft. The scaffold must demonstrate sound
engineering judgement around transactional correctness, observability, reliability,
CI/CD, and proposed AWS infrastructure without taking ownership of business decisions
that belong to Nimesh.

## Mandatory stack

- NestJS with the Fastify adapter
- React (Vite + TypeScript)
- PostgreSQL
- pnpm workspaces
- Grafana k6
- Docker Compose for local development
- Prometheus, Grafana, and OpenTelemetry for observability
- Terraform for proposed AWS infrastructure

Do not introduce microservices, Kafka, Kubernetes, Redis, WebSockets, or external
payment integrations without explicit permission.

## Ownership boundary (non-negotiable)

Nimesh owns the booking domain and every performance-critical decision. AI assistance
must not implement:

- Booking transaction logic, inventory mutation, seat allocation, or double-booking
  prevention.
- Payment behaviour.
- Locking, retry, caching, or isolation policies inside the booking engine.
- Performance optimisations or production capacity/sizing decisions.
- Final architectural decisions, SLO targets beyond the assignment-defined targets,
  migration compatibility strategy, canary strategy, approval policy, or rollback
  policy.
- Fabricated benchmark results, deployments, human reviews, or architectural decisions.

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

## Scope priority

1. Correct ticket booking application.
2. Double-booking prevention and transactional correctness.
3. Automated integration and concurrency testing.
4. Real HTTP performance benchmarking.
5. Observability.
6. CI and Docker.
7. AWS and Terraform scaffolding.
8. Additional production architecture documentation.

Do not sacrifice correctness or assignment completion for optional infrastructure.
Infrastructure must remain optional for normal local development.

## Required extension (current assignment)

### Monorepo

Maintain the following structure:

```text
infra/
├── terraform/
│   ├── modules/
│   │   ├── networking/
│   │   ├── ecs/
│   │   ├── ecr/
│   │   ├── rds/
│   │   ├── frontend/
│   │   ├── iam/
│   │   └── observability/
│   └── environments/
│       └── production/
└── monitoring/
    ├── prometheus/
    │   ├── prometheus.yml
    │   └── alerts.yml
    ├── grafana/
    │   ├── dashboards/
    │   └── provisioning/
    └── otel/
        └── collector-config.yml

docs/
├── architecture/
├── decisions/
├── runbooks/
├── PERFORMANCE.md
├── SCALABILITY.md
├── RELIABILITY.md
├── SLO.md
├── DEPLOYMENT.md
├── AI_USAGE.md
└── HUMAN_IMPLEMENTATION.md
```

### Observability requirements

- Pino structured logging.
- Prometheus metrics at a Prometheus-compatible endpoint reachable only within the
  monitoring network.
- Grafana provisioning with real PromQL (no fabricated data).
- OpenTelemetry tracing.
- Instrument HTTP request counts, duration histograms, response status codes, active
  requests, process CPU/memory, event loop lag, GC, PostgreSQL pool state, and database
  query duration where practical.
- Avoid high-cardinality labels: no user IDs, booking IDs, raw URLs, or idempotency
  keys.
- Expose business metric interfaces for successful bookings, failed bookings, inventory
  conflicts, payment failures, idempotency hits, transaction retries, and inventory
  consistency violations. Do not record business metrics from AI-owned code; leave the
  recording at transaction boundaries to Nimesh.

### Local monitoring

Docker Compose profiles for PostgreSQL, backend, frontend, Prometheus, Grafana, and the
OpenTelemetry Collector. Root commands:

```bash
pnpm monitoring:up
pnpm monitoring:down
pnpm load:dashboard
```

The normal development workflow must not require the observability stack. Document all
service URLs and configuration.

### AWS infrastructure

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

### CI/CD

- PR workflow: lockfile install, lint, type-check, unit tests, PostgreSQL integration
  tests, frontend/backend builds, Terraform validation.
- Container workflow: API image build, immutable commit-SHA tags, dependency and
  container scanning.
- Deployment workflow: manual or explicitly gated production example using GitHub
  Actions OIDC (no long-lived keys), ECR publishing, ECS task definition update,
  rolling deployment, health verification, automatic rollback configuration, S3 and
  CloudFront frontend deployment, and explicit non-destructive migration handling.
- Never deploy automatically. Never execute destructive migrations. Never bypass failed
  tests. Leave migration compatibility, canary, approval, and rollback decisions to
  Nimesh.

### Reliability and backpressure

Provide configuration structures, interfaces, and instrumentation for request timeouts,
database statement/lock timeouts, pool limits, overload protection, graceful shutdown,
readiness/liveness checks, rate limiting, retry policies, and failure isolation. Mark
provisional values as provisional. Do not implement retries, locking, caching, or
transaction policy inside the human-owned booking engine.

### Documentation

- `docs/SLO.md`: SLIs/SLOs/error budgets, mandatory 99.99% availability target, p95
  booking latency below 500 ms, zero double-booking requirement, clearly separated
  proposed SLOs, measurement methodology, alerting structure, expected business errors,
  and human-review sections. Never present local load testing as verification of
  availability.
- One ADR per required topic with context, requirements, alternatives, and reserved
  decision/rationale sections. Do not invent decisions for Nimesh.
- Runbooks for the seven required incidents with investigation commands, metric
  locations, and reserved remediation policy.
- Performance, scalability, reliability, and deployment documents.
- AI usage and human implementation status, including verification results and
  untested infrastructure.

## Verification and honesty rules

- Report actual command results. Do not claim a tool ran if it did not.
- Do not claim locally generated load is production traffic.
- Do not claim zero recorded consistency violations proves correctness.
- Do not claim the Terraform architecture was deployed or tested unless it was.
- Do not fabricate dashboards, metrics, SLO attainment, benchmarks, or reviews.
- Every generated infrastructure, monitoring, workflow, and test file is AI-assisted.
- Update `docs/AI_USAGE.md` and `docs/HUMAN_IMPLEMENTATION.md` with the real state of
  the repository after each substantive change.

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
pnpm monitoring:up
pnpm monitoring:down
pnpm load:dashboard
```

## Current implementation boundary

The booking controller, DTO, and service shell exist so the application compiles and
the API contract is visible. The booking service intentionally throws
`NotImplementedException` and contains `#nimesh_here` markers. No database schema for
inventory or bookings is declared by AI. The human implementation must add the schema,
transaction boundaries, concurrency control, idempotency, correctness tests, and
business metric recording.
