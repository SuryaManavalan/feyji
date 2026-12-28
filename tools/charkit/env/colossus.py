"""Things carved from living rock at more than human size: a serene face, a hand, monoliths; and the basalt they are made of."""
import numpy as np
from ..sdf import *
from ..face import Face
from .shapes import *


class Columns:
    """Columnar basalt: six-sided shafts packed side by side, each broken off at its own height. Works like Members (sdf, low, coords)."""

    def __init__(self, spots, r=0.3, seed=0, tilt=(0, 0), gap=0.97):
        """spots: [(x, y, height)]; tilt: how far the shafts lean per metre."""
        rng = np.random.default_rng(seed)
        self.m, self.tilt = [], np.asarray(tilt, float)
        for x, y, h in spots:
            q, top = r * gap * rng.uniform(0.95, 1.0), rng.uniform(-0.05, 0.05, 2)
            self.m.append(dict(c=np.array([x, y, 0.0]), r=q, h=h, top=top))

    @staticmethod
    def cluster(n, r, height, seed=0, jitter=0.12):
        """n shafts packed round the middle; height(x, y) -> m."""
        rng, S = np.random.default_rng(seed), []
        for i in range(-6, 7):
            for j in range(-6, 7):
                S.append((r * 2 * (i + j / 2), r * np.sqrt(3) * j))
        S.sort(key=lambda s: np.hypot(*s) + 0.01 * s[0])
        return [(x, y, max(0.12, height(x, y) * (1 + rng.uniform(-jitter, jitter)))) for x, y in S[:n]]

    def _un(self, p):
        q = p.copy()
        q[:, :2] -= p[:, 2:3] * self.tilt
        return q

    def _d(self, p):
        q = self._un(p)
        a = np.pi / 3 * np.arange(6)
        N = np.stack([np.cos(a), np.sin(a)], 1)
        for m in self.m:
            e = q - m['c']
            s = (e[:, :2] @ N.T).max(1) - m['r']
            yield np.maximum(np.maximum(s, e[:, 2] - m['h'] - e[:, :2] @ m['top']), -e[:, 2] - 0.5)

    def sdf(self):
        def f(p):
            d = np.full(len(p), 99.0)
            for e in self._d(p):
                d = np.minimum(d, e)
            ring = np.abs(((p[:, 2] + 0.05 * np.sin(p[:, 0] * 9 + p[:, 1] * 7)) / 0.62) % 1.0 - 0.5)                  # cross joints
            return d + 0.018 * np.exp(-(ring / 0.035) ** 2)
        return f

    def low(self):
        out = []
        a = np.pi / 3 * (np.arange(6) + 0.5)
        for m in self.m:
            R = m['r'] / np.cos(np.pi / 6)
            ring = np.stack([np.cos(a) * R, np.sin(a) * R], 1)
            lo = np.column_stack([ring, np.full(6, -0.45)])
            hi = np.column_stack([ring, m['h'] + ring @ m['top']])
            v = np.concatenate([lo, hi, [(0, 0, m['h'])]]) + m['c']
            v[:, :2] += v[:, 2:3] * self.tilt
            f = [t for i in range(6) for t in ((i, (i + 1) % 6, 6 + (i + 1) % 6), (i, 6 + (i + 1) % 6, 6 + i), (12, 6 + i, 6 + (i + 1) % 6))]
            out.append((v.astype(np.float32), np.array(f, np.int32)))
        return merge(*out)

    def coords(self, p):
        best, idx = np.full(len(p), 1e9), np.zeros(len(p), int)
        for i, e in enumerate(self._d(p)):
            w = e < best
            best[w], idx[w] = e[w], i
        return idx, None, None, None


