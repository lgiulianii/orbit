#!/usr/bin/env bash
# Start Metro behind a cloudflared quick tunnel so an iPhone on the public
# internet can reach Expo Go.
#
# Usage:   ./infrastructure/scripts/dev_metro_tunnel.sh
# Stop:    Ctrl+C (cleans up both processes)

set -euo pipefail

FRONTEND_DIR="$(cd "$(dirname "$0")/../../frontend" && pwd)"
LOG_FILE="$(mktemp -t cloudflared-XXXX.log)"
CLOUDFLARED_BIN="${CLOUDFLARED_BIN:-$HOME/.local/bin/cloudflared}"

cleanup() {
  echo "--- cleanup ---"
  [[ -n "${CF_PID:-}" ]] && kill "$CF_PID" 2>/dev/null || true
  rm -f "$LOG_FILE"
}
trap cleanup EXIT INT TERM

echo "[dev] starting cloudflared quick tunnel -> http://localhost:8081 ..."
"$CLOUDFLARED_BIN" tunnel --url http://localhost:8081 --no-autoupdate >"$LOG_FILE" 2>&1 &
CF_PID=$!

# Poll the log for the public URL (up to 30s).
URL=""
for _ in $(seq 1 60); do
  URL="$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' "$LOG_FILE" | head -n1 || true)"
  [[ -n "$URL" ]] && break
  sleep 0.5
done

if [[ -z "$URL" ]]; then
  echo "[dev] ERROR: cloudflared did not emit a URL within 30s. Log:"
  cat "$LOG_FILE"
  exit 1
fi

HOST="${URL#https://}"
echo "[dev] tunnel URL:  $URL"
echo "[dev] In Expo Go, tap 'Enter URL manually' and paste the URL above."
echo

cd "$FRONTEND_DIR"
EXPO_PACKAGER_PROXY_URL="$URL" \
REACT_NATIVE_PACKAGER_HOSTNAME="$HOST" \
  npx expo start --host lan --port 8081
