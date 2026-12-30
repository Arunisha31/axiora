output "public_subnet_arn" {
  value = {
    for key, subnets in aws_subnet.public_subnets :
    key => subnets.arn
  }
}

output "private_subnet_arn" {
  value = {
    for key, subnets in aws_subnet.private_subnets :
    key => subnets.arn
  }
}

output "public_subnet_id" {
  value = {
    for key, subnets in aws_subnet.public_subnets :
    key => subnets.id
  }
}

output "private_subnet_id" {
  value = {
    for key, subnets in aws_subnet.private_subnets :
    key => subnets.id
  }
}