"""Temple architecture beyond plain masonry: redented plans raised through moulded profiles, corbelled brick towers, flame arches,
portals, bells and lattices. A Form carries a shape's sculpt (sdf) and its clean low mesh side by side, so both come from one description."""
import numpy as np
from ..sdf import *
from ..humanoid import nrm
from .shapes import *
from .stonework import petals

TAU = 2 * np.pi


class Form:
    """sdf + low mesh of one thing. a + b joins; at(), quarter(), corners() place copies."""

    def __init__(self, sdf, low=None):
        self.sdf, self.low = sdf, low

    def __add__(self, o):
        return Form(U(self.sdf, o.sdf, k=0.012), merge(self.low, o.low) if self.low and o.low else self.low or o.low)

    def at(self, t=(0, 0, 0), R=None):
        v = None if self.low is None else ((self.low[0] if R is None else self.low[0] @ np.asarray(R).T) + np.asarray(t, float)).astype(np.float32)
        return Form(moved(self.sdf, R, t), None if v is None else (v, self.low[1]))

    def quarter(self):
        """On all four sides of the axis. The shape must be symmetrical left and right, and stand on the -Y side."""
        f = self.sdf

        def g(p):
            ax, ay = np.abs(p[:, 0]), np.abs(p[:, 1])
            return f(np.stack([np.minimum(ax, ay), -np.maximum(ax, ay), p[:, 2]], 1))
        return Form(g, self.low and merge(*[self.at(R=rot((0, 0, 1), 90 * i)).low for i in range(4)]))

    def corners(self, a, b=None):
        """At (+-a, +-b): the shape itself must be symmetrical in x and y."""
        b, f = a if b is None else b, self.sdf
        g = lambda p: f(np.stack([np.abs(p[:, 0]) - a, np.abs(p[:, 1]) - b, p[:, 2]], 1))
        return Form(g, self.low and merge(*[self.at((s * a, t * b, 0)).low for s in (-1, 1) for t in (-1, 1)]))


# ------------------------------------------------------------------ plans and stacks
def plan(w, d=None, redents=1, notch=0.12, bay=0.0, out=0.10):
    """Rectangular plan (half sizes w, d) with stepped corners and, if bay > 0, a projecting middle of that half width. Counter-clockwise."""
    d = w if d is None else d
    n, e = redents, notch
    q = [(w + out, bay), (w, bay)] if bay else []                                    # right side, going up
    for i in range(n + 1):
        q += [(w - i * e, d - (n - i) * e)] + ([(w - (i + 1) * e, d - (n - i) * e)] if i < n else [])
    q += [(bay, d), (bay, d + out)] if bay else []
    P = q + [(-x, y) for x, y in q[::-1]] + [(-x, -y) for x, y in q] + [(x, -y) for x, y in q[::-1]]
    out_ = [P[0]]
    for a in P[1:]:
        if np.hypot(a[0] - out_[-1][0], a[1] - out_[-1][1]) > 1e-6:
            out_.append(a)
    return np.array(out_)


def _grow(P, o):
    a, b, c = np.roll(P, 1, 0), P, np.roll(P, -1, 0)
    n1, n2 = b - a, c - b
    n1 = np.stack([n1[:, 1], -n1[:, 0]], 1) / np.linalg.norm(n1, axis=1, keepdims=True)
    n2 = np.stack([n2[:, 1], -n2[:, 0]], 1) / np.linalg.norm(n2, axis=1, keepdims=True)
    k = 1 + (n1 * n2).sum(1, keepdims=True)
    return P + (n1 + n2) / np.maximum(k, 0.2) * o


def stack(P, profile, coarse=None):
    """A plan raised through a profile [(offset out from the plan, z)], bottom to top. coarse: a simpler profile for the low mesh."""
    P = np.asarray(P, float)
    edge, far = poly2(P), -np.abs(P).max() - 1.0
    g = poly2([(far, profile[0][1])] + [tuple(p) for p in profile] + [(far, profile[-1][1])])
    rows, n = coarse or profile, len(P)
    v = np.concatenate([np.column_stack([_grow(P, o), np.full(n, z)]) for o, z in rows] + [[(0, 0, rows[0][1])], [(0, 0, rows[-1][1])]])
    f, m = [], len(rows)
    for j in range(m - 1):
        for i in range(n):
            a, b = j * n + i, j * n + (i + 1) % n
            f += [(a, b, b + n), (a, b + n, a + n)]
    for i in range(n):
        f += [(m * n + 1, (m - 1) * n + i, (m - 1) * n + (i + 1) % n)]            # no bottom: it stands on something
    return Form(lambda p: g(edge(p[:, 0], p[:, 1]), p[:, 2]), (v.astype(np.float32), np.array(f, np.int32)))


