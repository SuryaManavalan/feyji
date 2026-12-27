"""Tiny numpy SDF sculpting kit (Inigo Quilez-style primitives + smooth booleans) with marching cubes.
Shapes are functions p(N,3) -> d(N,). Compose with U/SU/SUB/INT. Z-up metres."""
import numpy as np

A = lambda v: np.asarray(v, dtype=np.float64)


def rot(axis, deg):
    """3x3 rotation matrix (world from local) about axis by degrees."""
    a = A(axis) / np.linalg.norm(axis)
    t = np.radians(deg)
    K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K


def _local(p, c, R):
    q = p - A(c)
    return q if R is None else q @ R    # world->local = R^T q  (row-vector form)


# ------------------------------------------------------------- primitives
def sphere(c, r):
    c = A(c)
    return lambda p: np.linalg.norm(p - c, axis=1) - r


def ellipsoid(c, r, R=None):
    r = A(r)
    def f(p):
        q = _local(p, c, R)
        k0 = np.linalg.norm(q / r, axis=1)
        k1 = np.linalg.norm(q / (r * r), axis=1)
        return k0 * (k0 - 1.0) / np.maximum(k1, 1e-9)
    return f


def capsule(a, b, r):
    return cone(a, b, r, r)


def cone(a, b, ra, rb):
    """Round cone (tapered capsule) between a and b with end radii ra, rb (exact-ish, IQ)."""
    a, b = A(a), A(b)
    ba = b - a
    l2 = ba @ ba
    rr = ra - rb
    a2 = l2 - rr * rr
    il2 = 1.0 / l2
    def f(p):
        pa = p - a
        y = pa @ ba
        z = y - l2
        x = pa * l2 - y[:, None] * ba
        x2 = np.einsum('ij,ij->i', x, x)
        y2 = y * y * l2
        z2 = z * z * l2
        k = np.sign(rr) * rr * rr * x2
        d = np.empty(len(p))
        m1 = np.sign(z) * a2 * z2 > k
        m2 = (~m1) & (np.sign(y) * a2 * y2 < k)
        m3 = ~(m1 | m2)
        d[m1] = np.sqrt(x2[m1] + z2[m1]) * il2 - rb
        d[m2] = np.sqrt(x2[m2] + y2[m2]) * il2 - ra
        d[m3] = (np.sqrt(x2[m3] * a2 * il2) + y[m3] * rr) * il2 - ra
        return d
    return f


def chain(pts, radii):
    """Smooth tapered tube through points (union of round cones)."""
    parts = [cone(pts[i], pts[i + 1], radii[i], radii[i + 1]) for i in range(len(pts) - 1)]
    return lambda p: np.min(np.stack([f(p) for f in parts]), axis=0)


def box(c, half, r=0.0, R=None):
    half = A(half)
    def f(p):
        q = np.abs(_local(p, c, R)) - (half - r)
        return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(np.max(q, axis=1), 0) - r
    return f


def torus(c, R_major, r_minor, R=None):
    """Torus in local XY plane (axis local Z)."""
    def f(p):
        q = _local(p, c, R)
        qx = np.sqrt(q[:, 0] ** 2 + q[:, 1] ** 2) - R_major
        return np.sqrt(qx * qx + q[:, 2] ** 2) - r_minor
    return f


def cylinder(c, r, h, R=None, round_=0.0):
    """Capped cylinder along local Z, radius r, half height h."""
    def f(p):
        q = _local(p, c, R)
        dx = np.sqrt(q[:, 0] ** 2 + q[:, 1] ** 2) - r + round_
        dy = np.abs(q[:, 2]) - h + round_
        return np.minimum(np.maximum(dx, dy), 0) + np.sqrt(np.maximum(dx, 0) ** 2 + np.maximum(dy, 0) ** 2) - round_
    return f


def plane(n, h=0.0):
    """Half-space: inside where p.n < h."""
    n = A(n) / np.linalg.norm(n)
    return lambda p: p @ n - h


def above(c, n):
    """Half-space keeping points with (p - c).n > 0."""
    c, n = A(c), A(n) / np.linalg.norm(n)
    return lambda p: -((p - c) @ n)


