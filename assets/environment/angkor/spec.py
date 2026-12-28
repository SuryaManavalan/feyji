"""The king's great temple, after Angkor: lotus-bud towers, vaulted galleries, cross-shaped gates under flame gables, a causeway between nagas.
Weathered sandstone with a dark rain crust, and what is left of red lacquer and gold leaf. Builders: tools/charkit/env/khmer.py.
Fronts face -Y (in the game +z). Heights the level counts on: TERRACE, PLINTH, STAIR below."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit.env import *
PALETTE = {**ENV_PALETTE, **KHMER}
use_palette(PALETTE)

TERRACE, PLINTH = 3.6, 1.0
BAY, WALL, LOW = 2.75, 2.89, 2.4                                  # lengths of a gallery bay, a terrace wall, a low plinth
N = dict(climb=False)


def dressed(P, step=0.024, laid=None, reliefs=(), seed=0, wear_=0.012, bite=(), low=None, cage=0.075, ray=0.32, **kw):
    """A building of Parts: carved, jointed, weathered; its low mesh comes from the parts themselves."""
    laid = laid or ashlar(seed=seed)
    return EnvPiece(sdf=lambda: P.sdf(laid, *reliefs, wear=wear_, seed=seed, bite=bite), low=low or P.low, lo_step=step, cage=cage, ray=ray, bounds=BOX, paint=temple_stone(P, laid, seed=seed, carved=reliefs, **kw))


def sculpt(f, budget, step=0.02, seed=0, amp=0.010, laid=None, **kw):
    return EnvPiece(sdf=lambda: weathered(displace(f(), laid) if laid else f(), amp, 6.0, seed), budget=budget, lo_step=step, bounds=BOX, paint=temple_stone(None, laid, seed=seed, **kw))


BOX = ((-7, -7, -5), (7, 7, 19))


class Both:
    """Two Parts as one building (a folded tower on an unfolded base)."""
    def __init__(self, *P): self.P = P
    def raw(self, p, only=None): return np.min([q.raw(p, only) for q in self.P], 0)
    def sdf(self, *r, **k): return Parts.sdf(self, *r, **k)
    def sunk(self, p): return np.max([q.sunk(p) for q in self.P], 0)
    def low(self): return exposed(*merge(*[q.low(True) for q in self.P]), self.raw)


# ------------------------------------------------------------------ towers
great, small, broke = bud_tower(Parts(True), 2.55, 16.0, 4.7, 6, shape=(1.0, 1.0, 0.95, 0.85, 0.71, 0.54, 0.36)), bud_tower(Parts(True), 1.75, 10.2, 3.2, 5), bud_tower(Parts(True), 1.75, 5.9, 3.2, 2, shape=(1.0, 0.98, 0.90), crown=0.03)
_top, _r = Parts(), np.random.default_rng(31)
for _i in range(17):                                                  # what still stands of the next storey: a ring of stones, highest at the back
    _a = _i * 2 * np.pi / 17; _h = 0.30 + 0.75 * max(0, np.sin(_a + 0.6)) + _r.uniform(0, 0.35)
    _top.block((np.cos(_a) * 1.12, np.sin(_a) * 1.12, 5.75 + _h / 2), (_r.uniform(0.24, 0.36), _r.uniform(0.24, 0.36), _h / 2 + 0.1))
broke = Both(broke, _top)


def tower_cols(w, h, body):
    return [box_col((0, 0, body / 2), (w * 1.08, w * 0.62, body / 2 + 0.1), **N), box_col((0, 0, body / 2), (w * 0.62, w * 1.08, body / 2 + 0.1), **N), box_col((0, 0, body / 2), (w * 0.86, w * 0.86, body / 2 + 0.1), **N),
            box_col((0, 0, body + (h - body) * 0.32), (w * 0.86, w * 0.86, (h - body) * 0.34), **N), box_col((0, 0, body + (h - body) * 0.80), (w * 0.42, w * 0.42, (h - body) * 0.18), **N)]


# ------------------------------------------------------------------ galleries
pillared, windowed, ruined = gallery(BAY), gallery(BAY, True), gallery(BAY, True, fallen=2)
for c, h in (((0.55, 0.55, 0.42), (0.42, 0.26, 0.20)), ((-0.25, 0.70, 0.36), (0.30, 0.20, 0.15)), ((0.45, 0.62, 0.74), (0.26, 0.20, 0.13))):
    ruined.block(c, h)
ROOF = [box_col((0, 0, 3.25), (BAY / 2, 1.52, 0.42), **N), box_col((0, 0, 4.0), (BAY / 2, 0.75, 0.38), **N)]
FLOOR, BACK = box_col((0, 0, 0.0), (BAY / 2, 1.50, 0.24)), box_col((0, 1.16, 1.55), (BAY / 2, 0.24, 1.40), **N)
POSTS = [box_col((x, -1.18, 1.5), (0.22, 0.22, 1.30), **N) for x in (-BAY / 4, BAY / 4)]
niches = [dancer_relief(x, 0.72, 1.12, 1.30, face=1, side=s) for x, s in ((-0.66, 1), (0.66, -1))]
inner = [dancer_relief(0.0, 0.72, 1.2, 0.96, face=-1, side=1)]


def corner():
    P = Parts()
    for s in (-1, 1):
        P.extrude(VAULT, s * 1.6 if s > 0 else -2.3, 2.3 if s > 0 else -1.6).extrude(VAULT, 1.6 if s > 0 else -2.3, 2.3 if s > 0 else -1.6, axis=1)
        P.block((s * 1.95, 0, 1.40), (0.35, 1.30, 1.56)).block((0, s * 1.95, 1.40), (1.30, 0.35, 1.56))
        for ax in (0, 1):
            at = lambda out, side, z: (s * out, side, z) if ax == 0 else (side, s * out, z)
            half = lambda o, w, h: (o, w, h) if ax == 0 else (w, o, h)
            P.block(at(2.32, 0, 1.40), half(0.06, 0.42, 1.10), relief=lambda p, u=1 - ax: 0.05 * ((np.abs(p[:, u]) < 0.36) & (np.abs(p[:, u]) > 0.05) & (np.abs(np.sin(p[:, 2] * 6.5)) > 0.25)))
            for t in (-0.62, 0.62, -1.18, 1.18):
                P.block(at(2.33, t, 1.38), half(0.11 if abs(t) < 1 else 0.07, 0.12, 1.22), relief=band('scroll', 0.4, 2.4, .04, .22))
            P.block(at(2.36, 0, 2.70), half(0.13, 1.0, 0.13), relief=band('scroll', 2.58, 2.83, .045, .4), mark='gilt')
            P.pediment(at(2.36, 0, 2.86), 2.5, 1.75, 0.20, axis=ax, face=s, mark='gilt')
    P.loft([(2.42, -0.16), (2.42, 0.18), (2.28, 0.24)], SQUARE)
    return Both(P, bud_tower(Parts(True), 1.80, 7.4, 3.6, 3, shape=(0.98, 0.92, 0.72, 0.46), crown=0.24, porch=False))


# ------------------------------------------------------------------ gates
def gate(whole=True):
    """A way through along Y (2.3 m wide, 3.3 m high) under a small tower, with a porch and two gables on each side. 6.5 m wide."""
    P = Parts()
    P.block((0, 0, 0.0), (3.25, 1.75, 0.10)).block((0, 0, -0.04), (1.95, 3.0, 0.10))
    for s in (-1, 1):
        P.block((s * 1.95, 0, 1.85), (0.80, 1.50, 1.95)).block((s * 3.0, 0, 1.50), (0.27, 1.22, 1.40))
        P.extrude(VAULT, *sorted((s * 2.6, s * 3.27)))
        P.block((s * 1.95, 0, 0.36), (0.88, 1.60, 0.20)).block((s * 1.95, 0, 3.55), (0.90, 1.62, 0.12))
    P.block((0, 0, 3.72), (2.75, 1.50, 0.30))
    for s in (-1, 1):
        if not whole and s < 0:
            square_pillar(P, -1.45, -2.55, 0.06, 3.0, 0.20); square_pillar(P, 1.45, -2.55, 0.06, 1.3, 0.20); continue
        for x in (-1.45, 1.45):
            square_pillar(P, x, s * 2.55, 0.06, 3.0, 0.20); P.block((x, s * 2.10, 3.13), (0.23, 0.62, 0.15))
        P.block((0, s * 2.62, 3.15), (1.80, 0.20, 0.20), relief=band('scroll', 2.97, 3.33, .05, .5), mark='gilt')
        P.extrude([(-1.78, 3.30), (-1.62, 3.68), (-1.05, 4.25), (-0.45, 4.62), (0, 4.75), (0.45, 4.62), (1.05, 4.25), (1.62, 3.68), (1.78, 3.30)], *sorted((s * 1.3, s * 2.55)), axis=1, relief=tiles(0.24, 3.35, 0.04, axis=1))
        P.pediment((0, s * 2.66, 3.34), 2.95, 2.05, 0.26, axis=1, face=s, mark='gilt')
        P.pediment((0, s * 1.62, 4.0), 4.3, 2.75, 0.26, axis=1, face=s)
    for s in (-1, 1):
        P.block((0, s * 1.56, 3.42), (1.45, 0.14, 0.24), relief=band('scroll', 3.2, 3.64, .05, .45), mark='gilt')
    T = bud_tower(Parts(True), 2.05, 6.4 if whole else 2.9, 1.5, 3 if whole else 1, z0=3.95, shape=(1.0, 0.92, 0.72, 0.44) if whole else (1.0, 0.8), crown=0.24 if whole else 0.05, porch=False)
    return Both(P, T)


guards = [dancer_relief(s * 2.33, 0.62, 1.42, f * 1.52, face=f, side=s * f) for s in (-1, 1) for f in (-1, 1)]
fronts = [band('lotus', 3.45, 3.66, .035, .26)]


def gate_cols(whole=True):
    c = [box_col((s * 2.20, 0, 1.75), (1.05, 1.52, 1.95), **N) for s in (-1, 1)] + [box_col((0, 0, 0.0), (1.95, 3.0, 0.08)), box_col((0, 0, 4.6), (3.25, 1.5, 1.15), **N), box_col((0, 0, 7.0), (1.9, 1.5, 1.4), **N)]
    P = [(x, s) for x in (-1.45, 1.45) for s in (-1, 1)]
    c += [box_col((x, s * 2.55, 1.5 if whole or s > 0 or x < 0 else 0.65), (0.26, 0.26, 1.52 if whole or s > 0 or x < 0 else 0.68), **N) for x, s in P]
    return c + [box_col((0, s * 2.2, 3.9), (1.75, 0.60, 0.90), **N) for s in ((-1, 1) if whole else (1,))]


# ------------------------------------------------------------------ terraces, stairs, causeway
def stepped(rows):
    """(outward, z) rows as a (y, z) polygon whose front looks along -Y."""
    return [(0.45, rows[0][1]), *[(-o, z) for o, z in rows], (0.45, rows[-1][1])]


HIGH = [(0.80, -0.6)] + [(0.46 + o, z) for o, z in plinth_profile(1.75, 0.34)] + [(o, 1.75 + z) for o, z in plinth_profile(TERRACE - 1.75, 0.40)]
LOWP = [(0.30, -0.5)] + plinth_profile(PLINTH, 0.30)
terrace, plinth = Parts().extrude(stepped(HIGH), -WALL / 2, WALL / 2), Parts().extrude(stepped(LOWP), -LOW / 2, LOW / 2)
t_corner, p_corner = Parts().loft([(0.95 + o, z) for o, z in HIGH]), Parts().loft([(0.50 + o, z) for o, z in LOWP])
HIGH_BANDS = [band('lotus', 0.62, 1.12, .045, .34), band('diamonds', 2.42, 2.92, .045, .46), band('scroll', 0.03, 0.20, .025, .30), band('beads', 3.40, 3.57, .025, .16)]
LOW_BANDS = [band('lotus', 0.34, 0.66, .035, .26), band('beads', 0.87, 0.99, .02, .13)]


def flight(width, steps, rise, run, cheeks=0.0):
    """Stairs climbing along +Y from z = 0; cheeks: stepped blocks on both sides, wide enough for a lion."""
    D, y0 = steps * run, -steps * run / 2
    q = [(y0, -0.3)]
    for i in range(steps):
        q += [(y0 + i * run, (i + 1) * rise), (y0 + (i + 1) * run, (i + 1) * rise)]
    P = Parts().extrude(q + [(-y0 + 0.05, steps * rise), (-y0 + 0.05, -0.3)], -width / 2, width / 2, relief=lambda p: 0.025 * np.exp(-(p[:, 0] / 0.55) ** 2) + 0.02 * vnoise(p * 3.1, seed=3))
    if cheeks:
        for s in (-1, 1):
            for k in range(3):
                a, z = y0 + D * k / 3 - 0.12, steps * rise * (k + 1) / 3
                P.block((s * (width / 2 + cheeks / 2), (a - y0) / 2, z / 2 - 0.15), (cheeks / 2 + 0.03 * (2 - k), (-y0 - a) / 2, z / 2 + 0.15))
                P.block((s * (width / 2 + cheeks / 2), (a - y0) / 2 - 0.02, z - 0.08), (cheeks / 2 + 0.06, (-y0 - a) / 2 + 0.05, 0.07))
    return P


S_W, S_N, S_RISE, S_RUN = 2.5, 9, 2.6 / 9, 0.268
steep, wide = flight(S_W, S_N, S_RISE, S_RUN, 0.62), flight(3.0, 5, 0.20, 0.34)
SL = float(np.hypot(S_RUN, S_RISE)); ANG = float(np.degrees(np.arctan2(S_RISE, S_RUN)))
_n = np.array([-np.sin(np.radians(ANG)), np.cos(np.radians(ANG))])                                  # the ramp's normal in (y, z); its top runs along the middle of the treads
_c = np.array([-S_RUN / 4, S_RISE * (S_N / 2 + 0.25)]) - _n * 0.5
steep_cols = [box_col((0, _c[0], _c[1]), (S_W / 2, S_N * SL / 2 + 0.12, 0.5), 0, ANG, **N), box_col((0, S_N * S_RUN / 2 - 0.17, 1.25), (S_W / 2, 0.24, 1.35), **N)]
steep_cols += [box_col((s * (S_W / 2 + 0.31), (S_N * S_RUN * k / 3 - 0.12) / 2, 2.6 * (k + 1) / 6 - 0.1), (0.35, (S_N * S_RUN * (1 - k / 3) + 0.12) / 2, 2.6 * (k + 1) / 6 + 0.1), **N) for s in (-1, 1) for k in range(3)]


def deck():
    """A piece of causeway along Y, 5.2 m wide and 2.6 m long: a paved deck on short columns that stand in the water. Its top is z = 0."""
    P = Parts().extrude([(-2.60, 0.0), (-2.66, -0.10), (-2.66, -0.20), (-2.45, -0.30), (-2.45, -0.42), (-2.62, -0.52), (-2.62, -0.66), (2.62, -0.66), (2.62, -0.52), (2.45, -0.42), (2.45, -0.30), (2.66, -0.20), (2.66, -0.10), (2.60, 0.0)], -1.3, 1.3, axis=1,
                        relief=band('lotus', -0.52, -0.22, .03, .24))
    for x in (-2.1, 0, 2.1):
        for y in (-0.75, 0.75):
            P.turn([(0.36, -4.4), (0.34, -1.3), (0.30, -1.2), (0.40, -1.05), (0.44, -0.8), (0.48, -0.62)], 7, (x, y, 0))
    return P


def _flags(p, seed):
    row = np.floor(p[:, 1] / 0.73 + 7); w = 0.80 + 0.22 * np.sin(row * 2.1 + seed); u = p[:, 0] / w + 0.37 * row
    return row, np.floor(u), np.minimum(np.abs((p[:, 1] / 0.73) % 1 - 0.5 - np.sign((p[:, 1] / 0.73) % 1 - 0.5) * 0.5) * 0.73, np.minimum(u % 1, 1 - u % 1) * w)


def flags(seed):
    """Paving stones of uneven width, some sunk a little."""
    def f(p):
        r, c, d = _flags(p, seed); h = np.sin(r * 12.9 + c * 78.2) * 43758.5; h = h - np.floor(h)
        return 0.030 * np.clip(1.5 - d / 0.016, 0, 1) + 0.022 * h
    return f


def flag_tones(seed):
    def f(pt):
        r, c, d = _flags(pt.v, seed); h = np.sin(r * 41.3 + c * 17.7) * 9631.7; h = (h - np.floor(h)) * 2 - 1
        pt.blend(np.clip(h, 0, 1) * 0.45, 'khmer_lt').blend(np.clip(-h, 0, 1) * 0.45, 'khmer_dk').blend((d < 0.022) * 0.7, 'crust')
    return f


def rail():
    """The naga's body as a balustrade along X, on short pedestals."""
    P, r = Parts(), 0.215; a = np.arange(8) * np.pi / 4 + np.pi / 8
    P.extrude([(np.cos(t) * r * 1.06, 0.66 + np.sin(t) * r) for t in a], -1.3, 1.3, relief=lambda p: 0.016 * np.sin((p[:, 0] + 0.6 * np.arctan2(p[:, 1], p[:, 2] - 0.66) * 0.2) * 38) * np.sin(np.arctan2(p[:, 1], p[:, 2] - 0.66) * 9))
    for x in (-0.87, 0.87):
        P.loft([(0.27, 0.02), (0.27, 0.12), (0.19, 0.18), (0.18, 0.32), (0.25, 0.40), (0.25, 0.50)], SQUARE, (x, 0))
    return P.extrude([(-0.33, -0.12), (-0.33, 0.06), (0.33, 0.06), (0.33, -0.12)], -1.3, 1.3)


