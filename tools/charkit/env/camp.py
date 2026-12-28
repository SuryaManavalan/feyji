"""Camp and village building: lashed poles, planks, stretched hides, pots, baskets. No nails, no sawn joinery: parts are
split, charred, pegged or tied, as fits the first centuries CE."""
import numpy as np
from ..sdf import *
from ..humanoid import nrm, align_z
from ..garments import tag
from .shapes import *
from .kit import EnvPiece
from ..paint import Paint
from .paint import timber, plain, wear


def built(members, mat='env_wood', base='wood', wear=0.006, step=0.012, sides=6, char=None, mossy=0.0, seed=0, bamboo=False,
          density=1.0):
    """EnvPiece for a Members list with its own clean low mesh."""
    return EnvPiece(sdf=lambda: members.sdf(wear=wear, seed=seed), low=lambda: members.low(sides), lo_step=step, mat=mat,
                    paint=timber(members, base, mossy, char, seed, bamboo=bamboo), cage=0.03, density=density)


def ropes(joints, budget=None, rope=0.011, turns=4, step=0.0075):
    """EnvPiece for lashings: joints = [(centre, axis, member radius)]."""
    return EnvPiece(sdf=lambda: U(*[lashing(c, a, r, turns, rope) for c, a, r in joints]), lo_step=step, mat='env_rope',
                    budget=budget or 44 * len(joints), paint=plain('rope', 'wood_dk', 0.95, scale=14), cage=0.02, density=0.8)


def plank_deck(M, x_half, y_half, z, n, t=0.022, gap=0.012, rng=None, overhang=0.05):
    """Split planks laid across X, side by side along Y."""
    w = 2 * y_half / n
    for i in range(n):
        y = -y_half + (i + 0.5) * w
        M.block((rng.normal(0, 0.012), y, z + rng.normal(0, 0.003)), (x_half + rng.uniform(-overhang, overhang), w / 2 - gap / 2, t * rng.uniform(0.85, 1.15)),
                R=rot((0, 0, 1), rng.normal(0, 0.7)), r=0.008)


def pallet(M, z0=0.0, x_half=0.62, y_half=0.52, seed=1, yaw=0.0, planks=6):
    """Carrying platform: three log skids under a split-plank deck. Returns the lashing joints."""
    rng = np.random.default_rng(seed)
    Rz = rot((0, 0, 1), yaw)
    k = len(M.m)
    joints = []
    for x in (-x_half * 0.74, 0.0, x_half * 0.74):
        M.pole((x, -y_half - 0.05, z0 + 0.055), (x + rng.normal(0, 0.01), y_half + 0.05, z0 + 0.055), 0.055, 0.050)
        if x:
            joints += [((x, s * (y_half - 0.10), z0 + 0.085), (0, 1, 0), 0.066) for s in (-1, 1)]
    plank_deck(M, x_half, y_half, z0 + 0.128, planks, rng=rng)
    for m in M.m[k:]:                                                       # turn the finished pallet as a whole
        if m['kind'] == 'box':
            m['c'], m['R'] = Rz @ m['c'], Rz @ m['R']
        else:
            m['pts'] = [Rz @ p for p in m['pts']]
            m['a'], m['b'], m['d'] = Rz @ m['a'], Rz @ m['b'], Rz @ m['d']
    return [(tuple(Rz @ np.asarray(c)), tuple(Rz @ np.asarray(a)), r) for c, a, r in joints]


def jar(r=0.24, h=0.46, neck=0.11, wall=0.02, cords=True):
    """Round-bottomed paddle-and-anvil storage jar with cord marking. Tag: 'mouth'."""
    out = [(r * 0.30, -0.03), (r * 0.72, h * 0.10), (r * 0.98, h * 0.34), (r, h * 0.46), (r * 0.86, h * 0.68), (neck, h * 0.84),
           (neck * 0.96, h * 0.90), (neck * 1.32, h * 0.985), (neck * 1.32, h)]
    S = spline(np.array(out)[:-1], 5)
    solid = turned([tuple(x) for x in S] + [out[-1]])
    hole = turned([(r * 0.5, h * 0.2), (r - wall * 2, h * 0.45), (neck - wall, h * 0.82), (neck - wall, h * 0.92), (neck * 1.32 - wall, h * 1.02)])
    tag('mouth', offset(hole, 0.005))
    f = SUB(solid, hole, k=0.006)
    if cords:
        f = displace(f, lambda p: 0.0025 * np.sin(p[:, 2] * 190 + 2.5 * np.sin(np.arctan2(p[:, 1], p[:, 0]) * 9)) * (p[:, 2] < h * 0.66))
    return f


