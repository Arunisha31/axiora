output "repository_arn" {
  value = module.ecr.repository_arn
}

output "repository_url" {
  value = module.ecr.repository_url
}

output "registry_ids" {
  value = module.ecr.registry_ids
}

output "vpc_arn" {
  value = module.vpc.vpc_arn
}

output "vpc_id" {
  value = module.vpc.vpc_id
}

output "public_subnet_arn" {
  value = module.subnets.public_subnet_arn
}

output "public_subnet_id" {
  value = module.subnets.public_subnet_id
}

output "private_subnet_arn" {
  value = module.subnets.private_subnet_arn
}

output "private_subnet_id" {
  value = module.subnets.private_subnet_id
}

output "igw_id" {
  value = module.igw.igw_id
}

output "igw_arn" {
  value = module.igw.igw_arn
}

output "route_table_id" {
  value = module.route_table.route_table_id
}

output "route_table_arn" {
  value = module.route_table.route_table_arn
}

output "route_table_id_private" {
  value = module.route_table.route_table_id_private
}

output "route_table_arn_private" {
  value = module.route_table.route_table_arn_private
}