def slab(c, n, half):
    """Infinite slab of half-thickness `half` around the plane through c with normal n."""
    c, n = A(c), A(n) / np.linalg.norm(n)
    return lambda p: np.abs((p - c) @ n) - half


def slab_line(a, b, perp, half):
    """Slab containing the line a->b and direction `perp` (e.g. a strap crossing the torso)."""
    a, b = A(a), A(b)
    n = np.cross(b - a, A(perp))
    return slab(a, n, half)


def surface_along(f, origin, direction, tmax=0.6, step=0.0005):
    """Distance along a ray from origin to the surface of f (simple march)."""
    o, d = A(origin), A(direction) / np.linalg.norm(direction)
    ts = np.arange(0, tmax, step)
    v = f(o + ts[:, None] * d)
    hit = np.argmax(v < 0)
    return o + ts[hit] * d


def project(f, pts, direction=(0, 1, 0), back=0.06, tmax=0.2, step=0.0002):
    """Project points onto the surface of f by marching along `direction` (one vector, or one per point)
    from `back` before each point. Points that never hit keep their position."""
    P = np.atleast_2d(A(pts))
    d = np.broadcast_to(A(direction), P.shape)
    d = d / np.linalg.norm(d, axis=1, keepdims=True)
    ts = np.arange(0, tmax, step)
    Q = (P - d * back)[:, None, :] + ts[None, :, None] * d[:, None, :]
    v = f(Q.reshape(-1, 3)).reshape(len(P), len(ts))
    inside = v < 0
    hit = inside.any(1)
    t = ts[np.argmax(inside, 1)]
    out = P - d * back + t[:, None] * d
    out[~hit] = P[~hit]
    return out


def stroke(f, pts, radii, depth, direction=(0, 1, 0), mode='carve'):
    """Sculpting brush stroke on the surface of f: a tapered tube laid along pts (projected onto f along
    `direction`). mode 'carve' sinks it `depth` into the surface (use with SUB), 'add' raises it `depth`
    above (use with U). radii: one per point or a scalar."""
    P = np.atleast_2d(A(pts))
    d = np.broadcast_to(A(direction), P.shape)
    d = d / np.linalg.norm(d, axis=1, keepdims=True)
    S = project(f, P, d)
    r = np.broadcast_to(A(radii), (len(S),))
    # carve: innermost point of the tube sits `depth` below the surface; add: outermost `depth` above it
    C = S + d * ((depth - r) if mode == 'carve' else (r - depth))[:, None]
    return chain(list(C), list(r)) if len(C) > 1 else sphere(C[0], r[0])


def toward_axis(pts, a, b):
    """Per-point directions from each point toward its closest point on segment a-b (for limb strokes)."""
    P, a, b = np.atleast_2d(A(pts)), A(a), A(b)
    ab = b - a
    t = np.clip(((P - a) @ ab) / (ab @ ab), 0, 1)
    return (a + t[:, None] * ab) - P


def limb_stroke(f, pts, radii, depth, a, b, mode='carve'):
    """Stroke on a limb: points are projected toward the limb axis a-b (muscle separations, tendons)."""
    P = np.atleast_2d(A(pts))
    d = toward_axis(P, a, b)
    d = d / np.linalg.norm(d, axis=1, keepdims=True)
    return stroke(f, P - d * 0.06, radii, depth, d, mode)


def lens2(u, w, half_width, up, down, peak_up=0.0, peak_down=0.0):
    """2D almond/eye-aperture SDF (negative inside) from two circular arcs: upper arc height `up`,
    lower arc depth `down`, peaks shifted along u by peak_up / peak_down."""
    Ru = (half_width ** 2 + up ** 2) / (2 * up)
    Rd = (half_width ** 2 + down ** 2) / (2 * down)
    du = np.hypot(u - peak_up, w - (up - Ru)) - Ru
    dd = np.hypot(u - peak_down, w - (Rd - down)) - Rd
    return np.maximum(du, dd)


