#!/usr/bin/env sh
set -eu

ROOT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
cd "$ROOT_DIR"

if ! command -v node >/dev/null 2>&1; then
  echo "ERROR: Node.js 20+ is required but was not found in PATH." >&2
  exit 1
fi

if ! command -v npm >/dev/null 2>&1; then
  echo "ERROR: npm is required but was not found in PATH." >&2
  exit 1
fi

if [ ! -d "server/node_modules" ] || [ ! -d "Frontend/node_modules" ] || [ ! -f "server/.env" ] || [ ! -f "server/prisma/dev.db" ] || [ ! -f "server/node_modules/.prisma/client/index.js" ]; then
  echo "ERROR: Project setup is incomplete. Run ./setup.sh first." >&2
  exit 1
fi

if ! node scripts/dev-utils.mjs check-ports 4000 5173; then
  exit 1
fi

FRONTEND_PID=""
BACKEND_PID=""

terminate_tree() {
  pid="$1"
  if [ -r "/proc/$pid/winpid" ] && command -v taskkill >/dev/null 2>&1; then
    winpid=$(cat "/proc/$pid/winpid" 2>/dev/null || true)
    if [ -n "$winpid" ]; then
      MSYS_NO_PATHCONV=1 taskkill /PID "$winpid" /T /F >/dev/null 2>&1 || true
      return
    fi
  fi
  if command -v pgrep >/dev/null 2>&1; then
    for child in $(pgrep -P "$pid" 2>/dev/null || true); do
      terminate_tree "$child"
    done
  elif command -v pkill >/dev/null 2>&1; then
    pkill -TERM -P "$pid" 2>/dev/null || true
  fi
  kill "$pid" 2>/dev/null || true
}

cleanup() {
  trap - INT TERM EXIT
  if [ -n "$FRONTEND_PID" ] && kill -0 "$FRONTEND_PID" 2>/dev/null; then
    terminate_tree "$FRONTEND_PID"
  fi
  if [ -n "$BACKEND_PID" ] && kill -0 "$BACKEND_PID" 2>/dev/null; then
    terminate_tree "$BACKEND_PID"
  fi
  wait 2>/dev/null || true
}
trap cleanup INT TERM EXIT

wait_for_url() {
  url="$1"
  pid="$2"
  attempts=0
  while [ "$attempts" -lt 60 ]; do
    if node scripts/dev-utils.mjs probe-url "$url"; then
      return 0
    fi
    if [ -n "$pid" ] && ! kill -0 "$pid" 2>/dev/null; then
      return 1
    fi
    attempts=$((attempts + 1))
    sleep 1
  done
  return 1
}

echo "============================================"
echo "  Saral Sewa - Starting Development Servers"
echo "============================================"
echo ""

echo "Starting backend API on http://localhost:4000 ..."
(cd server && exec npm run dev) &
BACKEND_PID=$!

echo "Starting frontend dev server on http://localhost:5173 ..."
(cd Frontend && exec npm run dev) &
FRONTEND_PID=$!

if wait_for_url "http://localhost:4000/api/v1/health" "$BACKEND_PID"; then
  echo "Backend is ready."
else
  echo "ERROR: Backend did not become ready. Check the logs above." >&2
  exit 1
fi

if wait_for_url "http://localhost:5173" "$FRONTEND_PID"; then
  node scripts/dev-utils.mjs open-browser "http://localhost:5173"
else
  echo "ERROR: Frontend did not become ready. Check the logs above." >&2
  exit 1
fi

echo ""
echo "Backend:  http://localhost:4000 (Swagger: http://localhost:4000/api-docs)"
echo "Frontend: http://localhost:5173"
echo "Press Ctrl+C to stop both dev servers."

while kill -0 "$BACKEND_PID" 2>/dev/null && kill -0 "$FRONTEND_PID" 2>/dev/null; do
  sleep 1
done

echo ""
echo "A dev server exited. Stopping the other one..."
exit 0
