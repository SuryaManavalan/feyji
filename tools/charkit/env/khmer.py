"""Khmer temple masonry: redented towers like lotus buds, vaulted galleries, flame pediments, turned balusters, nagas, lions,
carved dancers. `Parts` is the counterpart of shapes.Members for dressed stone: every part knows its SDF (the sculpt) and its low
mesh, so whole buildings bake without decimation; carving comes in through relief functions."""
import numpy as np
from ..sdf import *
from ..humanoid import nrm, align_z
from .shapes import *
from .shapes import _min
from .paint import stone, _mask
from .stonework import petals, scroll_relief

PLAN = ((1.0, 0.56), (0.80, 0.80), (0.56, 1.0))               # the redented square: a union of rectangles, in units of the half width
SQUARE = ((1.0, 1.0),)


# ------------------------------------------------------------------ low meshes
def _ears(P):
    """Triangles of a simple polygon (ear clipping)."""
    P = np.asarray(P, float); idx = list(range(len(P))); out = []
    cross = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    if sum(P[i - 1][0] * P[i][1] - P[i][0] * P[i - 1][1] for i in range(len(P))) < 0:
        idx.reverse()
    while len(idx) > 3:
        for k in range(len(idx)):
            a, b, c = idx[k - 1], idx[k], idx[(k + 1) % len(idx)]
            if cross(P[a], P[b], P[c]) <= 1e-12:
                continue
            if any(j not in (a, b, c) and cross(P[a], P[b], P[j]) >= 0 and cross(P[b], P[c], P[j]) >= 0 and cross(P[c], P[a], P[j]) >= 0 for j in idx):
                continue
            out.append((a, b, c)); idx.pop(k); break
        else:
            idx.pop(0)
    return out + [tuple(idx)]


def _wound(v, f):
    v, f = np.asarray(v, float), np.asarray(f, int)
    c = v.mean(0)
    vol = np.einsum('ij,ij->i', v[f[:, 0]] - c, np.cross(v[f[:, 1]] - c, v[f[:, 2]] - c)).sum()
    return v, (f[:, ::-1] if vol < 0 else f)


def ring(plan):
    """Corner points of a redented plan, once round (unit half width)."""
    S = sorted(plan, reverse=True); q = []
    for i, (a, b) in enumerate(S):
        if i:
            q.append((a, S[i - 1][1]))
        q.append((a, b))
    q = np.array(q); out = []
    for k in range(4):
        c, s = [(1, 0), (0, 1), (-1, 0), (0, -1)][k]
        out += [(x * c - y * s, x * s + y * c) for x, y in q]
    return np.array(out)


def exposed(v, f, raw, skin=0.045):
    """Drop the triangles nobody can see: all of them inside the building, or its underside in the ground."""
    v = np.asarray(v, float); a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    n = np.cross(b - a, c - a); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); hid = np.ones(len(f), bool)
    for i in range(7):
        for j in range(7 - i):
            w = np.array([i, j, 6 - i - j]) * 0.94 + 0.12
            hid &= raw((a * w[0] + b * w[1] + c * w[2]) / w.sum() + n * skin) < -0.004
    hid |= (n[:, 2] < -0.9) & (np.max([a[:, 2], b[:, 2], c[:, 2]], 0) < -0.05) & (np.min([a[:, 2], b[:, 2], c[:, 2]], 0) > -0.62)
    used, g = np.unique(f[~hid], return_inverse=True)
    return v[used].astype(np.float32), g.reshape(-1, 3).astype(np.int32)


