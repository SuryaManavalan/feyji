"""Fast iteration: mesh one part of a character at preview resolution into assets/out/<name>/lab/.
usage: .venv/bin/python tools/charkit/lab.py <character> <target> [--step 0.0016]
targets: face (head SDF only, in the head box; skips the body for speed) | any piece name
Render with: tools/blender/run.sh tools/blender/lab_render.py <character> <target>"""
import os, sys, time
for _v in ('OPENBLAS_NUM_THREADS', 'OMP_NUM_THREADS'):      # many tiny arrays: BLAS threads only fight each other
    os.environ.setdefault(_v, '1')
os.environ.setdefault('CHARKIT_JOBS', str(max(1, min(12, (os.cpu_count() or 2) - 4))))     # sdf._pmap
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from charkit.sdf import mesh, auto_box
from charkit.garments import take_tags
from charkit.mesh_character import load_spec, save


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    step = float(sys.argv[sys.argv.index("--step") + 1]) if "--step" in sys.argv else 0.0016
    ch = load_spec(args[0])
    target = args[1]
    out = os.path.join(ROOT, "assets", "out", ch.name, "lab")
    os.makedirs(out, exist_ok=True)
    t0 = time.time()
    take_tags()
    if target == 'face':
        f = ch.body.face.sdf()
        lo, hi = ch.body.head_box()
    else:
        pc = ch.pieces[target]
        f = pc.sdf()
        lo, hi = auto_box(f, *ch.body.head_box()) if 'head' in sys.argv else auto_box(f, *ch.body.bbox())
    tags = take_tags()
    v, fc = mesh(f, lo, hi, step)
    save(os.path.join(out, f"{target}.npz"), v, fc, tags)
    print(f"LAB {target} {len(fc)} tris ({time.time() - t0:.1f}s)")


if __name__ == "__main__":
    main()
