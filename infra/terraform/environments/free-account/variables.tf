variable "project_name" {
  description = "Name prefix for the free-account sandbox."
  type        = string
  default     = "techkraft-booking-sandbox"
}

variable "aws_region" {
  description = "AWS region for the sandbox. Free-tier eligibility varies by region."
  type        = string
  default     = "us-east-1"
}

variable "vpc_cidr" {
  description = "CIDR block for the sandbox VPC."
  type        = string
  default     = "10.20.0.0/16"
}

variable "public_subnet_cidr" {
  description = "CIDR block for the single public subnet."
  type        = string
  default     = "10.20.1.0/24"
}

variable "instance_type" {
  description = "EC2 instance type. t3.micro is commonly free-tier eligible when the account/region qualifies."
  type        = string
  default     = "t3.micro"
}

variable "ami_id" {
  description = "Optional AMI override. Empty uses the latest Amazon Linux 2023 x86_64 AMI."
  type        = string
  default     = ""
}

variable "root_volume_size" {
  description = "Root EBS volume size in GiB. Keep within any free-tier allowance you have."
  type        = number
  default     = 20

  validation {
    condition     = var.root_volume_size >= 8 && var.root_volume_size <= 30
    error_message = "root_volume_size must be between 8 and 30 GiB for this sandbox."
  }
}

variable "key_name" {
  description = "Optional existing EC2 key pair name. Empty disables SSH; use SSM Session Manager."
  type        = string
  default     = ""
}

variable "ssh_cidr" {
  description = "Optional CIDR allowed to SSH to the instance. Empty disables SSH ingress."
  type        = string
  default     = ""
}

variable "http_cidr" {
  description = "CIDR allowed to reach HTTP port 80. Restrict this for anything shared."
  type        = string
  default     = "0.0.0.0/0"
}

variable "enable_budget" {
  description = "Create an AWS Budget for cost visibility. A budget alerts; it does not cap spend."
  type        = bool
  default     = true
}

variable "monthly_budget_usd" {
  description = "Monthly AWS Budget limit in USD."
  type        = number
  default     = 5

  validation {
    condition     = var.monthly_budget_usd > 0
    error_message = "monthly_budget_usd must be greater than zero."
  }
}

variable "budget_notification_email" {
  description = "Optional email for budget alerts. Empty still creates the budget without notifications."
  type        = string
  default     = ""
}
