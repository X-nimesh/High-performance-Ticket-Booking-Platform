variable "name" {
  description = "Name prefix for networking resources."
  type        = string
}

variable "vpc_cidr" {
  description = "VPC CIDR block."
  type        = string
  default     = "10.0.0.0/16"
}

variable "public_subnet_cidrs" {
  description = "Public subnet CIDRs, one per availability zone."
  type        = list(string)
}

variable "private_subnet_cidrs" {
  description = "Private subnet CIDRs, one per availability zone."
  type        = list(string)
}

variable "single_nat_gateway" {
  description = "Use one NAT gateway instead of one per AZ. Cost and resilience trade-off is reserved for human review."
  type        = bool
  default     = true
}

variable "enable_nat_gateway" {
  description = "Create NAT gateways so private tasks can reach ECR, Secrets Manager, and CloudWatch."
  type        = bool
  default     = true
}

variable "app_port" {
  description = "Container port exposed to the ALB."
  type        = number
  default     = 3000
}

variable "allowed_alb_ingress_cidrs" {
  description = "CIDRs allowed to reach the public ALB. Restrict at the edge where possible."
  type        = list(string)
  default     = ["0.0.0.0/0"]
}

variable "tags" {
  description = "Common resource tags."
  type        = map(string)
  default     = {}
}
