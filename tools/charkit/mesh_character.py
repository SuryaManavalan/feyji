"""Mesh every SDF piece of a character spec into .npz files (WSL python).
usage: .venv/bin/python -m tools.charkit.mesh_character <character> [piece ...] [--hi-only | --lo-only]"""
import os, sys, time, importlib.util
for _v in ('OPENBLAS_NUM_THREADS', 'OMP_NUM_THREADS'):      # many tiny arrays: BLAS threads only fight each other
    os.environ.setdefault(_v, '1')
os.environ.setdefault('CHARKIT_JOBS', str(max(1, min(12, (os.cpu_count() or 2) - 4))))     # sdf._pmap
import numpy as np
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from charkit.sdf import mesh, auto_box
from charkit.garments import take_tags


def load_spec(name):
    from charkit.spec import load
    return load(name, ROOT)


def drop_islands(v, f, min_frac=0.005):
    """Remove disconnected islands smaller than min_frac of the largest (cut slivers, sculpt specks).
    Stray islands also break Blender's bone-heat weighting."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]]])
    g = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(v), len(v)))
    n, lab = connected_components(g, directed=False)
    if n == 1:
        return v, f
    sizes = np.bincount(lab[f[:, 0]], minlength=n)
    keep_c = sizes >= sizes.max() * min_frac
    keep_f = keep_c[lab[f[:, 0]]]
    used = np.unique(f[keep_f])
    remap = -np.ones(len(v), dtype=np.int64)
    remap[used] = np.arange(len(used))
    print(f"  dropped {int((~keep_c & (sizes > 0)).sum())} small island(s), {int((~keep_f).sum())} tris")
    return v[used], remap[f[keep_f]].astype(np.int32)


def save(path, v, f, tags):
    tid = np.zeros(len(v), dtype=np.int32)
    names = ['base'] + [t[0] for t in tags]
    if tags:
        d = np.stack([t[1](v.astype(np.float64)) for t in tags])
        tid = np.where(d.min(0) < 0.0025, d.argmin(0) + 1, 0).astype(np.int32)
    np.savez_compressed(path, verts=v, faces=f, tag=tid, tagnames=np.array(names))


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    ch = load_spec(args[0])
    only = args[1:]
    out = os.path.join(ROOT, "assets", "out", ch.name, "sdf")
    os.makedirs(out, exist_ok=True)
    lo_box = ch.body.bbox() if ch.body is not None else ch.box
    for nm, pc in ch.pieces.items():
        if pc.primitive is not None or (only and nm not in only):
            continue
        t0 = time.time()
        take_tags()
        f = pc.sdf()
        tags = take_tags()
        lo, hi = auto_box(f, *(pc.box or lo_box))
        if "--hi-only" not in sys.argv:
            v, fc = drop_islands(*mesh(f, lo, hi, pc.lo_step))
            save(os.path.join(out, f"{nm}.npz"), v, fc, tags)
            print(f"MESH {nm:12s} {len(fc):7d} tris  ({time.time() - t0:.1f}s)", flush=True)
        if pc.hi_step and "--lo-only" not in sys.argv:
            v, fc = drop_islands(*mesh(f, lo, hi, pc.hi_step))
            save(os.path.join(out, f"{nm}.hi.npz"), v, fc, tags)
            print(f"MESH {nm}.hi  {len(fc):7d} tris  ({time.time() - t0:.1f}s)", flush=True)
        for i, (rlo, rhi, step) in enumerate(pc.hi_regions):
            v, fc = drop_islands(*mesh(f, rlo, rhi, step))
            save(os.path.join(out, f"{nm}.hi{i}.npz"), v, fc, tags)
            print(f"MESH {nm}.hi{i} {len(fc):7d} tris  ({time.time() - t0:.1f}s)", flush=True)


if __name__ == "__main__":
    main()