def serene_face(k=34.0, tilt=24.0, roll=6.0, sink=0.055, lips=1.8):
    """A colossal calm face with shut eyes and a faint smile, looking up along -Y, sunk into the ground to the chin.
    k: scale (a head is 0.24 k high). Returns (sdf, to(x, y, z): a point of the head in model space)."""
    F = Face(face_width=1.12, jaw_width=1.16, jaw_strength=0.9, chin_size=1.05, chin_square=0.2, cheekbones=0.9, brow_ridge=0.85, eye_open=0.05, eye_width=1.25, canthal_tilt=3, hooded=1.0,
             nose_width=1.35, nose_length=0.95, lip_size=1.45, lip_upper=lips, lip_lower=lips, mouth_width=1.22, mouth_corners=1.0, brow_furrow=0, squint=0, age=0, ear_size=1.45, lines=False)
    F.attach((0, 0, 0), 1.0)
    shut = [ellipsoid((a * 0.0335, -0.0800, -0.0030), (0.0205, 0.0165, 0.0125), rot((0, 0, 1), -12 * a)) for a in (1, -1)]          # lids that never open
    f = U(F.sdf(), *shut, k=0.004)
    brow = [stroke(f, [(a * 0.007, -0.13, 0.0165), (a * 0.022, -0.13, 0.0255), (a * 0.040, -0.13, 0.0255), (a * 0.058, -0.13, 0.0150)], [0.0016, 0.0024, 0.0022, 0.0010], 0.0014, (0, 1, 0), 'add') for a in (1, -1)]
    lid = [stroke(f, [(a * (0.032 - 0.018), -0.13, -0.0050), (a * 0.026, -0.13, -0.0092), (a * 0.040, -0.13, -0.0090), (a * 0.053, -0.13, -0.0028)], [0.0008, 0.0012, 0.0012, 0.0008], 0.0016) for a in (1, -1)]
    fold = [stroke(f, [(a * 0.015, -0.13, 0.0050), (a * 0.028, -0.13, 0.0105), (a * 0.042, -0.13, 0.0095), (a * 0.055, -0.13, 0.0020)], [0.0007, 0.0011, 0.0011, 0.0007], 0.0010) for a in (1, -1)]
    lipline = [stroke(f, [(-0.034, -0.13, -0.0610), (-0.022, -0.13, -0.0665), (0, -0.13, -0.0655), (0.022, -0.13, -0.0665), (0.034, -0.13, -0.0610)], [0.0009, 0.0013, 0.0014, 0.0013, 0.0009], 0.0022)]
    f = SUB(U(f, *brow, k=0.002), U(*lid, *fold, *lipline), k=0.0012)
    lobes = [tube([(a * 0.083, 0.012, -0.028, 0.0065), (a * 0.086, 0.008, -0.055, 0.0085), (a * 0.083, 0.004, -0.080, 0.0105)]) for a in (1, -1)]
    # the crown: a diadem of plaques that rises over the brow, then a cone of lotus tiers
    ang = lambda p: np.arctan2(p[:, 1] - 0.006, p[:, 0])
    front = lambda p: np.clip(-np.sin(ang(p)), 0, 1)
    dia = turned([(0.086, 0.038), (0.0955, 0.042), (0.0975, 0.047), (0.0945, 0.050), (0.0945, 0.062), (0.0985, 0.066), (0.0965, 0.071), (0.080, 0.074)], c=(0, 0.006, 0))
    dia = displace(dia, lambda p: -0.0030 * (np.abs(p[:, 2] - 0.056) < 0.0062) * (np.abs(((ang(p) / (np.pi / 9)) % 1.0) - 0.5) < 0.30))
    leaf = lambda p, n, z0, z1, o: (np.sqrt(np.clip(1 - (p[:, 2] - z0) / (z1 - z0), 0, 1)) - 2 * np.abs(((ang(p) / (2 * np.pi) * n + o) % 1.0) - 0.5)) * (p[:, 2] > z0 - 0.002) * (p[:, 2] < z1)
    crest = turned([(0.080, 0.068), (0.093, 0.070), (0.096, 0.094), (0.088, 0.102), (0.070, 0.104)], c=(0, 0.006, 0))
    crest = displace(crest, lambda p: 0.0065 * (leaf(p, 14, 0.070, 0.101, 0.5) < 0.05) * (p[:, 2] < 0.103))
    rows = [(0.080, 0.090)]
    for i in range(5):
        q, z = 0.078 * (1 - i * 0.17), 0.104 + i * 0.0215
        rows += [(q, z), (q * 1.06, z + 0.006), (q * 1.02, z + 0.013), (q * 0.88, z + 0.018)]
    rows += [(0.018, 0.216), (0.020, 0.222), (0.0, 0.240)]
    cone_ = displace(turned(rows, c=(0, 0.008, 0)), lambda p: -0.0028 * np.clip(np.cos(ang(p) * 18 + np.pi * np.floor((p[:, 2] - 0.104) / 0.0215)) * 1.6, -0.6, 1) * (p[:, 2] > 0.103) * (p[:, 2] < 0.212))
    f = U(f, *lobes, dia, crest, cone_, k=0.003)
    R = rot((0, 1, 0), roll) @ rot((1, 0, 0), -tilt)
    t = np.array([0, 0, (0.118 - sink) * k])
    return (lambda p: f(((p - t) @ R) / k) * k), (lambda x, y, z: t + R @ (np.array([x, y, z]) * k))


