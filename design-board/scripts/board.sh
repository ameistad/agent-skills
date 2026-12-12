#!/bin/bash
set -e

# design-board: preview board, static and browser checks, and token extractor.
# Usage: board.sh <start|wait|update|status|stop|schema|check|inspect|tokens> [flags]
# Prints JSON to stdout. See references/board.md for the protocol.

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 18 or newer is required for design-board scripts." >&2
  echo '{"ok":false,"error":"node_missing","message":"Node.js not found. Present the options in chat instead."}'
  exit 2
fi

case "${1:-}" in
  check|inspect|tokens)
    script="$1"
    shift
    exec node "$DIR/$script.mjs" "$@"
    ;;
  *)
    exec node "$DIR/board.mjs" "$@"
    ;;
esac
