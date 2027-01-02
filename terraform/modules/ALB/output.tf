output "lb_arn" {
  value = var.enable_alb ? aws_lb.alb[0].arn : null
}

output "lb_zone_id" {
  value = var.enable_alb ? aws_lb.alb[0].zone_id : null
}

output "lb_dns_name" {
  value = var.enable_alb ? aws_lb.alb[0].dns_name : null
}

output "arn_suffix" {
  value = var.enable_alb ? aws_lb.alb[0].arn_suffix : null
}