# ------------------------------------------------------------------ the court's pillars, carved stones, what has fallen
def court_pillar():
    P = Parts()
    P.loft([(0.62, -0.3), (0.62, 0.22), (0.52, 0.28), (0.52, 0.40), (0.42, 0.48), (0.46, 0.60)], PLAN, relief=band('lotus', .24, .5, .03, .2))
    q = [(0.30, 0.55), (0.28, 1.3), (0.335, 1.36), (0.335, 1.46), (0.27, 1.52), (0.265, 2.4), (0.32, 2.46), (0.32, 2.56), (0.25, 2.62), (0.245, 3.35), (0.30, 3.42), (0.46, 3.66), (0.50, 3.80), (0.36, 3.88)]
    P.turn(q, 8, relief=petals(10, 3.36, 3.80, 0.05)).loft([(0.44, 3.86), (0.52, 3.94), (0.52, 4.06), (0.34, 4.12)], SQUARE)
    return P.turn([(0.26, 4.08), (0.40, 4.24), (0.42, 4.42), (0.30, 4.70), (0.12, 4.94), (0.0, 5.06)], 8, relief=petals(8, 4.1, 4.75, 0.05), mark='gilt')


pillar = court_pillar()


def niche(side):
    """A slab with a dancer in a niche, once part of a wall."""
    P = Parts().extrude([(-0.66, -0.3), (0.66, -0.3), (0.66, 2.02), (0.44, 2.16), (0.40, 2.34), (0.20, 2.44), (0, 2.72), (-0.20, 2.44), (-0.40, 2.34), (-0.44, 2.16), (-0.66, 2.02)], -0.20, 0.20, axis=1)
    return P.block((0, 0, 0.10), (0.78, 0.32, 0.22), relief=band('lotus', .02, .3, .03, .2)).block((-0.56, -0.24, 1.10), (0.09, 0.07, 0.88)).block((0.56, -0.24, 1.10), (0.09, 0.07, 0.88)).block((0, -0.24, 2.04), (0.70, 0.09, 0.10), mark='gilt')


