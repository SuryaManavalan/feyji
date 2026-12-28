"""Environment-scale shape helpers on top of charkit.sdf: turned / stepped profiles, member lists (poles, planks and
blocks that know their SDF, low mesh and paint coordinates), parametric sheets, weathering."""
import numpy as np
from ..sdf import *
from ..sdf import A as V3
from ..humanoid import nrm, align_z


def spline(pts, n=8):
    """Catmull-Rom through pts, n samples per span (rows may carry extra columns such as a radius)."""
    P = np.asarray(pts, float)
    P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    out = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(P[-2])
    return np.array(out)


def tube(pts_r, n=6):
    """Round chain through (x, y, z, r) control rows."""
    S = spline(pts_r, n)
    return chain(list(S[:, :3]), list(np.maximum(S[:, 3], 1e-3)))


def poly2(pts):
    """2D polygon signed distance: f(u, w)."""
    P = np.asarray(pts, float)

    def f(u, w):
        q = np.stack([u, w], 1)
        d, s = np.full(len(q), np.inf), np.ones(len(q))
        for i in range(len(P)):
            a, b = P[i], P[i - 1]
            e, r = b - a, q - a
            t = np.clip((r @ e) / max(e @ e, 1e-12), 0, 1)
            d = np.minimum(d, ((r - t[:, None] * e) ** 2).sum(1))
            c1, c2, c3 = q[:, 1] >= a[1], q[:, 1] < b[1], e[0] * r[:, 1] > e[1] * r[:, 0]
            s[(c1 & c2 & c3) | (~c1 & ~c2 & ~c3)] *= -1
        return s * np.sqrt(d)
    return f


def turned(profile, sides=0, c=(0, 0, 0), yaw=0.0, R=None):
    """Solid from a (radius, z) profile listed bottom to top: round (sides=0) or an n-gon plan (4 = square with
    `radius` as half width, 8 = octagon). Columns, bases, capitals, jars, mushroom caps."""
    P = [tuple(p) for p in profile]
    far = -max(p[0] for p in P) - 1.0
    g = poly2([(far, P[0][1])] + P + [(far, P[-1][1])])
    c = V3(c)
    if sides:
        a = np.radians(yaw) + 2 * np.pi * np.arange(sides) / sides
        N = np.stack([np.cos(a), np.sin(a)], 1)

    def f(p):
        q = p - c
        if R is not None:
            q = q @ R
        r = (q[:, :2] @ N.T).max(1) if sides else np.hypot(q[:, 0], q[:, 1])
        return g(r, q[:, 2])
    return f


def lathe(profile, sides=12, c=(0, 0, 0), R=None):
    """Low mesh for a turned shape: rings along a (radius, z) profile, closed at both ends. A profile that comes
    back down inside (jar mouths) makes a hollow."""
    P = np.asarray(profile, float)
    a = 2 * np.pi * (np.arange(sides) + 0.5) / sides
    k = 1 / np.cos(np.pi / sides) ** 0.5
    v = np.concatenate([np.stack([np.cos(a) * r * k, np.sin(a) * r * k, np.full(sides, z)], 1) for r, z in P] + [[(0, 0, P[0, 1])], [(0, 0, P[-1, 1])]])
    f, n = [], len(P)
    for j in range(n - 1):
        for i in range(sides):
            p, q = j * sides + i, j * sides + (i + 1) % sides
            f += [(p, q, q + sides), (p, q + sides, p + sides)]
    for i in range(sides):
        f += [(n * sides, (i + 1) % sides, i), (n * sides + 1, (n - 1) * sides + i, (n - 1) * sides + (i + 1) % sides)]
    v = v if R is None else v @ np.asarray(R).T
    return (v + V3(c)).astype(np.float32), np.array(f, np.int32)


def merge(*meshes):
    """Join (v, f) meshes into one."""
    n = np.cumsum([0] + [len(v) for v, _ in meshes])
    return np.concatenate([v for v, _ in meshes]), np.concatenate([f + k for (_, f), k in zip(meshes, n)])


def moved(f, R=None, t=(0, 0, 0)):
    """Rigidly place a shape: rotate by R about the origin, then translate."""
    t = V3(t)
    return (lambda p: f(p - t)) if R is None else (lambda p: f((p - t) @ R))


def weathered(f, amp=0.012, freq=6.0, seed=0, octaves=3):
    """Erosion: low-frequency lumps plus finer pitting."""
    return displace(f, lambda p: amp * fbm(p * freq, octaves, seed=seed))


