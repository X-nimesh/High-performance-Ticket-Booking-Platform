# Architecture Review

The [application architecture](../../README.md#application-architecture) and
[proposed AWS topology](../../README.md#proposed-aws-architecture), with diagrams and
trade-offs, are maintained in the root README. See the [ADRs](../decisions/README.md) for
alternatives and Nimesh’s reserved decisions.

| Requirement                         | Scope and evidence                                                                                                                                                           |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Atomic inventory and booking writes | Implemented in PostgreSQL. Local tests exercise last-seat contention and same-key replay. Multi-instance and crash recovery have not been verified.                          |
| Multi-AZ AWS baseline               | Terraform proposes a public ALB, private Fargate/RDS, and CloudFront with private S3. The single NAT gateway is an AZ dependency. Validated locally, not planned or applied. |
| Availability target                 | 99.99% is not demonstrated. No measured SLO, capacity benchmark, failover drill, or restore test exists. The single-EC2 sandbox does not meet the production topology.       |

Open design reviews: database invariants and retry semantics; session authorization;
task/pool capacity and recovery objectives; and release safety. These are not accepted
decisions.
