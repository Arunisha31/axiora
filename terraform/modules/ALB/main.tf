resource "aws_lb" "alb" {
  count              = var.enable_alb ? 1 : 0
  name               = "${var.project_name}-${var.Environment}-LB"
  internal           = false
  load_balancer_type = var.LB_type
  security_groups    = var.sg
  subnets            = var.subnets

  enable_deletion_protection = false

  access_logs {
    bucket  = var.s3_bucket
    prefix  = var.s3_prefix
    enabled = true
  }
  ip_address_type = "ipv4"

  tags = {
    Name        = "${var.project_name}-${var.Environment}-LB"
    Environment = var.Environment
    Project     = var.project_name
  }
}