# ------------------------------------------------------------------ parts
class Parts:
    """fold=True: the thing is the same on all four sides and mirrored (towers): parts are given for x >= |y| only, `add(copies=8)`
    repeats their low mesh (4: a part lying on the axis or the diagonal, 1: a part that is whole by itself)."""

    def __init__(self, fold=False):
        self.p, self.fold = [], fold

    def add(self, f, lo, hi, low, copies=None, mark=None, carved=None):
        self.p.append(dict(f=f, lo=np.asarray(lo, float), hi=np.asarray(hi, float), low=_wound(*low), copies=copies or 1, mark=mark, carved=carved))
        return self

    def block(self, c, half, relief=None, **kw):
        c, h = np.asarray(c, float), np.asarray(half, float)
        g = box(c, h, 0.02)
        v = np.array([(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]) * h + c
        f = [t for a, b, d, e in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)) for t in ((a, b, d), (a, d, e))]
        return self.add(displace(g, relief) if relief else g, c - h, c + h, (v, f), carved=relief, **kw)

    def extrude(self, poly, a, b, axis=0, relief=None, **kw):
        """A polygon swept along an axis. axis 0: poly is (y, z); axis 1: (x, z)."""
        P, u = np.asarray(poly, float), 1 - axis
        g, m, h = poly2(P), (a + b) / 2, (b - a) / 2
        f = lambda p: np.maximum(g(p[:, u], p[:, 2]), np.abs(p[:, axis] - m) - h)
        n = len(P); v = np.zeros((2 * n, 3))
        v[:, u], v[:, 2] = np.tile(P[:, 0], 2), np.tile(P[:, 1], 2); v[:n, axis], v[n:, axis] = a, b
        T = _ears(P); ccw = sum(P[i - 1][0] * P[i][1] - P[i][0] * P[i - 1][1] for i in range(n)) > 0
        F = [(x, y, z) for x, y, z in T] + [(z + n, y + n, x + n) for x, y, z in T]
        for i in range(n):
            j = (i + 1) % n; q = [(j, i, i + n), (j, i + n, j + n)]
            F += q if ccw else [t[::-1] for t in q]
        return self.add(displace(f, relief) if relief else f, v.min(0), v.max(0), (v, F), carved=relief, **kw)

    def loft(self, profile, plan=PLAN, c=(0, 0), relief=None, **kw):
        """A (half width, z) profile carried round a redented plan: tower storeys, plinths, capitals."""
        P, c = np.asarray(profile, float), np.asarray(c, float)
        far = -P[:, 0].max() - 1
        g = poly2([(far, P[0, 1]), *map(tuple, P), (far, P[-1, 1])]); k = min(min(r) for r in plan)

        def f(p):
            x, y = np.abs(p[:, 0] - c[0]), np.abs(p[:, 1] - c[1])
            return g(np.min([np.maximum(x / a, y / b) for a, b in plan], 0), p[:, 2]) * max(k, 0.62)
        R = ring(plan); n, m = len(R), len(P)
        v = np.concatenate([np.concatenate([R * r + c, np.full((n, 1), z)], 1) for r, z in P] + [[(*c, P[0, 1])], [(*c, P[-1, 1])]])
        F = []
        for j in range(m - 1):
            for i in range(n):
                a, b = j * n + i, j * n + (i + 1) % n
                F += [(a, b, b + n), (a, b + n, a + n)]
        F += [(m * n, (i + 1) % n, i) for i in range(n)] + [(m * n + 1, (m - 1) * n + i, (m - 1) * n + (i + 1) % n) for i in range(n)]
        w = P[:, 0].max()
        return self.add(displace(f, relief) if relief else f, (*(c - w), P[0, 1]), (*(c + w), P[-1, 1]), (v, F), carved=relief, **kw)

    def turn(self, profile, sides=6, c=(0, 0, 0), relief=None, **kw):
        """Turned stone (balusters, lotus crowns)."""
        P, c = np.asarray(profile, float), np.asarray(c, float); w = P[:, 0].max()
        g = turned([tuple(q) for q in P], c=c)
        return self.add(displace(g, relief) if relief else g, c + (-w, -w, P[0, 1]), c + (w, w, P[-1, 1]), lathe(np.maximum(P, (0.002, -99)), sides, c), carved=relief, **kw)

    def leaf(self, c, w, h, out=(0, -1), lean=0.0, thick=0.10, **kw):
        """Antefix: a flame-shaped leaf standing at c, facing `out`, leaning outward."""
        c = np.asarray(c, float); o = nrm(np.array([*out, 0.0])); s = np.cross(o, (0, 0, 1)); R = np.stack([s, o, (0, 0, 1)], 1)
        L = [(-0.42, 0), (0.42, 0), (0.50, 0.38), (0.26, 0.72), (0, 1), (-0.26, 0.72), (-0.50, 0.38)]
        g = poly2(np.array(L) * (w, h))

        def f(p):
            q = (p - c) @ R; y = q[:, 1] - lean * q[:, 2]; d = g(q[:, 0], q[:, 2])
            rim = -0.03 * np.clip(1 - np.abs(d / (0.12 * w) + 0.6), 0, 1)
            return np.maximum(d, np.abs(y) - thick * (0.5 + 0.9 * np.clip(-d / (0.4 * w), 0, 1))) * 0.8 + rim
        v = [(x * w, lean * z * h, z * h) for x, z in L] + [(0, lean * 0.4 * h + thick * 1.4, 0.36 * h), (0, lean * 0.4 * h - thick * 1.4, 0.36 * h)]
        F = [t for i in range(7) for t in ((i, (i + 1) % 7, 7), ((i + 1) % 7, i, 8))]
        v = np.asarray(v) @ R.T + c
        return self.add(f, v.min(0) - 0.02, v.max(0) + 0.02, (v, F), **kw)

    def pediment(self, c, w, h, thick=0.22, axis=1, face=-1, **kw):
        """Flame-shaped gable with naga ends: a frame of flames round a sunk, carved field."""
        half = [(0.50, 0.0), (0.60, 0.10), (0.62, 0.26), (0.52, 0.30), (0.50, 0.44), (0.40, 0.50), (0.37, 0.64), (0.26, 0.70), (0.21, 0.84), (0.09, 0.90)]
        P = np.array([*half, (0, 1.08), *[(-x, z) for x, z in reversed(half)]]) * (w, h)
        c = np.asarray(c, float); inner = poly2(P * (0.66, 0.70) + (0, 0.05 * h)); outer, u = poly2(P), 1 - axis

        def relief(p):
            x, z = p[:, u] - c[u], p[:, 2] - c[2]; front = (p[:, axis] - c[axis]) * face > 0
            d, e = inner(x, z), outer(x, z)
            figure = np.minimum(np.hypot(x / 0.13, (z - 0.40 * h) / (0.20 * h)) - 1, np.hypot(x / 0.26, (z - 0.19 * h) / (0.09 * h)) - 1)      # someone seated in the middle
            r, a = np.hypot(np.abs(x) - 0.25 * w, z - 0.17 * h), np.arctan2(z - 0.17 * h, np.abs(x) - 0.25 * w)
            curl = np.sin(r * 34 / max(w, 1) * 1.6 - a)
            sunk = 0.055 - 0.05 * np.clip(-figure * 3, 0, 1) - 0.035 * np.clip(curl * 1.5, 0, 1) * (figure > 0.1)
            beads = -0.022 * (np.sin(np.arctan2(z - 0.3 * h, x) * 46) > 0) * (np.abs(d - 0.05 * w) < 0.022 * w)
            tongues = 0.035 * np.abs(np.sin(np.arctan2(z - 0.25 * h, x) * 11)) * (e > -0.10 * w)
            return np.where(front, np.where(d < 0, sunk, beads + tongues), 0)
        lo, hi = c[axis] - thick / 2, c[axis] + thick / 2
        return self.extrude(P + (c[u], c[2]), lo, hi, axis=axis, relief=relief, **kw)

    # ---- the whole
    def raw(self, p, only=None):
        q = p
        if self.fold:
            a = np.abs(p); q = np.stack([np.maximum(a[:, 0], a[:, 1]), np.minimum(a[:, 0], a[:, 1]), p[:, 2]], 1)
        best = np.full(len(p), 9.0)
        for s in self.p:
            if only and s['mark'] != only:
                continue
            out = np.linalg.norm(np.maximum(np.maximum(s['lo'] - q, q - s['hi']), 0), axis=1) * 0.55
            m = out < best
            if m.any():
                best[m] = np.minimum(best[m], s['f'](q[m]))
        return best

    def sunk(self, p):
        """How deep the parts' own carving goes at p (m)."""
        q = p
        if self.fold:
            a = np.abs(p); q = np.stack([np.maximum(a[:, 0], a[:, 1]), np.minimum(a[:, 0], a[:, 1]), p[:, 2]], 1)
        out = np.zeros(len(p))
        for s in self.p:
            if s['carved']:
                m = ((q > s['lo'] - 0.04) & (q < s['hi'] + 0.04)).all(1)
                if m.any():
                    out[m] = np.maximum(out[m], s['carved'](q[m]))
        return out

    def sdf(self, *reliefs, wear=0.012, freq=5.0, seed=0, bite=()):
        def f(p):
            d = self.raw(p); near = np.abs(d) < 0.2
            if near.any():
                q = p[near]; e = wear * fbm(q * freq, 3, seed=seed) + wear * 0.5 * fbm(q * 21, 2, seed=seed + 1)
                for r in reliefs:
                    e = e + r(q)
                d[near] += e
            return d
        return bites(f, bite, seed=seed) if len(bite) else f

    def low(self, whole=False):
        """whole: with the faces buried in the building too."""
        M = []
        for s in self.p:
            v, f = s['low']; turns = [(1, 0, 0, 1)] if s['copies'] == 1 else [(1, 0, 0, 1), (0, -1, 1, 0), (-1, 0, 0, -1), (0, 1, -1, 0)]
            for a, b, c, d in turns:
                w = np.stack([v[:, 0] * a + v[:, 1] * b, v[:, 0] * c + v[:, 1] * d, v[:, 2]], 1); M.append((w, f))
                if s['copies'] == 8:
                    M.append((w * ((1, -1, 1) if a else (-1, 1, 1)), f[:, ::-1]))
        v, f = merge(*M)
        return (v, f) if whole else exposed(v, f, self.raw)