# ------------------------------------------------------------- noise
def _hash3(ix, iy, iz, seed):
    h = (ix * 374761393 + iy * 668265263 + iz * 1440662683 + seed * 974634583) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    h = h ^ (h >> 16)
    return (h & 0xFFFF) / 32767.5 - 1.0


def vnoise(p, seed=0):
    """Smooth 3D value noise in [-1, 1] at unit frequency (scale p before calling)."""
    q = np.asarray(p, dtype=np.float64)
    i = np.floor(q).astype(np.int64)
    f = q - i
    u = f * f * (3 - 2 * f)
    out = 0.0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = ((u[:, 0] if dx else 1 - u[:, 0]) * (u[:, 1] if dy else 1 - u[:, 1]) *
                     (u[:, 2] if dz else 1 - u[:, 2]))
                out = out + w * _hash3(i[:, 0] + dx, i[:, 1] + dy, i[:, 2] + dz, seed)
    return out


def fbm(p, octaves=3, gain=0.5, lacunarity=2.03, seed=0):
    out, amp, norm = 0.0, 1.0, 0.0
    q = np.asarray(p, dtype=np.float64)
    for o in range(octaves):
        out = out + amp * vnoise(q, seed + o * 17)
        norm += amp
        amp *= gain
        q = q * lacunarity
    return out / norm


def _frame(axis):
    a = A(axis) / np.linalg.norm(axis)
    t = np.cross(a, (1, 0, 0) if abs(a[0]) < 0.9 else (0, 1, 0))
    t /= np.linalg.norm(t)
    return np.stack([np.cross(t, a), t, a], 1)        # columns: two perpendiculars, then axis


def folds(freq=30.0, amp=0.004, along=None, across=None, stretch=5.0, octaves=2, sharp=True, seed=0, mask=None):
    """Cloth/leather fold displacement (add to an SDF with displace). Irregular, not sinusoidal.
    along: folds run along this direction (hanging pipe folds: along=z). across: folds run around it
    (creases ringing a limb: across=limb axis). sharp: rounded ridges with crisp creases between.
    mask(p) -> 0..1 scales the amplitude (e.g. growing with distance below a waistband)."""
    if along is not None:
        R = _frame(along)
        sc = A((freq, freq, freq / stretch))
    elif across is not None:
        R = _frame(across)
        sc = A((freq / stretch, freq / stretch, freq))
    else:
        R, sc = np.eye(3), A((freq, freq, freq))
    def g(p):
        q = (p @ R) * sc
        n = fbm(q, octaves, seed=seed)
        d = amp * (1.0 - 2.0 * np.abs(n)) if sharp else amp * n   # >0 = inward (crease), <0 = outward
        return d * (mask(p) if mask is not None else 1.0)
    return g


