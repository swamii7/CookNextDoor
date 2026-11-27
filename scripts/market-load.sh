#!/usr/bin/env bash
# Disposable cluster only: never accept a target URL or reuse the workspace DB.
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ "${NODE_ENV:-}" == production ]]; then
  echo "Refusing to benchmark in production mode" >&2; exit 1
fi
for binary in initdb pg_ctl createdb pnpm; do command -v "$binary" >/dev/null; done
root="$PWD"
scratch="$(mktemp -d /tmp/cnd-load.XXXXXXXX)"
cleanup() {
  pg_ctl -D "$scratch/db" -m immediate stop >/dev/null 2>&1 || true
  rm -rf "$scratch"
}
trap cleanup EXIT
trap 'exit 130' INT TERM
mkdir -p generated-artifacts/market-load
initdb -D "$scratch/db" -A trust --no-locale -U benchmark >"$scratch/init.log"
# Unix socket only, inside a private mode-0700 directory. Durability stays enabled.
pg_ctl -D "$scratch/db" -l "$scratch/postgres.log" \
  -o "-h '' -k $scratch -p 5432 -c max_connections=40 -c shared_buffers=128MB" -w start >/dev/null
createdb -h "$scratch" -U benchmark market_load
export DATABASE_URL="postgresql://benchmark@localhost/market_load?host=$scratch"
export MARKET_LOAD_SOCKET="$scratch"
export MARKET_LOAD_OUTPUT="$root/generated-artifacts/market-load"
export LOG_LEVEL=error
pnpm --filter @workspace/db push >"$scratch/schema.log" 2>&1 || { cat "$scratch/schema.log"; exit 1; }
pnpm --filter @workspace/api-server exec vitest run --config load/vitest.config.ts
