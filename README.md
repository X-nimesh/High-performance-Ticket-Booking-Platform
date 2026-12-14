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
runner also requires `DATABASE_URL`. The seed adds two demo events and five ticket types,
never creates bookings, and never resets seats on a rerun. Use it only on a local demo database.
To inspect the current migration state, run `pnpm --filter @techkraft/api migration:show`.
Do not commit `.env`, credentials, or secrets.

## AI Usage Overview

Most of the frontend code was written by AI because the UI is simple. Repetitive backend
boilerplate was also AI-assisted. The core business logic and user-management decisions are
owned by [Nimesh](https://linkedin.com/in/x-nimesh).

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

## Architectural Discussion

To maintain scalability, performance, and high availability, several key considerations apply.

#### 1. Scalability — 1 Million DAU and 50,000 Concurrent Users

The architecture is designed to scale horizontally based on application demand. Assuming each
of the 50k concurrent users makes one request every 10 seconds, the system would receive
around 5K requests per second during peak hours.

- **Frontend scaling:** The frontend is served via CloudFront and S3, which can handle a large
  number of concurrent users and distribute load across multiple edge locations. This keeps
  latency low and response times fast for globally distributed users.
- **Backend scaling:**
  - **ALB distribution:** The Application Load Balancer (ALB) distributes incoming requests
    across multiple backend instances.
  - **ECS Fargate:** Allows horizontal scaling based on traffic and CPU/memory utilization.
  - **Redis:** Can cache frequently accessed data such as event details and user sessions to
    reduce database load and improve response times.
  - **Database:** Connection pooling and rate limiting help prevent database overload. Read
    replicas can offload read traffic from the primary database.

  Scaling the backend alone will not solve database contention. For high-demand events,
  inventory partitioning, sharding, or a virtual waiting room can be introduced. The API is
  stateless behind the ALB, and CloudFront/S3 place the frontend closer to global users. A
  single-region deployment still has higher latency for distant users; multi-region is a
  later step.

#### 2. Performance — Booking p95 < 500 ms

To achieve this target, I would focus on:

- Using Fastify for the backend, which has high performance and low overhead.
- Proper database indexing and query optimization.
- Keeping the database transaction short to reduce lock contention.
- Using database pooling.
- Moving non-critical work such as notification and email processing to asynchronous jobs
  (for example SQS or SNS). If payment becomes an external call, use an idempotent
  payment/outbox flow rather than holding the row lock during the provider call.

The implementation maintains an `available_seats` counter, so the booking path does not
aggregate confirmed bookings. If the counter is rebuilt from bookings, that query can become
expensive as data grows; a maintained counter avoids that cost.

We need to measure latency, throughput, and error rates under different traffic loads and
optimize accordingly. Load testing and profiling can identify bottlenecks and areas for
improvement.

### High Availability — 99.99%

To achieve four nines of availability, focus on architecture first and minimize single points
of failure.

- Deploy multiple ECS instances across multiple AZs (Availability Zones) so the application
  can still serve requests if one AZ fails.
- Use ALB health checks to route traffic away from unhealthy instances.
- Use RDS multi-AZ deployment and automatic failover to minimize downtime.
- Configure monitoring, alerts, database backups, and recovery mechanisms.

During failures, booking consistency should take priority over availability.

These are design strategies to address the requirements. Actual capacity, performance, and
availability should be measured through load testing and failure testing in a production-like
environment.

## Design Decisions and Trade-offs
While designing the booking platform, several trade-offs were made to balance complexity, performance, and maintainability.

- PostgreSQL and Pessimistic Locking

  PostgreSQL was selected specifically for its robust ACID transaction compliance and row-level locking mechanisms. To avert the risk of concurrent inventory overbooking, I implemented pessimistic locking via `SELECT FOR UPDATE` on the ticket type records, thereby ensuring that simultaneous booking attempts by multiple users could not result in duplicate reservations.

  **Trade-off**: This ensures consistency, even across multiple backend instances, but concurrent bookings for the same ticket type need to wait for the lock. This could become a bottleneck for highly demanded events.
- Maintaining Available Seats:
  Initially, i considered calculating available seats from bookings yable, but this would require aggragation queries that could become expensive as booking number grows.
  Instead, I decided to maintain an `available_seats` counter in the `ticket_types` table, which is decremented upon successful bookings. This allows for quick availability checks without expensive queries.
  
  **Trade-off**s: Availability checks are faster, but we need to ensure the counter and booking records always remain consistent. This is handled through database transactions and locking.
-  Application Architecture:
  I chose *NestJS* with **Fastify** for the backend  cause it provides structured architecture which is easy to maintain and fastify offers lowere latency and better performance then express.

    **Trade-off**: This makes development, testing, and deployment simpler. As the system grows, independent services could be introduced where there is a clear need for separate scaling or deployment.
- Current Limitations:
   The current implementation supports booking a single ticket tier per request. It relies on database-level locking, which can limit the number of concurrent booking for the same ticket for a popular events. 
    
    For larger scale traffic, i would first benchmark the sustem and indetify the bottelneck before changeing the approches such as partioning inventory, waiting rooms etc.


## Proposed AWS architecture

This section describes the proposed AWS topology. No infrastructure code or deployment is
included in this repository. CloudFront serves the frontend, and the browser calls the ALB
at a separate API origin; CloudFront does not proxy the API in this design.

<img src="docs/architecture/Ticket-Booking-System-Architecture.png" alt="AWS Architecture" width="600" />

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

The production proposal includes billable AWS services and is not a free-account setup.
No infrastructure code, plan, apply, or AWS deployment is included.

### CI/CD

The [PR workflow](.github/workflows/pr.yml) installs from the lockfile, lints, type-checks,
tests against PostgreSQL after guarded expand migrations, and builds both apps. The
[container workflow](.github/workflows/container.yml) builds and scans a commit-SHA-tagged
API image. The [manual release example](.github/workflows/deploy.yml) uses GitHub OIDC
instead of static keys, publishes to ECR, rolls out a new ECS task definition, checks
readiness, and publishes static assets to S3/CloudFront. GitHub environment reviewers must
be configured; a migration runner needs private access to RDS. Use expand-before-rollout
and approve any later contract separately. No Actions execution, rollout, or rollback drill
has been verified.

## Assignment records and ownership

Nimesh wrote the user-owned `//no-ai` schema and initial migration. The local booking
implementation was AI-assisted at his request, as were the scaffolding, workflows, and tests.
The `#nimesh_here` markers identify reserved work. Production decisions on
constraints, isolation and retries, payments, catalogue visibility, capacity, and release and
recovery policy remain Nimesh’s. Compatibility re-exports preserve the existing entity
imports without duplicate TypeORM mappings.

Supporting records: [Architecture review](docs/architecture/overview.md) ·
[AI usage](docs/AI_USAGE.md).