# ------------------------------------------------------------------ surface: laid stones
def ashlar(course=0.45, length=0.95, width=0.030, depth=0.014, seed=0):
    """Joints of dry-laid dressed stone (a relief), with .tone(p): a number in -1..1 per stone for the paint."""
    def cell(p):
        w = p[:, 2] / course + 0.13 * np.sin(p[:, 2] * 1.7 + seed); row = np.floor(w)
        u = np.where(np.abs(p[:, 0]) > np.abs(p[:, 1]), p[:, 1], p[:, 0]) / length + 0.5 * (row % 2) + 0.21 * np.sin(row * 2.3 + seed)
        return row, np.floor(u), (w - row) * course, (u - np.floor(u)) * length

    def f(p):
        _, _, a, b = cell(p)
        return depth * np.clip(1.6 - np.minimum(np.minimum(a, course - a), np.minimum(b, length - b)) / (width / 2), 0, 1)

    def tone(p):
        r, c, _, _ = cell(p); h = np.sin(r * 12.9898 + c * 78.233 + seed * 3.7) * 43758.5453
        return (h - np.floor(h)) * 2 - 1
    f.tone = tone
    return f


def tiles(pitch=0.24, z0=2.9, amp=0.045, axis=0, z1=99):
    """Stone roof carved as rows of round tiles, stepping up the vault."""
    def f(p):
        m = (p[:, 2] > z0) & (p[:, 2] < z1)
        lap = ((p[:, 2] / 0.27) % 1.0)
        return m * (amp * (0.5 - np.abs(np.cos(p[:, axis] / pitch * np.pi))) + 0.016 * lap)
    return f