def cupped_hand(palm=1.02, s=1.0):
    """A giant left hand rising out of the ground, palm up, four fingers curling up behind (+Y). palm: height of its hollow."""
    z = palm
    wrist = tube([(0.05, -0.15, -0.7, 0.44), (0.02, -0.10, z * 0.35, 0.46), (0, 0, z * 0.62, 0.50)])
    slab_ = displace(ellipsoid((0, 0.02, z - 0.20), (0.74, 0.66, 0.30)), lambda p: 0)
    parts = []
    for x, L, lean in ((-0.54, 0.80, -0.10), (-0.19, 1.05, -0.03), (0.18, 1.12, 0.03), (0.53, 0.94, 0.10)):
        a = [(x * 0.85, 0.42, z - 0.16, 0.185), (x, 0.80, z + 0.02, 0.180), (x + lean, 1.00, z + 0.40 * L, 0.172), (x + lean * 1.5, 0.98, z + 0.86 * L, 0.150), (x + lean * 1.6, 0.80, z + 1.22 * L, 0.125)]
        parts.append(tube(a, 6))
        parts.append(ellipsoid((x + lean * 1.2, 1.09, z + 0.42 * L), (0.17, 0.12, 0.13)))                                # knuckle
        parts.append(ellipsoid((x + lean * 1.65, 0.885, z + 1.22 * L), (0.10, 0.075, 0.13), rot((1, 0, 0), 24)))          # nail side
    thumb = tube([(0.45, -0.20, z * 0.62, 0.24), (0.86, -0.06, z * 0.86, 0.20), (1.02, 0.08, z + 0.26, 0.165), (0.96, 0.10, z + 0.58, 0.12)], 6)
    f = U(U(wrist, slab_, k=0.25), *parts, thumb, k=0.09)
    folds_ = [torus((x + lean * 0.9, 0.93 + 0.02 * t, z + L * h), 0.185, 0.022, rot((1, 0, 0), a)) for x, L, lean in ((-0.54, 0.80, -0.10), (-0.19, 1.05, -0.03), (0.18, 1.12, 0.03), (0.53, 0.94, 0.10)) for t, h, a in ((0, 0.22, -20), (3, 0.72, 4))]
    ring = [torus((0.03, -0.09, z * 0.30), 0.475, 0.05), torus((0.03, -0.09, z * 0.42), 0.475, 0.028)]
    f = U(SUB(f, U(*folds_), k=0.03), *ring, k=0.02)
    return lambda p: f(p / s) * s


def lamp_bowl(rim=1.35, r=0.44, stand=True):
    """Stone lamp: a wide bowl, its rim at `rim`, on a waisted foot; hollow 8 cm deep where the flame sits (render/FireView.js)."""
    z = rim
    P = [(0.40, -0.2), (0.40, 0.10), (0.33, 0.14), (0.33, 0.22), (0.22, 0.34), (0.18, z * 0.48), (0.22, z - 0.42)] if stand else [(0.12, z - 0.44)]
    out = P + [(r * 0.72, z - 0.30), (r * 0.98, z - 0.14), (r * 1.06, z - 0.06), (r * 1.06, z)]
    low = lathe(out + [(r * 0.86, z), (r * 0.78, z - 0.08)], 10)
    f = SUB(turned(out), turned([(r * 0.76, z - 0.085), (r * 0.86, z + 0.1)]), k=0.012)
    f = displace(f, lambda p: -0.016 * (np.abs(p[:, 2] - z + 0.17) < 0.09) * np.abs(np.sin(np.arctan2(p[:, 1], p[:, 0]) * 7)))
    return f, low


