"""Large carved and painted surfaces (hulls, decks, sails, fans): parametric patches whose decoration is one function that
gives both the relief and the paint, so carving and colour always line up."""
import numpy as np
from ..sdf import fbm, smooth01
from ..paint import Paint
from .kit import EnvPiece


def refine(a, n):
    """Split the intervals of a (0..1 breakpoints) into about n equal steps, keeping every breakpoint."""
    a = np.asarray(a, float)
    return np.concatenate([np.linspace(p, q, max(1, int(round(n * (q - p)))), endpoint=False) for p, q in zip(a[:-1], a[1:])] + [a[-1:]])


class Patches:
    """fn(U, V) -> (n, 3) positions; lo / hi: per axis a count or breakpoints (lo) and a count (hi);
    out: a direction, or P -> directions, that the visible side faces;
    art(U, V, P, pt) -> relief in metres; pt is None while meshing, a Paint while painting."""

    def __init__(self):
        self.p = []

    def add(self, fn, lo, hi, out, art=None, base='wood', grime=1.0):
        lo = [np.linspace(0, 1, a + 1) if np.isscalar(a) else np.asarray(a, float) for a in lo]
        self.p.append(dict(fn=fn, lo=lo, hi=[refine(a, n) for a, n in zip(lo, hi)], out=out, art=art, base=base, grime=grime))
        return self

    def _grid(self, p, level):
        u, v = p[level]
        U, V = [x.ravel() for x in np.meshgrid(u, v, indexing='ij')]
        P = p['fn'](U, V)
        G = P.reshape(len(u), len(v), 3)
        n = np.cross(np.gradient(G, axis=0), np.gradient(G, axis=1)).reshape(-1, 3)
        o = p['out'](P) if callable(p['out']) else np.asarray(p['out'], float)[None]
        s = 1.0 if (n * o).sum() >= 0 else -1.0                                           # weighted by area
        n /= np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]
        return U, V, P, n * s, s, (len(u), len(v))

    def surf(self, level):
        vs, fs, k = [], [], 0
        for p in self.p:
            U, V, P, n, s, (nu, nv) = self._grid(p, level)
            if level == 'hi' and p['art']:
                P = P + n * p['art'](U, V, P, None)[:, None]
            i, j = [x.ravel() for x in np.meshgrid(np.arange(nu - 1), np.arange(nv - 1), indexing='ij')]
            a = i * nv + j
            f = np.concatenate([np.stack([a, a + nv, a + nv + 1], 1), np.stack([a, a + nv + 1, a + 1], 1)])
            f = f if s > 0 else f[:, ::-1]
            t = P[f]
            f = f[np.linalg.norm(np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]), axis=1) > 1e-9]
            vs.append(P); fs.append(f + k); k += len(P)
        v = np.concatenate(vs).astype(np.float32)
        return v, np.concatenate(fs).astype(np.int32), np.array(['base'] * len(v))

    def paint(self, v, tags, faces=None):
        out = []
        for p in self.p:
            U, V, P, n, s, shape = self._grid(p, 'hi')
            pt = Paint(P).fill(p['base'], rough=0.8)
            H = p['art'](U, V, P, pt) if p['art'] else np.zeros(len(U))
            G = np.pad(H.reshape(shape), 3, mode='edge')                                 # height against its surroundings: joints dark, edges pale
            near = sum(G[3 + a:3 + a + shape[0], 3 + b:3 + b + shape[1]] for a, b in ((-3, 0), (3, 0), (0, -3), (0, 3), (2, 2), (-2, -2), (2, -2), (-2, 2))) / 8
            L = (H - near.ravel()) / 0.010
            pt.blend(np.clip(-L, 0, 1) * 0.65, 'grime').blend(np.clip(L, 0, 1) * 0.22, (0.96, 0.88, 0.70))
            pt.blend(smooth01((fbm(P * 1.3, 4, seed=5) - 0.12) * 3) * 0.20 * p['grime'], 'grime')
            pt.col *= (1 + 0.10 * p['grime'] * fbm(P * 7.0, 2, seed=8))[:, None]
            out.append((np.clip(pt.col, 0, 1), pt.rough, pt.metal, pt.aux))
        if sum(len(o[1]) for o in out) != len(v):
            raise ValueError('patches: the mesh is out of date, run mesh:env again')
        return tuple(np.concatenate(c) for c in zip(*out))

    def piece(self, mat='env_wood', cage=0.07, ray=0.2, **kw):
        return EnvPiece(surf=self.surf, paint=self.paint, mat=mat, cage=cage, ray=ray, **kw)


# ------------------------------------------------------------------ ornament: each returns relief, and paints if pt is given
def frac(x):
    return x - np.floor(x)


def _paint(pt, m, col, metal=0.0, rough=0.75):
    if pt is not None:
        pt.where(m, col, rough=rough, metal=metal)


def gold(pt, m, col='gold'):
    _paint(pt, m, col, 1.0, 0.35)


