"""Trace a source clip before adding it to the library (tools/blender/run.sh tools/blender/clip_trace.py <glb> [opts]).

Prints, over time, the pelvis height and the hands / carried prop (blade tip) relative to the pelvis in the
source character's frame (x: + = the character's LEFT, fwd: + = forward, z: up), plus candidate hit moments:
  hand-speed peak  - what `hit` uses by default for tracked weapons (track=True)
  blade-front max  - hit='front' (cuts whose hand peaks while the blade still trails)
  reach max        - reach='hand_r' etc. (punches)
Use it to pick `trim` (which part of a long combo is one strike), `hit`, and to catch clips whose strike sits
somewhere the runtime can't aim well (a deep crouch: pelvis << standing).

  --from 0.4 --to 1.2   time window (s)        --step 0.03   sample spacing (s)
  --blade 0.6           tip distance along the prop axis (m)
"""
import sys, os
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, 'lib'))
import retarget  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
path = argv[0]
opt = {k[2:]: float(v) for k, v in zip(argv[1::2], argv[2::2])}
src = retarget.Source(path)
t0, t1 = opt.get('from', 0.0), opt.get('to', src.duration)
step, blade = opt.get('step', 0.03), opt.get('blade', 0.6)

print(f"## {os.path.basename(path)}  duration {src.duration:.2f} s  props {len(src.props)}  window {t0:.2f}-{t1:.2f}")
print("   t  pelvis |  hand_r  x    fwd     z  |  hand_l  x    fwd     z  |  tip  x    fwd     z")
rows = []
for t in np.arange(t0, t1 + 1e-6, step):
    M = src.evaluate(float(t))
    pel = M['pelvis'].translation
    rel = lambda v: (v.x - pel.x, -(v.y - pel.y), v.z - pel.z)        # noqa: E731  (x left, fwd, up)
    hr, hl = rel(M['hand_r'].translation), rel(M['hand_l'].translation)
    tip = None
    ax = src.prop_axes() if src.props else None
    if ax:
        o, y = ax[0], ax[1]
        tip = (o[0] + y[0] * blade - pel.x, -(o[1] + y[1] * blade - pel.y), o[2] + y[2] * blade - pel.z)
    rows.append((t, pel.z, hr, hl, tip, M['hand_r'].translation.copy()))
    f = lambda v: '      -' if v is None else f"{v[0]:+6.2f} {v[1]:+6.2f} {v[2]:+6.2f}"   # noqa: E731
    print(f"{t:5.2f}  {pel.z:5.2f} | {f(hr)} | {f(hl)} | {f(tip)}")

ts = np.array([r[0] for r in rows])
sp = np.array([(rows[i + 1][5] - rows[i][5]).length for i in range(len(rows) - 1)])
print("\ncandidate hit moments")
print(f"  hand-speed peak   t {ts[np.argmax(sp)] + step / 2:.2f}")
if rows[0][4] is not None:
    print(f"  blade-front max   t {ts[np.argmax([r[4][1] for r in rows])]:.2f}")
print(f"  reach max (R / L) t {ts[np.argmax([r[2][1] for r in rows])]:.2f} / {ts[np.argmax([r[3][1] for r in rows])]:.2f}")
print(f"  pelvis height     {min(r[1] for r in rows):.2f} .. {max(r[1] for r in rows):.2f} m  (a deep dip = crouched strike)")