def band(kind, z0, z1, amp=0.03, pitch=0.30, inside=None):
    """A carved course: 'lotus' petals, 'beads', 'diamonds' or 'scroll', running round whatever stands there."""
    def f(p):
        t = (p[:, 2] - z0) / (z1 - z0); m = (t > 0) & (t < 1)
        if inside is not None:
            m &= inside(p)
        u = np.where(np.abs(p[:, 0]) > np.abs(p[:, 1]), p[:, 1], p[:, 0]) / pitch; a = np.abs(u - np.floor(u) - 0.5) * 2
        if kind == 'lotus':
            h = np.clip((np.sqrt(np.clip(1 - t, 0, 1)) - a) / 0.35, 0, 1)
        elif kind == 'beads':
            h = np.sqrt(np.clip(1 - a ** 2 - (2 * t - 1) ** 2, 0, 1))
        elif kind == 'diamonds':
            h = np.clip(1.15 - a - np.abs(2 * t - 1), 0, 0.6) + 0.5 * (a + np.abs(2 * t - 1) < 0.35)
        else:
            h = 0.5 + 0.5 * np.sin(9 * np.hypot((a - 0.5) * 1.6, 2 * t - 1) - 2.2 * np.arctan2(2 * t - 1, a - 0.5) * np.where(np.floor(u) % 2, 1, -1))
        return amp * m * (0.45 - h)
    return f


def dancer_relief(x=0.0, z=0.0, h=1.1, y=0.0, face=-1, amp=0.10, side=1, axis=1):
    """A dancer of the court in low relief under a small arch: long skirt, swayed hip, one hand raised with a lotus, a tall crown. Feet at height z."""
    k = h / 1.3; s = side
    J = [[(.055 * s, .66, .118), (.03 * s, .36, .100), (.0, .10, .128)], [(-.10 * s, .13, .030), (-.20 * s, .045, .016)], [(.10 * s, .13, .030), (.19 * s, .045, .016)],      # skirt, its flying hem
         [(-.06 * s, .015, .030), (-.13 * s, .0, .022)], [(.06 * s, .015, .030), (.13 * s, .0, .022)],                                                                      # feet
         [(.05 * s, .72, .085), (.0, .83, .052), (-.025 * s, .95, .088)], [(-.02 * s, 1.0, .036), (-.01 * s, 1.115, .066)],                                                    # waist, chest, head
         [(-.115 * s, .985, .032), (-.225 * s, .86, .025), (-.215 * s, 1.03, .021), (-.225 * s, 1.09, .020)], [(-.235 * s, 1.10, .012), (-.25 * s, 1.20, .036)],                 # a hand raised with a lotus
         [(.075 * s, .985, .032), (.175 * s, .80, .025), (.205 * s, .62, .020), (.24 * s, .55, .022)], [(.21 * s, .60, .016), (.235 * s, .30, .022)],                            # the other hanging, a scarf in it
         [(-.01 * s, 1.17, .058), (-.01 * s, 1.24, .034), (-.01 * s, 1.40, .006)], [(-.06 * s, 1.17, .024), (-.085 * s, 1.27, .006)], [(.04 * s, 1.17, .024), (.065 * s, 1.27, .006)]]   # crown
    segs = [(np.array(a[:2]) * k, np.array(b[:2]) * k, a[2] * k * 1.12, b[2] * k * 1.12) for L in J for a, b in zip(L[:-1], L[1:])]

    def f(p):
        u, w = p[:, 1 - axis] - x, p[:, 2] - z
        on = ((p[:, axis] - y) * face > -0.02) & (np.abs(u) < 0.5 * k) & (w > -0.06 * k) & (w < 1.62 * k)
        out = np.zeros(len(p))
        if not on.any():
            return out
        q = np.stack([u[on], w[on]], 1); d = np.full(len(q), 9.0)
        for a, b, ra, rb in segs:
            e = b - a; t = np.clip(((q - a) @ e) / (e @ e), 0, 1); d = np.minimum(d, np.hypot(*(q - a - t[:, None] * e).T) - ra - (rb - ra) * t)
        arch = np.maximum(np.abs(q[:, 0]) - 0.40 * k, np.hypot(q[:, 0], np.maximum(q[:, 1] - 1.12 * k, 0)) - 0.42 * k)
        body = np.clip(-d / (0.06 * k), 0, 1) ** 0.5
        folds = (q[:, 1] < 0.60 * k) & (q[:, 1] > 0.05 * k); body = body - (d < -0.012 * k) * (np.abs(q[:, 0]) < 0.15 * k) * (folds * 0.22 * (np.abs(np.sin(q[:, 0] / k * 42)) < 0.35) + 0.25 * (np.abs(q[:, 1] - 0.70 * k) < 0.012 * k))      # pleats and belt
        rim = np.clip(1 - np.abs(arch - 0.03 * k) / (0.028 * k), 0, 1)
        out[on] = np.where(arch < 0, amp * 0.55 - amp * body, -amp * 0.35 * rim)
        return out
    return f


# ------------------------------------------------------------------ paint
KHMER = {'khmer': (0.60, 0.53, 0.43), 'khmer_lt': (0.80, 0.72, 0.575), 'khmer_dk': (0.41, 0.36, 0.31), 'crust': (0.185, 0.165, 0.160), 'lacquer': (0.47, 0.115, 0.085), 'gilt': (0.86, 0.62, 0.22), 'rose': (0.58, 0.45, 0.36)}