def petals(a, b, pt, m, pitch=0.42, ground='crimson', deep=0.022):
    """Lotus petal band: a metres along, b 0..1 across, m where."""
    _paint(pt, m, ground)
    c = np.abs(frac(a / pitch) - 0.5) * 2
    c2 = np.abs(frac(a / pitch + 0.5) - 0.5) * 2
    lip = lambda c, k: k * np.sqrt(np.clip(1 - c ** 2.2, 0, 1)) - b * 1.02
    back, front, core = lip(c2, 0.72), lip(c, 0.95), lip(np.minimum(c * 1.7, 1), 0.72)
    gold(pt, m & (back > 0), 'gold_dk')
    gold(pt, m & (front > 0))
    _paint(pt, m & (front > 0.13), 'rose')
    gold(pt, m & (core > 0.05) & (c < 0.55))
    return m * deep * (0.5 * (back > 0) + 0.8 * (front > 0) - 0.35 * (front > 0.13) + 0.3 * ((core > 0.05) & (c < 0.55)))


def jewels(a, b, pt, m, pitch=0.62, ground='pea_blue', deep=0.02):
    """Lozenges and beads on a coloured ground."""
    _paint(pt, m, ground)
    c, d = np.abs(frac(a / pitch) - 0.5) * 2, np.abs(2 * b - 1)
    q = c * 1.25 + d
    ring, gem = (q < 0.86) & (q > 0.60), q < 0.34
    bead = np.hypot((1 - c) * pitch / 2, d * 0.22) < 0.045
    gold(pt, m & ring); _paint(pt, m & (q <= 0.60), 'pea_green'); _paint(pt, m & gem, 'crimson'); gold(pt, m & bead)
    return m * deep * (1.0 * ring + 0.9 * gem + 1.0 * bead)


def ropework(a, b, pt, m, pitch=0.16, col='gold', deep=0.03):
    """A twisted gilded moulding."""
    gold(pt, m, col)
    t = np.sin(2 * np.pi * (a / pitch + b * 0.9))
    if pt is not None:
        pt.blend(m * (t < -0.45) * 0.6, 'gold_dk')
    return m * deep * (np.sqrt(np.clip(1 - (2 * b - 1) ** 2, 0, 1)) + 0.18 * t)


def scales(a, b, pitch):
    """Overlapping scales, tips toward +a. -> (0..1 from tip to root, 0..1 distance from the middle, inside the rim)."""
    best_t, best_c = np.full(len(a), 9.0), np.zeros(len(a))
    for k in (-1, 0, 1):                                                                 # the row nearer the root lies on top
        row = np.floor(a / pitch) + k
        c = np.abs(frac(b / pitch + 0.5 * (row % 2)) - 0.5) * 2
        tip = row * pitch + pitch * (1.45 * np.sqrt(np.clip(1 - c ** 2, 0, 1)) + (9 if k == 1 else 0))
        w = (a < tip) & (best_t > 8)
        best_t[w], best_c[w] = ((tip - a) / pitch)[w] - (9 if k == 1 else 0), c[w]
    best_t[best_t > 8] = 1.0
    return np.clip(best_t, 0, 1.6), best_c


def plumes(r, th, pt, m, R, n, a0, a1, tiers=(1.0, 0.72, 0.47), deep=0.05):
    """A spread of peacock feathers (polar coordinates about its root), eyes at the tips, shorter tiers lying on top."""
    H = np.zeros(len(r))
    for k, q in enumerate(tiers):
        f = (th - a0) / (a1 - a0) * n + 0.5 * (k % 2)
        c = frac(f) * 2 - 1
        Rk = R * q
        w = Rk * (a1 - a0) / n / 2                                                       # half a feather's width at its tip
        rim = Rk - 0.75 * w * (1 - np.sqrt(np.clip(1 - 0.92 * c ** 2, 0, 1)))
        s = rim - r
        on = m & (s > 0)
        _paint(pt, on, 'pea_green')
        if pt is not None:                                                              # barbs run outward from the quill
            barb = np.sin((s * 1.0 + np.abs(c) * w * 1.3) * 2 * np.pi / max(0.10, 0.18 * w)) > 0.1
            pt.blend(on * barb * 0.45, 'pea_lt').blend(on * np.clip((s - 1.8 * w) / (Rk * 0.5), 0, 1) * 0.55, 'pea_deep')
        e = np.hypot(c * r * (a1 - a0) / n / 2, (s - 0.98 * w) * 0.80) / w
        gold(pt, on & (e < 0.80)); _paint(pt, on & (e < 0.68), 'copper'); _paint(pt, on & (e < 0.50), 'turquoise'); _paint(pt, on & (e < 0.30), 'pea_navy')
        edge, quill = s < 0.09 * w + 0.015, (np.abs(c) * r * (a1 - a0) / n / 2 < 0.022) & (e > 0.8)
        gold(pt, on & (edge | quill))
        h = deep * (0.45 * (k + 1) + 0.35 * (1 - c ** 2)) + 0.016 * (e < 0.80) - 0.010 * (e < 0.68) + 0.016 * (e < 0.30) + 0.010 * (edge | quill)
        H = np.where(on, h, H)
    return H


def vel(x, y, L):
    """Murugan's leaf-bladed spear, base of the blade at (0, 0), blade L tall. -> signed inside distance-ish (> 0 inside), blade only."""
    t = np.clip(y / L, 0, 1)
    half = 0.36 * L * np.sin(np.pi * t ** 0.55) ** 0.9 * (1 - 0.25 * t)
    return np.where((y > 0) & (y < L), half - np.abs(x), -1.0)
