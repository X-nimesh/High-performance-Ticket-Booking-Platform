variable "name" {
  description = "Role name prefix."
  type        = string
}

variable "github_repo" {
  description = "GitHub repository allowed to assume the deployment role, for example owner/repo. Never hardcode account credentials."
  type        = string
}

variable "github_environment" {
  description = "GitHub environment name allowed to assume the deployment role."
  type        = string
  default     = "production"
}

variable "create_github_oidc_provider" {
  description = "Create the GitHub OIDC provider. Set false when the account already has one."
  type        = bool
  default     = true
}

variable "github_oidc_provider_arn" {
  description = "Existing GitHub OIDC provider ARN when create_github_oidc_provider is false."
  type        = string
  default     = ""
}

variable "ecr_repository_arn" {
  description = "ECR repository ARN the deployment role may push to."
  type        = string
}

variable "frontend_bucket_arn" {
  description = "Frontend S3 bucket ARN."
  type        = string
}

variable "cloudfront_distribution_arn" {
  description = "CloudFront distribution ARN for cache invalidations."
  type        = string
}

variable "db_secret_arn" {
  description = "RDS-managed Secrets Manager secret ARN injected into the task."
  type        = string
}

variable "ecs_cluster_name" {
  description = "ECS cluster name used to construct the service ARN."
  type        = string
}

variable "ecs_service_name" {
  description = "ECS service name used to construct the service ARN."
  type        = string
}

variable "tags" {
  description = "Common resource tags."
  type        = map(string)
  default     = {}
}
