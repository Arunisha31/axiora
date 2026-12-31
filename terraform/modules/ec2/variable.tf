variable "project_name" {
  type = string
}

variable "Environment" {
  type = string
}

variable "public_subnets_id" {
  type = string
}

variable "volume_size" {
  type = number
}

variable "volume_type" {
  type = string
}

variable "security_group_ids" {
  type = list(string)
}

variable "instance_type" {
  type = string
}



variable "instance_profile" {
  type = string
}

variable "associate_public_ip_address" {
  type = bool
}