def round_(profile, sides=0, low=12, coarse=None):
    """turned() and lathe() of one profile."""
    return Form(turned(profile, sides), lathe(coarse or profile, sides or low))


def plate(outline, y0, y1, r=0.0):
    """A flat shape in the x-z plane ([(x, z)], counter-clockwise seen from -Y, star-shaped) from y0 to y1."""
    P = np.asarray(outline, float)
    edge, n = poly2(P), len(P)
    c = P.mean(0)
    v = np.concatenate([np.column_stack([P[:, 0], np.full(n, y), P[:, 1]]) for y in (y0, y1)] + [[(c[0], y0, c[1])]])
    f = []
    for i in range(n):
        j = (i + 1) % n
        f += [(2 * n, i, j), (i, n + i, n + j), (i, n + j, j)]
    m, h = (y0 + y1) / 2, abs(y1 - y0) / 2
    return Form(lambda p: np.maximum(edge(p[:, 0], p[:, 2]) - r, np.abs(p[:, 1] - m) - h), (v.astype(np.float32), np.array(f, np.int32)))


def slab_box(c, half, r=0.02):
    x, y, z = c
    a, b, h = half
    return Form(box(c, half, r), plate([(x - a, z - h), (x + a, z - h), (x + a, z + h), (x - a, z + h)], y - b, y + b).low)


def flame(w, h, z=0.0, lobes=True):
    """Outline of a flame-shaped pediment: half width w, springing at z, tip at about z + 1.12 h."""
    R = [(1, 0), (1.10, 0.16), (1.18, 0.33), (1.00, 0.42), (0.97, 0.58), (0.74, 0.65), (0.66, 0.80), (0.40, 0.86), (0.24, 0.98), (0, 1.14)] if lobes else \
        [(1, 0), (1.05, 0.2), (0.98, 0.45), (0.78, 0.68), (0.45, 0.88), (0.17, 1.0), (0, 1.10)]
    R = [(x * w, z + y * h) for x, y in R]
    return R + [(-x, y) for x, y in R[-2::-1]]


# ------------------------------------------------------------------ brick
class Courses:
    """Running-bond courses all over a shape: relief(p) sinks the joints, coords(p) names each brick (so paint.stone gives it its own tone),
    cell(p) is the middle of the brick a point lies in, by which breaks follow the courses."""

    def __init__(self, h=0.15, length=0.34, joint=0.012, amp=0.013, seed=0):
        self.h, self.l, self.j, self.amp, self.seed, self.m, self.shape = h, length, joint, amp, seed, [None] * 211, None

    def on(self, sdf):
        """Tell the courses which shape they lie on, so that level surfaces get bricks laid flat."""
        self.shape = sdf
        return self

    def _ij(self, p):
        up = np.abs(self.shape(p + (0, 0, 0.01)) - self.shape(p - (0, 0, 0.01))) > 0.0145 if self.shape else np.zeros(len(p), bool)
        t = np.where(up, p[:, 1], p[:, 2]) / self.h
        r = np.floor(t)
        u = np.where(up, p[:, 0], p[:, 0] + p[:, 1]) / self.l + 0.5 * (r % 2) + 0.13 * np.sin(r * 2.4)
        return r, np.floor(u), u, t

    def relief(self, p):
        r, c, u, t = self._ij(p)
        dz = (0.5 - np.abs(t - r - 0.5)) * self.h
        du = (0.5 - np.abs(u - c - 0.5)) * self.l
        e = np.clip(1 - np.minimum(dz, du) / self.j, 0, 1)
        n = np.sin(r * 12.9898 + c * 78.233 + self.seed) * 43758.5453
        n -= np.floor(n)
        return self.amp * e + 0.020 * (n > 0.90) + 0.005 * n                           # joints; some bricks have lost their face

    def coords(self, p):
        r, c, _, _ = self._ij(p)
        n = np.sin(r * 41.3 + c * 17.7 + self.seed) * 24634.6345
        return ((n - np.floor(n)) * 210).astype(int), None, None, None

    def cell(self, p, k=2, l=1.6):
        """The middle of the block of k courses a point lies in."""
        h, L = self.h * k, self.l * l
        r = np.floor(p[:, 2] / h)
        o = 0.5 * (r % 2) * L
        return np.stack([(np.floor((p[:, 0] + o) / L) + 0.5) * L - o, (np.floor((p[:, 1] + o) / L) + 0.5) * L - o, (r + 0.5) * h], 1)


