# Terraform Scaffold

This directory contains a proposed AWS deployment. It must not be applied as part of
the assignment scaffold.

## Validation performed

```bash
terraform fmt -recursive infra/terraform
terraform -chdir=infra/terraform/environments/production init -backend=false
terraform -chdir=infra/terraform/environments/production validate
terraform -chdir=infra/terraform/environments/free-account init -backend=false
terraform -chdir=infra/terraform/environments/free-account validate
```

Local result: format applied, init installed `hashicorp/aws` 5.x, and both environments
validated. No plan or apply was run. No AWS resources were created. Terraform provider
schema validation is not proof that the architecture works under traffic or that the
sandbox stays within a free-tier allowance.

## Layout

```text
modules/networking        VPC, subnets, NAT, security groups
modules/ecr               Immutable image repository, scan on push
modules/rds               Private Multi-AZ-capable PostgreSQL, Secrets Manager password
modules/iam               GitHub OIDC deploy role, ECS execution role, app task role
modules/ecs               ALB, Fargate service, logs, autoscaling
modules/frontend          Private S3, CloudFront OAC
environments/production   Full assignment proposal
environments/free-account Single-EC2 cost-aware sandbox (not production)
```

## Free-account sandbox

`environments/free-account` is a separate, intentionally minimal sandbox for an AWS
account with free-tier constraints. It creates one public subnet, one EC2 instance, an
SSM-enabled instance role, Docker bootstrap user data, and an optional AWS Budget alert.

It does **not** include ALB, NAT Gateway, ECS Fargate, RDS, CloudFront, or S3. That keeps
the resource surface smaller, but it is not the assignment's production architecture and
it is **not a guarantee of zero cost**. Free-tier eligibility depends on the account,
region, and time since account creation. The API, web, and PostgreSQL are expected to run
through a Docker Compose file on the instance.

See [`environments/free-account/README.md`](environments/free-account/README.md).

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
- No Prometheus/Grafana/OpenTelemetry stack.
- No canary/blue-green deployment or failover automation.
- The free-account sandbox has no managed database, TLS, backups, WAF, or high
  availability. It is not a production substitute.