def bites(f, spots, rough=0.35, seed=0):
    """Broken-off chunks: subtract lumpy balls. spots: [(centre, radius)]."""
    def g(p):
        d = f(p)
        for i, (c, r) in enumerate(spots):
            q = p - V3(c)
            l = np.linalg.norm(q, axis=1)
            near = l < r * 1.8 + 0.05
            if near.any():
                cut = l[near] - r * (1 + rough * fbm(p[near] * (1.7 / r), 2, seed=seed + i))
                d[near] = np.maximum(d[near], -cut)
        return d
    return g


def broken_above(f, c, n, amp=0.10, freq=4.0, seed=0):
    """Keep what lies below a jagged fracture plane through c with normal n."""
    c, n = V3(c), nrm(V3(n))
    return lambda p: np.maximum(f(p), ((p - c) @ n + amp * fbm(p * freq, 3, seed=seed)) * 0.8)


# ------------------------------------------------------------------ members: blocks, planks, poles
class Members:
    """A list of simple solids that make up a built thing. One description gives the sculpt (sdf), a clean low mesh
    (low), and paint coordinates (which member, how far along it), so every plank and stone gets its own tone."""

    def __init__(self, seed=0):
        self.m = []
        self.rng = np.random.default_rng(seed)

    def block(self, c, half, R=None, r=0.02):
        """Oriented box; its long axis is taken as the grain direction."""
        half = V3(half)
        self.m.append(dict(kind='box', c=V3(c), half=half, R=np.eye(3) if R is None else R, r=r,
                           ax=int(np.argmax(half))))
        return self

    def pole(self, a, b, ra, rb=None, bow=0.0, point=False, nodes=False):
        """Round pole from a to b, optionally bowed sideways, sharpened at b, or ringed like bamboo."""
        a, b = V3(a), V3(b)
        rb = ra if rb is None else rb
        d = nrm(b - a)
        side = align_z(d)[:, 0] * np.cos(self.rng.uniform(0, 6.3)) + align_z(d)[:, 1] * np.sin(self.rng.uniform(0, 6.3))
        ts = np.linspace(0, 1, 2 if not bow else 5)
        pts = [a + (b - a) * t + side * bow * np.sin(np.pi * t) for t in ts]
        rad = [ra + (rb - ra) * t for t in ts]
        self.m.append(dict(kind='pole', pts=pts, rad=rad, a=a, b=b, d=d, L=np.linalg.norm(b - a), point=point, nodes=nodes))
        return self

    def curve(self, pts, ra, rb=None, n=4):
        """Bent pole, rib or cord through any points (smoothed; n steps per span; n=1 keeps the corners)."""
        P = [V3(p) for p in pts]
        P = list(spline(P, n)) if n > 1 else P
        t = np.linspace(0, 1, len(P))
        rb = ra if rb is None else rb
        d = P[-1] - P[0]
        d = nrm(d) if np.linalg.norm(d) > 1e-3 else V3((0, 0, 1))
        self.m.append(dict(kind='pole', free=True, pts=P, rad=[ra + (rb - ra) * k for k in t], a=P[0], b=P[-1], d=d,
                           L=max(np.linalg.norm(P[-1] - P[0]), 1e-3), point=False, nodes=False))
        return self

    # ---- sdf
    @staticmethod
    def _ball(m):
        """A ball round a member: (centre, radius)."""
        if m['kind'] == 'box':
            return m['c'], float(np.linalg.norm(m['half'])) + m['r'] + 0.01
        P = np.asarray(m['pts'])
        c = (P.min(0) + P.max(0)) / 2
        return c, float(np.linalg.norm(P - c, axis=1).max() + max(m['rad'])) + 0.01

    def _one(self, m):
        if m['kind'] == 'box':
            return box(m['c'], m['half'], m['r'], m['R'])
        if m.get('free'):
            return chain(m['pts'], m['rad'])
        pts, rad = m['pts'], m['rad']
        body = INT(chain(pts, rad), slab((pts[0] + pts[-1]) / 2, m['d'], m['L'] / 2), k=0.004)   # sawn, not rounded
        if m['point']:
            tip = pts[-1]
            body = INT(body, lambda p: np.linalg.norm((p - tip) - ((p - tip) @ m['d'])[:, None] * m['d'], axis=1) * 0.94
                       + ((p - tip) @ m['d']) * 0.30)
        return body

    def sdf(self, wear=0.006, freq=9.0, seed=0, k=0.0):
        fs = [self._one(m) for m in self.m]
        nodes = [m for m in self.m if m['kind'] == 'pole' and m['nodes']]
        balls = [self._ball(m) for m in self.m]

        def f(p):
            d = fs[0](p)
            for g, (c, r) in zip(fs[1:], balls[1:]):              # a member is worked out only where it could be the nearest
                q = p - c
                i = np.flatnonzero(np.einsum('ij,ij->i', q, q) < (np.maximum(d + k, 0) / 0.85 + r) ** 2)
                if len(i) > 0.6 * len(p):
                    d = _min(d, g(p), k)
                elif len(i):
                    d[i] = _min(d[i], g(p[i]), k)
            if nodes:
                t = self.coords(p)[1]
                d = d - 0.006 * np.exp(-(((t / 0.38) % 1.0 - 0.5) / 0.045) ** 2)
            return d + wear * fbm(p * freq, 2, seed=seed) if wear else d
        return f

    # ---- low mesh
    def low(self, sides=6):
        vs, fs, n = [], [], 0
        for m in self.m:
            if m['kind'] == 'box':
                s = np.array([(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], float)
                v = m['c'] + (s * m['half']) @ m['R'].T
                q = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
                f = [t for a, b, c, d in q for t in ((a, b, c), (a, c, d))]
            else:
                F = align_z(m['d'])
                a = 2 * np.pi * np.arange(sides) / sides
                ring = np.stack([np.cos(a), np.sin(a)], 1) @ F[:, :2].T
                pts, rad = list(m['pts']), list(m['rad'])
                if m['point']:
                    pts = pts[:-1] + [pts[-1] - m['d'] * rad[-1] * 3.1, pts[-1]]
                    rad = rad[:-1] + [rad[-1], 0.004]
                grow = 1.0 / np.cos(np.pi / sides) ** 0.5
                rings = [ring] * len(pts)
                if m.get('free'):                                           # a bent one: its rings turn with it
                    T = np.gradient(np.asarray(pts), axis=0)
                    X, rings = align_z(nrm(T[0]))[:, 0], []
                    for t in T:
                        t = nrm(t); X = nrm(X - t * (X @ t))
                        rings.append(np.outer(np.cos(a), X) + np.outer(np.sin(a), np.cross(t, X)))
                v = np.concatenate([c + g * r * grow for c, g, r in zip(pts, rings, rad)] + [[pts[0]], [pts[-1]]])
                f, k, c0 = [], len(pts), sides * len(pts)
                for j in range(k - 1):
                    for i in range(sides):
                        p, q = j * sides + i, j * sides + (i + 1) % sides
                        f += [(p, q, q + sides), (p, q + sides, p + sides)]
                for i in range(sides):
                    f += [(c0, (i + 1) % sides, i), (c0 + 1, (k - 1) * sides + i, (k - 1) * sides + (i + 1) % sides)]
            f = np.array(f)
            a, b, c = v[f[:, 0]] - v.mean(0), v[f[:, 1]] - v.mean(0), v[f[:, 2]] - v.mean(0)
            if np.einsum('ij,ij->i', a, np.cross(b, c)).sum() < 0:
                f = f[:, ::-1]
            vs.append(v); fs.append(f + n); n += len(v)
        return np.concatenate(vs).astype(np.float32), np.concatenate(fs).astype(np.int32)

    def low_blocks(self, jitter=0.010, seed=0):
        """Low mesh for masonry: one slightly irregular box per block, without the faces buried against neighbours."""
        rng = np.random.default_rng(seed)
        v, f = self.low()
        boxes = [box(m['c'], m['half'], 0.0, m['R']) for m in self.m]
        a, b, c = v[f[:, 0]].astype(float), v[f[:, 1]].astype(float), v[f[:, 2]].astype(float)
        n = np.cross(b - a, c - a); n /= np.linalg.norm(n, axis=1, keepdims=True)
        own = np.repeat(np.arange(len(self.m)), 12)
        buried = np.ones(len(f), bool)
        for w in ((1, 1, 1), (8, 1, 1), (1, 8, 1), (1, 1, 8), (4, 4, 1), (1, 4, 4), (4, 1, 4)):
            q = (a * w[0] + b * w[1] + c * w[2]) / sum(w) + n * 0.035
            hit = np.zeros(len(f), bool)
            for i, g in enumerate(boxes):
                hit |= (g(q) < 0) & (own != i)
            buried &= hit
        pair = buried.reshape(-1, 2).all(1).repeat(2)              # drop whole quads only
        f = f[~pair]
        used, f = np.unique(f, return_inverse=True)
        v = v[used] + rng.uniform(-jitter, jitter, (len(used), 3))
        return v.astype(np.float32), f.reshape(-1, 3).astype(np.int32)

    # ---- paint coordinates
    def coords(self, p):
        """Per point: nearest member index, distance along it (m), across-grain coords (n, 2), distance to its end."""
        best, idx = np.full(len(p), np.inf), np.zeros(len(p), int)
        for i, m in enumerate(self.m):
            if m['kind'] == 'box':
                q = np.abs((p - m['c']) @ m['R']) - m['half']
                d = np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0)
            else:
                d = chain(m['pts'], m['rad'])(p)
            w = d < best
            best[w], idx[w] = d[w], i
        along, across, end = np.zeros(len(p)), np.zeros((len(p), 2)), np.zeros(len(p))
        for i, m in enumerate(self.m):
            w = idx == i
            if not w.any():
                continue
            if m['kind'] == 'box':
                q = (p[w] - m['c']) @ m['R']
                ax = m['ax']
                along[w] = q[:, ax] + m['half'][ax]
                across[w] = q[:, [j for j in range(3) if j != ax]]
                end[w] = m['half'][ax] - np.abs(q[:, ax])
            else:
                q = p[w] - m['a']
                along[w] = q @ m['d']
                across[w] = q @ align_z(m['d'])[:, :2]
                end[w] = np.minimum(along[w], m['L'] - along[w])
        return idx, along, across, end