dancer_a, dancer_b = niche(1), niche(-1)


def fallen_crown():
    """The top of a tower, tens of tons, lying where it came down."""
    T = Parts().turn([(1.05, -0.35), (1.10, 0.0), (1.34, 0.42), (1.18, 0.85), (0.80, 1.0), (1.02, 1.32), (0.84, 1.75), (0.45, 1.95), (0.50, 2.2), (0.22, 2.6), (0.0, 2.95)], 12, relief=lambda p: -0.10 * np.abs(np.cos(np.arctan2(p[:, 1], p[:, 0]) * 8)) * (p[:, 2] < 1.8))
    f = bites(T.raw, [((1.2, 0.3, 0.4), 0.55), ((-0.7, 0.9, 1.3), 0.35)], seed=4)
    return moved(f, rot((0, 0, 1), 20) @ rot((0, 1, 0), 74), (-1.15, 0, 0.86))


def giants():
    """Colossal stones where a wall came down."""
    M, rng = Members(12), np.random.default_rng(12)
    for x, y, z, h, a, t in ((-1.2, 0.1, 0.42, (0.85, 0.55, 0.45), 14, 6), (0.7, -0.5, 0.38, (0.75, 0.50, 0.42), -38, -9), (0.9, 0.75, 0.40, (0.65, 0.48, 0.40), 60, 12), (-0.1, 0.35, 1.02, (0.90, 0.46, 0.36), 28, 17), (-0.5, -0.95, 0.26, (0.45, 0.36, 0.30), 5, -14), (1.75, 0.1, 0.22, (0.40, 0.33, 0.28), 80, 8), (-1.95, -0.7, 0.20, (0.36, 0.30, 0.26), -20, 11)):
        M.block((x, y, z), h, R=rot((rng.normal(), rng.normal(), 0.1), t) @ rot((0, 0, 1), a), r=0.05)
    return M


