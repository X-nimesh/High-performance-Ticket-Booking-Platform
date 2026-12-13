output "instance_id" {
  description = "Sandbox EC2 instance ID."
  value       = aws_instance.sandbox.id
}

output "public_ip" {
  description = "Public IPv4 address. This can change if the instance is stopped and started."
  value       = aws_instance.sandbox.public_ip
}

output "public_dns" {
  description = "Public DNS name for the sandbox instance."
  value       = aws_instance.sandbox.public_dns
}

output "http_url" {
  description = "HTTP URL for the sandbox."
  value       = "http://${aws_instance.sandbox.public_ip}/"
}

output "ssm_session_command" {
  description = "Start an SSM Session Manager shell without SSH."
  value       = "aws ssm start-session --target ${aws_instance.sandbox.id} --region ${var.aws_region}"
}

output "ssh_command" {
  description = "SSH command when key_name is set; otherwise use SSM."
  value       = var.key_name == "" ? "SSH is disabled; use the SSM session command." : "ssh -i /path/to/${var.key_name}.pem ec2-user@${aws_instance.sandbox.public_ip}"
}

output "ami_id" {
  description = "AMI used by the sandbox. Set ami_id explicitly to pin it and avoid AMI-driven replacement plans."
  value       = local.ami_id
}

output "budget_name" {
  description = "AWS Budget name when the optional budget is enabled."
  value       = try(aws_budgets_budget.monthly[0].name, null)
}
