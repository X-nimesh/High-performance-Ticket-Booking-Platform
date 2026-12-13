# Architecture Decision Records

This directory records the architectural topics for the booking platform. Every record
follows the same shape: context, requirements, alternatives, the position of the
AI-generated scaffold, and **decision/rationale sections reserved for Nimesh**.

## Status convention

| Status     | Meaning                                                                                                                                |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Proposed   | The topic is documented and the scaffold may contain a mandatory-stack or placeholder implementation. No final decision has been made. |
| Accepted   | Nimesh has recorded a decision and rationale. AI assistance must not change it without a new ADR.                                      |
| Superseded | A later ADR replaces this one.                                                                                                         |

All records in this directory currently have status **Proposed**. The assignment mandates
parts of the stack; where the scaffold follows that mandate, the record says so
explicitly. Following a mandate is not the same as an AI-authored architectural decision.

ADRs 0005 and 0006 now describe a local booking/idempotency implementation added at
Nimesh's explicit request. Their production decision and rationale sections remain
reserved; the local implementation is evidence to review, not a settled production policy.

## Index

| ADR                                                 | Topic                                           | Decision owner |
| --------------------------------------------------- | ----------------------------------------------- | -------------- |
| [0001](0001-monorepo-and-package-management.md)     | Monorepo and package management                 | Nimesh         |
| [0002](0002-api-framework.md)                       | API framework and transport                     | Nimesh         |
| [0003](0003-frontend-delivery.md)                   | Frontend architecture and delivery              | Nimesh         |
| [0004](0004-postgresql-system-of-record.md)         | PostgreSQL as the system of record              | Nimesh         |
| [0005](0005-booking-transaction-and-concurrency.md) | Booking transaction and concurrency control     | Nimesh         |
| [0006](0006-idempotency-and-retries.md)             | Idempotency, retries, and duplicate suppression | Nimesh         |
| [0007](0007-caching-strategy.md)                    | Caching strategy                                | Nimesh         |
| [0009](0009-aws-topology.md)                        | AWS compute, networking, and data topology      | Nimesh         |
| [0011](0011-database-migrations.md)                 | Database migrations and compatibility           | Nimesh         |
| [0012](0012-ci-cd-and-rollback.md)                  | CI/CD, release approval, and rollback           | Nimesh         |

## Rules for future records

1. Add a new numbered file; do not silently rewrite an accepted ADR.
2. Keep reserved decision/rationale sections until Nimesh fills them in.
3. Record evidence and commands actually run. Never present a local benchmark, a
   dashboard, or a successful Terraform validate as production proof.
4. If an AI-generated change invalidates an ADR, add a superseding ADR rather than
   editing history.
5. Never move `#nimesh_here` markers into AI-owned code or claim a reserved decision was
   made.

## Template

See [0000-template.md](0000-template.md).
