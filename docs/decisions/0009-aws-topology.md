# ADR 0009: AWS compute, networking, and data topology

- **Status:** Proposed
- **Date:** 2026-12-10
- **Owners:** Nimesh (decision), AI assistance (Terraform scaffold)
- **Supersedes:** none

## Context

The assignment asks for a proposed AWS deployment: multi-AZ VPC, public ALB, private ECS
Fargate tasks, ECR, private Multi-AZ-capable RDS PostgreSQL, private S3 frontend with
CloudFront OAC, least-privilege security groups, IAM roles, Secrets Manager, CloudWatch
logs, configurable autoscaling, and health checks. It must not be applied and must not
claim a specific availability guarantee.

## Requirements

- No hardcoded account IDs, credentials, certificates, domains, or secrets.
- Public entry point only through the ALB and CloudFront.
- Application and database in private subnets.
- Metrics endpoint not reachable from the internet.
- Immutable container tags.
- GitHub Actions via OIDC, not long-lived keys.
- Variables for environment-specific values.
- All production sizing/cost/recovery decisions reserved for Nimesh.
- Terraform must be optional and never applied by the scaffold.

## Alternatives considered

1. **ECS Fargate + ALB + RDS + S3/CloudFront.** Matches the assignment, avoids cluster
   node management, and keeps a single-region baseline.
2. **EKS.** More scheduling flexibility, but the assignment forbids Kubernetes and adds
   operational overhead.
3. **EC2 Auto Scaling.** More control, but requires patching, AMIs, and capacity work
   outside the assignment scope.
4. **Lambda + API Gateway.** Scales well for bursty traffic but is a poor fit for a
   long-lived pooled PostgreSQL connection model and the mandated NestJS runtime.
5. **Single-AZ all-in-one host.** Cheap but fails the multi-AZ/private-network intent.

## Position of the AI-generated scaffold

Terraform modules exist for networking, ECR, RDS, IAM, ECS, frontend, and observability.
The production environment composes them with variables and reserved markers. Key
properties:

- VPC across two AZs; public subnets for the ALB/NAT, private subnets for ECS/RDS.
- ALB blocks `/api/metrics*` with a fixed 403 response.
- ECS Fargate service uses private subnets, a rolling deployment, a circuit breaker with
  rollback, readiness health checks, and target-tracking autoscaling.
- RDS is private, encrypted, Multi-AZ-capable, and uses a Secrets Manager-managed master
  password.
- Frontend bucket is private; CloudFront uses OAC.
- IAM includes a GitHub OIDC deploy role, an ECS execution role with secret access, and an
  intentionally empty application task role.
- CloudWatch alarms publish to an SNS topic with no subscription by default.

`terraform fmt`, `init -backend=false`, and `validate` were run locally. **No plan or
apply was run and no AWS resources exist.**

## Decision (reserved for Nimesh)

**Reserved.** Nimesh must decide the final topology, account/region strategy, state
backend, TLS/DNS, WAF, egress model, availability target, and cost envelope.

## Rationale (reserved for Nimesh)

**Reserved.** Record why this topology (or an alternative) is appropriate. Do not state
that it guarantees 99.99% availability.

## Consequences

- Terraform validation proves syntax/schema compatibility only.
- A single NAT gateway is the default cost trade-off and is not AZ-resilient.
- The app task role is empty; new AWS API usage requires an explicit policy.
- No WAF, VPC endpoints, cross-region backup, or failover automation exists.
- Applying this scaffold would create paid resources and must not be done without review.

## References

- `infra/terraform/environments/production/`
- `infra/terraform/modules/`
- [Proposed AWS architecture](../architecture/aws-proposed.md)
- [Deployment](../DEPLOYMENT.md)