def temple_stone(P=None, laid=None, seed=0, mossy=0.32, crust=0.46, red=0.0, gold=0.0, lichen=0.10, carved=(), sheltered=None, extra=None, ground=0.5):
    """Sandstone that has stood in the rain for ages: a dark crust where water runs, pale clean faces under the ledges, lichen, and here and
    there what is left of red lacquer (red) and gold leaf (gold, on parts marked 'gilt')."""
    def more(pt):
        v = pt.v
        if laid is not None:
            t = laid.tone(v); pt.blend(np.clip(t, 0, 1) * 0.42, 'khmer_lt').blend(np.clip(-t, 0, 1) * 0.40, 'khmer_dk').blend((np.abs(t) < 0.10) * 0.22, 'rose').blend(np.clip(laid(v) / 0.012, 0, 1) * 0.55, 'crust')
        if red:
            c = pt.cavity(0.035); w = _mask(fbm(v * 1.5, 3, seed=seed + 31), 0.55) * np.clip(c * 1.6 + 0.06, 0, 1)
            pt.blend(w * red * (1 if sheltered is None else sheltered(v)), 'lacquer')
        from ..paint import vertex_normals
        n = vertex_normals(v, pt.faces)[:, 2]
        run = _mask(fbm(v * np.array([4.2, 4.2, 0.42]), 3, seed=seed + 41), 0.46, 0.16) * (1 - np.abs(n)); top = np.clip(n, 0, 1) * _mask(fbm(v * 1.9, 3, seed=seed + 43), 0.66, 0.3)
        pt.blend(np.clip(run * 0.95 + top * 0.8, 0, 1) * crust, 'crust')
        deep = np.maximum(P.sunk(v) if P is not None else 0, sum(g(v) for g in carved)) if P is not None or len(carved) else np.zeros(len(v))        # dirt sits in the carving, so it reads from afar
        pt.blend(np.clip((deep - 0.004) / 0.018, 0, 1) * 0.62, 'crust').blend(np.clip((-deep - 0.006) / 0.02, 0, 1) * 0.35, 'khmer_lt')
        if gold and P is not None:
            m = P.raw(v, 'gilt') < 0.07
            pt.blend(m * _mask(fbm(v * 3.2, 3, seed=seed + 47), 0.22 + 0.34 * gold, 0.08) * 0.92, 'gilt')
        if extra:
            extra(pt)
    return stone('khmer', mossy=mossy, lichen=lichen, streaks=0.22, seed=seed, extra=more, ground=ground, edge=0.55)


# ------------------------------------------------------------------ mouldings and buildings
def plinth_profile(h, out=0.32):
    """(outward, z) of a temple base: the same mouldings up and down, mirrored about a lotus band."""
    q = [(1.0, 0.0), (1.0, 0.13), (0.72, 0.17), (0.72, 0.23), (0.40, 0.30), (0.18, 0.34), (0.18, 0.41), (0.36, 0.44)]
    return [(o * out, z * h) for o, z in q + [(o, 1 - z) for o, z in reversed(q)]]


def bud_tower(P, w, h, body, tiers=5, z0=0.0, sides=10, porch=True, shape=(1.0, 0.98, 0.90, 0.76, 0.57, 0.38), crown=0.20, leaf=1.0):
    """A sanctuary with its lotus-bud tower: cella with false doors under double gables, storeys that repeat it smaller and smaller with
    antefixes on every ledge, a lotus crown. P = Parts(fold=True); w half width, h height, body the cella's height."""
    b, z = body, z0
    base = [(w * 1.10, z - 0.15), (w * 1.10, z + b * 0.07), (w * 1.02, z + b * 0.10), (w * 1.05, z + b * 0.15), (w * 0.90, z + b * 0.21), (w * 0.88, z + b * 0.76), (w * 0.95, z + b * 0.80), (w * 1.08, z + b * 0.90), (w * 1.08, z + b * 0.96), (w * 0.94, z + b)]
    P.loft(base)
    if porch:
        pw = w * 0.42
        P.block((w * 0.98, 0, z + b * 0.38), (w * 0.24, pw, b * 0.45), copies=4)
        P.block((w * 1.21, 0, z + b * 0.38), (0.10, pw * 0.50, b * 0.36), copies=4, relief=lambda p, c=z + b * .38: 0.05 * ((np.abs(p[:, 1]) < pw * 0.40) & (np.abs(p[:, 1]) > 0.05) & (np.abs(np.sin((p[:, 2] - c) * 7)) > 0.25)))      # false door
        P.block((w * 1.23, pw * 0.84, z + b * 0.36), (0.13, pw * 0.17, b * 0.38), copies=8)
        P.block((w * 1.24, 0, z + b * 0.79), (0.16, pw * 1.08, b * 0.055), copies=4, relief=band('scroll', z + b * .74, z + b * .84, .05, .4), mark='gilt')
        P.pediment((w * 1.22, 0, z + b * 0.84), pw * 2.0, b * 0.52, 0.20, axis=0, face=1, copies=4, mark='gilt')
        P.pediment((w * 1.04, 0, z + b * 0.98), pw * 2.5, b * 0.62, 0.20, axis=0, face=1, copies=4)
    z = z0 + b; H = h * (1 - crown) - b; hs = np.array([0.80 ** i for i in range(tiers)]); hs = hs / hs.sum() * H
    for i in range(tiers):
        r, t = w * shape[i], hs[i]; up = w * shape[i + 1]
        P.loft([(r * 0.88, z - 0.12), (r * 0.86, z + t * 0.50), (r * 0.92, z + t * 0.56), (r * 1.02, z + t * 0.74), (r * 1.02, z + t * 0.84), (min(r * 0.90, up * 0.98), z + t + 0.02)], relief=band('lotus', z + t * .52, z + t * .76, .035, 0.34 * w / 2 + .1))
        lh = t * 0.98 * leaf
        P.leaf((r * 0.98, 0, z - t * 0.02), r * 0.62, lh * 1.18, out=(1, 0), lean=-0.12, thick=0.09 * w / 2 + 0.03, copies=4)
        P.leaf((r * 0.965, r * 0.43, z - t * 0.02), r * 0.25, lh * 0.80, out=(1, 0), lean=-0.10, thick=0.05 * w / 2 + .02, copies=8)
        P.leaf((r * 0.80, r * 0.76, z - t * 0.02), r * 0.30, lh * 0.90, out=(1, 1), lean=-0.10, thick=0.06 * w / 2 + .02, copies=4)
        z += t
    r, t = w * shape[tiers], h * crown
    P.turn([(r * 0.92, z - 0.1), (r * 0.98, z + t * 0.06), (r * 1.14, z + t * 0.18), (r * 1.02, z + t * 0.30), (r * 0.72, z + t * 0.36), (r * 0.88, z + t * 0.46), (r * 0.74, z + t * 0.60), (r * 0.42, z + t * 0.68), (r * 0.46, z + t * 0.76), (r * 0.22, z + t * 0.90), (0.0, z + t * 1.04)], sides,
           relief=lambda p: -0.05 * np.abs(np.cos(np.arctan2(p[:, 1], p[:, 0]) * 8)) * (p[:, 2] > z) * (p[:, 2] < z + t * 0.62), mark='gilt')
    return P


