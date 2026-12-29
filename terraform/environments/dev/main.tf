module "ecr" {
  source           = "../../modules/ecr"
  region           = var.region
  repository_names = var.repository_names
  project_name     = var.project_name
  retention_days   = var.retention_days
}