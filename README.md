# TechKraft Booking Platform

A locally runnable ticket-booking platform for the Senior Software Engineer assignment.
It uses a pnpm workspace, React/Vite/TypeScript, NestJS with Fastify, and PostgreSQL 16
with TypeORM migrations. The booking path works locally; AWS and CI/CD are proposals,
not deployment evidence.

## Run locally

With Node 24, pnpm, and Docker Compose:

```bash
pnpm install --frozen-lockfile
cp .env.example .env
docker compose --profile app up -d --wait postgres
set -a; source .env; set +a
ALLOW_DB_MIGRATIONS=true MIGRATION_KIND=expand pnpm migrate
ALLOW_DB_SEED=true pnpm seed
pnpm dev
```

Open the [booking console](http://localhost:5173), [Swagger UI](http://localhost:3000/api/docs),
or [OpenAPI JSON](http://localhost:3000/api/docs-json). To run all three services in Docker,
use `pnpm dev:docker` **instead of** `pnpm dev` after setup. Bind mounts give Nest watch
mode and Vite hot reload; named volumes keep container dependencies separate from the
host’s. Rebuild with `docker compose --profile app up -d --build` after dependency changes.

Migrations run explicitly, never at API startup, and schema synchronization is off.
The migration runner requires `DATABASE_URL` and the two guards shown above; the seed
runner also requires `DATABASE_URL`. The seed adds two demo events and three ticket types,
never creates bookings, and never resets seats on a rerun. Use it only on a local demo database.
To inspect the current migration state, run `pnpm --filter @techkraft/api migration:show`.
Do not commit `.env`, Terraform variable or state files, credentials, or secrets.

## Application architecture

```mermaid
flowchart LR
    Web[React booking console] --> API[NestJS / Fastify API]
    API --> Users[Session users]
    API --> Events[Event catalogue]
    API --> Bookings[Booking service]
    API --> Health[Liveness / readiness]
    Users --> DB[(PostgreSQL)]
    Events --> DB
    Bookings --> DB
    Health --> DB
```

Fastify handles HTTP and Nest validates request DTOs before feature services run. The browser
stores name, email, and a generated session ID in `localStorage`. `POST /api/users/session`
upserts that identity; the booking request also carries the customer object. The session ID
is **not authentication**. `GET /api/bookings?sessionId=...` returns up to 20 recent bookings;
real authentication and authorization are needed before exposing personal booking history.

`GET /api/events` lists events by start time and their ticket types by price. The UI disables
sold-out options, displays the actual API result, and refreshes inventory and booking history
after a successful `POST /api/bookings`. The catalogue is a snapshot, not a reservation.
Liveness is `/api/health/live`; database-backed readiness is `/api/health/ready`.

| Area                                      | Location                                                                                                                          |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Booking HTTP boundary                     | [`bookings.controller.ts`](apps/api/src/modules/bookings/bookings.controller.ts)                                                  |
| Booking transaction and history           | [`bookings.service.ts`](apps/api/src/modules/bookings/bookings.service.ts)                                                        |
| Feature modules and shared database layer | [`apps/api/src/modules`](apps/api/src/modules), [`apps/api/src/database`](apps/api/src/database)                                  |
| Booking form and refresh behavior         | [`BookingConsole.tsx`](apps/web/src/components/BookingConsole.tsx)                                                                |
| Concurrency checks                        | [`PostgreSQL integration suite`](apps/api/test/health.integration.spec.ts), [`standalone script`](scripts/test-double-booking.sh) |

### Booking correctness and performance

1. `createBooking()` checks the unique idempotency key before opening a transaction.
2. A TypeORM `QueryRunner` starts the transaction and takes a `pessimistic_write` lock
   on the selected `ticket_types` row. It checks the event association and checks the
   idempotency key again in case another request committed while this one waited.
3. It checks availability, upserts the user by session ID, decrements seats, and inserts
   the booking using the database price. `bookings.unit_price` stores integer minor units.
   The writes commit together or roll back together.
4. The same key, event, ticket type, quantity, and session replay the original booking
   without allocating seats again. Conflicting key reuse or insufficient seats returns `409`.
   The database uniqueness constraint also covers races that do not share a ticket-type lock.

PostgreSQL is the source of truth across API instances. Requests for the same ticket type
serialize on one row; different types can progress independently of that inventory lock.
Adding API tasks can help independent traffic, but does not remove contention for one hot
ticket type. The transaction avoids network calls to other services. A conditional inventory
update is an alternative to evaluate with contention measurements; process-local locks would
not coordinate multiple API replicas. There is no application cache: static assets can be
CDN-cached, but booking writes, session history, and seat allocation must not rely on cached
inventory. Runtime diagnostics are limited to method, path, status, and duration logs plus
health checks; no metrics/tracing, rate limiter, or overload protection is implemented.

### Verify locally

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm test:integration
pnpm test:double-booking
REQUESTS=10 TOTAL_SEATS=1 pnpm test:double-booking
```

The standalone check needs the running API and Docker Compose PostgreSQL. It creates
temporary fixtures and cleans them up by default. `REQUESTS` is capped at 20; set `BASE_URL`
to override `http://127.0.0.1:3000` or `KEEP_TEST_DATA=true` to retain fixtures.

Recorded local results: lint, typecheck, both builds, 8 unit tests, and 15 PostgreSQL
integration tests passed. For one seat, 2 concurrent requests yielded one `201` and one
`409`; 10 yielded one `201` and nine `409`s. Both left zero seats and one booking row.
The concurrent same-key integration test returned two `201`s with the same booking ID,
one replay, and one seat allocation. These are correctness checks, not benchmarks.

## Proposed AWS architecture

The [production Terraform environment](infra/terraform/environments/production) is the
assignment proposal. CloudFront serves the frontend, and the browser calls the ALB at a
separate API origin; CloudFront does not proxy the API in this scaffold.

```mermaid
flowchart LR
    Browser --> CF[CloudFront]
    CF -->|Origin Access Control| S3[(Private S3 frontend)]
    Browser --> ALB
    subgraph VPC[Single-region VPC across two AZs]
        subgraph Public[Public subnets]
            ALB[Application Load Balancer]
            NAT[NAT gateway]
        end
        subgraph Private[Private subnets]
            ECS[ECS Fargate API tasks]
            RDS[(Multi-AZ-capable RDS PostgreSQL)]
        end
        ALB -->|Port 3000 / readiness checks| ECS
        ECS -->|Port 5432| RDS
        ECS -->|Outbound HTTPS| NAT
    end
    NAT --> ECR[ECR images]
    NAT --> SM[Secrets Manager]
    NAT --> CW[CloudWatch Logs]
```

- **Security:** The public ALB accepts 80/443 from configured CIDRs; production HTTPS
  needs an ACM certificate and DNS. Only the ALB can reach the tasks on port 3000, and
  only the task security group can reach RDS on 5432. RDS is encrypted and private; it
  manages its password in Secrets Manager. The ECS execution role pulls ECR images,
  reads the scoped secret, and writes logs. The app task role starts without AWS permissions.
  Configure frontend CORS and decide how to protect Swagger before public exposure.
- **Scaling and recovery:** Fargate avoids managing nodes and supports CPU/memory target
  tracking. The ALB probes readiness and ECS defines a rolling deployment circuit breaker.
  Multi-AZ RDS supports failover, but that is not regional disaster recovery. The default
  single NAT gateway is a cost saving and an AZ failure dependency for outbound access.
  Per-AZ NAT or VPC endpoints are alternatives to review against cost and egress requirements.
- **Availability and evidence:** 99.99% is an assignment target, not a measured SLO or a
  guarantee. Before making a capacity or availability claim, measure request success and
  latency, database pool saturation and lock waits, and exercise multi-instance contention,
  crash recovery, AZ failure, and database restore. Approve the task/pool budget against
  database connection limits, backup/recovery targets, and cost first. No browser E2E,
  load benchmark, crash/restart, or multi-instance verification has been recorded.

### Free-account sandbox

The separate [free-account Terraform environment](infra/terraform/environments/free-account)
proposes a single `t3.micro` in a public subnet with 20 GiB of encrypted gp3 storage. It
bootstraps Docker and Compose in preparation for an app you add under `/opt/techkraft`; it
does not deploy the app. Use Session Manager (`terraform output -raw ssm_session_command`
after deployment; switch to `ec2-user` if the session opens as `ssm-user`). SSH is off unless
both `key_name` and `ssh_cidr` are set. The sandbox has public HTTP by default, no TLS,
managed database, backups, or high availability, and none of the ALB/NAT/ECS/RDS/S3/CloudFront
services in the production proposal. Restrict `http_cidr` before using it and keep real data out.
The public IP may change on restart, and a newer AMI can cause instance replacement unless
`ami_id` is pinned. Treat local database data on the instance as disposable.

**Not guaranteed free:** EC2, EBS, public IPv4, and transfer can incur charges depending on
account eligibility, region, and usage. A budget notification requires an email; it does not
cap spending. Use local Docker if you need to avoid AWS charges altogether.

### Terraform and CI/CD

```bash
# From the repository root; substitute production for the production proposal.
terraform fmt -check -recursive infra/terraform
terraform -chdir=infra/terraform/environments/free-account init -backend=false
terraform -chdir=infra/terraform/environments/free-account validate
```

Both environments previously passed local Terraform validation; sandbox user data passed
`bash -n` but was not executed on EC2. No AWS plan, apply, or deployment was performed.
For a later account-backed `terraform plan`, copy the chosen environment’s
`terraform.tfvars.example` to `terraform.tfvars`, set region and environment-specific values,
and review cost, IAM, TLS, networking, and encrypted state with locking before planning.
The full production proposal includes billable services and is not a free-account setup.
Do not apply this assignment scaffold.

The [PR workflow](.github/workflows/pr.yml) installs from the lockfile, lints, type-checks,
tests against PostgreSQL after guarded expand migrations, builds both apps, and validates
production Terraform. The [container workflow](.github/workflows/container.yml) builds and
scans a commit-SHA-tagged API image. The [manual release example](.github/workflows/deploy.yml)
uses GitHub OIDC instead of static keys, publishes to ECR, rolls out a new ECS task definition,
checks readiness, and publishes static assets to S3/CloudFront. GitHub environment reviewers
must be configured; a migration runner needs private access to RDS. Use expand-before-rollout
and approve any later contract separately. No Actions execution, rollout, or rollback drill
has been verified. See the [release checklist](docs/DEPLOYMENT.md) for open gates.

## Assignment records and ownership

Nimesh wrote the user-owned `//no-ai` schema and initial migration. The local booking
implementation was AI-assisted at his request, as were the scaffolding, workflows, and tests.
The `#nimesh_here` markers identify reserved work, not authorship. Production decisions on
constraints, isolation and retries, payments, catalogue visibility, capacity, and release and
recovery policy remain Nimesh’s. Compatibility re-exports preserve the existing entity
imports without duplicate TypeORM mappings.

Supporting records: [ADRs](docs/decisions/README.md) ·
[Architecture review](docs/architecture/overview.md) · [AI usage](docs/AI_USAGE.md) ·
[Human implementation checklist](docs/HUMAN_IMPLEMENTATION.md) · [Progress](PROGRESS.md).
