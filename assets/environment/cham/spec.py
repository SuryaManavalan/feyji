"""Brick temples of the second island, after the Cham towers of the first millennium: slender red towers, corbelled inside and out (no mortar, no true
arch), sandstone door frames with flame-shaped pediments. One great tower stands split open from floor to crown: the shrine is inside it."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit.env import *

PAL = {**ENV_PALETTE,
       'brick': (0.70, 0.43, 0.30), 'brick_lt': (0.85, 0.60, 0.42), 'brick_dk': (0.46, 0.26, 0.195),
       'sandstone': (0.63, 0.54, 0.40), 'sandstone_lt': (0.79, 0.71, 0.54), 'sandstone_dk': (0.42, 0.34, 0.25),
       'lichen': (0.80, 0.66, 0.40), 'moss': (0.36, 0.34, 0.15), 'moss_lt': (0.50, 0.46, 0.20), 'heartbrick': (0.88, 0.55, 0.34), 'gap': (0.20, 0.11, 0.085)}
use_palette(PAL)


def bricks(form, budget=0, step=0.026, seed=0, gone=None, spots=(), courses=None, density=1.0, mossy=0.35, rough=0.10, relief=None, extra=None, bounds=None):
    """A brick piece from a Form: courses, salt-eaten faces, breaks that follow the bricks. budget 0: the Form's own low mesh."""
    C = (courses or Courses(seed=seed)).on(form.sdf)

    def sdf():
        f = displace(form.sdf, C.relief)
        f = displace(f, relief) if relief else f
        f = weathered(f, 0.022, 1.6, seed)
        f = broken(f, gone, C, seed=seed, rough=rough) if gone else f
        return bites(f, spots, seed=seed) if spots else f

    def more(pt):
        pt.blend(np.clip(C.relief(pt.v) / C.amp, 0, 1) * 0.5, 'gap')
        if gone:                                                        # fresh brick where it broke
            d = gone(pt.v) + rough * fbm(pt.v * 2.6, 3, seed=seed)
            pt.blend((np.abs(d) < 0.16) * 0.55, 'heartbrick')
        if extra:
            extra(pt)
    kw = dict(budget=budget) if budget else dict(low=lambda: form.low, crisp=False)
    return EnvPiece(sdf=sdf, lo_step=step, paint=stone('brick', C, mossy=mossy, lichen=0.16, streaks=0.42, seed=seed, extra=more), cage=0.09, ray=0.45, density=density, bounds=bounds, **kw)


def dressed(form, budget=0, step=0.014, seed=0, relief=None, extra=None, spots=(), density=1.3, mossy=0.25, gone=None, courses=None, rough=0.10):
    def sdf():
        f = weathered(displace(form.sdf, relief) if relief else form.sdf, 0.007, 6.0, seed)
        f = broken(f, gone, courses, seed=seed, rough=rough) if gone else f
        return bites(f, spots, seed=seed) if spots else f
    kw = dict(budget=budget) if budget else dict(low=lambda: form.low, crisp=False)
    return EnvPiece(sdf=sdf, lo_step=step, paint=stone('sandstone', seed=seed, mossy=mossy, lichen=0.22, streaks=0.35, extra=extra), cage=0.06, ray=0.35, density=density, **kw)


# ------------------------------------------------------------------ the split tower
W, IN, BODY = 3.0, 2.12, 5.0                            # half width outside, inside; height of the body


def split_form():
    F, _, H, D = kalan(W, BODY, 3, 0.77, top=False)
    F2 = F.sdf
    # hollow: straight walls, then corbelled in, ledge over ledge
    rows, z, a = [(IN, -1.0), (IN, BODY * 0.80)], BODY * 0.80, IN
    while a > 0.35:
        a -= 0.115; rows += [(a, z), (a, z + 0.44)]; z += 0.44
    shaft = turned(rows, 4)
    niche = box((0, IN + 0.1, 1.75), (0.42, 0.32, 0.55), 0.02)
    return SUB(F2, U(shaft, niche)), Form(SUB(D.sdf, shaft))


