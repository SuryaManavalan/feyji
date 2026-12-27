#!/usr/bin/env bash
# The game (Vite) and the planning whiteboards (./wb, port 5211) together; Ctrl+C stops both.
#   npm run dev:all
set -uo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
./wb up & WB=$!
stop() { pkill -TERM -P "$WB" 2>/dev/null; kill "$WB" 2>/dev/null; }
trap stop EXIT INT TERM
npx vite --host
