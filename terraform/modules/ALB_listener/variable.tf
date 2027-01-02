variable "project_name" {
  type = string
}

variable "Environment" {
  type = string
}

variable "ssl_policy" {
  type    = string
  default = null
}

variable "protocol" {
  type = string
  validation {
    condition     = contains(["HTTP", "HTTPS"], var.protocol)
    error_message = "Inavalid Protocol! Protocal value should HTTP and HTTPS"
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

variable "certificate_arn" {
  type    = string
  default = null
}

variable "type_action" {
  type = string
  validation {
    condition     = contains(["forward", "redirect", "fixed-response", "authenticate-cognito", "authenticate-oidc", "jwt-validation"], var.type_action)
    error_message = "Inavlid default typeof action! action request should conatains jwt-validation, authenticate-oidc, authenticate-cognito, fixed-response, redirect, forward"
  }
}

variable "tg_arn" {
  type = string
}

variable "lb_arn" {
  type = string
}