output "alb_tg_arn" {
  value = var.enable_alb ? aws_lb_target_group.alb_tg[0].arn : null
}

output "alb_tg_suufix" {
  value = var.enable_alb ? aws_lb_target_group.alb_tg[0].arn_suffix : null
}

output "alb_tf_id" {
  value = var.enable_alb ? aws_lb_target_group.alb_tg[0].id : null
}