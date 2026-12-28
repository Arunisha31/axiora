variable "region" {
    
    type = string
}

variable "repository_names" {
    type = list(string)
}

variable "project_name" {
    type = string
}

variable "retention_days"{
    type = number
}