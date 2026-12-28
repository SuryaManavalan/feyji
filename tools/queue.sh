#!/bin/bash
# tools/queue.sh <command...>: run a heavy job in a shared slot, first come first served.
# Two queues: builds (sculpting, Blender; 5 slots) and pictures (commands with "node", "shot" or "film"; 3 slots). PRIO=1 goes to the front.
D=/tmp/feyji-queue; mkdir -p $D
case " $* " in *mesh*|*env*|*char*|*blender*) q=build; n=5;; *node\ *|*shot*|*film*) q=look; n=3;; *) q=build; n=5;; esac
t=$D/$q.${PRIO:+0}$(date +%s%N).$$; echo "$*" | cut -c1-150 > "$t"; trap 'rm -f "$t"' EXIT
export BLENDER_THREADS=${BLENDER_THREADS:-4} CHARKIT_JOBS=${CHARKIT_JOBS:-4}
while :; do
  first=; for f in $(ls $D | grep "^$q\." | LC_ALL=C sort); do kill -0 "${f##*.}" 2>/dev/null && { first=$f; break; }; rm -f "$D/$f"; done
  if [ "$D/$first" = "$t" ]; then for i in $(seq $n); do
    if [ $q = build ]; then l=/tmp/feyji-heavy-$i.lock; else l=/tmp/feyji-look-$i.lock; fi
    exec 9>$l; if flock -n 9; then rm -f "$t"; nice -n 10 "$@" 9>&-; exit $?; fi; done; fi
  sleep 1
done
