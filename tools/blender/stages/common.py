"""Shared state for every stage: the spec named on the command line (CH, BODY, NAME), output paths and
small mesh helpers. Parsed once at import: <name> <stage> after the "--"."""
import os
import numpy as np
import kit
from charkit.spec import load as _load_spec
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))      # tools/blender
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))

NAME, STAGE = (kit.args() + ["chola_warrior", "low"])[:2]
CH = _load_spec(NAME, ROOT)
BODY = CH.body
IS_PROP = CH.kind == 'prop'
OUT = os.path.join(ROOT, "assets", "out", NAME)
SDF = os.path.join(OUT, "sdf")
TEX = os.path.join(OUT, "tex")


def inside(c, box):
    lo, hi = box
    return all(lo[i] <= c[i] <= hi[i] for i in range(3))


def npz(path):
    d = np.load(path)
    tags = d['tagnames'][d['tag']] if 'tag' in d.files else None
    return d['verts'], d['faces'], tags


def subdivide(v, f, tags=None, n=1):
    """Midpoint-subdivide triangles n times (shape unchanged; more vertices to carry painted detail)."""
    for _ in range(n):
        e = np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), axis=1)
        uniq, inv = np.unique(e, axis=0, return_inverse=True)
        inv = inv.ravel()
        mid = len(v) + np.arange(len(uniq))
        v = np.concatenate([v, (v[uniq[:, 0]] + v[uniq[:, 1]]) * 0.5])
        if tags is not None:
            tags = np.concatenate([tags, tags[uniq[:, 0]]])
        m01, m12, m20 = (mid[inv[i * len(f):(i + 1) * len(f)]] for i in range(3))
        a, b, c = f[:, 0], f[:, 1], f[:, 2]
        f = np.concatenate([np.stack([a, m01, m20], 1), np.stack([m01, b, m12], 1),
                            np.stack([m20, m12, c], 1), np.stack([m01, m12, m20], 1)]).astype(np.int32)
    return v, f, tags


def mesh_from(name, v, f):
    tmp = os.path.join(OUT, "_tmp.npz")
    np.savez(tmp, verts=v, faces=f)
    return kit.load_npz(tmp, name)