SPLIT, SPLIT_DOORS = split_form()


def split_gone(p):
    """The front is open from floor to crown; its right shoulder has come down, its left one stands to the third tier."""
    x, y, z = p.T
    hw = 1.62 + 0.17 * np.clip(z - 2.2, 0, 9) + 0.35 * np.sin(z * 1.9 + 0.6) * np.clip(z / 3, 0, 1)
    slot_ = np.minimum(hw - np.abs(x - 0.10 * z * (z > 2)), 0.35 - y)                          # through the front wall
    fall = (x * 0.80 - y * 0.62 + (z - 7.6) * 0.72)                                              # a slope from the back left crown down to the front right
    crown = (z - 12.4 - 0.5 * x)
    return np.maximum(np.maximum(slot_, fall), crown)


def split_growth():
    """Creepers down the broken edges, ferns on the ledges."""
    C = Cards(3)
    for x, y, z, L, s in ((-2.3, -2.9, 7.4, 2.6, -1), (-1.9, -2.6, 8.4, 2.4, -1), (2.6, -2.4, 4.7, 1.9, -1), (2.95, 0.4, 5.9, 2.2, 1), (-3.1, 0.9, 6.6, 2.4, 0), (0.7, 2.0, 9.4, 3.2, -1), (-0.6, 2.1, 8.6, 2.4, -1)):
        o = np.array([0, -1, 0]) if s == -1 else np.array([1 if s == 1 else -1, 0, 0])
        p = np.array([x, y, z])
        C.drape([tuple(p - o * 0.2), tuple(p + o * 0.14 + (0, 0, 0.05)), tuple(p + o * 0.22 - (0, 0, L * 0.3)), tuple(p + o * 0.20 - (0, 0, L * 0.65)), tuple(p + o * 0.14 - (0, 0, L))], 0.6, 'vine', side=tuple(o), sway=0.03)
    for x, y, z in ((2.7, -2.5, 4.9), (-2.4, -2.7, 7.3), (2.4, 1.6, 7.0), (1.0, 2.2, 9.6), (-2.9, -0.4, 5.1)):
        C.rosette((x, y, z), 6, 0.55, 0.18, 'fern', rise=(20, 70), segs=2)
    return C


# ------------------------------------------------------------------ smaller towers
SLIM, SLIM_TOP, _, SLIM_DOORS = kalan(1.45, 3.5, 3, 0.77)
LEAN, _, _, LEAN_DOORS = kalan(1.65, 3.9, 3, 0.78, top=False)
R_LEAN = rot((1, 0, 0), 11) @ rot((0, 1, 0), 4)          # the whole tower has sunk toward its front


def lean_gone(p):
    q = p @ R_LEAN
    crack = 0.10 + 0.05 * q[:, 2] - np.abs(q[:, 0] - 0.35 - 0.22 * np.sin(q[:, 2] * 2.1)) - np.clip(2.2 - q[:, 2], 0, 9) - np.clip(q[:, 1] + 0.7, 0, 9)
    return np.maximum(crack, q[:, 2] - 7.7 + 0.75 * q[:, 0] - 0.3 * q[:, 1])


def stump_gone(p):
    x, y, z = p.T
    core = np.minimum(np.minimum(1.0 - np.abs(x), 1.0 - np.abs(y)), z - 0.9)                      # hollow, choked with rubble
    return np.maximum(core, z - 2.3 - 1.05 * np.sin(np.arctan2(y, x) * 1.0 + 2.2) - 0.3 * np.sin(np.arctan2(y, x) * 3))


