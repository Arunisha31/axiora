resource "aws_ecr_lifecycle_policy" "ecr_lifecycle" {
  for_each   = aws_ecr_repository.create_ecr
  repository = each.value.name

  policy = jsonencode(
    {
      "rules" : [
        {
          "rulePriority" : 1,
          "description" : "Expire images older than ${var.retention_days} days",
          "selection" : {
            "tagStatus" : "untagged",
            "countType" : "sinceImagePushed",
            "countUnit" : "days",
            "countNumber" : var.retention_days
          },
          "action" : {
            "type" : "expire"
          }
        }
      ]
    }
  )
}