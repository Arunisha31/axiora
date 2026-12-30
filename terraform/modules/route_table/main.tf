resource "aws_route_table" "route_table" {
  vpc_id = var.vpc_id
  tags = {
    Name        = "${var.project_name}-${var.Environment}-rt"
    Project     = var.project_name
    Environment = var.Environment
  }
}

resource "aws_route" "public_internet" {
  gateway_id             = var.gateway_id
  destination_cidr_block = "0.0.0.0/0"
  route_table_id         = aws_route_table.route_table.id
}

resource "aws_route_table_association" "route_table_association_subnets" {
  for_each       = var.subnets
  subnet_id      = each.value
  route_table_id = aws_route_table.route_table.id
}


resource "aws_route_table" "private_route_table" {
  vpc_id = var.vpc_id
  tags = {
    Name        = "${var.project_name}-${var.Environment}-rt-pvt"
    Project     = var.project_name
    Environment = var.Environment
  }
}

resource "aws_route_table_association" "route_table_association_subnets_pvt" {
  for_each       = var.subnets_pvt
  subnet_id      = each.value
  route_table_id = aws_route_table.private_route_table.id
}

