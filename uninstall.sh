#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if ! command -v node >/dev/null 2>&1; then
  echo "error: node is required to uninstall repo-harness" >&2
  exit 1
fi

node "$SCRIPT_DIR/scripts/uninstall-plugin.mjs" --repo-root "$SCRIPT_DIR" "$@"