VAULT = [(-1.52, 2.86), (-1.56, 3.02), (-1.40, 3.34), (-1.10, 3.72), (-0.70, 4.06), (-0.28, 4.30), (0.0, 4.42), (0.28, 4.30), (0.70, 4.06), (1.10, 3.72), (1.40, 3.34), (1.56, 3.02), (1.52, 2.86)]
HOLLOW = [(0.86, 2.86), (0.62, 3.28), (0.20, 3.62), (-0.20, 3.62), (-0.62, 3.28), (-0.86, 2.86)]


def square_pillar(P, x, y, z0=0.22, z1=2.52, r=0.185, relief=None, **kw):
    h = z1 - z0
    P.loft([(r * 1.35, z0), (r * 1.35, z0 + h * .06), (r * 1.08, z0 + h * .11), (r, z0 + h * .14), (r * 0.97, z0 + h * .82), (r * 1.12, z0 + h * .86), (r * 1.12, z0 + h * .89), (r * 1.42, z0 + h * .95), (r * 1.42, z1)], SQUARE, (x, y), relief=relief, **kw)


def baluster(P, x, y, z0, z1, r=0.075):
    h = z1 - z0; q = [(0.72, 0), (1.0, .06), (.66, .12), (.95, .20), (.62, .30), (1.0, .42), (1.0, .58), (.62, .70), (.95, .80), (.66, .88), (1.0, .94), (.72, 1)]
    P.turn([(a * r, z0 + b * h) for a, b in q], 5, (x, y, 0))


def gallery(L=2.75, windows=False, fallen=None):
    """One bay of a gallery along X: pillars on -Y, a wall on +Y (blind, or with a window of turned balusters), a tiled vault."""
    P, h = Parts(), L / 2
    P.block((0, 0, 0.04), (h, 1.48, 0.20)).block((0, -1.44, -0.02), (h, 0.14, 0.14))
    if fallen is None or fallen < 2:
        for x in (-h / 2, h / 2):
            square_pillar(P, x, -1.18)
        P.block((0, -1.18, 2.68), (h, 0.24, 0.19), relief=band('scroll', 2.53, 2.84, .04, .42))
    else:
        square_pillar(P, -h / 2, -1.18)
    y0, y1 = 0.96, 1.30
    if windows:
        a, z0, z1 = 0.72, 0.98, 2.10
        P.block((0, 1.13, 0.56), (h, 0.17, 0.44)); P.block((0, 1.13, 2.30), (h, 0.17, 0.22))
        for s in (-1, 1):
            P.block((s * (a + h) / 2, 1.13, 1.54), ((h - a) / 2, 0.17, 0.60))
            P.block((s * (a + 0.05), 1.32, 1.54), (0.075, 0.06, 0.66))
        for z in (z0 - 0.06, z1 + 0.06):
            P.block((0, 1.32, z), (a + 0.13, 0.06, 0.075))
        for i in range(5):
            baluster(P, (i - 2) * 0.27, 1.16, z0 - 0.03, z1 + 0.03)
    else:
        P.block((0, 1.13, 1.34), (h, 0.17, 1.22))
        for s in (-1, 1):
            P.block((s * h * 0.94, 1.33, 1.45), (h * 0.06, 0.05, 1.05), relief=band('scroll', .5, 2.4, .04, .2))
    P.extrude([(1.26, 0.18), (1.50, 0.18), (1.50, 0.36), (1.40, 0.42), (1.42, 0.52), (1.26, 0.62)], -h, h)
    P.extrude([(1.26, 2.36), (1.42, 2.50), (1.42, 2.60), (1.54, 2.70), (1.54, 2.88), (0.92, 2.88), (0.92, 2.50)], -h, h, relief=band('lotus', 2.48, 2.72, .035, .23))
    if fallen is None:
        P.extrude(VAULT + HOLLOW, -h, h)
        for i in range(6):
            P.leaf(((i - 2.5) * L / 6, 0, 4.36), 0.30, 0.34, out=(0, -1), thick=0.07, mark='gilt')
        for i in range(9):
            P.leaf(((i - 4) * L / 9, -1.55, 2.92), 0.20, 0.24, out=(0, -1), lean=0.1, thick=0.04)
    return P


