# ADR 0004: PostgreSQL as the system of record

- **Status:** Proposed
- **Date:** 2026-12-10
- **Owners:** Nimesh (decision), AI assistance (scaffold notes)
- **Supersedes:** none

## Context

Ticket inventory and bookings require transactional consistency: a successful booking
must not oversell inventory, and a failed booking must not leave partial state. The
database is therefore part of the correctness boundary, not an implementation detail
hidden behind a repository abstraction.

## Requirements

- Assignment-mandated PostgreSQL.
- Strong transactional guarantees and constraint enforcement.
- Multi-instance API support against one primary database.
- Configurable connection pool limit.
- Private network placement in AWS with Multi-AZ capability.
- Inventory and booking schema owned by Nimesh.

## Alternatives considered

1. **PostgreSQL.** Mature constraints, isolation levels, locking, and operational
   tooling. Fits the mandated stack and the Multi-AZ RDS proposal.
2. **Another relational database.** Could satisfy correctness, but adds migration and
   operational cost with no assignment benefit.
3. **Document store.** Flexible schema, but weaker multi-row transactional ergonomics for
   inventory and booking invariants.
4. **In-memory store as system of record.** Fast but not durable; unsuitable for
   confirmed bookings and payments.
5. **Event-sourced store with an external broker.** Not permitted (no Kafka/microservices)
   and adds consistency surfaces the assignment does not require.

## Position of the AI-generated scaffold

- `DatabaseService` wraps the initialized TypeORM `DataSource`, exposes a small query
  helper, and provides the readiness check.
- Connection options set the pool limit and driver connection/idle timeouts.
- `/api/health/ready` runs `SELECT 1` through the same DataSource.
- TypeORM runtime schema synchronisation is disabled; migrations are explicit.
- The users, events, ticket types, and bookings entities and initial migration are
  user-owned `//no-ai` files. The booking transaction still throws
  `NotImplementedException`.
- Terraform provisions a private RDS PostgreSQL instance with a Secrets Manager-managed
  master password and a private security group. It has not been applied.

## Decision (reserved for Nimesh)

**Reserved.** Nimesh must decide the schema, keys, constraints, isolation level,
transaction boundary, and whether PostgreSQL remains the sole system of record.

## Rationale (reserved for Nimesh)

**Reserved.** Record durability, consistency, operational, and cost reasoning, plus any
database extensions or managed features that are approved.

## Consequences

- The API can start and report readiness against the local database.
- The human implementation can build a transaction boundary in the reserved service.
- Pool sizing and database capacity remain unresolved and reserved for Nimesh.
- The schema exists, but booking correctness is still unverified because the transaction
  and concurrency control are unimplemented.

## References

- `apps/api/src/database/database.module.ts`
- `infra/terraform/modules/rds`
- [Human implementation guide](../HUMAN_IMPLEMENTATION.md)
