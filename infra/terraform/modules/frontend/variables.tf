variable "name" {
  description = "Name prefix for frontend resources."
  type        = string
}

variable "acm_certificate_arn" {
  description = "Optional ACM certificate ARN in us-east-1 for a custom CloudFront domain."
  type        = string
  default     = ""
}

variable "domain_aliases" {
  description = "Optional custom domain aliases for CloudFront."
  type        = list(string)
  default     = []
}

variable "price_class" {
  description = "CloudFront price class. Cost/latency trade-off is human-owned."
  type        = string
  default     = "PriceClass_100"
}

variable "tags" {
  description = "Common resource tags."
  type        = map(string)
  default     = {}
}