def flat(P):
    """Colliders (centre, half) measured from a part list's own boxes, for the ones worth standing against."""
    return [((s['lo'] + s['hi']) / 2, (s['hi'] - s['lo']) / 2) for s in P.p]


def wall_profile(h, back=0.5, out=0.34):
    return [(-back, -0.35), *[(o, z) for o, z in [(out, -0.35), *plinth_profile(h, out)]], (-back, h)]


# ------------------------------------------------------------------ figures
def naga_hood(h=2.1, heads=7):
    """The rearing seven-headed naga, facing -Y, its body leaving along +Y."""
    parts, eyes = [], []
    body = tube([(0, 1.30, 0.55, 0.27), (0, 0.75, 0.52, 0.29), (0, 0.25, 0.60, 0.30), (0, -0.02, 0.92, 0.30), (0, -0.02, 1.20, 0.26)], 5)
    for i in range(heads):
        t = (i - (heads - 1) / 2) / ((heads - 1) / 2); a = t * 1.12; L = (0.98 - 0.16 * abs(t)) * (h / 2.1)
        q = np.array([np.sin(a) * L, -0.10, 1.12 + np.cos(a) * L]); d = np.array([np.sin(a), 0, np.cos(a)])
        parts.append(tube([(np.sin(a) * 0.10, 0.0, 0.95, 0.16), (*(np.array([0, -0.06, 1.12]) + d * L * 0.55), 0.125), (*(q - [0, 0.03, 0]), 0.115)], 4))
        jaw = q + [0, -0.17, -0.03]
        parts += [ellipsoid(q, (0.13, 0.16, 0.13)), ellipsoid(jaw + [0, 0, 0.055], (0.095, 0.13, 0.045)), ellipsoid(jaw - [0, -0.02, 0.055], (0.085, 0.11, 0.035))]
        parts.append(cone(q + d * 0.08, q + d * 0.36, 0.075, 0.012))                                                        # its crest
        eyes += [sphere(q + [s * 0.085, -0.10, 0.045], 0.032) for s in (-1, 1)]
    hood = [(0.16, 0.75), (0.62, 1.10), (1.04, 1.52), (1.10, 1.78), (0.98, 1.98), (0.62, 2.22), (0.0, 2.40)]
    g = poly2([*hood, *[(-x, z) for x, z in reversed(hood[:-1])]]); k = h / 2.1

    def fan(p):
        x, z = p[:, 0] / k, 0.95 + (p[:, 2] - 0.95) / k; r, a = np.hypot(x, z - 1.05), np.arctan2(x, z - 1.05)
        scales = 0.022 * np.sin(r * 34) * np.sin(a * 21)
        return np.maximum(g(x, z), np.abs(p[:, 1] - 0.06) - 0.11 + scales + 0.03 * (np.abs(np.sin(a * 11)) < 0.2)) * 0.85
    plinth = turned([(0.50, -0.2), (0.50, 0.16), (0.42, 0.20), (0.42, 0.28), (0.48, 0.32), (0.48, 0.38)], 4, c=(0, 0.45, 0))
    f = U(U(body, fan, *parts, k=0.05), U(*eyes), plinth, k=0.015)
    belly = lambda p: 0.018 * (np.abs(((p[:, 2] / 0.12) % 1) - 0.5) < 0.14) * (p[:, 1] < -0.1) * (np.abs(p[:, 0]) < 0.2) * (p[:, 2] < 1.35)
    return displace(f, belly)


