#!/usr/bin/env bash
# Smoke test for packaging/install.sh using a temporary XDG data directory and dummy binary.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

export XDG_DATA_HOME="$TMP/data"
export MATHMATE_INSTALL_DIR="$XDG_DATA_HOME/mathmate"
export MATHMATE_BIN="$TMP/dummy-mathmate"
printf '#!/usr/bin/env bash\nprintf "mathmate-dummy %%s\\n" "$*"\n' >"$MATHMATE_BIN"
chmod +x "$MATHMATE_BIN"

bash "$ROOT/packaging/install.sh" >/dev/null

test -x "$XDG_DATA_HOME/mathmate/bin/mathmate"
test -x "$XDG_DATA_HOME/mathmate/run.sh"
test -f "$XDG_DATA_HOME/applications/com.mathmate.app.desktop"
test -f "$XDG_DATA_HOME/icons/hicolor/32x32/apps/com.mathmate.app.png"
test -f "$XDG_DATA_HOME/icons/hicolor/512x512/apps/com.mathmate.app.png"
grep -q "Exec=\"$XDG_DATA_HOME/mathmate/run.sh\"" "$XDG_DATA_HOME/applications/com.mathmate.app.desktop"

# Installed run.sh resolves bin/mathmate and forwards arguments.
output="$(XDG_DATA_HOME="$XDG_DATA_HOME" "$XDG_DATA_HOME/mathmate/run.sh" hello)"
test "$output" = "mathmate-dummy hello"

bash "$ROOT/packaging/install.sh" --uninstall >/dev/null
test ! -e "$XDG_DATA_HOME/mathmate"
test ! -e "$XDG_DATA_HOME/applications/com.mathmate.app.desktop"
test ! -e "$XDG_DATA_HOME/icons/hicolor/32x32/apps/com.mathmate.app.png"

echo "packaging script smoke test passed"
