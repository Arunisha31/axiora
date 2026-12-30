resource "aws_internet_gateway" "gw" {
  vpc_id = var.vpc_id
  tags = {
    Name        = "${var.project_name}-${var.Environment}-igw"
    Project     = var.project_name
    Environment = var.Environment
  }
}