def smooth01(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


# ------------------------------------------------------------- operators
def _smin(a, b, k):
    if k <= 0:
        return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0.0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def U(*fs, k=0.0):
    """Smooth union of shapes with blend radius k."""
    def f(p):
        d = fs[0](p)
        for g in fs[1:]:
            d = _smin(d, g(p), k)
        return d
    return f


def SUB(a, b, k=0.0):
    """a minus b, smooth."""
    return lambda p: -_smin(-a(p), b(p), k)


def INT(a, b, k=0.0):
    return lambda p: -_smin(-a(p), -b(p), k)


def offset(a, d):
    return lambda p: a(p) - d


def memo(a):
    """a, remembering its last answer: for a costly shape several layers are cut from (each asks at the same points)."""
    last = [None, None]
    def f(p):
        if last[0] is not p:
            last[1], last[0] = a(p), p
        return last[1]
    return f


def shell(a, out, thick):
    """Shell of thickness `thick` whose inner surface sits `out` outside a."""
    return lambda p: np.abs(a(p) - out - thick * 0.5) - thick * 0.5


def mirror_x(fn_of_side):
    """Build shape for both sides: fn_of_side(s) with s in (+1,-1)."""
    return U(fn_of_side(1), fn_of_side(-1))


def displace(a, fn):
    return lambda p: a(p) + fn(p)


def warp(a, fn):
    """Domain warp: fn(p)->p'."""
    return lambda p: a(fn(p))


# ------------------------------------------------------------- meshing
_JOB = None      # work function inherited by forked workers (SDFs are closures, so they can't be pickled)


def _run_job(i):
    return _JOB(i)


def _pmap(fn, items):
    """[fn(i) for i in items], over CHARKIT_JOBS forked processes when set (see mesh_character.py)."""
    import os
    jobs = min(int(os.environ.get('CHARKIT_JOBS', '1')), len(items))
    if jobs <= 1:
        yield from map(fn, items)
        return
    import multiprocessing as mp
    global _JOB
    _JOB = fn
    with mp.get_context('fork').Pool(jobs) as pool:
        yield from pool.imap(_run_job, items)


def _grid_eval(f, lo, n, step, chunk=400_000):
    xs, ys, zs = [lo[i] + np.arange(n[i]) * step for i in range(3)]
    P = np.stack(np.meshgrid(xs, ys, zs, indexing='ij'), axis=-1).reshape(-1, 3)
    out = np.empty(len(P), dtype=np.float32)
    chunk = min(chunk, 60_000)
    starts = range(0, len(P), chunk)
    for i, d in zip(starts, _pmap(lambda i: f(P[i:i + chunk]), starts)):
        out[i:i + chunk] = d
    return out.reshape(n)


def mesh(f, lo, hi, step, block=4, chunk=400_000):
    """Narrow-band marching cubes of f over box [lo,hi] with voxel `step`.
    A coarse pass (block*step) finds the surface band; only that band is evaluated finely."""
    lo, hi = A(lo), A(hi)
    nc = np.ceil((hi - lo) / (step * block)).astype(int) + 2
    coarse = _grid_eval(f, lo, nc, step * block)
    band = np.abs(coarse) < step * block * 1.9
    # dilate by one coarse cell so blocks touching the band are refined
    bd = band.copy()
    for ax in range(3):
        bd |= np.roll(band, 1, ax) | np.roll(band, -1, ax)
    n = (nc - 1) * block + 1
    # fill fine grid from coarse (nearest) for sign, then refine band blocks
    idx = [np.minimum(np.arange(n[i]) // block, nc[i] - 1) for i in range(3)]
    vol = coarse[np.ix_(idx[0], idx[1], idx[2])].copy()
    vol = np.where(vol > 0, np.maximum(vol, step * 3), np.minimum(vol, -step * 3)).astype(np.float32)
    bi = np.argwhere(bd[:-1, :-1, :-1])
    off = np.stack(np.meshgrid(*[np.arange(block + 1)] * 3, indexing='ij'), axis=-1).reshape(-1, 3)
    per = max(1, min(chunk, 60_000) // len(off))

    def refine(c0):
        blk = bi[c0:c0 + per]
        fi = (blk[:, None, :] * block + off[None, :, :]).reshape(-1, 3)
        fi = np.unique(fi, axis=0)
        fi = fi[(fi < n).all(axis=1)]
        return fi, f(lo + fi * step)
    for fi, d in _pmap(refine, range(0, len(bi), per)):
        vol[fi[:, 0], fi[:, 1], fi[:, 2]] = d
    from skimage.measure import marching_cubes   # lazy: Blender's python has no skimage
    v, fc, _, _ = marching_cubes(vol, level=0.0, spacing=(step, step, step))
    v += lo
    return v.astype(np.float32), fc.astype(np.int32)   # consumers orient outward (kit.outward)


def auto_box(f, lo, hi, step=0.008, margin=0.01):
    """Tight bounding box of f's interior, found on a coarse grid."""
    lo, hi = A(lo), A(hi)
    n = np.ceil((hi - lo) / step).astype(int) + 1
    d = _grid_eval(f, lo, n, step)
    idx = np.argwhere(d < step)
    if len(idx) == 0:
        raise ValueError("empty shape")
    return lo + idx.min(0) * step - margin, lo + idx.max(0) * step + margin


def save(path, verts, faces):
    np.savez_compressed(path, verts=verts, faces=faces)
    print(f"saved {path}: {len(verts)} verts {len(faces)} tris")
