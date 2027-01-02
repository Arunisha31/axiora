variable "project_name" {
  type = string
}

variable "Environment" {
  type = string
}

variable "sg" {
  type = list(string)
}

variable "subnets" {
  type = list(string)
}

variable "s3_bucket" {
  type = string
}

variable "s3_prefix" {
  type = string
}

variable "LB_type" {
  type    = string
  default = "application"

  validation {
    condition     = var.LB_type == "application"
    error_message = "Load balancer type is invalid!!"
  }
}

variable "enable_alb" {
  type    = bool
  default = false
}