def broken(f, gone, courses=None, mix=0.65, rough=0.10, seed=0, k=2):
    """Take away where gone(p) > 0 (metres inside the break). With courses, the break steps along the bricks."""
    def g(p):
        d = gone(p) + rough * fbm(p * 2.6, 3, seed=seed)
        if courses:
            q = courses.cell(p, k)
            d = d * (1 - mix) + mix * (gone(q) + rough * 1.6 * fbm(q * 2.6, 3, seed=seed))
        return np.maximum(f(p), d * 0.8)
    return g


# ------------------------------------------------------------------ the brick tower (Cham kalan)
def cornice(b, s, top=0.0):
    """Corbelled cornice under height b, as profile rows."""
    return [(0, b - 0.62 * s), (0.07 * s, b - 0.58 * s), (0.07 * s, b - 0.48 * s), (0.15 * s, b - 0.43 * s), (0.15 * s, b - 0.32 * s), (0.25 * s, b - 0.24 * s), (0.25 * s, b - 0.08 * s), (0.10 * s, b), (top, b + 0.05 * s)]


def false_door(w, h, y, z=0.0, deep=0.16):
    """A shut door with pilasters and a double flame arch, on a wall at y (facing -Y)."""
    s, d = w / 0.5, deep
    F = slab_box((0, y - d * 0.15, z + h * 0.32), (w * 0.52, d * 0.5, h * 0.33)) + slab_box((0, y - d * 0.4, z + h * 0.32), (0.035 * s, d * 0.5, h * 0.33))
    for a in (-1, 1):
        F = F + slab_box((a * w * 0.78, y - d * 0.5, z + h * 0.34), (w * 0.20, d * 0.62, h * 0.36))
    F = F + slab_box((0, y - d * 0.55, z + h * 0.72), (w * 1.10, d * 0.75, h * 0.045)) + plate(flame(w * 1.02, h * 0.36, z + h * 0.76), y - d * 1.05, y + 0.05)
    return F + plate(flame(w * 0.62, h * 0.24, z + h * 0.77, False), y - d * 1.5, y)


def kalan(w=1.5, body=3.4, tiers=3, shrink=0.76, top=True):
    """A Cham tower: moulded foot, body with projecting false doors, corbelled cornice, tiers that repeat it smaller with a turret on every corner.
    w: half width. Returns (brick Form, stone Form of the finial or None, height, stone Form of the false doors)."""
    s = w / 1.5
    P = plan(w, redents=2, notch=0.13 * s, bay=0.62 * s, out=0.12 * s)
    foot = [(0.34 * s, -0.6), (0.34 * s, 0.20 * s), (0.22 * s, 0.27 * s), (0.22 * s, 0.38 * s), (0.30 * s, 0.44 * s), (0.30 * s, 0.52 * s), (0.10 * s, 0.64 * s), (0, 0.74 * s)]
    F = stack(P, foot + cornice(body, s, -0.25 * s))
    doors = false_door(0.50 * s, body * 0.72, -w - 0.10 * s, 0.55 * s, 0.17 * s).quarter()
    z, a = body, w
    for i in range(tiers):
        b, k = a * shrink, a * shrink / 1.5
        h = body * 0.52 * shrink ** i
        T = stack(plan(b, redents=1, notch=0.16 * k, bay=0.55 * k, out=0.10 * k), [(0.12 * k, -0.35 * s), (0.12 * k, 0.12 * k), (0, 0.18 * k)] + cornice(h, k, -0.25 * k))
        T = T + false_door(0.42 * k, h * 0.78, -b - 0.06 * k, 0.12 * k, 0.15 * k).quarter()
        r = 0.21 * k / shrink
        t = round_([(r, -0.2 * s), (r, h * 0.34), (r * 1.3, h * 0.38), (r * 1.3, h * 0.44), (r * 0.8, h * 0.50), (r * 0.8, h * 0.58), (r * 0.95, h * 0.62), (r * 0.3, h * 0.80), (0.0, h * 0.96)], 4)
        F = F + (T + t.corners(a * 0.86 - r * 0.2)).at((0, 0, z))
        z += h
        a = b
    b = a * 0.80
    F = F + round_([(b, z - 0.2 * s), (b, z + 0.10 * b), (b * 1.10, z + 0.25 * b), (b * 1.02, z + 0.70 * b), (b * 0.70, z + 1.15 * b), (b * 0.42, z + 1.40 * b)], 8)
    z += 1.35 * b
    if not top:
        return F, None, z, doors
    n = b * 0.5
    fin = round_([(n, z - 0.1 * n), (n * 1.15, z + 0.2 * n), (n * 0.6, z + 0.55 * n), (n * 0.72, z + 0.8 * n), (n * 0.78, z + 1.5 * n), (n * 0.5, z + 2.3 * n), (0.0, z + 3.1 * n)], 0, 8)
    return F, fin, z + 3.1 * n, doors


