resource "aws_lb_listener" "front_end" {
  count             = var.enable_alb ? 1 : 0
  load_balancer_arn = var.lb_arn
  port              = var.listener_port
  protocol          = var.protocol
  ssl_policy        = var.protocol == "HTTPS" ? var.ssl_policy : null
  certificate_arn   = var.protocol == "HTTPS" ? var.certificate_arn : null

  default_action {
    type             = var.type_action
    target_group_arn = var.tg_arn
  }

  tags = {
    Name        = "${var.project_name}-${var.Environment}-lb-listerner"
    Project     = var.project_name
    Environment = var.Environment
  }
}