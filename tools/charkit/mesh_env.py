"""Mesh an environment kit: every piece's bake source (+ hand-built low mesh when it has one), every model's leaf cards
and the shared foliage atlas -> assets/out/<kit>/sdf/ (WSL python).
usage: .venv/bin/python tools/charkit/mesh_env.py <kit> [model | model__piece ...] [--leaves]     (--leaves: only the leaf cards, seconds)"""
import os, sys, time
for _v in ('OPENBLAS_NUM_THREADS', 'OMP_NUM_THREADS'):
    os.environ.setdefault(_v, '1')
os.environ.setdefault('CHARKIT_JOBS', str(max(1, min(12, (os.cpu_count() or 2) - 6))))
import numpy as np
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from charkit.sdf import mesh, _grid_eval
from charkit.garments import take_tags
from charkit.mesh_character import load_spec, drop_islands
from charkit.env import leafart


def outward(v, f):
    """Paint rules read normals and curvature, so faces must wind outward."""
    c = v.mean(0)
    vol = np.einsum('ij,ij->i', v[f[:, 0]] - c, np.cross(v[f[:, 1]] - c, v[f[:, 2]] - c)).sum()
    return f[:, ::-1].copy() if vol < 0 else f


def find_box(f, step, bounds=None):
    """Bounding box of a shape somewhere inside `bounds` (default a 14 x 14 x 18 m volume): coarse search, then a tighter pass."""
    lo, hi = np.array([-7.0, -7.0, -1.0]), np.array([7.0, 7.0, 17.0])
    if bounds:
        lo, hi = np.array(bounds[0], float), np.array(bounds[1], float)
    for s in (0.14, max(0.035, step * 2)):
        n = np.ceil((hi - lo) / s).astype(int) + 1
        idx = np.argwhere(_grid_eval(f, lo, n, s) < s * 0.9)
        lo, hi = lo + idx.min(0) * s - s * 1.2, lo + idx.max(0) * s + s * 1.2
    return lo, hi


def save(path, v, f, tags=(), step=0.01, tag_ids=None):
    names, tid = ['base'], np.zeros(len(v), np.int32)
    if tag_ids is not None:
        names, tid = np.unique(tag_ids, return_inverse=True)
    elif tags:
        names = ['base'] + [t[0] for t in tags]
        d = np.stack([t[1](v.astype(np.float64)) for t in tags])
        tid = np.where(d.min(0) < max(0.0025, step * 0.35), d.argmin(0) + 1, 0)
    np.savez_compressed(path, verts=v, faces=f, tag=tid.astype(np.int32), tagnames=np.array(names))


def main():
    kit, only = load_spec(sys.argv[1]), [a for a in sys.argv[2:] if not a.startswith('--')]
    out = os.path.join(ROOT, "assets", "out", kit.name, "sdf")
    os.makedirs(out, exist_ok=True)
    atlas = os.path.join(ROOT, "assets", "out", "_foliage", "foliage.png")
    if not os.path.exists(atlas) or os.path.getmtime(atlas) < os.path.getmtime(leafart.__file__):
        leafart.draw(atlas)
    for mname, md in kit.models.items():
        if only and not any(o.split('__')[0] == mname for o in only):
            continue
        for pname, pc in ({} if '--leaves' in sys.argv else md.pieces).items():
            t0, nm = time.time(), f"{mname}__{pname}"
            if only and mname not in only and nm not in only:
                continue
            path = os.path.join(out, nm)
            if pc.surf:
                v, f, tg = pc.surf('hi')
                save(path + ".npz", v, outward(v, f), tag_ids=tg)
                v, f, _ = pc.surf('lo')
                save(path + ".lo.npz", v, outward(v, f))
            else:
                take_tags()
                fn = pc.sdf()
                tags = take_tags()
                lo, hi = find_box(fn, pc.lo_step, pc.bounds)
                v, f = drop_islands(*mesh(fn, lo, hi, pc.lo_step), min_frac=0.0005)
                save(path + ".npz", v, outward(v, f), tags, pc.lo_step)
                if pc.low:
                    lv, lf = pc.low()
                    save(path + ".lo.npz", lv, lf)
            print(f"MESH {nm:28s} {len(f):8d} tris ({time.time() - t0:.1f}s)", flush=True)
        if md.foliage:
            a = md.foliage().arrays()
            np.savez_compressed(os.path.join(out, f"{mname}.leaf.npz"), **a)
            print(f"LEAF {mname:28s} {len(a['faces']):8d} tris", flush=True)


if __name__ == "__main__":
    main()
