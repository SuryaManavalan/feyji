#!/usr/bin/env bash
# Run a Blender Python script headless (Windows Blender from WSL).
# usage: tools/blender/run.sh path/to/script.py [args...]
set -euo pipefail
BLENDER="${BLENDER:-/mnt/c/Program Files/Blender Foundation/Blender 5.1/blender.exe}"
script="$(realpath "$1")"; shift
"$BLENDER" -b --factory-startup --python-exit-code 1 -P "$(wslpath -w "$script")" -- "$@" 2>&1 \
  | grep -vE "^(Read prefs|Blender quit|.*HIPEW|Fra:|.*Compiling shaders|.*Info: Saved)" || true
exit "${PIPESTATUS[0]}"
