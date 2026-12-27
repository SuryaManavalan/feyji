---
title: A failed Blender build still exits 0
type: gotcha
summary: run.sh loses the exit code, so a script that crashed looks successful; read the log instead.
tags: [pipeline, blender]
code: [tools/blender/run.sh]
related: [../runbooks/add-an-environment-model.md]
status: current
confidence: verified
updated: 2026-12-21
---

## Symptom
`tools/blender/run.sh ...` returns 0, but the output files are old or missing. `&&` chains carry on.

## Cause
The script ends with `blender | grep ... || true`, then `exit "${PIPESTATUS[0]}"`. When Blender fails, `pipefail` runs `true`, which resets `PIPESTATUS` to 0.

## Fix
Not fixed yet (the script is shared by all pipelines). Look for the `EXPORT` line and for `Traceback` in the log. A fix would save the status in the same statement: `|| rc=${PIPESTATUS[0]}`.

Output also passes through `grep`, so a redirected log can look empty until the build ends.

## Guard
None.

## Found
2026-12-21, environment builds.
