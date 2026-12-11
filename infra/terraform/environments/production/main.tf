locals {
  ecs_cluster_name = "${var.project_name}-cluster"
  ecs_service_name = "${var.project_name}-api"

  # #nimesh_here
  # TODO: Review the provisional database pool, timeout, rate-limit, and overload
  # values below. They are scaffolding defaults, not production policy decisions.
  # #nimesh_end_here
  api_environment = {
    NODE_ENV                 = "production"
    PORT                     = "3000"
    LOG_LEVEL                = "info"
    DB_POOL_MAX              = "10"
    DB_CONNECTION_TIMEOUT_MS = "5000"
    DB_IDLE_TIMEOUT_MS       = "30000"
    DB_STATEMENT_TIMEOUT_MS  = "5000"
    DB_LOCK_TIMEOUT_MS       = "2000"
    REQUEST_TIMEOUT_MS       = "15000"
    MAX_CONCURRENT_REQUESTS  = "200"
    RATE_LIMIT_MAX           = "100"
    RATE_LIMIT_WINDOW_MS     = "60000"
    METRICS_ENABLED          = "true"
    OTEL_ENABLED             = var.otel_enabled ? "true" : "false"
  }
}

module "networking" {
  source = "../../modules/networking"

  name                      = var.project_name
  vpc_cidr                  = var.vpc_cidr
  public_subnet_cidrs       = var.public_subnet_cidrs
  private_subnet_cidrs      = var.private_subnet_cidrs
  single_nat_gateway        = var.single_nat_gateway
  allowed_alb_ingress_cidrs = var.allowed_alb_ingress_cidrs

  tags = local.tags
}

module "ecr" {
  source = "../../modules/ecr"

  name = var.project_name
  tags = local.tags
}

module "frontend" {
  source = "../../modules/frontend"

  name                = var.project_name
  acm_certificate_arn = var.frontend_acm_certificate_arn
  domain_aliases      = var.frontend_domain_aliases
  price_class         = var.cloudfront_price_class

  tags = local.tags
}

module "rds" {
  source = "../../modules/rds"

  name                         = var.project_name
  subnet_ids                   = module.networking.private_subnet_ids
  security_group_ids           = [module.networking.rds_security_group_id]
  instance_class               = var.db_instance_class
  allocated_storage            = var.db_allocated_storage
  max_allocated_storage        = var.db_max_allocated_storage
  db_name                      = var.db_name
  master_username              = var.db_master_username
  multi_az                     = var.db_multi_az
  backup_retention_days        = var.db_backup_retention_days
  deletion_protection          = var.db_deletion_protection
  skip_final_snapshot          = var.db_skip_final_snapshot
  performance_insights_enabled = var.db_performance_insights_enabled
  kms_key_id                   = var.db_kms_key_id

  tags = local.tags
}

module "iam" {
  source = "../../modules/iam"

  name                        = var.project_name
  github_repo                 = var.github_repo
  github_environment          = var.github_environment
  create_github_oidc_provider = var.create_github_oidc_provider
  github_oidc_provider_arn    = var.github_oidc_provider_arn
  ecr_repository_arn          = module.ecr.repository_arn
  frontend_bucket_arn         = module.frontend.bucket_arn
  cloudfront_distribution_arn = module.frontend.distribution_arn
  db_secret_arn               = module.rds.master_user_secret_arn
  ecs_cluster_name            = local.ecs_cluster_name
  ecs_service_name            = local.ecs_service_name

  tags = local.tags
}

module "ecs" {
  source = "../../modules/ecs"

  name                   = var.project_name
  vpc_id                 = module.networking.vpc_id
  public_subnet_ids      = module.networking.public_subnet_ids
  private_subnet_ids     = module.networking.private_subnet_ids
  alb_security_group_id  = module.networking.alb_security_group_id
  task_security_group_id = module.networking.ecs_tasks_security_group_id

  container_image           = "${module.ecr.repository_url}:${var.container_image_tag}"
  container_port            = 3000
  cpu                       = var.container_cpu
  memory                    = var.container_memory
  desired_count             = var.desired_count
  min_capacity              = var.min_capacity
  max_capacity              = var.max_capacity
  cpu_target_utilization    = var.cpu_target_utilization
  memory_target_utilization = var.memory_target_utilization

  execution_role_arn = module.iam.ecs_execution_role_arn
  task_role_arn      = module.iam.ecs_task_role_arn

  environment = merge(local.api_environment, {
    CORS_ORIGIN                 = var.cors_origin != "" ? var.cors_origin : "https://${module.frontend.distribution_domain_name}"
    DB_HOST                     = module.rds.address
    DB_PORT                     = tostring(module.rds.port)
    DB_NAME                     = var.db_name
    DB_USER                     = var.db_master_username
    OTEL_EXPORTER_OTLP_ENDPOINT = var.otel_collector_endpoint
  })

  secrets = {
    DB_PASSWORD = "${module.rds.master_user_secret_arn}:password::"
  }

  certificate_arn           = var.alb_certificate_arn
  health_check_path         = "/api/health/ready"
  log_retention_days        = var.log_retention_days
  enable_container_insights = var.enable_container_insights
  enable_execute_command    = var.enable_execute_command

  tags = local.tags
}

module "observability" {
  source = "../../modules/observability"

  name                     = var.project_name
  alb_arn_suffix           = module.ecs.alb_arn_suffix
  target_group_arn_suffix  = module.ecs.target_group_arn_suffix
  ecs_cluster_name         = module.ecs.cluster_name
  ecs_service_name         = module.ecs.service_name
  rds_instance_id          = module.rds.instance_id
  rds_connection_threshold = var.rds_connection_threshold
  min_task_count           = var.min_capacity

  tags = local.tags
}