heap = giants()


def fig_crown(at, seed=6, n=34, r=(2.6, 2.2, 1.3)):
    def f():
        C = Cards(seed); x, y, z = at
        C.crown((x, y, z), r, n, 1.35, ['canopy_deep', 'canopy_lit'])
        for i in range(9):
            a = i * 0.7; C.hanging((x + r[0] * 0.75 * np.cos(a), y + r[1] * 0.75 * np.sin(a), z - 0.4), C.rng.uniform(1.0, 2.4), 0.40, C.rng.choice(['vine', 'roots', 'roots']))
        return C
    return f


def wall_growth():
    """What has seeded itself on a wall that lost its roof."""
    C = Cards(12); C.crown((0.1, 1.1, 2.95), (1.1, 0.4, 0.35), 9, 0.8, ['canopy_deep', 'canopy_lit'])
    for x in (-0.8, 0.2, 0.9):
        C.hanging((x, 1.42, 2.85), C.rng.uniform(0.7, 1.5), 0.36, 'vine')
    return C


def roots(f, budget, seed=2):
    return EnvPiece(sdf=lambda: ribbed(f(), 0.012, 11), budget=budget, lo_step=0.026, mat='env_bark', bounds=BOX, paint=bark('bark', (14, 14, 3), 0.30, seed=seed, pale=0.35))