# ------------------------------------------------------------------ portals
def portal(w=1.2, h=2.7, post=0.24, ped=1.7, deep=0.62):
    """Free-standing stone door frame: ringed octagonal posts, a deep lintel, a flame-shaped pediment in three layers. w: half the opening."""
    x = w + post
    rows = [(post * 1.35, -0.3), (post * 1.35, 0.16), (post, 0.26)]
    for i in range(1, 5):
        z = 0.26 + (h - 0.5) * i / 5
        rows += [(post, z - 0.10), (post * 1.22, z - 0.04), (post * 1.22, z + 0.04), (post, z + 0.10)]
    rows += [(post, h - 0.22), (post * 1.4, h - 0.12), (post * 1.4, h + 0.02)]
    F = round_(rows, 8).at((x, 0, 0)) + round_(rows, 8).at((-x, 0, 0))
    F = F + slab_box((0, 0, h + 0.20), (x + post * 1.7, deep * 0.5, 0.21)) + slab_box((0, 0, h + 0.46), (x + post * 2.1, deep * 0.62, 0.07))
    b = x + post * 1.2
    F = F + plate(flame(b, ped, h + 0.50), -deep * 0.36, deep * 0.36) + plate(flame(b * 0.76, ped * 0.76, h + 0.50), -deep * 0.50, deep * 0.50)
    return F


def tympanum_relief(z, w, h, y, amp=0.05):
    """A seated figure between two flame scrolls, sunk ground around it, on a pediment springing at z. (Front and back.)"""
    fig = [((0, 0.44), 0.085), ((0, 0.57), 0.05)]
    def g(p):
        x, v = np.abs(p[:, 0]) / w, (p[:, 2] - z) / h
        d = np.full(len(p), 9.0)
        for (cx, cz), r in fig:
            d = np.minimum(d, np.hypot(x - cx, v - cz) - r)
        d = np.minimum(d, np.hypot(x / 1.2, (v - 0.26) / 1.7) - 0.085)                            # trunk
        d = np.minimum(d, np.hypot(x / 3.4, v - 0.12) - 0.075)                                    # crossed legs
        a = np.abs(np.hypot((x - 0.10), v - 0.24) - 0.12) - 0.025                                 # arms
        d = np.minimum(d, np.where(v < 0.36, a, 9))
        s = np.hypot(x - 0.52, v - 0.26)
        d = np.minimum(d, 0.05 - 0.09 * np.sin(s * 34 - np.arctan2(v - 0.26, x - 0.52)) * (s < 0.25))   # scrolls
        m = (np.abs(p[:, 1]) > y) & (v > 0.02) & (v < 0.75)
        return -amp * np.clip(0.5 - d / 0.03, 0, 1) * m
    return g


