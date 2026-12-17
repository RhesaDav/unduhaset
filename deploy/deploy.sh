#!/usr/bin/env bash
# Deploy/update di VPS. Jalankan dari root repo: ./deploy/deploy.sh
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

# Pastikan PM2 bisa menemukan Bun meski PATH daemon berbeda.
export BUN_BIN="${BUN_BIN:-$(command -v bun || true)}"

if [ ! -f .env ]; then
  echo "ERROR: .env tidak ditemukan di $ROOT" >&2
  exit 1
fi

if grep -Eq '^(NODE_ENV=development|JWT_SECRET="?replace-with)' .env; then
  echo "ERROR: .env masih bernilai development/placeholder. Perbaiki dulu." >&2
  exit 1
fi

echo "==> Install dependencies"
bun install --frozen-lockfile

echo "==> Prisma generate"
bun run db:generate

echo "==> Migrasi database"
bun run db:migrate:deploy

echo "==> Build Web"
bun run build

echo "==> Reload PM2"
if pm2 describe unduhaset-api >/dev/null 2>&1; then
  pm2 reload ecosystem.config.cjs --env production --update-env
else
  pm2 start ecosystem.config.cjs --env production
fi
pm2 save

echo "==> Selesai"
curl -fsS http://127.0.0.1:4000/api/v1/health || echo "PERINGATAN: health check gagal"