def heap(n, R, h, seed, size=(0.42, 0.24, 0.14), courses=(1, 4)):
    """Fallen lumps of brickwork, each still laid in its courses."""
    M, rng = Members(seed), np.random.default_rng(seed)
    for i in range(n):
        a, d = i * 2.4 + rng.uniform(-0.3, 0.3), R * np.sqrt((i + 0.4) / n)
        k = rng.uniform(0.55, 1.25) * (1.25 - 0.5 * d / R)
        s = np.array([size[0] * k * rng.uniform(0.8, 1.2), size[1] * k * rng.uniform(0.8, 1.3), size[2] * k * rng.uniform(0.8, 1.5)])
        z = s[2] * 0.6 + h * max(0, 1 - d / R) ** 1.1
        M.block((np.cos(a) * d, np.sin(a) * d, z), s, R=rot((rng.normal(), rng.normal(), 0.2), rng.uniform(6, 34)) @ rot((0, 0, 1), rng.uniform(0, 180)), r=0.03)
    return M


class HeapCourses:
    """Brick courses that lie the way each lump does."""
    def __init__(self, M, **kw):
        self.M, self.C, self.m, self.amp = M, Courses(**kw), [None] * 211, 0.012

    def _loc(self, p):
        i = self.M.coords(p)[0]
        q = np.zeros_like(p)
        for k, m in enumerate(self.M.m):
            w = i == k
            q[w] = (p[w] - m['c']) @ m['R'] + k * 0.37
        return q

    def relief(self, p):
        return self.C.relief(self._loc(p))

    def coords(self, p):
        return self.C.coords(self._loc(p))


def heaped(M, seed, step=0.018, density=1.0):
    C = HeapCourses(M, h=0.12, length=0.26, seed=seed)
    return EnvPiece(sdf=lambda: weathered(displace(M.sdf(wear=0), C.relief), 0.03, 4.0, seed), low=lambda: M.low_blocks(jitter=0.03, seed=seed), crisp=False, lo_step=step, cage=0.07, ray=0.35, density=density,
                    paint=stone('brick', C, mossy=0.5, lichen=0.14, seed=seed, extra=lambda pt: pt.blend(np.clip(C.relief(pt.v) / 0.012, 0, 1) * 0.45, 'gap')))


# ------------------------------------------------------------------ platform, walls, stair
P_HALF, P_TOP = 4.2, 1.0
PLINTH = stack(plan(P_HALF, redents=2, notch=0.22), [(0.22, -0.5), (0.22, 0.12), (0.10, 0.20), (0.10, 0.30), (0, 0.36), (0, 0.66), (0.10, 0.72), (0.10, 0.80), (0.20, 0.84), (0.20, P_TOP)])
FLOOR_C = Courses(h=0.15, length=0.40, seed=5)


def floor_relief(p):
    """A row of small lotus lozenges round the sides."""
    s = p[:, 0] + p[:, 1]
    loz = np.abs((s / 0.5) % 1.0 - 0.5) * 2 + np.abs(p[:, 2] - 0.51) / 0.13
    return -0.030 * (loz < 0.8) * (np.abs(p[:, 2] - 0.51) < 0.14)


def wall_form(L, H, D=0.30):
    F = stack(plan(L / 2, D, redents=0), [(0.10, -0.4), (0.10, 0.16), (0.03, 0.24), (0, 0.30), (0, H - 0.34), (0.07, H - 0.28), (0.07, H - 0.18), (0.14, H - 0.12), (0.14, H - 0.02), (0.0, H + 0.03)])
    for x in (-L / 2 + 0.24, L / 2 - 0.24):
        F = F + stack(plan(0.20, D + 0.09, redents=0), [(0.09, -0.4), (0.09, 0.22), (0, 0.30), (0, H - 0.30), (0.08, H - 0.2), (0.12, H + 0.02), (0.02, H + 0.08), (-0.15, H + 0.32)]).at((x, 0, 0))
    return F


WALL, WALL_B = wall_form(3.2, 2.1), wall_form(3.2, 2.1)
niches = lambda p: 0.10 * (lens2(((p[:, 0] + 0.62) % 0.62) - 0.31, p[:, 2] - 1.02, 0.30, 0.17, 0.17) < 0) * (np.abs(p[:, 0]) < 1.24) * (np.abs(p[:, 1]) > 0.2) + \
    0.12 * (np.abs((p[:, 0] % 0.62) - 0.31) < 0.17) * (p[:, 2] > 0.55) * (p[:, 2] < 1.28 - 1.1 * np.abs((p[:, 0] % 0.62) - 0.31)) * (np.abs(p[:, 0]) < 1.24) * (np.abs(p[:, 1]) > 0.2)

