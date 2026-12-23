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
"$BLENDER" -b --factory-startup "${THREADS[@]}" --python-exit-code 1 -P "$(wslpath -w "$script")" -- "$@" 2>&1 \
  | grep -vE "^(Read prefs|Blender quit|.*HIPEW|Fra:|.*Compiling shaders|.*Info: Saved)" || true
exit "${PIPESTATUS[0]}"
