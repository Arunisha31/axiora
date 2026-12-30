resource "aws_subnet" "public_subnets" {

  for_each                = var.public_subnets
  vpc_id                  = var.vpc_id
  cidr_block              = each.value.cidr_block
  availability_zone       = each.value.availability_zone
  map_public_ip_on_launch = true
  tags = {
    Name         = "${var.project_name}-${each.key}-public"
    Project_name = var.project_name
    Environment  = var.Environment
  }
}

resource "aws_subnet" "private_subnets" {
  for_each                = var.private_subnets
  vpc_id                  = var.vpc_id
  cidr_block              = each.value.cidr_block
  availability_zone       = each.value.availability_zone
  map_public_ip_on_launch = false
  tags = {
    Name         = "${var.project_name}-${each.key}-private"
    Project_name = var.project_name
    Environment  = var.Environment
  }
}