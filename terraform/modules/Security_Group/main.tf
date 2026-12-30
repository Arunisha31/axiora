resource "aws_security_group" "sg" {
  name        = "${var.project_name}-${var.Environment}-${var.security_group_name}-sg"
  description = var.description
  vpc_id      = var.vpc_id

  tags = {
    Name        = "${var.project_name}-${var.Environment}-${var.security_group_name}-sg"
    Project     = var.project_name
    Environment = var.Environment
  }
}

resource "aws_vpc_security_group_ingress_rule" "ingress" {
  for_each = var.ingress_rules

  security_group_id            = aws_security_group.sg.id
  cidr_ipv4                    = each.value.cidr_ipv4
  referenced_security_group_id = each.value.referenced_security_group_id
  from_port                    = each.value.from_port
  to_port                      = each.value.to_port
  ip_protocol                  = each.value.ip_protocol
  description                  = each.value.description
}

resource "aws_vpc_security_group_egress_rule" "egress" {
  for_each = var.egress_rules

  security_group_id            = aws_security_group.sg.id
  cidr_ipv4                    = each.value.cidr_ipv4
  referenced_security_group_id = each.value.referenced_security_group_id
  from_port                    = each.value.from_port
  to_port                      = each.value.to_port
  ip_protocol                  = each.value.ip_protocol
  description                  = each.value.description
}