output "repository_arn" {
  value = {
    for key, repo in aws_ecr_repository.create_ecr :
    key => repo.arn
  }
}

output "repository_url" {
  value = {
    for key, repo in aws_ecr_repository.create_ecr :
    key => repo.repository_url
  }
}

output "registry_ids" {
  value = {
    for key, repo in aws_ecr_repository.create_ecr :
    key => repo.registry_id
  }
}