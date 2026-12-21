#!/usr/bin/env bash
# review.sh <asset> <prefix> : stitch <prefix>_*.png renders into a sheet
d=assets/out/$1/review; shopt -s nullglob
files=(); for v in front q34 side back q34b; do [ -f "$d/$2_$v.png" ] && files+=("$d/$2_$v.png"); done
python3 tools/blender/sheet.py "$d/sheet_$2.png" "${files[@]}"
