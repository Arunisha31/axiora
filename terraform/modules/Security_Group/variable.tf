variable "project_name" {
  type = string
}

variable "Environment" {
  type = string
}

variable "security_group_name" {
  type = string
}

variable "description" {
  type = string
}

variable "vpc_id" {
  type = string
}

variable "ingress_rules" {
  type = map(object({
    cidr_ipv4                    = optional(string)
    referenced_security_group_id = optional(string)
    from_port                    = optional(number)
    to_port                      = optional(number)
    ip_protocol                  = string
    description                  = optional(string)
  }))

  default = {}

  validation {
    condition = alltrue([
      for rule in values(var.ingress_rules) :
      (rule.cidr_ipv4 != null) !=
      (rule.referenced_security_group_id != null)
    ])

    error_message = "Each ingress rule must specify either a CIDR or a referenced security group ID."
  }
}

variable "egress_rules" {
  type = map(object({
    cidr_ipv4                    = optional(string)
    referenced_security_group_id = optional(string)
    from_port                    = optional(number)
    to_port                      = optional(number)
    ip_protocol                  = string
    description                  = optional(string)
  }))

  default = {}

  validation {
    condition = alltrue([
      for rule in values(var.egress_rules) :
      (rule.cidr_ipv4 != null) !=
      (rule.referenced_security_group_id != null)
    ])

    error_message = "Each egress rule must specify either a CIDR or a referenced security group ID."
  }
}