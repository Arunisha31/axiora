output "listener_arn" {
  value = var.enable_alb ? aws_lb_listener.front_end[0].arn : null
}