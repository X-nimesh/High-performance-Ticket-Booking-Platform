output "aws_account_id" {
  value = data.aws_caller_identity.current.account_id
}

output "alb_dns_name" {
  value = module.ecs.alb_dns_name
}

output "alb_https_enabled" {
  value = module.ecs.https_enabled
}

output "cloudfront_domain_name" {
  value = module.frontend.distribution_domain_name
}

output "frontend_bucket_name" {
  value = module.frontend.bucket_name
}

output "cloudfront_distribution_id" {
  value = module.frontend.distribution_id
}

output "ecr_repository_url" {
  value = module.ecr.repository_url
}

output "rds_endpoint" {
  value = module.rds.endpoint
}

output "ecs_cluster_name" {
  value = module.ecs.cluster_name
}

output "ecs_service_name" {
  value = module.ecs.service_name
}

output "log_group_name" {
  value = module.ecs.log_group_name
}

output "github_deploy_role_arn" {
  value = module.iam.github_deploy_role_arn
}

output "alarm_topic_arn" {
  value = module.observability.alarm_topic_arn
}
