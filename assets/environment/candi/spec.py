"""The drowned temple of the third island, after the stepped candis of early Java: square terraces with pictures round their sides, bell-shaped stupas
(whole, broken, pierced like baskets), naga stairs, a gate under a guardian face. The sea has it to the knees: weed, barnacles, coral."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit.env import *

PAL = {**ENV_PALETTE,
       'andesite': (0.47, 0.50, 0.505), 'andesite_lt': (0.68, 0.70, 0.68), 'andesite_dk': (0.27, 0.31, 0.33),
       'lichen': (0.80, 0.80, 0.72), 'moss': (0.22, 0.38, 0.32), 'moss_lt': (0.36, 0.54, 0.42), 'soot': (0.13, 0.17, 0.19), 'pearl': (0.87, 0.85, 0.79), 'weed': (0.17, 0.34, 0.28),
       'coral': (0.86, 0.42, 0.38), 'coral_lt': (0.97, 0.66, 0.56), 'coral_dk': (0.60, 0.23, 0.27), 'shell': (0.90, 0.80, 0.66), 'plum': (0.52, 0.32, 0.47)}
use_palette(PAL)


class Ashlar(Courses):
    """Squared stones laid dry, larger than bricks and hardly sunk at the joints."""
    def __init__(self, h=0.26, length=0.55, amp=0.011, seed=0):
        super().__init__(h, length, 0.014, amp, seed)

    def relief(self, p):
        return np.minimum(super().relief(p), self.amp * 1.25)


def wet(form, budget=0, step=0.018, seed=0, top=0.7, cover=0.55, relief=None, extra=None, courses=None, gone=None, spots=(), density=1.0, mossy=0.38, rough=0.10, cage=0.07, ray=0.4, amp=0.010, streaks=0.4, bounds=None):
    """Stone that stands in the sea: top is the height the tide reaches on it."""
    C, crust = courses and courses.on(form.sdf), barnacles(top, cover, 0.12, 0.034, seed)

    def sdf():
        f = displace(form.sdf, C.relief) if C else form.sdf
        f = displace(f, relief) if relief else f
        f = weathered(f, amp, 4.0, seed)
        f = broken(f, gone, C, seed=seed, rough=rough, mix=0.5, k=1) if gone else f
        f = bites(f, spots, seed=seed) if spots else f
        return displace(f, crust)

    def more(pt):
        if C:
            pt.blend(np.clip(C.relief(pt.v) / C.amp, 0, 1) * 0.35, 'soot')
        if extra:
            extra(pt)
        tide(top, cover, 0.12, seed)(pt)
    kw = dict(budget=budget) if budget else dict(low=lambda: form.low, crisp=False)
    return EnvPiece(sdf=sdf, lo_step=step, paint=stone('andesite', C, mossy=mossy, lichen=0.20, streaks=streaks, seed=seed, extra=more), cage=cage, ray=ray, density=density, bounds=bounds, **kw)


def reef(fn, budget, base='coral', seed=0, step=0.013):
    def after(pt):
        pt.blend(np.clip(vertex_up(pt), 0, 1) * 0.5, base + '_lt' if base == 'coral' else 'pearl')
        pt.blend(np.clip(0.18 - pt.z, 0, 0.25) * 2.2, 'weed')
    return EnvPiece(sdf=fn, budget=budget, lo_step=step, paint=plain(base, 'coral_dk', 0.8, seed, 5.0, after=after), density=1.1)


def vertex_up(pt):
    from charkit.paint import vertex_normals
    return vertex_normals(pt.v, pt.faces)[:, 2]


ring4 = lambda g: (lambda p: g(np.stack([np.where(np.abs(p[:, 0]) > np.abs(p[:, 1]), p[:, 1] * np.sign(-p[:, 0]), p[:, 0] * np.sign(-p[:, 1])), -np.maximum(np.abs(p[:, 0]), np.abs(p[:, 1])), p[:, 2]], 1)))

# ------------------------------------------------------------------ terraces
A_HALF, B_HALF, TOP = 5.8, 3.5, 1.0


def terrace(w, bay):
    P = plan(w - 0.18, redents=2, notch=0.30 if w > 5 else 0.20, bay=bay, out=0.18)
    return stack(P, [(0.20, -0.5), (0.20, 0.08), (0.08, 0.16), (0.08, 0.22), (0, 0.26), (0, 0.74), (0.08, 0.78), (0.08, 0.84), (0.20, 0.90), (0.20, TOP)])


def terrace_model(w, bay, seed, density, top):
    F = terrace(w, bay)
    n = 11 if w > 5 else 7
    band = ring4(relief_figures(w - 0.9, 0.28, 0.73, -(w - 0.35), n * 2, 0.045, seed))
    rel = lambda p: band(p) * (p[:, 2] < 0.75)
    ex = lambda pt: pt.blend(((band(pt.v) > -0.015) & (pt.z > 0.27) & (pt.z < 0.74)) * 0.42, 'soot')
    return wet(F, 0, 0.026, seed, top, 0.50, rel, ex, Ashlar(0.25, 0.62, seed=seed), density=density)


# ------------------------------------------------------------------ bells
GREAT, G_B, G_T = bell(2.55, 3.7, 1.55)
def great_gone(p):
    """A piece as big as a boat has come out of its shoulder: the bell is hollow, and dark."""
    q = p - np.array([1.35, -1.75, 4.25])
    return 1.25 + 0.28 * np.sin(np.arctan2(q[:, 2], q[:, 0]) * 3 + 1) - np.sqrt(q[:, 0] ** 2 + (q[:, 1] * 0.7) ** 2 + (q[:, 2] * 1.05) ** 2)
def great():
    hollow = turned([(2.0, G_B + 0.1), (2.1, G_B + 1.4), (1.9, G_B + 2.4), (1.4, G_B + 3.1), (0.5, G_B + 3.45), (0, G_B + 3.5)])
    return SUB(GREAT.sdf, hollow, k=0.02)
def garland(p):
    """A carved garland hangs in loops round the bell, under a beaded band."""
    a, r = np.arctan2(p[:, 1], p[:, 0]) / TAU * 12, np.hypot(p[:, 0], p[:, 1])
    z = p[:, 2] - (G_B + 2.15)
    loop = np.abs(z + 0.42 * np.sin(np.pi * (a - np.floor(a))) - 0.0)
    band = np.abs(p[:, 2] - (G_B + 2.36))
    tassel = np.maximum(np.abs(a - np.round(a)) * 1.1 - 0.07, np.abs(z + 0.25) - 0.30)
    return -0.06 * np.clip(1 - loop / 0.10, 0, 1) * (z < 0.1) * (z > -0.6) - 0.05 * (band < 0.09) * (0.6 + 0.4 * np.cos(a * TAU * 3)) - 0.05 * (tassel < 0)
def great_growth():
    C = Cards(5)
    for a, z, L in ((0.4, 5.0, 2.4), (2.0, 5.3, 2.8), (2.9, 4.8, 2.0), (3.9, 5.2, 2.6), (5.6, 5.4, 1.4)):
        r = 1.75
        o = np.array([np.cos(a), np.sin(a), 0]); p = o * r + (0, 0, z)
        C.drape([tuple(p + (0, 0, 0.25)), tuple(p + o * 0.55 - (0, 0, L * 0.3)), tuple(p + o * 0.80 - (0, 0, L * 0.65)), tuple(p + o * 0.86 - (0, 0, L))], 0.6, 'vine', side=tuple(o), sway=0.02)
    for a, z in ((1.2, 5.75), (4.4, 5.7), (3.0, 1.3), (5.0, 1.3)):
        C.rosette((np.cos(a) * (0.9 if z > 3 else 3.0), np.sin(a) * (0.9 if z > 3 else 3.0), z), 6, 0.5, 0.18, 'fern', rise=(10, 65), segs=2)
    return C


SMALL, S_B, S_T = bell(0.72, 1.12, 1.15)
PIERCED, P_B, P_T = bell(0.95, 1.45, 0.9)
HALF, H_B, H_T = bell(0.90, 1.35, 0.9)


def basket(form, r, b, t, n, seed):
    """A bell pierced with diamonds; somebody sits inside."""
    holes, wall = lattice(n, b + 0.18, t - 0.32, 3, 0.70), 0.15
    inner = turned([(r - wall, b), (r * 0.90 - wall, b + (t - b) * 0.62), (r * 0.62 - wall, b + (t - b) * 0.84), (0, b + (t - b) * 0.9)])
    f = SUB(form.sdf, inner)
    g = lambda p: np.maximum(f(p), np.where(np.hypot(p[:, 0], p[:, 1]) > 0.35 * r, holes(p) * 0.45, -1))
    k = r / 0.95
    seated = [ellipsoid((0, 0, b + 0.10 * k), (0.46 * k, 0.40 * k, 0.14 * k)), ellipsoid((0, 0.05, b + 0.42 * k), (0.21 * k, 0.16 * k, 0.34 * k)), sphere((0, 0, b + 0.88 * k), 0.135 * k), sphere((0, 0.02, b + 1.02 * k), 0.06 * k),
              *[tube([(s * 0.20 * k, 0.03, b + 0.64 * k, 0.07 * k), (s * 0.30 * k, -0.04, b + 0.40 * k, 0.06 * k), (s * 0.10 * k, -0.25 * k, b + 0.24 * k, 0.05 * k)]) for s in (-1, 1)]]
    return g, U(*seated, k=0.05)


# ------------------------------------------------------------------ gate
G_IN, G_H = 1.30, 2.75


def gate():
    pier = stack(plan(0.52, 0.62, redents=1, notch=0.10), [(0.16, -0.4), (0.16, 0.16), (0.06, 0.24), (0, 0.32), (0, G_H - 0.42), (0.07, G_H - 0.34), (0.07, G_H - 0.22), (0.16, G_H - 0.14), (0.16, G_H)])
    F = pier.at((G_IN + 0.52, 0, 0)) + pier.at((-G_IN - 0.52, 0, 0))
    F = F + slab_box((0, 0, G_H + 0.20), (G_IN + 1.12, 0.62, 0.22)) + stack(plan(G_IN + 0.95, 0.55, redents=1, notch=0.14), [(0, G_H + 0.38), (0.22, G_H + 0.50), (0.22, G_H + 0.64), (0, G_H + 0.70), (-0.12, G_H + 1.25), (0.02, G_H + 1.33), (0.02, G_H + 1.45), (-0.25, G_H + 1.5)])
    for s in (-1, 1):
        t, _, _ = bell(0.30, 0.42, 1.0)
        F = F + t.at((s * (G_IN + 0.62), 0, G_H + 1.45))
    F = F + slab_box((0, 0.1, G_H + 1.85), (0.80, 0.34, 0.45))
    t, _, _ = bell(0.42, 0.62, 1.1)
    return F + t.at((0, 0.1, G_H + 2.25))


GATE = gate()
def gate_sculpt():
    """The guardian face sits over the opening, front and back; water beasts (makaras) coil at the feet of the piers."""
    k = kala((0, -0.62, G_H - 0.02), 1.22)
    parts = [k]
    for s in (-1, 1):
        x = s * (G_IN + 0.50)
        parts.append(tube([(x, -0.58, 2.05, 0.05), (x, -0.70, 1.55, 0.09), (x + s * 0.10, -0.74, 1.05, 0.13), (x, -0.80, 0.55, 0.20), (x - s * 0.06, -0.98, 0.30, 0.22), (x - s * 0.02, -1.20, 0.42, 0.13), (x, -1.26, 0.72, 0.09), (x, -1.14, 0.92, 0.05)], 6))
        parts += [ellipsoid((x - s * 0.02, -1.16, 0.17), (0.12, 0.22, 0.06)), sphere((x - s * 0.17, -0.98, 0.46), 0.06), sphere((x + s * 0.17, -0.98, 0.46), 0.06)]
    return U(*parts, k=0.03)
vines = lambda p: scroll_relief(-0.22, 0.22, 0.03, 0.40)(np.stack([p[:, 2], p[:, 1], np.abs(p[:, 0]) - G_IN - 0.52], 1)) * (np.abs(p[:, 1]) > 0.55) * (p[:, 2] > 0.45) * (p[:, 2] < G_H - 0.5)
GATE_ALL = Form(U(displace(GATE.sdf, Ashlar(0.24, 0.5, seed=5).relief), gate_sculpt(), k=0.02))
STEPS = stairs(2.6, 5, 0.20, 0.34, seed=24)


def nagas():
    out = []
    for s in (-1, 1):
        x = s * 1.50
        out += [naga([(x, 0.98, 1.12), (x, 0.40, 0.98), (x, -0.25, 0.58), (x, -0.80, 0.34), (x, -1.18, 0.42), (x, -1.32, 0.80), (x, -1.26, 1.18)], 0.17, 0.42), box((x, 0.05, 0.12), (0.17, 0.96, 0.42), 0.03)]
    return U(*out, k=0.03)


# ------------------------------------------------------------------ pictures and walls
def panel(L, H, T=0.24):
    return stack(plan(L / 2, T, redents=0), [(0.10, -0.4), (0.10, 0.14), (0.02, 0.20), (0, 0.24), (0, H - 0.20), (0.07, H - 0.14), (0.07, H - 0.03), (0.0, H)])


SHIP, DANCE = relief_ship(1.42, 0.30, 1.86, -0.10, 0.075), relief_figures(1.25, 0.30, 1.55, -0.10, 5, 0.085, 4)
crack = lambda x0, s: (lambda p: 0.035 - np.abs(p[:, 0] - x0 - 0.12 * np.sin(p[:, 2] * 5) - s * p[:, 2]))


def kwall(seed=7):
    """The walls of the stone houses: thick blocks on a moulded foot. A maul opens them."""
    M = course_wall(4.35, 2.85, 0.72, course=0.44, block=0.92, seed=seed, z0=-0.2)
    for i in range(4):
        M.block((-1.64 + i * 1.095, 0, 3.0), (0.54, 0.44, 0.17), r=0.03)
    return M


KW = kwall()
def blocks(M, seed, step=0.02, top=0.7, relief=None):
    crust = barnacles(top, 0.5, 0.12, 0.03, seed)
    def sdf():
        f = weathered(M.sdf(wear=0), 0.014, 5.0, seed)
        return displace(displace(f, relief) if relief else f, crust)
    return EnvPiece(sdf=sdf, low=lambda: M.low_blocks(seed=seed), crisp=False, lo_step=step, cage=0.06, ray=0.4, density=0.9, paint=stone('andesite', M, mossy=0.45, lichen=0.2, seed=seed, extra=tide(top, 0.5, 0.12, seed)))


def tumbled():
    M, rng = Members(31), np.random.default_rng(31)
    for i in range(12):
        a, d = i * 2.4, 1.05 * np.sqrt((i + 0.4) / 12)
        h = np.array([rng.uniform(0.20, 0.38), rng.uniform(0.16, 0.26), rng.uniform(0.11, 0.17)])
        M.block((np.cos(a) * d, np.sin(a) * d, 0.10 + 0.40 * max(0, 1 - d)), h, R=rot((rng.normal(), rng.normal(), 0.2), rng.uniform(5, 36)) @ rot((0, 0, 1), rng.uniform(0, 180)), r=0.03)
    return M


def guardian():
    """A temple guard kneeling on one knee with a club, sunk to the waist and leaning."""
    e, t = ellipsoid, tube
    body = U(e((0, 0.05, 0.72), (0.40, 0.33, 0.42)), e((0, 0.02, 1.16), (0.46, 0.30, 0.34)), t([(0.18, 0, 0.35, 0.24), (0.42, -0.42, 0.52, 0.20), (0.44, -0.50, 0.02, 0.15)]), t([(-0.18, 0, 0.35, 0.24), (-0.50, -0.30, 0.10, 0.20), (-0.30, 0.35, 0.02, 0.16)]), k=0.10)
    arms = [t([(0.44, 0, 1.28, 0.15), (0.66, -0.16, 0.95, 0.13), (0.50, -0.46, 0.74, 0.11)]), t([(-0.44, 0, 1.28, 0.15), (-0.70, -0.20, 1.02, 0.13), (-0.56, -0.50, 1.12, 0.12)])]
    club = turned([(0.05, 0.1), (0.07, 0.9), (0.13, 1.2), (0.17, 1.55), (0.12, 1.72), (0, 1.76)], 8, c=(-0.56, -0.56, 0.0))
    head = U(sphere((0, -0.05, 1.68), 0.235), e((0, -0.17, 1.60), (0.18, 0.14, 0.13)), k=0.06)
    face_ = [sphere((s * 0.085, -0.25, 1.72), 0.052) for s in (-1, 1)] + [e((0, -0.30, 1.63), (0.05, 0.06, 0.05)), t([(-0.12, -0.27, 1.53, 0.022), (0, -0.33, 1.55, 0.026), (0.12, -0.27, 1.53, 0.022)])] + [t([(s * 0.03, -0.27, 1.80, 0.028), (s * 0.12, -0.24, 1.83, 0.030), (s * 0.20, -0.12, 1.78, 0.015)]) for s in (-1, 1)] + [sphere((s * 0.25, -0.02, 1.58), 0.065) for s in (-1, 1)]
    hair = displace(U(e((0, 0.06, 1.78), (0.32, 0.27, 0.20)), turned([(0.13, 1.90), (0.16, 1.96), (0.10, 2.06), (0, 2.12)])), lambda p: 0.025 * np.sin(p[:, 0] * 34) * np.sin(p[:, 2] * 34 + p[:, 1] * 20))
    jewel = [torus((0, -0.01, 1.41), 0.24, 0.045, rot((1, 0, 0), 12)), torus((0, 0.03, 0.86), 0.40, 0.045), torus((0.66, -0.16, 0.98), 0.15, 0.03, rot((0, 1, 0), 40)), torus((-0.69, -0.18, 1.04), 0.15, 0.03, rot((0, 1, 0), -40))]
    base = box((0, 0, -0.14), (0.86, 0.80, 0.22), 0.04)
    return U(U(body, *arms, k=0.06), head, hair, *face_, club, *jewel, base, k=0.02)


def post():
    """A street post that stands in the water: square foot, eight-sided shaft, lotus bud."""
    r = [(0.34, -0.4), (0.34, 0.30), (0.26, 0.38), (0.21, 0.46), (0.20, 1.50), (0.27, 1.56), (0.27, 1.66), (0.18, 1.74), (0.30, 1.92), (0.29, 2.12), (0.16, 2.36), (0.0, 2.50)]
    return Form(displace(turned(r, 8), petals(8, 1.76, 2.36, 0.03)), lathe(r, 8))


no = dict(climb=False)
KIT = Kit('candi', palette=PAL, texture_res=4096, style={
    'tone': dict(steps=3, strength=0.13, warm=0.03, light=(0, 0, 1), top=0.07),
    'pixel': dict(res=2048, colors=72, contrast=1.08, saturation=1.10), 'outline': dict(width=0.014, color=(0.04, 0.05, 0.055))}, models={
    'terrace_low': Model({'stone': terrace_model(A_HALF, 2.2, 1, 0.72, 0.62)}, colliders=[box_col((0, 0, 0.24), (A_HALF, A_HALF, 0.755))]),
    'terrace_high': Model({'stone': terrace_model(B_HALF, 0, 2, 0.95, 0.12)}, colliders=[box_col((0, 0, 0.24), (B_HALF, B_HALF, 0.755))]),
    'stupa_great': Model({'stone': wet(Form(great()), 5200, 0.032, 3, 1.15, 0.6, garland, None, Ashlar(0.34, 0.8, seed=3), great_gone, density=0.85, rough=0.16, cage=0.10),
                          'coral': reef(lambda: U(coral_tree((2.55, -2.5, 0.55), 0.8, 7, 0.07, 1), coral_head((-2.9, -1.9, 0.55), 0.55, 2), coral_head((-2.35, -2.45, 0.45), 0.36, 3), coral_shelf((3.35, 0.6, 0.75), 0.62, 3, 4), coral_tree((-3.2, 1.3, 0.5), 0.7, 6, 0.065, 5)), 1100, 'coral', 1, 0.018)}, foliage=great_growth,
                         colliders=[cyl_col((0, 0, 0.6), 3.45, 1.0, **no), cyl_col((0, 0, 3.0), 2.6, 1.6, **no), cyl_col((0, 0, 5.4), 1.4, 1.2, **no)]),
    'stupa': Model({'stone': wet(SMALL, 0, 0.014, 4, 0.5, 0.45, density=1.1)}, colliders=[cyl_col((0, 0, 0.1), 0.98, 0.42), cyl_col((0, 0, 1.0), 0.72, 0.62, **no)]),
    'stupa_pierced': Model({'stone': wet(Form(U(*basket(PIERCED, 0.95, P_B, P_T, 10, 5))), 2400, 0.014, 5, 0.45, 0.4, extra=lambda pt: pt.blend((np.hypot(pt.x, pt.y) < 0.76) * (pt.z > P_B) * (pt.z < P_T - 0.2) * 0.45, 'soot'), density=1.1)},
                           colliders=[cyl_col((0, 0, 0.1), 1.30, 0.45), cyl_col((0, 0, 1.2), 0.98, 0.8, **no)]),
    'stupa_broken': Model({'stone': wet(Form(basket(HALF, 0.90, H_B, H_T, 10, 6)[0]), 1500, 0.014, 6, 0.6, 0.6, gone=lambda p: p[:, 2] - 1.32 + 0.70 * p[:, 0] + 0.40 * p[:, 1], density=1.1), 'figure': wet(Form(basket(HALF, 0.90, H_B, H_T, 10, 6)[1]), 420, 0.012, 16, 0.5, 0.4, density=1.2),
                           'coral': reef(lambda: U(coral_tree((0.95, -0.55, 0.42), 0.42, 6, 0.045, 7), coral_head((-0.85, -0.85, 0.30), 0.24, 8)), 420, 'coral', 2)},
                          colliders=[cyl_col((0, 0, 0.1), 1.25, 0.45), cyl_col((0, 0, 1.0), 0.9, 0.6, **no)]),
    'gate': Model({'stone': wet(GATE_ALL, 4600, 0.022, 7, 0.0, 0.0, vines, None, density=1.0, mossy=0.45)},
                  colliders=[box_col((s * (G_IN + 0.52), 0, 1.3), (0.52, 0.66, 1.65), **no) for s in (-1, 1)] + [box_col((0, 0, G_H + 0.75), (2.3, 0.6, 0.72), **no), box_col((0, 0.1, G_H + 1.9), (0.8, 0.4, 0.6), **no)]),
    'stair': Model({'steps': blocks(STEPS, 8, 0.016, 0.45), 'naga': wet(Form(nagas()), 2300, 0.014, 9, 0.35, 0.4, density=1.1)},
                   colliders=[box_col((0, 0.17 * i, 0.10 * (i + 1) - 0.06), (1.32, 0.85 - 0.17 * i, 0.10 * (i + 1) + 0.03)) for i in range(5)] + [box_col((s * 1.5, -0.1, 0.42), (0.18, 1.25, 0.62)) for s in (-1, 1)]),
    'panel_ship': Model({'stone': wet(panel(3.1, 2.1), 1500, 0.013, 10, 0.55, 0.5, SHIP, sunk(SHIP, -0.12, 0.5), None, crack(0.62, 0.05), density=1.3, rough=0.02, amp=0.006)}, colliders=[box_col((0, 0, 0.9), (1.55, 0.28, 1.2))]),
    'panel_dance': Model({'stone': wet(panel(2.8, 1.8), 1300, 0.013, 11, 0.45, 0.5, DANCE, sunk(DANCE, -0.12, 0.5), None, lambda p: p[:, 2] - 1.62 - 0.55 * p[:, 0] + 0.1 * np.sin(p[:, 0] * 7), density=1.3, rough=0.06, amp=0.006)}, colliders=[box_col((0, 0, 0.75), (1.4, 0.28, 1.0))]),
    'wall': Model({'stone': blocks(KW, 12, 0.024, 0.55)}, colliders=[box_col((0, 0, 1.45), (2.18, 0.40, 1.70))]),
    'guardian': Model({'stone': wet(Form(guardian()), 1700, 0.013, 13, 0.75, 0.55, density=1.3)}, colliders=[cyl_col((0, 0, 0.8), 0.62, 1.1, **no)]),
    'post': Model({'stone': wet(post(), 0, 0.012, 14, 0.7, 0.6, density=1.1)}, colliders=[cyl_col((0, 0, 1.0), 0.30, 1.4)]),
    'rubble': Model({'stone': blocks(tumbled(), 15, 0.016, 0.5)}, colliders=[hull_col()]),
    'coral_a': Model({'coral': reef(lambda: U(coral_tree((0, 0, 0), 0.75, 8, 0.06, 11), coral_tree((0.5, 0.35, 0), 0.5, 5, 0.05, 12)), 620, 'coral', 3), 'head': reef(lambda: U(coral_head((-0.55, 0.15, 0.12), 0.34, 13), coral_head((-0.2, -0.55, 0.06), 0.24, 14)), 200, 'plum', 4)}),
    'coral_b': Model({'coral': reef(lambda: U(coral_shelf((0, 0, 0.35), 0.62, 3, 15), coral_shelf((0.65, -0.3, 0.2), 0.36, 2, 16)), 460, 'shell', 5), 'tree': reef(lambda: coral_tree((-0.55, -0.35, 0), 0.55, 6, 0.05, 17), 380, 'coral', 6)}),
})
