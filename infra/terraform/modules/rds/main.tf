resource "aws_db_subnet_group" "this" {
  name       = "${var.name}-db"
  subnet_ids = var.subnet_ids

  tags = merge(var.tags, { Name = "${var.name}-db" })
}

# #nimesh_here
# TODO: Review production sizing, IOPS, backup retention, recovery targets,
# maintenance window, and Multi-AZ cost. These defaults are scaffolding only.
# #nimesh_end_here
resource "aws_db_instance" "this" {
  identifier = "${var.name}-postgres"

  engine         = "postgres"
  engine_version = "16"
  instance_class = var.instance_class

  allocated_storage     = var.allocated_storage
  max_allocated_storage = var.max_allocated_storage
  storage_type          = "gp3"
  storage_encrypted     = true
  kms_key_id            = var.kms_key_id

  db_name  = var.db_name
  username = var.master_username
  port     = 5432

  manage_master_user_password = true

  multi_az                  = var.multi_az
  publicly_accessible       = false
  vpc_security_group_ids    = var.security_group_ids
  db_subnet_group_name      = aws_db_subnet_group.this.name
  backup_retention_period   = var.backup_retention_days
  deletion_protection       = var.deletion_protection
  skip_final_snapshot       = var.skip_final_snapshot
  final_snapshot_identifier = var.skip_final_snapshot ? null : "${var.name}-final"
  copy_tags_to_snapshot     = true

  auto_minor_version_upgrade   = true
  apply_immediately            = false
  performance_insights_enabled = var.performance_insights_enabled

  enabled_cloudwatch_logs_exports = ["postgresql"]

  tags = var.tags
}
