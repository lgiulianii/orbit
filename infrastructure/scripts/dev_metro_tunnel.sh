#!/usr/bin/env bash
# Start Metro and Backend behind cloudflared quick tunnels so an iPhone on the
# public internet can reach Expo Go and the Orbit API.
#
# Usage:   ./infrastructure/scripts/dev_metro_tunnel.sh
# Stop:    Ctrl+C (cleans up cloudflared processes)

set -euo pipefail

FRONTEND_DIR="$(cd "$(dirname "$0")/../../frontend" && pwd)"
FRONTEND_ENV_FILE="$FRONTEND_DIR/.env"
METRO_LOG_FILE="$(mktemp -t cloudflared-metro-XXXX.log)"
API_LOG_FILE="$(mktemp -t cloudflared-api-XXXX.log)"
CLOUDFLARED_BIN="${CLOUDFLARED_BIN:-$HOME/.local/bin/cloudflared}"

cleanup() {
  echo "--- cleanup ---"
  [[ -n "${METRO_CF_PID:-}" ]] && kill "$METRO_CF_PID" 2>/dev/null || true
  [[ -n "${API_CF_PID:-}" ]] && kill "$API_CF_PID" 2>/dev/null || true
  rm -f "$METRO_LOG_FILE" "$API_LOG_FILE"
}
trap cleanup EXIT INT TERM

extract_tunnel_url() {
  local log_file="$1"
  grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' "$log_file" | head -n1 || true
}

if [[ ! -x "$CLOUDFLARED_BIN" ]]; then
  echo "[dev] ERROR: cloudflared binary not found at $CLOUDFLARED_BIN"
  echo "[dev] Set CLOUDFLARED_BIN or install cloudflared."
  exit 127
fi

# Avoid Expo reusing an old process with stale env values.
if lsof -tiTCP:8081 -sTCP:LISTEN >/dev/null 2>&1; then
  echo "[dev] stopping previous Metro on :8081 ..."
  lsof -tiTCP:8081 -sTCP:LISTEN | xargs -r kill
fi

echo "[dev] starting cloudflared quick tunnel -> http://localhost:8081 (Metro) ..."
"$CLOUDFLARED_BIN" tunnel --url http://localhost:8081 --no-autoupdate >"$METRO_LOG_FILE" 2>&1 &
METRO_CF_PID=$!

echo "[dev] starting cloudflared quick tunnel -> http://localhost:8000 (Backend API) ..."
"$CLOUDFLARED_BIN" tunnel --url http://localhost:8000 --no-autoupdate >"$API_LOG_FILE" 2>&1 &
API_CF_PID=$!

# Poll logs for public URLs (up to 30s).
METRO_URL=""
API_URL=""
for _ in $(seq 1 60); do
  [[ -z "$METRO_URL" ]] && METRO_URL="$(extract_tunnel_url "$METRO_LOG_FILE")"
  [[ -z "$API_URL" ]] && API_URL="$(extract_tunnel_url "$API_LOG_FILE")"
  [[ -n "$METRO_URL" && -n "$API_URL" ]] && break
  sleep 0.5
done

if [[ -z "$METRO_URL" || -z "$API_URL" ]]; then
  echo "[dev] ERROR: cloudflared did not emit both URLs within 30s."
  echo "[dev] --- Metro cloudflared log ---"
  cat "$METRO_LOG_FILE"
  echo "[dev] --- API cloudflared log ---"
  cat "$API_LOG_FILE"
  exit 1
fi

HOST="${METRO_URL#https://}"
API_BASE_URL="${API_URL}/api/v1"

# Keep frontend/.env in sync so EXPO_PUBLIC vars cannot get stuck on an old tunnel.
printf 'EXPO_PUBLIC_API_BASE_URL=%s\n' "$API_BASE_URL" >"$FRONTEND_ENV_FILE"

echo "[dev] metro tunnel URL:   $METRO_URL"
echo "[dev] backend tunnel URL: $API_URL"
echo "[dev] api base URL:       $API_BASE_URL"
echo "[dev] wrote frontend env: $FRONTEND_ENV_FILE"
echo "[dev] In Expo Go, tap 'Enter URL manually' and paste the Metro tunnel URL."
echo

cd "$FRONTEND_DIR"
EXPO_PACKAGER_PROXY_URL="$METRO_URL" \
REACT_NATIVE_PACKAGER_HOSTNAME="$HOST" \
EXPO_PUBLIC_API_BASE_URL="$API_BASE_URL" \
  npx expo start --host lan --port 8081 --clear
