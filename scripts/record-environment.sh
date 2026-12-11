#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

echo "# Load-test environment record"
echo "timestamp_utc: $(date -u +%Y-%m-%dT%H:%M:%SZ)"
echo "git_sha: $(git rev-parse --short HEAD 2>/dev/null || echo 'not-a-git-repository')"
echo "uname: $(uname -a)"
echo "kernel: $(uname -sr)"
echo "arch: $(uname -m)"

if command -v sysctl >/dev/null 2>&1; then
  echo "cpu_model: $(sysctl -n machdep.cpu.brand_string 2>/dev/null || sysctl -n hw.model 2>/dev/null || echo unknown)"
  echo "cpu_logical_cores: $(sysctl -n hw.logicalcpu 2>/dev/null || echo unknown)"
  echo "memory_bytes: $(sysctl -n hw.memsize 2>/dev/null || echo unknown)"
fi

if command -v nproc >/dev/null 2>&1; then
  echo "cpu_logical_cores: $(nproc)"
fi

if [[ -r /proc/meminfo ]]; then
  echo "memory:"
  sed -n '1,3p' /proc/meminfo
fi

echo "node: $(node --version 2>/dev/null || echo unavailable)"
echo "pnpm: $(pnpm --version 2>/dev/null || echo unavailable)"
echo "docker: $(docker --version 2>/dev/null || echo unavailable)"
echo "docker_compose: $(docker compose version 2>/dev/null || echo unavailable)"
echo "k6: $(k6 version 2>/dev/null || echo unavailable)"

if command -v docker >/dev/null 2>&1; then
  echo "containers:"
  docker compose --profile app --profile monitoring ps 2>/dev/null || true
fi
