#!/usr/bin/env bash
# Install MathMate for the current user: binary, launcher, desktop entry and icons.
# Usage: packaging/install.sh [--uninstall]
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
DATA_HOME="${XDG_DATA_HOME:-$HOME/.local/share}"
PREFIX="${MATHMATE_INSTALL_DIR:-$DATA_HOME/mathmate}"
APPS_DIR="$DATA_HOME/applications"
ICON_ROOT="$DATA_HOME/icons/hicolor"
APP_ID="com.mathmate.app"
DESKTOP_FILE="$APPS_DIR/$APP_ID.desktop"
ICON_SIZES=(32 64 128 256 512)

refresh_caches() {
  if [[ -d "$APPS_DIR" ]] && command -v update-desktop-database >/dev/null 2>&1; then
    update-desktop-database "$APPS_DIR" >/dev/null 2>&1 || true
  fi
  if [[ -d "$ICON_ROOT" ]] && command -v gtk-update-icon-cache >/dev/null 2>&1; then
    gtk-update-icon-cache --force --ignore-theme-index "$ICON_ROOT" >/dev/null 2>&1 || true
  fi
}

remove_icons() {
  local size dir
  for size in "${ICON_SIZES[@]}"; do
    dir="$ICON_ROOT/${size}x${size}/apps"
    rm -f "$dir/$APP_ID.png"
    rmdir --ignore-fail-on-non-empty "$dir" 2>/dev/null || true
  done
  rm -f "$ICON_ROOT/scalable/apps/$APP_ID.svg"
}

if [[ "${1:-}" == "--uninstall" ]]; then
  rm -f "$DESKTOP_FILE"
  remove_icons
  if [[ -n "$PREFIX" && "$PREFIX" != "/" ]]; then
    rm -rf "$PREFIX"
  fi
  refresh_caches
  echo "Removed MathMate desktop install from $PREFIX"
  echo "Config and data are untouched (~/.mathmate, ~/.config/mathmate)."
  exit 0
fi

if [[ $# -gt 0 ]]; then
  echo "usage: packaging/install.sh [--uninstall]" >&2
  exit 2
fi

BIN="${MATHMATE_BIN:-$ROOT/mathmate/src-tauri/target/release/mathmate}"
if [[ ! -x "$BIN" ]]; then
  echo "install.sh: missing $BIN; run 'just install-desktop' or 'just desktop-build' first" >&2
  exit 1
fi

if [[ -n "${MATHMATE_ICON_ROOT:-}" ]]; then
  ICON_SOURCE="$MATHMATE_ICON_ROOT"
else
  ICON_SOURCE="$ROOT/mathmate/src-tauri/icons"
fi

icon_for_size() {
  case "$1" in
    32) printf '%s\n' "$ICON_SOURCE/32x32.png" ;;
    64) printf '%s\n' "$ICON_SOURCE/64x64.png" ;;
    128) printf '%s\n' "$ICON_SOURCE/128x128.png" ;;
    256) printf '%s\n' "$ICON_SOURCE/128x128@2x.png" ;;
    512) printf '%s\n' "$ICON_SOURCE/icon.png" ;;
    *) return 1 ;;
  esac
}

for size in "${ICON_SIZES[@]}"; do
  src="$(icon_for_size "$size")"
  if [[ ! -f "$src" ]]; then
    echo "install.sh: missing icon $src" >&2
    exit 1
  fi
done

install -d "$PREFIX/bin" "$APPS_DIR"
install -m 0755 "$BIN" "$PREFIX/bin/mathmate"
install -m 0755 "$ROOT/packaging/run.sh" "$PREFIX/run.sh"

for size in "${ICON_SIZES[@]}"; do
  src="$(icon_for_size "$size")"
  dst_dir="$ICON_ROOT/${size}x${size}/apps"
  install -d "$dst_dir"
  install -m 0644 "$src" "$dst_dir/$APP_ID.png"
done
if [[ -f "$ICON_SOURCE/icon-source.svg" ]]; then
  install -d "$ICON_ROOT/scalable/apps"
  install -m 0644 "$ICON_SOURCE/icon-source.svg" "$ICON_ROOT/scalable/apps/$APP_ID.svg"
fi

template="$(cat "$ROOT/packaging/local.mathmate.app.desktop.in")"
desktop_entry="${template//@RUN_SH@/$PREFIX/run.sh}"
printf '%s\n' "$desktop_entry" >"$DESKTOP_FILE"
chmod 0644 "$DESKTOP_FILE"

refresh_caches
echo "Installed MathMate to $PREFIX"
echo "Desktop entry: $DESKTOP_FILE"
echo "Launcher: $PREFIX/run.sh"
