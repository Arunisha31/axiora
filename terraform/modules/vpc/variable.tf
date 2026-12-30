variable "cidr_block_vpc" {
  type = string

  validation {
    condition     = can(cidrnetmask(var.cidr_block_vpc))
    error_message = "Error! Invalid IPV4 CIDR block"
  }
}

variable "project_name" {
  type = string
}

variable "environment" {
  type = string
}