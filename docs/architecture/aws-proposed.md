# Proposed AWS Architecture (Not Deployed)

This document describes the Terraform scaffold. It is not evidence that the architecture
works, scales, or meets the 99.99% target. No `terraform plan` or `terraform apply` has
been run.

## Topology

- One VPC across two availability zones by default.
- Public subnets contain the Application Load Balancer and NAT gateway.
- Private subnets contain ECS Fargate tasks and RDS PostgreSQL.
- ECR stores immutable, commit-SHA-tagged API images with scan-on-push.
- The frontend is a private S3 bucket served by CloudFront using Origin Access Control.
- RDS PostgreSQL is Multi-AZ by default; the password is managed by RDS in Secrets
  Manager.
- ECS task execution role pulls images and reads the database secret.
- The application task role is empty by design; add only permissions the app needs.
- CloudWatch log groups receive container logs.
- CloudWatch alarms and an SNS topic provide a basic AWS-side alert path.
- ECS autoscaling uses CPU and memory target tracking.

## Public/private boundaries

- ALB security group: ingress 80/443 from configured CIDRs; egress only to the ECS task
  security group on the container port.
- ECS task security group: ingress only from the ALB; egress to PostgreSQL and HTTPS for
  AWS APIs via NAT.
- RDS security group: ingress on 5432 only from ECS tasks; no public access.
- ALB listener rules return `403` for `/api/metrics*`, so metrics are not exposed to the
  internet. Prometheus must scrape from inside the VPC.

## Terraform modules

| Module          | Purpose                                                           |
| --------------- | ----------------------------------------------------------------- |
| `networking`    | VPC, public/private subnets, routes, NAT, security groups         |
| `ecr`           | Immutable API repository, scan-on-push, lifecycle policy          |
| `rds`           | Private Multi-AZ-capable PostgreSQL with Secrets Manager password |
| `iam`           | GitHub OIDC deploy role, ECS execution role, empty app task role  |
| `ecs`           | ALB, target group, listeners, Fargate service, logs, autoscaling  |
| `frontend`      | Private S3 bucket, OAC, CloudFront distribution                   |
| `observability` | CloudWatch alarms and SNS topic                                   |

## Deliberately unresolved

- Instance sizing, task CPU/memory, desired count, autoscaling thresholds and cooldowns.
- Database capacity, IOPS, backup retention, maintenance windows, recovery targets.
- NAT topology and cost trade-offs.
- Connection pooling strategy (application pool versus RDS Proxy).
- TLS certificate and DNS provisioning.
- WAF, Shield, VPC endpoints, and egress restrictions.
- Multi-region, cross-region backups, and failover.
- Durable trace backend, log retention, and alert routing/subscriptions.
- Canary or blue/green deployment strategy.
- Production approval and rollback policy.

These are marked with `#nimesh_here` where they appear in code.
