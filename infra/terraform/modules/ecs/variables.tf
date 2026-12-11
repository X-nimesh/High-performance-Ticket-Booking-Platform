variable "name" {
  description = "ECS cluster/service name prefix."
  type        = string
}

variable "vpc_id" {
  description = "VPC ID."
  type        = string
}

variable "public_subnet_ids" {
  description = "Public subnets for the ALB."
  type        = list(string)
}

variable "private_subnet_ids" {
  description = "Private subnets for Fargate tasks."
  type        = list(string)
}

variable "alb_security_group_id" {
  description = "ALB security group ID."
  type        = string
}

variable "task_security_group_id" {
  description = "ECS task security group ID."
  type        = string
}

variable "container_image" {
  description = "Immutable container image reference, normally ECR repository URL plus a commit SHA tag."
  type        = string
}

variable "container_port" {
  description = "API container port."
  type        = number
  default     = 3000
}

variable "cpu" {
  description = "Fargate task CPU units."
  type        = number
  default     = 512
}

variable "memory" {
  description = "Fargate task memory in MiB."
  type        = number
  default     = 1024
}

variable "desired_count" {
  description = "Initial task count."
  type        = number
  default     = 2
}

variable "min_capacity" {
  description = "Autoscaling minimum task count."
  type        = number
  default     = 2
}

variable "max_capacity" {
  description = "Autoscaling maximum task count."
  type        = number
  default     = 10
}

variable "cpu_target_utilization" {
  description = "Target CPU utilization percentage for autoscaling."
  type        = number
  default     = 70
}

variable "memory_target_utilization" {
  description = "Target memory utilization percentage for autoscaling."
  type        = number
  default     = 70
}

variable "execution_role_arn" {
  description = "ECS task execution role ARN."
  type        = string
}

variable "task_role_arn" {
  description = "ECS application task role ARN."
  type        = string
}

variable "environment" {
  description = "Non-secret environment variables for the API container."
  type        = map(string)
  default     = {}
}

variable "secrets" {
  description = "Secret environment variables mapped to Secrets Manager valueFrom references."
  type        = map(string)
  default     = {}
}

variable "health_check_path" {
  description = "ALB target group health check path."
  type        = string
  default     = "/api/health/ready"
}

variable "certificate_arn" {
  description = "Optional ACM certificate ARN. When empty, only HTTP is created."
  type        = string
  default     = ""
}

variable "log_retention_days" {
  description = "CloudWatch log retention in days."
  type        = number
  default     = 30
}

variable "enable_container_insights" {
  description = "Enable ECS Container Insights. Cost trade-off is human-owned."
  type        = bool
  default     = true
}

variable "enable_execute_command" {
  description = "Enable ECS Exec for operational debugging. Security trade-off is human-owned."
  type        = bool
  default     = false
}

variable "tags" {
  description = "Common resource tags."
  type        = map(string)
  default     = {}
}
