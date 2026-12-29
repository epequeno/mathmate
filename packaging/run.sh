#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ENV_FILE="${MATHMATE_ENV_FILE:-${XDG_CONFIG_HOME:-$HOME/.config}/mathmate/env}"
if [[ -f "$ENV_FILE" ]]; then
  set -a
  # shellcheck disable=SC1090
  source "$ENV_FILE"
  set +a
fi

if [[ -x "$SCRIPT_DIR/bin/mathmate" ]]; then
  # Installed layout created by packaging/install.sh.
  BIN="${MATHMATE_BIN:-$SCRIPT_DIR/bin/mathmate}"
else
  ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
  BIN="${MATHMATE_BIN:-$ROOT/mathmate/src-tauri/target/release/mathmate}"
fi

if [[ ! -x "$BIN" ]]; then
  echo "MathMate: binary not found at $BIN; run 'just install-desktop' or 'just desktop-build' first." >&2
  exit 1
fi

exec "$BIN" "$@"
