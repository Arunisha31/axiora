resource "aws_instance" "ec2_creation" {
  ami           = data.aws_ami.ubuntu.id
  instance_type = var.instance_type

  tags = {
    Name        = "${var.project_name}-${var.Environment}-server"
    Project     = var.project_name
    Environment = var.Environment
  }
  subnet_id = var.public_subnets_id
  root_block_device {
    volume_size           = var.volume_size
    volume_type           = var.volume_type
    encrypted             = true
    delete_on_termination = true
  }
  vpc_security_group_ids = var.security_group_ids
  iam_instance_profile   = var.instance_profile
  metadata_options {
    http_endpoint               = "enabled"
    http_tokens                 = "required"
    http_put_response_hop_limit = 1
  }
  associate_public_ip_address = var.associate_public_ip_address
  user_data                   = file("${path.module}/user_data.sh")
  user_data_replace_on_change = false
  lifecycle {
    prevent_destroy = true
  }

}