def jar_low(r=0.24, h=0.46, neck=0.11, wall=0.02, sides=12, **place):
    return lathe([(r * 0.34, -0.03), (r * 0.74, h * 0.10), (r * 0.98, h * 0.33), (r, h * 0.47), (r * 0.86, h * 0.68), (neck, h * 0.85), (neck * 1.32, h * 0.985),
                  (neck * 1.30, h), (neck - wall, h * 0.88), (neck - wall, h * 0.78)], sides, **place)


def basket(r=0.26, h=0.36, wall=0.022, lid=False):
    """Coarse split-cane basket, woven over uprights."""
    body = turned([(r * 0.80, -0.01), (r * 0.98, h * 0.4), (r, h * 0.93), (r * 1.05, h * 0.95), (r * 1.05, h)])
    hole = turned([(r * 0.78 - wall, 0.03), (r - wall * 1.6, h * 0.5), (r - wall, h * 1.05)])
    f = body if lid else SUB(body, hole, k=0.004)
    if not lid:
        tag('mouth', offset(hole, 0.004))
    else:
        f = U(f, turned([(r * 1.10, h * 0.98), (r * 1.10, h * 1.05), (r * 0.72, h * 1.24), (0.05, h * 1.32), (0.05, h * 1.40)]), k=0.004)

    def weave(p):
        a = np.arctan2(p[:, 1], p[:, 0]) * 14
        row = np.floor(p[:, 2] / 0.030)
        return -0.006 * np.abs(np.sin(p[:, 2] / 0.030 * np.pi)) * (0.55 + 0.45 * np.sin(a + np.pi * row))
    return displace(f, weave)


def dugout(length=4.2, beam=0.36, depth=0.40):
    """Dugout canoe along X, hull resting on the ground. Tag 'inside': the adzed interior."""
    def hull(p, s=1.0, lift=0.0):
        t = np.clip(np.abs(p[:, 0]) / (length / 2 * s), 0, 1.2)
        w = beam * s * np.sqrt(np.clip(1 - t ** 2.6, 1e-4, 1))
        keel = lift + 0.26 * np.clip(t, 0, 1) ** 4
        z = (p[:, 2] - keel - depth)
        r = np.hypot(p[:, 1] / w, np.minimum(z, 0) / (depth * (1 - 0.35 * np.clip(t, 0, 1) ** 4)))
        return np.maximum((r - 1) * w * 0.85, np.abs(p[:, 0]) - length / 2 * s)
    sheer = lambda p: (p[:, 2] - (depth + 0.16 * np.clip(np.abs(p[:, 0]) / (length / 2), 0, 1) ** 3)) * 0.95
    inner = lambda p: hull(p, 0.86, 0.075)
    tag('inside', offset(inner, 0.008))
    f = SUB(INT(hull, sheer, k=0.01), inner, k=0.01)
    thwarts = U(*[box((x, 0, depth - 0.03), (0.06, beam * 0.88, 0.018), 0.008) for x in (-0.75, 0.65)])
    return displace(U(f, thwarts, k=0.006), lambda p: 0.007 * fbm(p * np.array([5.0, 14, 14]), 2, seed=3))


# ------------------------------------------------------------------ the tribes' camps (kits camp_second, camp_night, camp_third, camp_king)
UP3 = np.array([0.0, 0.0, 1.0])
V_ = lambda *a: np.asarray(a, float)


