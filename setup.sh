#!/usr/bin/env sh
set -eu

ROOT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
cd "$ROOT_DIR"

log() {
  printf '%s\n' "$*"
}

if ! command -v node >/dev/null 2>&1; then
  echo "ERROR: Node.js 20+ is required. Install it from https://nodejs.org and run setup again." >&2
  exit 1
fi

if ! command -v npm >/dev/null 2>&1; then
  echo "ERROR: npm is required but was not found in PATH." >&2
  exit 1
fi

NODE_MAJOR=$(node -p "process.versions.node.split('.')[0]")
if [ "$NODE_MAJOR" -lt 20 ]; then
  echo "ERROR: Node.js 20+ is required (found $(node -v))." >&2
  exit 1
fi

ensure_env_file() {
  source_file="$1"
  dest_file="$2"
  if [ ! -f "$dest_file" ]; then
    cp "$source_file" "$dest_file"
    log "  Created $dest_file from $source_file"
  else
    log "  Keeping existing $dest_file"
  fi
}

log "============================================"
log "  Saral Sewa - Project Setup"
log "============================================"

log "==> [1/4] Preparing environment files..."
ensure_env_file "server/.env.example" "server/.env"
if [ -f "Frontend/.env.example" ]; then
  ensure_env_file "Frontend/.env.example" "Frontend/.env"
fi

NEEDS_SEED=0
if [ ! -f "server/prisma/dev.db" ]; then
  NEEDS_SEED=1
fi

log "==> [2/4] Installing backend dependencies..."
(cd server && npm install --no-audit --no-fund)

log "==> [3/4] Preparing backend database..."
if [ -f "server/node_modules/.prisma/client/index.js" ]; then
  log "  Prisma client already generated - skipping generate."
else
  (cd server && npx prisma generate)
fi
(cd server && npx prisma migrate deploy)
if [ "$NEEDS_SEED" -eq 1 ]; then
  log "  Seeding new database with demo data..."
  (cd server && npm run db:seed)
else
  log "  Database already exists - skipping seed to preserve your data."
fi

log "==> [4/4] Installing frontend dependencies..."
(cd Frontend && npm install --no-audit --no-fund)

log ""
log "Setup complete. Run ./run.sh (macOS/Linux/Git Bash) or run.bat (Windows) to start the project."
