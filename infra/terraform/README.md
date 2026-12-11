# Terraform Scaffold

This directory contains a proposed AWS deployment. It must not be applied as part of
the assignment scaffold.

## Validation performed

```bash
terraform fmt -recursive infra/terraform
terraform -chdir=infra/terraform/environments/production init -backend=false
terraform -chdir=infra/terraform/environments/production validate
```

Local result: format applied, init installed `hashicorp/aws` 5.x, and validate
succeeded. No plan or apply was run. No AWS resources were created. Terraform provider
schema validation is not proof that the architecture works under traffic.

## Layout

```text
modules/networking   VPC, subnets, NAT, security groups
modules/ecr          Immutable image repository, scan on push
modules/rds          Private Multi-AZ-capable PostgreSQL, Secrets Manager password
modules/iam          GitHub OIDC deploy role, ECS execution role, app task role
modules/ecs          ALB, Fargate service, logs, autoscaling, metrics blocking
modules/frontend     Private S3, CloudFront OAC
modules/observability CloudWatch alarms, SNS topic
environments/production Root composition and variables
```

## Usage (human review required)

```bash
cd infra/terraform/environments/production
cp terraform.tfvars.example terraform.tfvars
# edit github_repo, region, TLS, network CIDRs, sizing
terraform init -backend=false
terraform validate
terraform plan
```

Do not run `terraform apply` until the human owner has reviewed state management,
security groups, secrets, TLS, database capacity, recovery, cost, and scaling.

## State

Remote state is commented out in `versions.tf`. Configure an encrypted S3 backend with
locking (or an approved alternative) before shared use. Never commit state or
`terraform.tfvars`.

## Variables and secrets

- `github_repo` is required and has no default.
- Account IDs are derived with data sources, never hardcoded.
- RDS generates and stores the master password in Secrets Manager.
- TLS certificates, domains, sizing, and autoscaling values are variables.
- The deployment workflow assumes a role through GitHub OIDC; no static AWS keys.

## Known limitations

- No plan/apply, drift detection, or policy-as-code has been run.
- The ALB is public and HTTP-only unless a certificate ARN is supplied.
- No WAF, Shield Advanced, VPC endpoints, or egress firewall.
- A single NAT gateway is the default cost trade-off; it is not AZ-resilient.
- RDS is Multi-AZ capable but sizing and recovery objectives are unresolved.
- No Prometheus/Grafana deployment in AWS; only CloudWatch alarms.
- No durable trace backend or Alertmanager.
- No canary/blue-green deployment, migration tool, or failover automation.
