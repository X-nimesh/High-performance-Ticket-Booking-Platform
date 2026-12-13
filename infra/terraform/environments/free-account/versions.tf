terraform {
  required_version = ">= 1.6.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.60"
    }
  }

  # This sandbox intentionally uses local state to keep setup simple. Do not share this
  # state or commit it. Configure an encrypted, access-controlled backend before using it
  # for anything beyond a disposable personal sandbox.
  #
  # backend "s3" {
  #   bucket         = "REPLACE_WITH_STATE_BUCKET"
  #   key            = "techkraft-booking/free-account/terraform.tfstate"
  #   region         = "REPLACE_WITH_REGION"
  #   encrypt        = true
  #   dynamodb_table = "REPLACE_WITH_LOCK_TABLE"
  # }
}