# ------------------------------------------------------------------ bells (stupas)
def bell(r=1.0, h=1.5, spire=1.0, harmika=True):
    """Stupa: lotus foot, bell, square harmika, ringed spire. Stands on z = 0; r: the bell's radius. Returns (Form, z where the bell starts, its top)."""
    foot = [(r * 1.42, -0.4), (r * 1.42, r * 0.16), (r * 1.26, r * 0.20), (r * 1.26, r * 0.30), (r * 1.34, r * 0.34), (r * 1.34, r * 0.42), (r * 1.12, r * 0.52)]
    b = r * 0.52
    dome = [(r * 1.08, b), (r * 1.12, b + h * 0.06), (r * 1.0, b + h * 0.12), (r * 0.965, b + h * 0.38), (r * 0.90, b + h * 0.62), (r * 0.74, b + h * 0.83), (r * 0.46, b + h * 0.96), (r * 0.30, b + h)]
    F, t = round_(foot, 8), b + h
    F = F + Form(displace(turned(dome), petals(16, b - 0.02, b + h * 0.22, 0.03 * r)), lathe(dome, 16))
    if harmika:
        F = F + round_([(r * 0.34, t - 0.1 * r), (r * 0.34, t + r * 0.16), (r * 0.42, t + r * 0.20), (r * 0.42, t + r * 0.28), (r * 0.2, t + r * 0.32)], 4)
    if spire:
        q, z0 = [], t + r * 0.28 * bool(harmika)
        for i in range(7):
            k = r * 0.25 * (1 - i / 8.5)
            z = z0 + spire * r * i / 7
            q += [(k * 0.82, z), (k, z + spire * r * 0.05), (k * 0.9, z + spire * r * 0.11)]
        F = F + Form(turned(q + [(0.0, z0 + spire * r * 1.18)]), lathe([(r * 0.24, z0), (r * 0.19, z0 + spire * r * 0.4), (r * 0.09, z0 + spire * r * 0.8), (0.0, z0 + spire * r * 1.18)], 7))
    return F, b, t


def lattice(n=10, z0=0.6, z1=1.9, rows=3, fill=0.62):
    """Diamond openings round the axis: > 0 inside a hole (0..1 units of a diamond)."""
    def g(p):
        v = (p[:, 2] - z0) / (z1 - z0) * rows
        i = np.floor(v)
        u = np.arctan2(p[:, 1], p[:, 0]) / TAU * n + 0.5 * (i % 2)
        d = fill * 0.5 - (np.abs(u - np.floor(u) - 0.5) + np.abs(v - i - 0.5)) * 0.62
        return np.where((v > 0) & (v < rows), d, -1.0)
    return g


# ------------------------------------------------------------------ pictures in stone
def relief_ship(w, z0, z1, y, amp=0.045):
    """An outrigger ship with two raked masts on rolling waves (after the reliefs of early Java), on a panel facing -Y."""
    def g(p):
        x, v = p[:, 0] / w, (p[:, 2] - z0) / (z1 - z0)
        keel = 0.30 + 0.34 * np.abs(x + 0.02) ** 2.6
        d = np.maximum(np.maximum(keel - v, v - keel - 0.15 - 0.05 * np.abs(x)), np.abs(x) - 0.74)
        out = np.maximum(np.abs(v - 0.31 - 0.05 * x * x) - 0.016, np.abs(x) - 0.62)
        d = np.minimum(d, out)
        for m, lean, sw in ((-0.24, 0.10, 0.25), (0.26, 0.12, 0.21)):
            c = m + lean * (v - 0.5)
            d = np.minimum(d, np.maximum(np.abs(x - c) - 0.014, np.abs(v - 0.66) - 0.24))
            u = x - c - 0.03
            sail = np.maximum(np.abs(u - 0.10 * np.sin((v - 0.58) / 0.3 * np.pi) * 0.5) - sw * (0.62 + 0.38 * (v - 0.58) / 0.3), np.abs(v - 0.725 - 0.18 * u) - 0.135)
            ribs = 0.4 * (np.abs(np.sin((v - 0.18 * u) * 62)) < 0.22)
            d = np.minimum(d, sail + ribs * 0.03)
        for i in range(7):                                                                   # the crew
            hx = -0.48 + i * 0.16
            d = np.minimum(d, np.hypot((x - hx), (v - 0.525 + 0.03 * abs(i - 3) * -1) * 0.8) - 0.026)
        wv = v - 0.17 - 0.035 * np.sin(x * 19)
        waves = np.abs(np.sin(wv * 40 + 1.2 * np.sin(x * 19))) < 0.42
        d = np.where((v < 0.30 + 0.03 * np.sin(x * 19)) & (d > 0), np.where(waves, -0.01, 0.02), d)
        m = (p[:, 1] < y) & (np.abs(x) < 0.95) & (v > 0.03) & (v < 0.98)
        return -amp * np.clip(0.5 - d / 0.02, 0, 1) * m
    return g


