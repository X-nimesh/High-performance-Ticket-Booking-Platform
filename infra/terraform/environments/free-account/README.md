# Free-Account Sandbox

This is a **cost-aware sandbox**, not the production architecture and not a guarantee of
zero cost. The full assignment proposal remains in
[`../production`](../production).

## What this creates

- One VPC with one public subnet and an internet gateway
- One Amazon Linux 2023 EC2 instance (`t3.micro` by default)
- One security group allowing HTTP and optional SSH
- An SSM-enabled instance role for shell access without SSH
- User data that installs Docker, Git, and the Docker Compose CLI plugin
- An optional AWS Budget alert

It intentionally does **not** create:

- An Application Load Balancer
- NAT Gateway
- ECS Fargate
- RDS PostgreSQL
- CloudFront or S3
- WAF, backups, Multi-AZ, or TLS

The API, web, and PostgreSQL are expected to run on the instance through a Docker Compose
file that you add under `/opt/techkraft`. There is no managed database or backup policy.

## Cost warning

AWS Free Tier eligibility depends on the account, region, and time since account creation.
This sandbox avoids the most expensive managed services, but it can still incur charges for
EC2, EBS, public IPv4 addressing, data transfer, or optional add-ons. A budget alerts; it
does not cap spend.

Do not run this as production. Do not store customer data here.

## Usage

```bash
cd infra/terraform/environments/free-account
cp terraform.tfvars.example terraform.tfvars
# edit region, CIDRs, key_name, budget email, and instance settings
terraform init -backend=false
terraform validate
terraform plan
```

Do **not** run `terraform apply` until you have reviewed the plan, cost, security group
rules, and your AWS account's free-tier status. No apply was run while creating this
scaffold.

Validation performed: `terraform fmt -check`, `terraform validate`, and `bash -n
user-data.sh` passed. The user-data script was not executed on an EC2 instance.

## Access

SSM is preferred:

```bash
terraform output -raw ssm_session_command
```

SSH is disabled unless `key_name` is set and `ssh_cidr` is a non-empty CIDR. If SSM opens
as `ssm-user`, run `sudo su - ec2-user` before using `/opt/techkraft` or the `docker`
group.

## State

Local state is used by default to keep the sandbox simple. Do not commit state or
`terraform.tfvars`. Configure an encrypted, access-controlled backend before shared use.

## Notes

- The public IP can change if the instance is stopped and started.
- The AMI data source uses the latest Amazon Linux 2023 x86_64 image, so a later plan may
  propose replacement. Pin `ami_id` after the first apply if you want stability.
- If you switch to an ARM instance type, supply a matching ARM AMI through `ami_id`.
- `root_volume_size` is capped at 30 GiB for this sandbox.
- This environment is not part of the assignment's production architecture.
