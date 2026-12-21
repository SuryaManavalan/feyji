#!/usr/bin/env bash
# Fast look at one part: mesh at preview resolution, render painted + clay, stitch a sheet.
# usage: tools/lab.sh <character> <target> [--step 0.0016] [--bare] [--no-mesh]
set -e
cd "$(dirname "$0")/.."
name=$1; target=$2; shift 2
mesh_args=(); render_args=()
while [ $# -gt 0 ]; do
  case $1 in
    --step) mesh_args+=(--step "$2"); shift 2;;
    --no-mesh) nomesh=1; shift;;
    *) render_args+=("$1"); shift;;
  esac
done
[ -z "$nomesh" ] && .venv/bin/python tools/charkit/lab.py "$name" "$target" "${mesh_args[@]}" 2>&1 | grep -v Warn
paths=$(tools/blender/run.sh tools/blender/lab_render.py "$name" "$target" "${render_args[@]}" | tee /dev/stderr | grep "^LAB paths" | cut -d" " -f3- | tr -d "\r")
lab=assets/out/$name/lab
python3 tools/blender/sheet.py "$lab/sheet_$target.png" $(for p in $paths; do wslpath -u "$p" 2>/dev/null || echo "$p"; done)
