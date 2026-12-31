output "ec2_id" {
  value = aws_instance.ec2_creation.id
}

output "ec2_arn" {
  value = aws_instance.ec2_creation.arn
}

output "ec2_public_ip" {
  value = aws_instance.ec2_creation.public_ip
}

output "ec2_private_ip" {
  value = aws_instance.ec2_creation.private_ip
}

output "ec2_availability_zone" {
  value = aws_instance.ec2_creation.availability_zone
}

output "ec2_private_dns" {
  value = aws_instance.ec2_creation.private_dns
}