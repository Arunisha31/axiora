variable "vpc_id" {
  type = string
}

variable "project_name" {
  type = string
}

variable "Environment" {
  type = string
}

variable "subnets" {
  type = map(string)
}

variable "subnets_pvt" {
  type = map(string)
}

variable "gateway_id" {
  type = string
}