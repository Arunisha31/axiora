

resource "aws_ecr_repository" "create_ecr" {
  for_each             = toset(var.repository_names)
  name                 = "${var.project_name}/${each.key}"
  image_tag_mutability = "IMMUTABLE"
  image_scanning_configuration {
    scan_on_push = true
  }
  tags = {
    name = "${var.project_name}/${each.key}"
  }
}

