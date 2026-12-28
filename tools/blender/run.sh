#!/usr/bin/env bash
# Run a Blender Python script headless (Windows Blender from WSL).
# usage: tools/blender/run.sh path/to/script.py [args...]
set -euo pipefail
BLENDER="${BLENDER:-/mnt/c/Program Files/Blender Foundation/Blender 5.1/blender.exe}"
script="$(realpath "$1")"; shift
# light mode for a machine that's busy (live streaming): BLENDER_THREADS=N caps Blender's threads, BLENDER_LOW=1
# drops it to Windows "below normal" priority once it has started
THREADS=(); [ -n "${BLENDER_THREADS:-}" ] && THREADS=(-t "$BLENDER_THREADS")
if [ -n "${BLENDER_LOW:-}" ]; then
  ( sleep 3; powershell.exe -NoProfile -Command "Get-Process blender -ErrorAction SilentlyContinue | ForEach-Object { \$_.PriorityClass = 'BelowNormal' }" >/dev/null 2>&1 ) &
fi
log="$(mktemp)"; trap 'rm -f "$log"' EXIT
"$BLENDER" -b --factory-startup "${THREADS[@]}" --python-exit-code 1 -P "$(wslpath -w "$script")" -- "$@" 2>&1 | tee "$log" \
  | grep --line-buffered -vE "^(Read prefs|Blender quit|.*HIPEW|Fra:|.*Compiling shaders|.*Info: Saved)" || true
code="${PIPESTATUS[0]}"
# a bake that lost its tiles, or ran out of graphics memory, ends "well" with black textures
if grep -qE "Error opening tile file|[Oo]ut of (GPU )?memory" "$log"; then echo "RUN FAILED: the bake lost tiles or memory (black textures). Run it again."; exit 3; fi
exit "$code"
