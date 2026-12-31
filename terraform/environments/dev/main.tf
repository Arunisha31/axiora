module "ecr" {
  source           = "../../modules/ecr"
  region           = var.region
  repository_names = var.repository_names
  project_name     = var.project_name
  retention_days   = var.retention_days
}

module "vpc" {
  source         = "../../modules/vpc"
  cidr_block_vpc = var.cidr_block_vpc
  project_name   = var.project_name
  environment    = var.environment
}

module "subnets" {
  source          = "../../modules/subnets"
  project_name    = var.project_name
  Environment     = var.environment
  vpc_id          = module.vpc.vpc_id
  private_subnets = var.private_subnets
  public_subnets  = var.public_subnets
}

module "igw" {
  source       = "../../modules/IGW"
  project_name = var.project_name
  Environment  = var.environment
  vpc_id       = module.vpc.vpc_id
}

module "route_table" {
  source       = "../../modules/route_table"
  project_name = var.project_name
  Environment  = var.environment
  vpc_id       = module.vpc.vpc_id
  subnets      = module.subnets.public_subnet_id
  gateway_id   = module.igw.igw_id
  subnets_pvt  = module.subnets.private_subnet_id
}

module "alb_security_group" {
  source = "../../modules/Security_Group"

  project_name        = var.project_name
  Environment         = var.environment
  security_group_name = "alb"
  description         = "Security group for AXIORA ALB"
  vpc_id              = module.vpc.vpc_id

  ingress_rules = {
    http = {
      cidr_ipv4   = "0.0.0.0/0"
      from_port   = 80
      to_port     = 80
      ip_protocol = "tcp"
      description = "Allow HTTP traffic"
    }

    https = {
      cidr_ipv4   = "0.0.0.0/0"
      from_port   = 443
      to_port     = 443
      ip_protocol = "tcp"
      description = "Allow HTTPS traffic"
    }
  }

  egress_rules = {
    all_traffic = {
      cidr_ipv4   = "0.0.0.0/0"
      ip_protocol = "-1"
    }
  }
}

module "iam_role" {
  source       = "../../modules/iam"
  project_name = var.project_name
  Environment  = var.environment
}

module "ec2_security_group" {
  source = "../../modules/ec2_security_group"

  project_name          = var.project_name
  Environment           = var.environment
  vpc_id                = module.vpc.vpc_id
  alb_security_group_id = module.alb_security_group.security_group_id
  application_port      = var.application_port
}

module "ec2" {
  source                      = "../../modules/ec2"
  project_name                = var.project_name
  Environment                 = var.environment
  volume_size                 = var.volume_size
  volume_type                 = var.volume_type
  security_group_ids          = [module.ec2_security_group.security_group_id]
  public_subnets_id           = module.subnets.public_subnet_id["public-1"]
  instance_profile            = module.iam_role.intence_profile_name
  instance_type               = var.instance_type
  associate_public_ip_address = var.associate_public_ip_address

  depends_on = [module.route_table]
}