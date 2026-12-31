resource "aws_iam_role" "iam_role" {
  name = "${var.project_name}-${var.Environment}-ec2-role"
  assume_role_policy = jsonencode({
    "Version" : "2012-10-17",
    "Statement" : [
      {
        "Effect" : "Allow",
        "Action" : [
          "sts:AssumeRole"
        ],
        "Principal" : {
          "Service" : [
            "ec2.amazonaws.com"
          ]
        }
      }
    ]
  })
  tags = {
    Name        = "${var.project_name}-${var.Environment}-ec2-role"
    Project     = var.project_name
    Environment = var.Environment
  }
}

resource "aws_iam_role_policy_attachment" "attachment_policy_ec2" {
  for_each   = toset(["arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore", "arn:aws:iam::aws:policy/AmazonEC2ContainerRegistryReadOnly"])
  role       = aws_iam_role.iam_role.name
  policy_arn = each.value
}

resource "aws_iam_instance_profile" "ec2_role" {
  name = "${var.project_name}-${var.Environment}-ec2-profile"
  role = aws_iam_role.iam_role.name
}