STEPS = stairs(2.6, 5, 0.20, 0.34, seed=14)


def banisters():
    """Low side walls with a coping that runs down with the steps to a post crowned by a lotus bud."""
    out = []
    for s in (-1, 1):
        x = s * 1.47
        rake = rot((1, 0, 0), 30.5)
        out += [INT(box((x, 0.0, 0.40), (0.13, 0.92, 0.85), 0.02), plane((0, -np.sin(np.radians(30.5)), np.cos(np.radians(30.5))), 0.66)),
                box((x, 0.10, 0.80), (0.18, 1.02, 0.065), 0.025, rake),
                moved(turned([(0.24, -0.3), (0.24, 0.10), (0.19, 0.15), (0.19, 0.60), (0.25, 0.66), (0.25, 0.73), (0.17, 0.77)], 4), None, (x, -1.00, 0)),
                moved(displace(turned([(0.13, 0.74), (0.18, 0.80), (0.215, 0.90), (0.18, 1.02), (0.09, 1.12), (0.0, 1.20)]), petals(8, 0.78, 1.10, 0.022)), None, (x, -1.00, 0))]
    return U(*out, k=0.012)


GATE = portal(1.35, 2.75, 0.23, 1.75, 0.62)
GX = 1.35 + 0.23
tymp = tympanum_relief(3.25, 1.45, 1.6, 0.19, 0.055)


def altar():
    """Dancers' pedestal: a square stone altar base, its sides crowded with figures."""
    return stack(plan(0.62, redents=1, notch=0.08), [(0.14, -0.3), (0.14, 0.12), (0.06, 0.18), (0, 0.24), (0, 0.78), (0.06, 0.82), (0.06, 0.88), (0.13, 0.92), (0.13, 1.02)])


ring4 = lambda g: (lambda p: g(np.stack([np.where(np.abs(p[:, 0]) > np.abs(p[:, 1]), p[:, 1], p[:, 0]), -np.maximum(np.abs(p[:, 0]), np.abs(p[:, 1])), p[:, 2]], 1)))
dance = ring4(relief_figures(0.52, 0.26, 0.77, -0.5, 4, 0.045, 2))


def finial():
    """The stone lotus that fell from the great tower's crown, on its side."""
    f = turned([(0.40, 0), (0.62, 0.10), (0.66, 0.26), (0.44, 0.44), (0.36, 0.52), (0.44, 0.60), (0.50, 0.95), (0.40, 1.35), (0.20, 1.62), (0.0, 1.78)])
    f = displace(displace(f, petals(12, 0.10, 0.46, 0.05)), petals(9, 0.58, 1.35, 0.03))
    return moved(f, rot((0, 0, 1), 25) @ rot((0, 1, 0), 82), (-0.7, 0, 0.50))


