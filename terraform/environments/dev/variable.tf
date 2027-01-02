variable "region" {

  type = string
}

variable "repository_names" {
  type = list(string)
}

variable "project_name" {
  type = string
}

variable "retention_days" {
  type = number
}

variable "cidr_block_vpc" {
  type = string

  validation {
    condition     = can(cidrnetmask(var.cidr_block_vpc))
    error_message = "Error! Invalid IPV4 CIDR block"
  }
}

variable "environment" {
  type = string
}



variable "public_subnets" {
  type = map(object({
    cidr_block        = string
    availability_zone = string
  }))
}

variable "private_subnets" {
  type = map(object({
    cidr_block        = string
    availability_zone = string
  }))
}

variable "volume_size" {
  type = number
}

variable "volume_type" {
  type = string
}

variable "instance_type" {
  type = string
}

variable "associate_public_ip_address" {
  type = bool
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


variable "application_port" {
  type = number
  validation {
    condition     = var.application_port >= 1 && var.application_port <= 65535 && floor(var.application_port) == var.application_port
    error_message = "Invalid port number! Port should be between 1 to 65535"
  }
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

variable "type_action" {
  type = string
  validation {
    condition     = contains(["forward", "redirect", "fixed-response", "authenticate-cognito", "authenticate-oidc", "jwt-validation"], var.type_action)
    error_message = "Inavlid default typeof action! action request should conatains jwt-validation, authenticate-oidc, authenticate-cognito, fixed-response, redirect, forward"
  }
}

variable "listener_port" {
  type    = number
  default = 80

  validation {
    condition     = var.listener_port >= 1 && var.listener_port <= 65535 && floor(var.listener_port) == var.listener_port
    error_message = "Invalid port! Port value should be between 1 to 65535"
  }
}