def relief_figures(w, z0, z1, y, n=4, amp=0.05, seed=0):
    """A row of dancers with bent knees and raised arms, no two alike, on a panel facing -Y."""
    rng = np.random.default_rng(seed)
    D = []
    for i in range(n):
        s = 1 if (i + seed) % 2 else -1
        j = lambda k: rng.uniform(-k, k)
        P = dict(head=(0.02 * s, 0.86), neck=(0, 0.74), hip=(-0.05 * s, 0.47), kl=(-0.20 + j(0.03), 0.30 + j(0.02)), kr=(0.19 + j(0.03), 0.29 + j(0.02)), fl=(-0.10 - 0.05 * (s > 0), 0.05), fr=(0.12, 0.05 + 0.10 * (s < 0)),
                 el=(-0.22, 0.62 + j(0.06)), er=(0.22, 0.62 + j(0.06)), hl=(-0.19 + j(0.08), 0.86 + j(0.12) if s > 0 else 0.50), hr=(0.20 + j(0.08), 0.52 if s > 0 else 0.88))
        D.append(P)
    bones = [('neck', 'hip', 0.078), ('hip', 'kl', 0.068), ('hip', 'kr', 0.068), ('kl', 'fl', 0.048), ('kr', 'fr', 0.048), ('neck', 'el', 0.040), ('neck', 'er', 0.040), ('el', 'hl', 0.032), ('er', 'hr', 0.032)]
    asp = (2 * w / n) / (z1 - z0)
    def g(p):
        u = (p[:, 0] / w + 1) / 2 * n
        i = np.clip(np.floor(u), 0, n - 1).astype(int)
        x, v = (u - i - 0.5) * asp, (p[:, 2] - z0) / (z1 - z0)
        d = np.full(len(p), 9.0)
        for k, P in enumerate(D):
            m = i == k
            if not m.any():
                continue
            a, b, e = x[m], v[m], d[m]
            e = np.minimum(e, np.hypot(a - P['head'][0], b - P['head'][1]) - 0.062)
            e = np.minimum(e, np.maximum(np.abs(a - P['head'][0]) - 0.05 * (1 - (b - 0.90) / 0.09), np.abs(b - 0.94) - 0.045))      # crown
            for A_, B_, r in bones:
                (ax, az), (bx, bz) = P[A_], P[B_]
                t = np.clip(((a - ax) * (bx - ax) + (b - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1)
                e = np.minimum(e, np.hypot(a - ax - t * (bx - ax), b - az - t * (bz - az)) - r)
            d[m] = e
        post = np.abs(np.abs(u - np.round(u)) * asp) - 0.022
        d = np.minimum(d, np.where((np.round(u) > 0) & (np.round(u) < n), post, 9))
        m = (p[:, 1] < y) & (np.abs(p[:, 0]) < w) & (v > 0) & (v < 1)
        return -amp * np.clip(0.5 - d / 0.02, 0, 1) * m
    return g


def sunk(relief, y, amount=0.55, col='soot'):
    """Paint: dirt gathers on the ground of a relief, so the figures stand out from afar."""
    return lambda pt: pt.blend(((relief(pt.v) > -0.015) & (pt.v[:, 1] < y)) * amount, col)


# ------------------------------------------------------------------ guardians
def kala(c=(0, 0, 0), s=1.0):
    """Kala: the guardian face over a door (no lower jaw, bulging eyes, fangs, a mane of flames). About 2 s wide, 1.7 s high, facing -Y, its lip at c."""
    e = lambda x, y, z, r: ellipsoid((x, y, z), r)
    two = lambda fn: [fn(1), fn(-1)]
    mass = U(e(0, 0.08, 0.78, (0.74, 0.34, 0.62)), e(0, 0.0, 0.42, (0.80, 0.34, 0.30)), k=0.15)
    cheek = two(lambda a: e(a * 0.60, -0.16, 0.40, (0.27, 0.24, 0.23)))
    brow = two(lambda a: tube([(a * 0.07, -0.34, 0.86, 0.10), (a * 0.32, -0.34, 1.07, 0.12), (a * 0.62, -0.22, 1.05, 0.10), (a * 0.86, -0.06, 1.28, 0.06), (a * 0.80, 0, 1.50, 0.02)]))
    socket = two(lambda a: e(a * 0.33, -0.30, 0.80, (0.22, 0.12, 0.17)))
    eye = two(lambda a: sphere((a * 0.33, -0.25, 0.79), 0.155))
    pupil = two(lambda a: sphere((a * 0.32, -0.41, 0.78), 0.045))
    nose = U(e(0, -0.36, 0.58, (0.19, 0.16, 0.15)), *two(lambda a: e(a * 0.17, -0.31, 0.52, (0.11, 0.12, 0.09))), capsule((0, -0.30, 0.64), (0, -0.30, 0.92), 0.08), k=0.05)
    lip = tube([(-0.82, -0.10, 0.12, 0.07), (-0.5, -0.30, 0.24, 0.09), (0, -0.36, 0.30, 0.09), (0.5, -0.30, 0.24, 0.09), (0.82, -0.10, 0.12, 0.07)])
    teeth = [cone((x, -0.28 + 0.12 * abs(x), 0.20), (x, -0.30 + 0.12 * abs(x), 0.05), 0.065, 0.045) for x in (-0.33, -0.2, -0.067, 0.067, 0.2, 0.33)]
    fang = two(lambda a: tube([(a * 0.50, -0.26, 0.20, 0.085), (a * 0.55, -0.32, -0.02, 0.06), (a * 0.50, -0.38, -0.20, 0.015)]))
    mane = [tube([(np.sin(a) * 0.62, 0.10, 0.84 + np.cos(a) * 0.50, 0.13), (np.sin(a) * 0.92, 0.08, 0.86 + np.cos(a) * 0.80, 0.10), (np.sin(a + 0.16) * 1.10, 0.05, 0.88 + np.cos(a + 0.16) * 1.02, 0.02)]) for a in np.radians((-78, -52, -27, 0, 27, 52, 78))]
    jewel = e(0, -0.28, 1.20, (0.10, 0.10, 0.14))
    f = U(U(mass, *cheek, k=0.10), *mane, k=0.06)
    f = SUB(f, U(*socket), k=0.05)
    f = U(f, *brow, nose, lip, k=0.05)
    f = SUB(U(f, *eye, *teeth, *fang, jewel, k=0.015), U(*pupil), k=0.01)
    c = np.asarray(c, float)
    return lambda p: f((p - c) / s) * s


def naga(path, r=0.2, hood=0.55, seed=0):
    """A serpent along (x, y, z) points that rears at the last one: scaled body, hood, crested head looking along -Y."""
    P = np.asarray(path, float)
    rows = [(*q, r * k) for q, k in zip(P, np.linspace(0.85, 1.0, len(P)))]
    h = P[-1]
    body = displace(tube(rows, 6), lambda p: -0.010 * np.abs(np.sin((p[:, 1] + p[:, 2]) * 24)) * np.abs(np.sin((p[:, 0] * 1.2 + p[:, 1] - p[:, 2]) * 24)))
    q = lambda x, y, z: h + np.array([x, y, z]) * r / 0.2
    k = r / 0.2
    fan = INT(ellipsoid(q(0, 0.05, 0.02), (hood * k, 0.10 * k, 0.62 * k)), above(q(0, 0, -0.45), (0, 0, 1)), k=0.03)
    fan = displace(fan, lambda p: -0.012 * k * np.cos(np.arctan2(p[:, 0] - h[0], p[:, 2] - h[2] + 0.4 * k) * 18))
    head = U(ellipsoid(q(0, -0.16, 0.10), np.array((0.19, 0.30, 0.15)) * k), ellipsoid(q(0, -0.42, 0.06), np.array((0.13, 0.17, 0.10)) * k), k=0.08 * k)
    jaw = ellipsoid(q(0, -0.36, -0.12), np.array((0.11, 0.20, 0.05)) * k, rot((1, 0, 0), 14))
    eyes = [sphere(q(a * 0.13, -0.28, 0.17), 0.055 * k) for a in (1, -1)]
    crest = tube([(*q(0, -0.36, 0.17), 0.05 * k), (*q(0, -0.12, 0.34), 0.08 * k), (*q(0, 0.06, 0.58), 0.05 * k), (*q(0, -0.05, 0.80), 0.012 * k)])
    fangs = [cone(q(a * 0.08, -0.50, -0.01), q(a * 0.08, -0.52, -0.12), 0.022 * k, 0.008 * k) for a in (1, -1)]
    return U(U(body, fan, k=0.08 * k), head, jaw, *eyes, crest, *fangs, k=0.02 * k)