MODELS = {
    'tower_great': Model({'stone': dressed(great, 0.040, ashlar(0.55, 1.1, 0.05, 0.02, 1), seed=1, gold=0.75, red=0.55, mossy=0.22, cage=0.11, ray=0.45)}, colliders=tower_cols(2.55, 16, 4.7)),
    'tower': Model({'stone': dressed(small, 0.030, ashlar(0.45, 0.9, 0.04, 0.016, 2), seed=2, gold=0.30, red=0.45, cage=0.09, ray=0.4)}, colliders=tower_cols(1.75, 10.2, 3.2)),
    'tower_broken': Model({'stone': dressed(broke, 0.030, ashlar(0.45, 0.9, 0.04, 0.016, 3), seed=3, red=0.3, gold=0.2, mossy=0.5, cage=0.09, ray=0.4)},
                          foliage=fig_crown((0.2, 0.1, 6.3), 9, 14, (1.3, 1.2, 0.5)), colliders=tower_cols(1.75, 10.2, 3.2)[:3] + [box_col((0, 0, 4.6), (1.4, 1.4, 1.5), **N)]),
    'gallery': Model({'stone': dressed(pillared, reliefs=[tiles(), *niches, *inner], seed=4, red=0.6, sheltered=lambda v: 1.0 * (v[:, 2] < 2.9))}, colliders=[FLOOR, BACK, *POSTS, *ROOF]),
    'gallery_window': Model({'stone': dressed(windowed, reliefs=[tiles()], seed=5, red=0.6, sheltered=lambda v: 1.0 * (v[:, 2] < 2.9))}, colliders=[FLOOR, BACK, *POSTS, *ROOF]),
    'gallery_ruin': Model({'stone': dressed(ruined, seed=6, mossy=0.55, red=0.3)}, foliage=wall_growth,
                          colliders=[FLOOR, BACK, POSTS[0], box_col((0.45, 0.62, 0.5), (0.55, 0.34, 0.42), **N)]),
    'gallery_corner': Model({'stone': dressed(corner(), 0.030, reliefs=[tiles(z1=4.5)], seed=7, red=0.4, gold=0.3, cage=0.09, ray=0.4)}, colliders=[box_col((0, 0, 1.9), (2.3, 1.45, 2.1), **N), box_col((0, 0, 1.9), (1.45, 2.3, 2.1), **N), box_col((0, 0, 5.2), (1.3, 1.3, 1.6), **N)]),
    'gate_great': Model({'stone': dressed(gate(), 0.032, reliefs=[*guards, *fronts], seed=8, gold=0.85, red=0.8, cage=0.10, ray=0.4, sheltered=lambda v: 1.0 * (v[:, 2] < 6))}, colliders=gate_cols()),
    'gate_ruin': Model({'stone': dressed(gate(False), 0.032, reliefs=[*guards, *fronts], seed=9, gold=0.3, red=0.5, mossy=0.6, cage=0.10, ray=0.4),
                        'roots': roots(lambda: moved(pouring_roots(3.95, 2.3, 9, 5, -0.2), rot((0, 0, 1), 0), (-2.35, -1.45, 0)), 2000)},
                       foliage=fig_crown((-2.2, -1.4, 9.2), 7), colliders=[*gate_cols(False), box_col((-2.35, -1.95, 0.7), (0.85, 0.35, 0.9), **N)]),
    'terrace_wall': Model({'stone': dressed(terrace, 0.022, reliefs=HIGH_BANDS, seed=10, red=0.35)}, colliders=[box_col((0, -0.18, 0.6), (WALL / 2, 0.60, 1.15), **N), box_col((0, 0.05, 1.75), (WALL / 2, 0.42, TERRACE - 1.75), **N)]),
    'terrace_corner': Model({'stone': dressed(t_corner, 0.024, reliefs=HIGH_BANDS, seed=11, red=0.35)}, colliders=[box_col((0, 0, 0.6), (1.68, 1.1, 1.15), **N), box_col((0, 0, 0.6), (1.1, 1.68, 1.15), **N), box_col((0, 0, 1.75), (1.15, 1.15, TERRACE - 1.75), **N)]),
    'plinth': Model({'stone': dressed(plinth, 0.018, reliefs=LOW_BANDS, seed=12)}, colliders=[box_col((0, 0.09, 0.3), (LOW / 2, 0.36, PLINTH - 0.3))]),
    'plinth_corner': Model({'stone': dressed(p_corner, 0.018, reliefs=LOW_BANDS, seed=13)}, colliders=[box_col((0, 0, 0.3), (0.72, 0.72, PLINTH - 0.3))]),
    'stair_steep': Model({'stone': dressed(steep, 0.022, seed=14, mossy=0.45)}, colliders=steep_cols),
    'stair_wide': Model({'stone': dressed(wide, 0.020, seed=15, mossy=0.45)}, colliders=[box_col((0, 0.17 * i, 0.10 * (i + 1) - 0.06), (1.5, 0.85 - 0.17 * i, 0.10 * (i + 1) + 0.03)) for i in range(5)]),
    'floor': Model({'stone': dressed(Parts().block((0, 0, -0.12), (1.46, 1.46, 0.12)), 0.020, ashlar(9, 90, 0.01, 0.0, 27), reliefs=[flags(27)], seed=27, wear_=0.02, mossy=0.02, ground=0.01, crust=0.35, extra=flag_tones(27))}, colliders=[box_col((0, 0, -0.25), (1.46, 1.46, 0.25))]),
    'causeway': Model({'stone': dressed(deck(), 0.026, ashlar(0.45, 0.85, 0.04, 0.02, 16), reliefs=[lambda p: 0.022 * (p[:, 2] > -0.08) * np.clip(1.6 - np.minimum(np.abs((p[:, 1] / 0.87) % 1 - 0.5) * 0.87, np.abs(((p[:, 0] + 0.45 * np.floor(p[:, 1] / 0.87 - 0.5)) / 1.1) % 1 - 0.5) * 1.1) / 0.018, 0, 1)], seed=16, mossy=0.02, ground=0.01)},
                      colliders=[box_col((0, 0, -0.33), (2.62, 1.32, 0.33))]),
    'naga_head': Model({'stone': sculpt(naga_hood, 2400, 0.017, 17, 0.007, red=0.35, gold=0.0, mossy=0.25)}, colliders=[box_col((0, 0.42, 0.45), (0.42, 0.80, 0.60), **N), box_col((0, 0.02, 1.65), (0.72, 0.24, 0.75), **N)]),
    'naga_rail': Model({'stone': dressed(rail(), 0.017, ashlar(9, 1.3, 0.03, 0.02, 18), seed=18, mossy=0.4)}, colliders=[box_col((0, 0, 0.42), (1.3, 0.24, 0.48))]),
    'lion': Model({'stone': sculpt(guardian_lion, 2200, 0.015, 19, 0.006, red=0.25, mossy=0.22)}, colliders=[box_col((0, 0.1, 0.75), (0.34, 0.62, 0.80), **N)]),
    'lion_broken': Model({'stone': sculpt(lambda: guardian_lion(broken=True), 1500, 0.015, 20, 0.008, mossy=0.55)}, colliders=[box_col((0, 0.1, 0.5), (0.34, 0.62, 0.58), **N)]),
    'dancer_a': Model({'stone': dressed(dancer_a, 0.014, ashlar(0.72, 9, 0.02, 0.01, 21), reliefs=[dancer_relief(0, 0.36, 1.28, -0.20, side=1, amp=0.13)], seed=21, red=0.5, gold=0.5, mossy=0.25, ray=0.25)}, colliders=[box_col((0, 0, 1.1), (0.66, 0.24, 1.3), **N)]),
    'dancer_b': Model({'stone': dressed(dancer_b, 0.014, ashlar(0.80, 9, 0.02, 0.01, 22), reliefs=[dancer_relief(0, 0.36, 1.28, -0.20, side=-1, amp=0.13)], seed=22, red=0.5, bite=[((0.62, 0, 2.3), 0.42)], mossy=0.4, ray=0.25)}, colliders=[box_col((0, 0, 1.0), (0.66, 0.24, 1.1), **N)]),
    'court_pillar': Model({'stone': dressed(pillar, 0.018, ashlar(1.1, 9, 0.03, 0.014, 23), seed=23, red=0.8, gold=0.8, mossy=0.25)}, colliders=[box_col((0, 0, 0.15), (0.60, 0.60, 0.42)), cyl_col((0, 0, 2.2), 0.34, 1.7, climb=False), cyl_col((0, 0, 4.2), 0.46, 0.8, climb=False)]),
    'court_pillar_broken': Model({'stone': sculpt(lambda: broken_above(pillar.sdf(ashlar(1.1, 9, 0.03, 0.014, 24), seed=24), (0, 0, 2.15), (0.4, 0.2, 1), 0.12, 5.0, 3), 700, 0.018, 24, 0.004, red=0.6, mossy=0.55)}, colliders=[box_col((0, 0, 0.15), (0.60, 0.60, 0.42)), cyl_col((0, 0, 1.25), 0.34, 0.8, climb=False)]),
    'fallen_crown': Model({'stone': sculpt(fallen_crown, 1700, 0.026, 25, 0.008, mossy=0.35, red=0.2, extra=lambda pt: pt.blend(np.clip(fbm(pt.v * 2.6, 3, seed=5) * 4 - 0.6, 0, 1) * 0.9, 'gilt'))}, colliders=[hull_col()]),
    'giant_stones': Model({'stone': EnvPiece(sdf=lambda: weathered(heap.sdf(wear=0), 0.02, 5.0, 26), low=lambda: heap.low_blocks(seed=26), lo_step=0.022, paint=temple_stone(None, None, seed=26, mossy=0.55), cage=0.06, ray=0.4, crisp=False)},
                          colliders=[hull_col(hi=(99, 99, 0.95)), hull_col(lo=(-99, -99, 0.9))]),
    'strangler': Model({'roots': roots(lambda: pouring_roots(face=-0.58), 3400)}, foliage=fig_crown((0.1, 0.05, 9.4), 6, 40, (3.4, 2.8, 1.5)), colliders=[box_col((0, -0.55, 0.9), (1.35, 0.30, 1.1), **N), cyl_col((0.08, 0.1, 5.4), 0.55, 1.9, climb=False)]),
}
# what stands far off or high up has an atlas of its own (kit angkor_high), so that what is touched keeps its texels
HIGH_UP = ('tower_great', 'tower', 'tower_broken', 'gallery_corner', 'gate_great', 'gate_ruin')
STYLE = {'glow': 'gild', 'tone': dict(steps=3, strength=0.12, warm=0.05, light=(0, 0, 1), top=0.06),
         'pixel': dict(res=2048, colors=64, contrast=1.10, saturation=1.12), 'outline': dict(width=0.014, color=(0.05, 0.04, 0.03))}
HIGH_KIT = Kit('angkor_high', palette=PALETTE, texture_res=3072, style={**STYLE, 'pixel': {**STYLE['pixel'], 'res': 3072}}, models={k: MODELS[k] for k in HIGH_UP})
KIT = Kit('angkor', palette=PALETTE, texture_res=2048, style=STYLE, models={k: m for k, m in MODELS.items() if k not in HIGH_UP})
