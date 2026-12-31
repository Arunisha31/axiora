variable "project_name" {
  type = string
}

variable "Environment" {
  type = string
}

variable "vpc_id" {
  type = string
}

variable "alb_security_group_id" {
  type = string
}

variable "application_port" {
  type = number

  validation {
    condition = (
      var.application_port >= 1 &&
      var.application_port <= 65535 &&
      floor(var.application_port) == var.application_port
    )
    error_message = "Application port must be an integer between 1 and 65535."
  }
}