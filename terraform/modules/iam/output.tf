output "role_id" {
  value = aws_iam_role.iam_role.id
}

output "role_arn" {
  value = aws_iam_role.iam_role.arn
}

output "intence_profile_name" {
  value = aws_iam_instance_profile.ec2_role.name
}

output "intence_profile_arn" {
  value = aws_iam_instance_profile.ec2_role.arn
}