def thatch(C, fn, rows=6, cols=5, lap=1.9, tint=(0.78, 1.08), colour=(1, 1, 1), sprite='thatch', lift=0.05, sway=0.015, inward=None, aged=0.0, seed=0):
    """Lapped palm thatch over any roof shape: fn(s, t) -> point, s 0..1 along the eave, t 0 (eave) .. 1 (ridge); the hem hangs a little
    over the eave. inward: a point the roof encloses (its normals look away from it; default straight below the middle).
    aged 0..1: how patchy it is: stretches bleached by the sun, others gone green, and lengths that slid off."""
    luck = np.random.default_rng(seed + 77)
    at = lambda s, t: np.asarray(fn(s, t), float)
    mid = at(0.5, 0.5) - UP3 * 2 if inward is None else np.asarray(inward, float)
    for r in range(rows):
        hi, lo = (r + 1) / rows, (r + 1 - lap) / rows
        for i in range(cols):
            s, e = (i + 0.5 + (0.22 if r % 2 else -0.08) * (0 < i < cols - 1)) / cols, 0.5 / cols
            P = np.stack([at(s, t) for t in np.linspace(hi, lo, 4)])
            side = at(s + e, (hi + lo) / 2) - at(s - e, (hi + lo) / 2)
            w = [np.linalg.norm(at(s + e, t) - at(s - e, t)) for t in np.linspace(hi, lo, 4)]
            n = np.cross(side, P[0] - P[-1])
            n = nrm(n if n @ (P[1] - mid) > 0 else -n)
            k = np.linspace(0.3, 1.0, 4)[:, None]
            old = np.ones(3)
            if aged:
                q = at(s, (hi + lo) / 2)[None] * 0.95
                sun, moss = [float(np.clip((fbm(q, 2, seed=seed + j)[0] - 0.02) / 0.16, 0, 1)) * aged for j in (5, 9)]
                old = (1 - sun) * np.ones(3) + sun * np.array([1.62, 1.55, 1.50])
                old = (1 - moss) * old + moss * np.array([0.72, 1.06, 0.62])
                if 0 < r < rows - 1 and luck.random() < 0.13 * aged:       # slid down: its end hangs out, the old layer shows above it
                    P = P + (P[-1] - P[0]) * 0.30 + side * luck.uniform(-0.12, 0.12)
            C.strip(P + n * (lift * k + 0.006 * (i % 2)), side, np.maximum(w, 0.10) * np.array(1.28), sprite, rev=True, normal=n + UP3 * 0.3,
                    tint=old * np.array(colour) * (tint[0] + (tint[1] - tint[0]) * (r + 1) / rows + C.rng.uniform(-0.07, 0.07)), sway=(0, sway))
    return C


def ladder(M, a, b, width=0.46, rungs=6, r=0.034, side=(1, 0, 0)):
    """Two rails and round rungs from a (foot) to b (head)."""
    a, b, s = V_(*a), V_(*b), nrm(V_(*side)) * width / 2
    for k in (-1, 1):
        M.pole(a + s * k, b + s * k, r, r * 0.9)
    for i in range(rungs):
        p = a + (b - a) * (i + 0.8) / (rungs + 0.6)
        M.pole(p - s * 1.35, p + s * 1.35, r * 0.72)


def netting(M, fn, nu=8, nv=6, r=0.007, n=7):
    """Knotted net over fn(u, v) -> point: cords both ways on the diagonal, and a rope round the edge."""
    P = lambda u, v: np.asarray(fn(np.clip(u, 0, 1), np.clip(v, 0, 1)), float)
    for s in (1, -1):
        for i in range(-nv + 1, nu):
            t = np.linspace(0, 1, 40)
            u, v = (i + t * nv) / nu, t if s > 0 else 1 - t
            k = (u >= -1e-6) & (u <= 1 + 1e-6)
            if k.sum() > 4:
                q = np.flatnonzero(k)[np.linspace(0, k.sum() - 1, max(3, int(n * k.mean()) + 1)).astype(int)]
                M.curve([P(u[j], v[j]) for j in q], r, n=1)
    for E in ([(t, 0) for t in np.linspace(0, 1, 7)], [(t, 1) for t in np.linspace(0, 1, 7)], [(0, t) for t in np.linspace(0, 1, 5)], [(1, t) for t in np.linspace(0, 1, 5)]):
        M.curve([P(*e) for e in E], r * 1.9, n=1)


def cord_piece(M, col='rope', dark='wood_dk', step=0.006, sides=3, after=None):
    return EnvPiece(sdf=lambda: M.sdf(0), low=lambda: M.low(sides), lo_step=step, mat='env_rope', paint=plain(col, dark, 0.95, scale=14, after=after), cage=0.012)


