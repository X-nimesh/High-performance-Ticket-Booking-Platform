provider "aws" {
  region = var.aws_region

  default_tags {
    tags = local.tags
  }
}

data "aws_availability_zones" "available" {
  state = "available"
}

data "aws_ami" "al2023" {
  most_recent = true
  owners      = ["amazon"]

  filter {
    name   = "name"
    values = ["al2023-ami-2023.*-x86_64"]
  }

  filter {
    name   = "virtualization-type"
    values = ["hvm"]
  }

  filter {
    name   = "state"
    values = ["available"]
  }
}

locals {
  tags = {
    Project     = var.project_name
    Environment = "free-sandbox"
    ManagedBy   = "terraform"
    Owner       = "techkraft-assignment"
  }

  ami_id = var.ami_id != "" ? var.ami_id : data.aws_ami.al2023.id
}
