terraform {
  required_version = ">= 1.6.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.60"
    }
  }

  # Remote state is intentionally not configured by this scaffold. Configure an
  # encrypted, access-controlled backend before any shared use. Do not commit state.
  #
  # backend "s3" {
  #   bucket         = "REPLACE_WITH_STATE_BUCKET"
  #   key            = "techkraft-booking/production/terraform.tfstate"
  #   region         = "REPLACE_WITH_REGION"
  #   encrypt        = true
  #   dynamodb_table = "REPLACE_WITH_LOCK_TABLE"
  # }
}