class Blades:
    """Thin pointed things, all one piece: feathers, shells, fish, gilded leaves, spear heads. Paint knows which blade a point is on."""
    ROWS = ((0.0, 0.22), (0.30, 0.86), (0.68, 1.0), (0.90, 0.55), (1.0, 0.03))

    def __init__(self, rows=None):
        self.b, self.rows = [], rows or self.ROWS

    def add(self, base, tip, width, face=(0, -1, 0), bow=0.0, thick=0.008, tone=0):
        a, b = V_(*base), V_(*tip)
        d = nrm(b - a)
        f = nrm(V_(*face) - d * (V_(*face) @ d))
        self.b.append(dict(a=a, d=d, L=np.linalg.norm(b - a), w=width / 2, f=f, s=np.cross(d, f), bow=bow, t=thick, tone=tone))
        return self

    def _local(self, m, p):
        q = p - m['a']
        t = q @ m['d'] / m['L']
        return t, q @ m['s'], q @ m['f'] - m['bow'] * m['L'] * np.clip(t, 0, 1.1) ** 2

    def sdf(self, barbs=0.0):
        T, W = np.array(self.rows).T

        def f(p):
            out = np.full(len(p), 9.0)
            for m in self.b:
                near = np.linalg.norm(p - m['a'] - m['d'] * m['L'] / 2, axis=1) < m['L'] * 0.55 + m['w'] + 0.12
                far = np.linalg.norm(p - m['a'] - m['d'] * m['L'] / 2, axis=1) - m['L'] * 0.5 - m['w'] - abs(m['bow']) * m['L']
                out = np.where(near, out, np.minimum(out, np.maximum(far, 0.05)))
                if not near.any():
                    continue
                t, s, h = self._local(m, p[near])
                w = np.interp(t, T, W) * m['w']
                if barbs:
                    w = w * (1 - barbs * (np.sin(t * 40 + np.abs(s) / m['w'] * 4) > 0.8))
                edge = np.maximum(np.abs(s) - w, np.maximum(-t, t - 1) * m['L'])
                body = np.abs(h) - m['t'] * (1.0 - 0.6 * np.clip(np.abs(s) / np.maximum(w, 1e-3), 0, 1))
                out[near] = np.minimum(out[near], np.maximum(edge, body))
            return out * 0.8
        return f

    def low(self):
        vs, fs, n = [], [], 0
        for m in self.b:
            v = []
            for t, w in self.rows:
                c = m['a'] + m['d'] * m['L'] * t + m['f'] * m['bow'] * m['L'] * t * t
                v += [c - m['s'] * m['w'] * w, c + m['f'] * m['t'], c + m['s'] * m['w'] * w, c - m['f'] * m['t']]
            f = [t for j in range(len(self.rows) - 1) for i in range(4) for t in
                 ((j * 4 + i, j * 4 + (i + 1) % 4, j * 4 + 4 + (i + 1) % 4), (j * 4 + i, j * 4 + 4 + (i + 1) % 4, j * 4 + 4 + i))]
            v, f = np.array(v), np.array(f)
            a, b, c = v[f[:, 0]] - v.mean(0), v[f[:, 1]] - v.mean(0), v[f[:, 2]] - v.mean(0)
            if np.einsum('ij,ij->i', a, np.cross(b, c)).sum() < 0:
                f = f[:, ::-1]
            vs.append(v); fs.append(f + n); n += len(v)
        return np.concatenate(vs).astype(np.float32), np.concatenate(fs).astype(np.int32)

    def coords(self, p):
        """(tone of the nearest blade, 0..1 along it, -1..1 across it)"""
        best, tone, T, S = np.full(len(p), 9.0), np.zeros(len(p)), np.zeros(len(p)), np.zeros(len(p))
        for m in self.b:
            t, s, h = self._local(m, p)
            d = np.maximum(np.abs(s) - m['w'], 0) + np.abs(h) + np.maximum(np.maximum(-t, t - 1), 0) * m['L']
            w = d < best
            best[w], tone[w], T[w], S[w] = d[w], m['tone'], t[w], s[w] / m['w']
        return tone, T, S

    def piece(self, paint, mat='env_hide', step=0.007, barbs=0.0, cage=0.014):
        return EnvPiece(sdf=lambda: self.sdf(barbs), low=self.low, lo_step=step, mat=mat, paint=paint, cage=cage, density=1.2)


def plumage(B, cols, tip='char', shaft='bone'):
    """Paint for feathers: cols by tone, dark tips with a bar below them, a pale shaft."""
    def rule(v, tags, faces=None):
        pt = Paint(v, tags, faces).fill(cols[0], rough=0.9)
        tone, t, s = B.coords(v)
        for i, c in enumerate(cols):
            pt.blend((tone.astype(int) % len(cols) == i) * 1.0, c)
        pt.blend((np.sin((t * 34 + np.abs(s) * 3)) > 0.55) * 0.25, tip)
        pt.blend((t > 0.80) * 0.9, tip).blend(((t > 0.62) & (t < 0.70)) * 0.7, tip).blend((np.abs(s) < 0.10) * 0.7, shaft)
        return wear(pt, edge=0.2, cavity=0.3, radius=0.012)
    return rule


