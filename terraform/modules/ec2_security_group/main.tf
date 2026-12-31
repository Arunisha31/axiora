resource "aws_security_group" "ec2_sg" {
  name        = "${var.project_name}-${var.Environment}-ec2-sg"
  description = "Security group for AXIORA EC2"
  vpc_id      = var.vpc_id

  tags = {
    Name        = "${var.project_name}-${var.Environment}-ec2-sg"
    Project     = var.project_name
    Environment = var.Environment
  }
}

resource "aws_vpc_security_group_ingress_rule" "allow_alb" {
  security_group_id            = aws_security_group.ec2_sg.id
  referenced_security_group_id = var.alb_security_group_id

  from_port   = var.application_port
  to_port     = var.application_port
  ip_protocol = "tcp"
  description = "Allow application traffic from ALB"
}

resource "aws_vpc_security_group_egress_rule" "allow_outbound" {
  security_group_id = aws_security_group.ec2_sg.id
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "-1"
  description       = "Allow outbound traffic"
}