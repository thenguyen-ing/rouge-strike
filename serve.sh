#!/usr/bin/env bash
# ES modules need http:// (file:// is blocked by browsers). Open http://localhost:8000
cd "$(dirname "$0")" || exit 1
PORT="${1:-8000}"
echo "Rogue Strikers -> http://localhost:${PORT}"
exec python3 -m http.server "$PORT"
