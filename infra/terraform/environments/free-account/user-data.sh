#!/usr/bin/env bash
set -euxo pipefail

# Minimal bootstrap for the free-account sandbox. This installs Docker, Git, and the
# Docker Compose CLI plugin. It does not clone or deploy the application. Add your compose
# file under /opt/techkraft after connecting.

dnf install -y docker git
systemctl enable --now docker
usermod -aG docker ec2-user

install -d /usr/local/lib/docker/cli-plugins

case "$(uname -m)" in
  x86_64) compose_arch=x86_64 ;;
  aarch64) compose_arch=aarch64 ;;
  *)
    echo "Unsupported architecture: $(uname -m)" >&2
    exit 1
    ;;
esac

curl -fsSL \
  "https://github.com/docker/compose/releases/latest/download/docker-compose-linux-${compose_arch}" \
  -o /usr/local/lib/docker/cli-plugins/docker-compose
chmod +x /usr/local/lib/docker/cli-plugins/docker-compose

install -d -o ec2-user -g ec2-user /opt/techkraft

# Keep the SSM agent available for shell access without opening SSH.
systemctl enable --now amazon-ssm-agent || true

cat >/etc/motd <<'EOF'
TechKraft free-account sandbox
==============================

This is a cost-aware sandbox, not the production architecture.
Docker and Docker Compose are installed.

Next steps:
  1. Connect with SSM Session Manager (preferred) or SSH if configured.
     If connected as ssm-user, run: sudo su - ec2-user
  2. Clone/add the application under /opt/techkraft.
  3. Add a Docker Compose file for the API, web, and PostgreSQL.
  4. Run: cd /opt/techkraft && docker compose up -d

There is no managed database, TLS, backup, WAF, or high availability here.
Do not expose this as production.
EOF

echo "Bootstrap complete. See /etc/motd and /var/log/cloud-init-output.log."
