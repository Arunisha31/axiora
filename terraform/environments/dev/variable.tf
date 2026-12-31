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

variable "application_port" {
  type = number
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