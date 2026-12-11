variable "project_name" {
  description = "Name prefix for all resources."
  type        = string
  default     = "techkraft-booking"
}

variable "aws_region" {
  description = "AWS region. Multi-region deployment is a human decision."
  type        = string
  default     = "us-east-1"
}

variable "github_repo" {
  description = "GitHub repository allowed to assume the deploy role, as owner/repo."
  type        = string
}

variable "github_environment" {
  description = "GitHub environment that gates the deploy role."
  type        = string
  default     = "production"
}

variable "create_github_oidc_provider" {
  description = "Create the GitHub OIDC provider. Set false if it already exists in the account."
  type        = bool
  default     = true
}

variable "github_oidc_provider_arn" {
  description = "Existing GitHub OIDC provider ARN when create_github_oidc_provider is false."
  type        = string
  default     = ""
}

variable "vpc_cidr" {
  description = "VPC CIDR."
  type        = string
  default     = "10.0.0.0/16"
}

variable "public_subnet_cidrs" {
  description = "Public subnet CIDRs (ALB), one per AZ."
  type        = list(string)
  default     = ["10.0.1.0/24", "10.0.2.0/24"]
}

variable "private_subnet_cidrs" {
  description = "Private subnet CIDRs (ECS and RDS), one per AZ."
  type        = list(string)
  default     = ["10.0.11.0/24", "10.0.12.0/24"]
}

variable "single_nat_gateway" {
  description = "Use one NAT gateway instead of one per AZ. Cost/resilience trade-off is human-owned."
  type        = bool
  default     = true
}

variable "allowed_alb_ingress_cidrs" {
  description = "CIDRs allowed to reach the public ALB."
  type        = list(string)
  default     = ["0.0.0.0/0"]
}

variable "container_image_tag" {
  description = "Immutable image tag. Deployment workflow supplies a commit SHA."
  type        = string
  default     = "bootstrap"
}

variable "container_cpu" {
  description = "Provisional Fargate CPU units."
  type        = number
  default     = 512
}

variable "container_memory" {
  description = "Provisional Fargate memory MiB."
  type        = number
  default     = 1024
}

variable "desired_count" {
  description = "Initial ECS task count."
  type        = number
  default     = 2
}

variable "min_capacity" {
  description = "Provisional autoscaling minimum."
  type        = number
  default     = 2
}

variable "max_capacity" {
  description = "Provisional autoscaling maximum."
  type        = number
  default     = 10
}

variable "cpu_target_utilization" {
  description = "Provisional autoscaling CPU target percentage."
  type        = number
  default     = 70
}

variable "memory_target_utilization" {
  description = "Provisional autoscaling memory target percentage."
  type        = number
  default     = 70
}

variable "db_instance_class" {
  description = "RDS instance class. Production sizing is human-owned."
  type        = string
  default     = "db.t4g.micro"
}

variable "db_allocated_storage" {
  description = "Initial RDS storage in GiB."
  type        = number
  default     = 20
}

variable "db_max_allocated_storage" {
  description = "Maximum RDS storage in GiB."
  type        = number
  default     = 100
}

variable "db_name" {
  description = "Application database name."
  type        = string
  default     = "booking"
}

variable "db_master_username" {
  description = "RDS master username. Password is managed in Secrets Manager."
  type        = string
  default     = "booking"
}

variable "db_multi_az" {
  description = "Enable Multi-AZ RDS for production."
  type        = bool
  default     = true
}

variable "db_backup_retention_days" {
  description = "RDS backup retention in days. Recovery targets are human-owned."
  type        = number
  default     = 7
}

variable "db_deletion_protection" {
  description = "Protect the database from accidental deletion."
  type        = bool
  default     = true
}

variable "db_skip_final_snapshot" {
  description = "Skip final snapshot on destroy. Keep false for production."
  type        = bool
  default     = false
}

variable "db_performance_insights_enabled" {
  description = "Enable RDS Performance Insights."
  type        = bool
  default     = false
}

variable "db_kms_key_id" {
  description = "Optional customer-managed KMS key for RDS storage."
  type        = string
  default     = null
}

variable "alb_certificate_arn" {
  description = "ACM certificate ARN for the ALB. Empty means HTTP-only scaffold."
  type        = string
  default     = ""
}

variable "frontend_acm_certificate_arn" {
  description = "ACM certificate ARN in us-east-1 for CloudFront custom domains."
  type        = string
  default     = ""
}

variable "frontend_domain_aliases" {
  description = "Custom frontend domain aliases."
  type        = list(string)
  default     = []
}

variable "cloudfront_price_class" {
  description = "CloudFront price class."
  type        = string
  default     = "PriceClass_100"
}

variable "cors_origin" {
  description = "Explicit CORS origin for the API. Empty uses the CloudFront domain."
  type        = string
  default     = ""
}

variable "log_retention_days" {
  description = "CloudWatch log retention in days."
  type        = number
  default     = 30
}

variable "otel_enabled" {
  description = "Enable OTLP trace export. Requires a reachable collector/backend not provisioned here."
  type        = bool
  default     = false
}

variable "otel_collector_endpoint" {
  description = "OTLP HTTP endpoint used when otel_enabled is true. Not provisioned by this scaffold."
  type        = string
  default     = ""
}

variable "rds_connection_threshold" {
  description = "Provisional CloudWatch RDS connection alarm threshold."
  type        = number
  default     = 80
}

variable "enable_execute_command" {
  description = "Enable ECS Exec for debugging."
  type        = bool
  default     = false
}

variable "enable_container_insights" {
  description = "Enable ECS Container Insights."
  type        = bool
  default     = true
}