def woven(pattern=None, base='cane', dark='cane_dk', light='cane_lt', pitch=0.055, plane=None, seed=0):
    """Split-cane matting: over-under squares. plane(pt) -> (a, b) metres across and up it (default x, z); pattern(pt, a, b) paints on top."""
    def rule(v, tags, faces=None):
        pt = Paint(v, tags, faces).fill(base, rough=0.9)
        a, b = plane(pt) if plane else (pt.x, pt.z)
        i, j = np.floor(a / pitch), np.floor(b / pitch)
        pt.blend(((i + j) % 2 == 0) * 0.55, light)
        u, w = np.abs(a / pitch - i - 0.5), np.abs(b / pitch - j - 0.5)
        pt.blend((np.maximum(u, w) > 0.41) * 0.75, dark)
        pt.blend(np.clip(0.4 + fbm(v * 1.8, 3, seed=seed), 0, 1) * 0.45, dark)
        if pattern:
            pattern(pt, a, b)
        pt.blend((fbm(v * 9, 2, seed=seed + 4) > 0.30) * 0.5, base)              # paint worn off
        return wear(pt, edge=0.3, cavity=0.6, radius=0.02)
    return rule


def matting(fn, pattern=None, lo=(6, 4), hi=(120, 90), seed=0, plane=None, thick=0.022, ragged=0.012, **kw):
    """A woven panel over fn(u, v)."""
    S = sheet(fn, lo, hi, thick, ragged, seed, lambda u, v: 0.004 * np.sin(u * 110) * np.sin(v * 90) + 0.012 * fbm(np.stack([u * 3, v * 3, 0 * u], 1), 2, seed=seed))
    return EnvPiece(surf=S, mat='env_rope', paint=woven(pattern, plane=plane, seed=seed, **kw), cage=0.03)


def hand(a, b, c=(0, 0), size=0.2, turn=0, left=False, long=1.0):
    """Mask of an open hand laid flat at c (metres, in the plane a, b): fingers up when turn = 0; size: wrist to middle finger tip."""
    k, w = size / 1.15, np.radians(turn)
    x, y = (a - c[0]) / k, (b - c[1]) / k
    x, y = x * np.cos(w) + y * np.sin(w), -x * np.sin(w) + y * np.cos(w)
    x = -x if left else x
    m = np.hypot(x / 0.27, y / 0.30) < 1
    for (x0, y0), (x1, y1), r in (((-0.20, 0.18), (-0.34, 0.60), 0.055), ((-0.08, 0.24), (-0.13, 0.80), 0.062), ((0.06, 0.24), (0.07, 0.85), 0.064), ((0.18, 0.20), (0.25, 0.74), 0.060), ((0.20, -0.08), (0.50, 0.26), 0.068)):
        x1, y1 = x0 + (x1 - x0) * long, y0 + (y1 - y0) * long
        t = np.clip(((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2), 0, 1)
        m |= np.hypot(x - x0 - t * (x1 - x0), y - y0 - t * (y1 - y0)) < r
    return m


def rings(a, b, c, r, n=3, width=0.42):
    """Concentric rings painted round c."""
    d = np.hypot(a - c[0], b - c[1]) / r
    return (d < 1) & ((d * n) % 1.0 < width)


def zigzag(a, b, y0, height, pitch=0.3, width=0.35):
    """A band of zigzag from y0 up."""
    t = (b - y0) / height
    return (t > 0) & (t < 1) & (np.abs(np.abs((a / pitch) % 1.0 * 2 - 1) - t) < width)


def marks(fn):
    """For timber(char=...): paint on the wood instead of burning it."""
    return lambda pt: (fn(pt), np.zeros(len(pt.v)))[1]


def bands(pt, lo, hi, pitch, cols, along=None, wobble=0.012, amount=0.85, worn=0.8):
    """Painted rings round posts between two heights: cols in turn (None leaves the wood bare). worn: how much of it hands and rain took off."""
    amount = amount * (1 - worn * np.clip((fbm(pt.v * np.array([16, 16, 5]), 3, seed=21) - 0.06) / 0.12, 0, 1))
    z = (pt.z if along is None else along) + wobble * fbm(pt.v * 9, 2, seed=8)
    i = np.floor((z - lo) / pitch).astype(int)
    for k, c in enumerate(cols):
        if c is not None:
            pt.blend(((z > lo) & (z < hi) & (i % len(cols) == k)) * amount, c)
