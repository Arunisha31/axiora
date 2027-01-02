variable "project_name" {
  type = string
}

variable "Environment" {
  type = string
}

variable "vpc_id" {
  type = string
}

variable "application_port" {
  type = number
  validation {
    condition     = var.application_port >= 1 && var.application_port <= 65535 && floor(var.application_port) == var.application_port
    error_message = "Invalid port number! Port should be between 1 to 65535"
  }
}

variable "enable_alb" {
  type    = bool
  default = false
}

variable "protocol" {
  type = string
  validation {
    condition     = contains(["HTTP", "HTTPS"], var.protocol)
    error_message = "Invalid protocol!"
  }
}

variable "target_type" {
  type    = string
  default = "instance"
  validation {
    condition     = var.target_type == "instance"
    error_message = "Invalid Target type!!"
  }
}

variable "healthy_threshold" {
  type    = number
  default = 3

  validation {
    condition     = var.healthy_threshold >= 2 && var.healthy_threshold <= 10 && floor(var.healthy_threshold) == var.healthy_threshold
    error_message = "Invalid Threshold! Healthy Threshold value should between 2 to 10"
  }
}

variable "unhealthy_threshold" {
  type    = number
  default = 3
  validation {
    condition     = var.unhealthy_threshold >= 2 && var.unhealthy_threshold <= 10 && floor(var.unhealthy_threshold) == var.unhealthy_threshold
    error_message = "Invalid Threshold! Unhealthy Threshold! Threshold value should between 2 to 10"
  }
}

variable "deregistration_delay" {
  type = number

  validation {
    condition     = var.deregistration_delay >= 1 && var.deregistration_delay <= 3600 && floor(var.deregistration_delay) == var.deregistration_delay
    error_message = "Inavlid delay time! The time should have 1 to 3600s"
  }
}

variable "ec2_id" {
  type = string
}