def guardian_lion(h=1.55, broken=False):
    """Temple guardian: haunches low, chest out, mane in curls, teeth bared. Faces -Y on its own slab."""
    el, L = ellipsoid, lambda *r: tube([tuple(q) for q in r], 4)
    body = U(el((0, 0.20, 0.72), (0.25, 0.42, 0.27), rot((1, 0, 0), -24)), el((0, -0.10, 0.92), (0.27, 0.25, 0.31)), el((0, 0.42, 0.55), (0.27, 0.27, 0.27)), k=0.12)
    legs = [L((s * 0.18, -0.20, 0.86, 0.12), (s * 0.20, -0.27, 0.55, 0.095), (s * 0.20, -0.24, 0.24, 0.085)) for s in (-1, 1)] + [el((s * 0.20, -0.33, 0.20), (0.11, 0.16, 0.075)) for s in (-1, 1)]
    hind = [L((s * 0.22, 0.42, 0.56, 0.17), (s * 0.27, 0.20, 0.42, 0.13), (s * 0.26, 0.42, 0.25, 0.085)) for s in (-1, 1)] + [el((s * 0.26, 0.28, 0.20), (0.11, 0.19, 0.075)) for s in (-1, 1)]
    tail = L((0, 0.62, 0.45, 0.07), (0, 0.72, 0.75, 0.065), (0, 0.55, 1.05, 0.085), (0, 0.48, 1.18, 0.02))
    head = U(el((0, -0.26, 1.27), (0.23, 0.22, 0.21)), el((0, -0.46, 1.25), (0.165, 0.13, 0.085)), el((0, -0.42, 1.11), (0.14, 0.13, 0.05)), k=0.06)
    curls = [sphere((np.cos(a) * r, -0.16 + dy, 1.18 + np.sin(a) * r * 1.05), 0.075) for r, dy, n in ((0.27, 0.0, 13), (0.33, 0.10, 14), (0.30, 0.20, 12)) for a in np.linspace(-0.6, np.pi + 0.6, n)]
    bib = [sphere((x, -0.31 - 0.03 * (1 - abs(x) * 4), z), 0.055) for z, n in ((1.02, 5), (0.92, 4), (0.82, 3)) for x in np.linspace(-0.17, 0.17, n)]
    face = [sphere((s * 0.10, -0.445, 1.355), 0.045) for s in (-1, 1)] + [L((s * 0.03, -0.46, 1.40, 0.03), (s * 0.12, -0.42, 1.44, 0.035), (s * 0.20, -0.32, 1.42, 0.02)) for s in (-1, 1)] + [sphere((0, -0.585, 1.30), 0.045)] + [cone((s * 0.09, -0.53, 1.20), (s * 0.09, -0.53, 1.12), 0.024, 0.006) for s in (-1, 1)]
    ears = [el((s * 0.20, -0.16, 1.46), (0.06, 0.04, 0.085)) for s in (-1, 1)]
    slab_ = turned([(0.46, -0.2), (0.46, 0.13), (0.42, 0.15), (0.42, 0.18)], 4); slab_ = (lambda g: lambda p: g((p - (0, 0.10, 0)) * (1, 0.68, 1)))(slab_)
    f = U(U(body, *legs, *hind, tail, k=0.05), U(head, *curls, *bib, *ears, k=0.02), U(*face), slab_, k=0.018)
    f = broken_above(f, (0, -0.2, 1.08), (0.25, 0.45, 1), 0.06, 5.0, 4) if broken else f
    return (lambda p: f(p / (h / 1.55)) * (h / 1.55))


def pouring_roots(h=3.6, w=2.9, n=13, seed=3, face=-0.36):
    """Silk-cotton or fig roots coming down over a wall's top edge (wall face at y = face, top at h) and spreading on the ground."""
    rng = np.random.default_rng(seed); T = []
    for i in range(n):
        x0 = (i / (n - 1) - 0.5) * 0.9 + rng.uniform(-0.08, 0.08); x1 = (i / (n - 1) - 0.5) * w * 1.15 + rng.uniform(-0.25, 0.25); r = rng.uniform(0.07, 0.17) * (1.25 - 0.5 * abs(i / (n - 1) - 0.5)); end = 0.0 if rng.random() < 0.72 else rng.uniform(0.5, 1.7)
        rows = [(x0 * 0.6, 0.15, h + 1.0, r * 1.25), (x0, -0.02, h + 0.30, r * 1.3), (x0 * 1.2, face - r * 0.5, h - 0.05, r * 1.15)]
        for t in (0.25, 0.5, 0.75, 1.0):
            z = (h - 0.2) * (1 - t) + end * t; bulge = 0.30 * np.exp(-((z - 0.2) / 0.5) ** 2)
            rows.append((x0 * 1.2 + (x1 - x0 * 1.2) * t ** 1.2 + 0.16 * np.sin(t * 6 + i * 1.9), face - bulge - r * 0.45, z, r * (1.05 - 0.45 * t)))
        if end == 0.0:
            rows.append((x1 * 1.15, face - 0.95 - rng.uniform(0, 0.5), -0.12, r * 0.5))
        T.append(tube(rows, 4))
    for i in range(7):                                                                                                      # ties between them
        z = rng.uniform(0.7, h - 0.5); a = rng.uniform(-w / 2, w / 2 - 0.8); k = 0.25 + 0.75 * (1 - z / h)
        T.append(tube([(a * k, face - 0.08, z, 0.045), ((a + 0.4) * k, face - 0.14, z - 0.16, 0.05), ((a + 0.9) * k, face - 0.08, z - 0.08, 0.04)], 4))
    trunk = tube([(0, 0.10, h + 0.15, 0.62), (0.05, 0.12, h + 1.0, 0.50), (0.18, 0.10, h + 2.6, 0.40), (0.10, 0.05, h + 4.2, 0.30)], 5)
    arms = [tube([(0.15, 0.1, h + 3.2, 0.24), (sx * 0.9, sy * 0.5, h + 4.3, 0.17), (sx * 1.6, sy * 1.0, h + 5.0, 0.09)], 4) for sx, sy in ((1, 0.5), (-1, 0.8), (0.3, -1), (-0.6, -0.8))]
    return U(trunk, *T, *arms, k=0.10)
