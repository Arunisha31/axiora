region       = "us-east-1"
project_name = "axiora"

repository_names = ["frontend-registry", "backend-registry", "keycloak-registry"]

retention_days = 10
cidr_block_vpc = "10.0.0.0/16"
environment    = "dev"

public_subnets = {
  "public-1" = {
    cidr_block        = "10.0.1.0/24"
    availability_zone = "us-east-1a"
  }
  "public-2" = {
    cidr_block        = "10.0.2.0/24"
    availability_zone = "us-east-1b"
  }
}

private_subnets = {
  "private-1" = {
    cidr_block        = "10.0.3.0/24"
    availability_zone = "us-east-1a"
  }
  "private-2" = {
    cidr_block        = "10.0.4.0/24"
    availability_zone = "us-east-1b"
  }
}
application_port = 30080

instance_type               = "t3.large"
volume_size                 = 30
volume_type                 = "gp3"
associate_public_ip_address = true

LB_type   = "application"
s3_bucket = "axiora-dev-log"
s3_prefix = "log/alb/"

enable_alb = true


protocol             = "HTTP"
target_type          = "instance"
deregistration_delay = 10

type_action   = "forward"
listener_port = 80