def ivy(z, n, seed, L=3.0, y=0.40):
    def f():
        C = Cards(seed)
        for i in range(n):
            x, s = C.rng.uniform(-L / 2 + 0.2, L / 2 - 0.2), C.rng.choice((-1, 1))
            t, h = z(x), C.rng.uniform(0.6, 1.4)
            C.drape([(x, -s * 0.1, t + 0.05), (x, s * (y - 0.06), t + 0.06), (x, s * (y + 0.03), t - 0.12), (x + 0.03, s * y, t - h * 0.6), (x + C.rng.uniform(-0.1, 0.1), s * (y - 0.03), t - h)], 0.45, 'vine', side=(s, 0, 0), sway=0.02)
        for i in range(n // 2 + 1):
            x = C.rng.uniform(-L / 2 + 0.2, L / 2 - 0.2)
            C.rosette((x, 0, z(x)), 5, 0.42, 0.16, 'fern', rise=(20, 70), segs=2)
        return C
    return f


def slim_growth():
    C = Cards(9)
    for a, z in ((0.4, 3.5), (2.2, 3.5), (3.9, 5.4), (5.4, 3.5), (1.3, 6.8)):
        r = 1.45 * (0.77 ** ((z > 4) + (z > 6))) + 0.12
        C.rosette((np.cos(a) * r, np.sin(a) * r, z + 0.05), 6, 0.45, 0.16, 'fern', rise=(10, 65), segs=2)
    return C


wb_gone = lambda p: p[:, 2] - 1.45 + 0.62 * p[:, 0] - 0.22 * np.sin(p[:, 0] * 4)
no = dict(climb=False)
KIT = Kit('cham', palette=PAL, texture_res=4096, style={
    'tone': dict(steps=3, strength=0.12, warm=0.05, light=(0, 0, 1), top=0.06),
    'pixel': dict(res=2048, colors=64, contrast=1.02, saturation=0.98, lift=1.2), 'outline': dict(width=0.014, color=(0.07, 0.035, 0.03))}, models={
    'tower_split': Model({'brick': bricks(Form(SPLIT), 7600, 0.034, 1, split_gone, courses=Courses(h=0.17, length=0.40, seed=1), density=0.8, rough=0.22, mossy=0.40), 'stone': dressed(SPLIT_DOORS, 1000, 0.024, 1, gone=split_gone, courses=Courses(h=0.17, length=0.40, seed=1), rough=0.22, density=1.0)}, foliage=split_growth,
                         colliders=[box_col((-2.56, 0, 3.2), (0.48, 3.1, 4.0), **no), box_col((2.56, 0, 2.2), (0.48, 3.1, 3.0), **no), box_col((0, 2.56, 4.0), (3.1, 0.48, 5.0), **no)]
                         + [box_col((s * 2.22, -2.65, 2.0), (0.62, 0.50, 2.8), **no) for s in (-1, 1)] + [box_col((0, 1.9, 8.8), (1.9, 0.6, 1.6), **no), box_col((-1.9, 0.0, 7.6), (0.5, 1.6, 1.2), **no)]),
    'tower': Model({'brick': bricks(SLIM, 0, 0.026, 2, courses=Courses(seed=2)), 'stone': dressed(SLIM_TOP + SLIM_DOORS, 0, 0.02, 3, density=1.0)}, foliage=slim_growth,
                   colliders=[box_col((0, 0, 0.3), (1.80, 1.80, 0.9), **no), box_col((0, 0, 2.6), (1.55, 1.55, 1.6), **no), box_col((0, 0, 6.0), (1.1, 1.1, 1.8), **no)]),
    'tower_lean': Model({'brick': bricks(LEAN.at((0, 0.1, -0.35), R_LEAN), 3600, 0.03, 4, lean_gone, courses=Courses(h=0.16, length=0.36, seed=4), rough=0.16), 'stone': dressed(LEAN_DOORS.at((0, 0.1, -0.35), R_LEAN), 900, 0.022, 4, gone=lean_gone, courses=Courses(h=0.16, length=0.36, seed=4), rough=0.16, density=1.0)},
                        colliders=[box_col((0, 0, 0.4), (2.0, 2.0, 1.0), **no), box_col((0.1, -0.45, 2.6), (1.75, 1.75, 1.5), 0, 11, **no), box_col((-0.2, -1.05, 5.7), (1.3, 1.3, 1.7), 0, 11, **no)]),
    'tower_stump': Model({'brick': bricks(LEAN, 2600, 0.026, 6, stump_gone, courses=Courses(h=0.16, length=0.36, seed=6), rough=0.18, mossy=0.5), 'stone': dressed(LEAN_DOORS, 700, 0.022, 6, gone=stump_gone, courses=Courses(h=0.16, length=0.36, seed=6), rough=0.18, density=1.0)}, foliage=ivy(lambda x: 2.0 - 0.4 * abs(x), 3, 6, 2.0, 1.75),
                         colliders=[box_col((0, 0, 0.5), (1.85, 1.85, 1.1), **no), box_col((-0.9, 0.9, 1.7), (0.8, 0.8, 1.2), **no)]),
    'gate': Model({'stone': dressed(GATE, 0, 0.016, 7, relief=tymp, extra=lambda pt: pt.blend(((tymp(pt.v) > -0.02) & (np.abs(pt.v[:, 1]) > 0.19) & (pt.v[:, 2] > 3.3) & (np.abs(pt.v[:, 0]) < 1.3)) * 0.45, 'soot'))},
                  colliders=[box_col((s * GX, 0, 1.4), (0.30, 0.34, 1.7)) for s in (-1, 1)] + [box_col((0, 0, 3.05), (2.0, 0.36, 0.32)), box_col((0, 0, 4.1), (1.3, 0.3, 0.75))]),
    'plinth': Model({'brick': bricks(PLINTH, 0, 0.026, 8, courses=FLOOR_C, relief=floor_relief, density=0.9, mossy=0.45)},
                    colliders=[box_col((0, 0, 0.27), (4.3, 4.3, 0.725))]),
    'stair': Model({'steps': EnvPiece(sdf=lambda: weathered(STEPS.sdf(wear=0), 0.014, 5.0, 14), low=lambda: STEPS.low_blocks(seed=14), crisp=False, lo_step=0.016, cage=0.045, ray=0.4, paint=stone('sandstone', STEPS, mossy=0.4, seed=14)),
                    'rail': dressed(Form(banisters()), 900, 0.014, 15)},
                   colliders=[box_col((0, 0.17 * i, 0.10 * (i + 1) - 0.06), (1.32, 0.85 - 0.17 * i, 0.10 * (i + 1) + 0.03)) for i in range(5)] + [box_col((s * 1.47, 0.0, 0.42), (0.17, 1.05, 0.62)) for s in (-1, 1)]),
    'wall': Model({'brick': bricks(WALL, 0, 0.02, 9, relief=niches, density=0.9)}, foliage=ivy(lambda x: 2.12, 5, 9), colliders=[box_col((0, 0, 1.0), (1.6, 0.36, 1.25))]),
    'wall_broken': Model({'brick': bricks(WALL_B, 1100, 0.02, 10, wb_gone, relief=niches, density=0.9, mossy=0.5)}, foliage=ivy(lambda x: 1.45 - 0.62 * x, 3, 10, 2.2),
                         colliders=[box_col((-1.1, 0, 0.9), (0.52, 0.36, 1.1)), box_col((-0.05, 0, 0.55), (0.53, 0.36, 0.8)), box_col((1.05, 0, 0.18), (0.57, 0.36, 0.42))]),
    'rubble': Model({'brick': heaped(heap(17, 1.25, 0.55, 11), 11)}, colliders=[hull_col()]),
    'chunk': Model({'brick': heaped(Members(12).block((0, 0, 0.42), (0.86, 0.50, 0.40), R=rot((1, 0.4, 0), 19), r=0.03).block((0.55, 0.35, 0.72), (0.42, 0.36, 0.30), R=rot((1, 0.4, 0), 19), r=0.03).block((-1.15, -0.35, 0.14), (0.30, 0.20, 0.15), R=rot((0.3, 1, 0.5), 24), r=0.03), 12)}, colliders=[hull_col(lo=(-0.95, -9, -9))]),
    'altar': Model({'stone': dressed(altar(), 0, 0.011, 13, relief=dance, extra=lambda pt: pt.blend(((dance(pt.v) > -0.015) & (pt.v[:, 2] > 0.26) & (pt.v[:, 2] < 0.77)) * 0.5, 'soot'), density=1.5)}, colliders=[box_col((0, 0, 0.4), (0.72, 0.72, 0.62))]),
    'finial': Model({'stone': dressed(Form(finial()), 460, 0.014, 16, mossy=0.45)}, colliders=[hull_col()]),
})