def rock_cut(size, seed=0, facets=16, lean=(0, 0), step=0.16, taper=0.34):
    """A mass of black rock split along flat planes, standing on z = 0: size (half x, half y, height)."""
    rng = np.random.default_rng(seed)
    a = np.linspace(0, 2 * np.pi, facets, endpoint=False) + rng.uniform(-0.15, 0.15, facets)
    N = np.stack([np.cos(a), np.sin(a), rng.uniform(-0.04, taper, facets)], 1)
    N /= np.linalg.norm(N, axis=1, keepdims=True)
    hx, hy, H = size
    h = np.hypot(N[:, 0] * hx, N[:, 1] * hy) * rng.uniform(0.86, 1.02, facets)
    T = np.stack([rng.uniform(-0.45, 0.45, 4), rng.uniform(-0.45, 0.45, 4), np.ones(4)], 1)
    T /= np.linalg.norm(T, axis=1, keepdims=True)
    t = H * rng.uniform(0.86, 1.0, 4)
    L = np.array([lean[0], lean[1]])

    def f(p):
        q = p.copy()
        q[:, :2] -= p[:, 2:3] * L
        d = np.maximum((q @ N.T - h).max(1), (q @ T.T - t).max(1))
        d = np.maximum(d, -p[:, 2] - 0.5)
        z = p[:, 2] / step + 1.2 * fbm(p * 0.7, 2, seed=seed)
        return d + 0.05 * fbm(p * 1.3, 3, seed=seed + 1) + 0.020 * np.abs((z % 1.0) - 0.5)
    return f


# ------------------------------------------------------------------ chalk
def chalk(kind='rings', c=(0, 1.3), s=0.5, w=0.045, y=0.0):
    """A mark drawn in chalk on the side facing -Y: 0..1 at points. kind: rings, eye, hands, ladder, sun."""
    def g(p):
        u, v = (p[:, 0] - c[0]) / s, (p[:, 2] - c[1]) / s
        r, a, k = np.hypot(u, v), np.arctan2(v, u), w / s
        near = lambda d: np.abs(d) < k
        if kind == 'rings':
            m = near(((r * 4 - a / (2 * np.pi)) % 1.0 - 0.5) / 4) & (r < 1)                    # a spiral
        elif kind == 'eye':
            m = near(lens2(u, v, 1.0, 0.5, 0.5)) | near(r - 0.26) | (r < 0.10)
        elif kind == 'sun':
            m = near(r - 0.45) | (near(np.sin(a * 6) * r / 6) & (r > 0.58) & (r < 1.0)) | (r < 0.12)
        elif kind == 'ladder':
            m = (near(np.abs(u) - 0.28) & (np.abs(v) < 1)) | ((np.abs(u) < 0.28) & near((v * 3 % 1.0 - 0.5) / 3) & (np.abs(v) < 1))
        else:                                                                                  # a hand, its palm toward us
            m = np.hypot(u, (v + 0.25) * 0.9) < 0.36
            for i, (b, L) in enumerate(((-0.42, 0.62), (-0.16, 0.85), (0.10, 0.88), (0.36, 0.72), (1.05, 0.55))):
                t = np.clip(u * np.sin(b) + (v + 0.2) * np.cos(b), 0, L)
                m |= np.hypot(u - t * np.sin(b), v + 0.2 - t * np.cos(b)) < 0.085
        dust = fbm(p * 21, 2, seed=3) > -0.28
        return (m & dust & (p[:, 1] < y)) * 1.0
    return g


def chalked(marks, col='chalk'):
    return lambda pt: [pt.blend(m(pt.v) * 0.92, col) for m in marks]