def _min(a, b, k):
    if k <= 0:
        return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def lashing(c, axis, r, turns=4, rope=0.011):
    """Rope wound around a member: a stack of rings at c around `axis`."""
    ax, F = nrm(V3(axis)), align_z(nrm(V3(axis)))
    rings = [torus(V3(c) + ax * (i - (turns - 1) / 2) * rope * 1.8, r + rope * 0.5, rope, R=F) for i in range(turns)]
    return displace(U(*rings, k=0.004), lambda p: 0.002 * np.sin((p[:, 0] + p[:, 1] + p[:, 2]) * 260))


# ------------------------------------------------------------------ parametric sheets
def sheet(fn, lo=(10, 8), hi=(150, 120), thick=0.022, ragged=0.03, seed=0, relief=None, wrap=False):
    """A thin sheet (hide, mat, cloth) from fn(u, v) -> (n, 3), u and v in 0..1. ragged: irregular cut edge (in uv).
    relief(u, v) -> metres pushes the fine version out along its normal (folds, creases). Returns surf(level)."""
    def place(u, v):
        if ragged:
            e = lambda t, s: ragged * vnoise(np.stack([t * 5.3, 0 * t + s, 0 * t], 1), seed=seed)
            uu = u if wrap else u + (1 - u) ** 3 * e(v, 1.5) + u ** 3 * e(v, 3.5)
            return fn(np.clip(uu, -0.1, 1.1), np.clip(v + (1 - v) ** 3 * e(u, 5.5) + v ** 3 * e(u, 7.5), -0.1, 1.1))
        return fn(u, v)

    def surf(level):
        nu, nv = lo if level == 'lo' else hi
        U_, V_ = [x.ravel() for x in np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1), indexing='ij')]
        p, e = place(U_, V_), 1e-3
        n = np.cross(place(U_ + e, V_) - place(U_ - e, V_), place(U_, V_ + e) - place(U_, V_ - e))
        n /= np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]
        if relief is not None:
            # the coarse version keeps the broad shape of the relief too, so the bake rays stay short
            p = p + n * relief(U_, V_)[:, None]
        top, bot = p + n * thick / 2, p - n * thick / 2
        i, j = [x.ravel() for x in np.meshgrid(np.arange(nu), np.arange(nv), indexing='ij')]
        w = nv + 1
        a, b, c, d = i * w + j, (i + 1) * w + j, (i + 1) * w + j + 1, i * w + j + 1
        ft = np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)])
        N = len(p)
        loop = np.concatenate([np.arange(nu + 1) * w, nu * w + np.arange(1, nv + 1),
                               np.arange(nu - 1, -1, -1) * w + nv, np.arange(nv - 1, 0, -1)])
        l2 = np.roll(loop, -1)
        rim = np.concatenate([np.stack([loop, loop + N, l2 + N], 1), np.stack([loop, l2 + N, l2], 1)])
        f = np.concatenate([ft, ft[:, ::-1] + N, rim])
        tags = np.array(['base'] * N + ['inside'] * N)
        return np.concatenate([top, bot]).astype(np.float32), f.astype(np.int32), tags
    surf.point = lambda u, v: place(np.atleast_1d(np.asarray(u, float)), np.atleast_1d(np.asarray(v, float)))
    return surf
