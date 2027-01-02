resource "aws_lb_target_group" "alb_tg" {
  count                = var.enable_alb ? 1 : 0
  name                 = "${var.project_name}-${var.Environment}-alb-tg"
  port                 = var.application_port
  protocol             = var.protocol
  vpc_id               = var.vpc_id
  target_type          = var.target_type
  deregistration_delay = var.deregistration_delay
  health_check {
    healthy_threshold   = var.healthy_threshold
    port                = var.application_port
    unhealthy_threshold = var.unhealthy_threshold
    protocol            = "HTTP"
    matcher             = "200"
    path                = "/"
    interval            = 30
    timeout             = 5
  }

  tags = {
    Name        = "${var.project_name}-${var.Environment}-alb-tg"
    Environment = var.Environment
    Project     = var.project_name
  }
}

resource "aws_lb_target_group_attachment" "tg_attachment" {
  count            = var.enable_alb ? 1 : 0
  target_group_arn = aws_lb_target_group.alb_tg[count.index].arn
  target_id        = var.ec2_id
  port             = var.application_port
}