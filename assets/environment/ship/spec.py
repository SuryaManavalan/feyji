"""The hero's ship: a small Chola war galley, half history, half legend. From history: double-ended with a high stem and stern,
sewn planks, two masts with tall oblong sails, a steering oar on each quarter (Ajanta, Satavahana coins, Indian Ocean sewn boats),
the peacock barge. From legend: fire-oil siphons. The whole ship is Murugan's peacock: head at the bow, wings along the sides,
tail spread behind his shrine at the stern. A bigger ship: another Hull and the same parts.
Ship space: x forward, z = 0 at the waterline."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit.env import *
from charkit.env.patches import *
from charkit.env.patches import _paint
from charkit.env.ship import *
from charkit.env.statuary import *
use_palette({**ENV_PALETTE,
    'teak': (0.50, 0.31, 0.17), 'teak_lt': (0.69, 0.48, 0.28), 'teak_dk': (0.27, 0.15, 0.09), 'tar': (0.12, 0.085, 0.075), 'weed': (0.24, 0.31, 0.15),
    'gold': (0.96, 0.70, 0.22), 'gold_dk': (0.66, 0.40, 0.12), 'bronze': (0.62, 0.42, 0.19), 'bronze_dk': (0.24, 0.30, 0.22), 'copper': (0.72, 0.36, 0.15),
    'idol': (0.86, 0.60, 0.27), 'crimson': (0.62, 0.09, 0.10), 'rose': (0.88, 0.36, 0.34), 'ivory': (0.94, 0.89, 0.76), 'cloth': (0.90, 0.80, 0.60), 'cloth_dk': (0.70, 0.55, 0.35),
    'pea_blue': (0.06, 0.24, 0.62), 'pea_navy': (0.05, 0.07, 0.30), 'turquoise': (0.08, 0.66, 0.68), 'pea_green': (0.08, 0.42, 0.28), 'pea_lt': (0.35, 0.62, 0.22), 'pea_deep': (0.03, 0.20, 0.24)})
from charkit.paint import PALETTE

MAIN, AFT, FORE = 2.0, 3.3, 2.9                       # deck heights
GATE = (-1, -0.95, 0.45)                              # the boarding gap: starboard side (-y), amidships
H = Hull(decks=((-11, -4.4, AFT), (-4.4, 4.9, MAIN), (4.9, 11, FORE)), gate=GATE)
HEAD = Peacock([(8.3, 0, 2.9, 0.95), (9.7, 0, 3.9, 1.05), (11.0, 0, 5.1, 0.86), (11.75, 0, 6.4, 0.60), (11.65, 0, 7.6, 0.45), (11.75, 0, 8.6, 0.40)], 1.12)
TAIL_AT, WING_AT = (-10.0, 5.4), (8.7, 3.25)


# ------------------------------------------------------------------ spread feathers: tail and wings
def scallops(n, k=1):
    """Breakpoints across n feathers: a valley and a peak each."""
    return np.linspace(0, 1, 2 * n * k + 1)


def fan(S, place, R, n, a0, a1, out, r0=0.35, tiers=(1.0, 0.72, 0.47), thick=0.07, hi=(520, 260), rows=4):
    """Both faces and the rim of a spread of feathers; place(r, th, off) -> points, off towards the front."""
    th = lambda U: a0 + (a1 - a0) * U

    def tip(U):
        c = frac(U * n) * 2 - 1
        w = R * (a1 - a0) / n / 2
        return R - 0.75 * w * (1 - np.sqrt(np.clip(1 - 0.92 * np.where(np.abs(U - 1) < 1e-6, 1, c) ** 2, 0, 1)))
    for s in (1, -1):
        S.add(lambda U, V, s=s: place(r0 + (tip(U) - 0.004 - r0) * V, th(U), s * thick / 2), (scallops(n, 2), rows), hi, tuple(s * np.array(out, float)),
              lambda U, V, P, pt: plumes(r0 + (tip(U) - 0.004 - r0) * V, th(U), pt, np.ones(len(U), bool), R, n, a0, a1, tiers) + _hem(U, V, pt, R, a1 - a0, r0), grime=0.6)
    mid = lambda U: place(np.full(len(U), r0), np.full(len(U), (a0 + a1) / 2), 0)
    S.add(lambda U, V: place(tip(U), th(U), (V - 0.5) * thick * 1.7), (scallops(n, 2), 1), (hi[0], 6), lambda P: P - mid(np.zeros(len(P))),
          lambda U, V, P, pt: gold(pt, np.ones(len(U), bool)) or np.zeros(len(U)))


def _hem(U, V, pt, R, span, r0):
    m = np.minimum(U, 1 - U) * span * (r0 + (R - r0) * V) < 0.05                       # the outer quills
    gold(pt, m)
    return 0.02 * m


def tail(r, th, off):
    x0, z0 = TAIL_AT
    y, z = r * np.sin(th), z0 + r * np.cos(th)
    return np.stack([x0 - 0.16 * (z - z0) + 0.045 * r ** 2 + off, y, z], 1)


def wing(side):
    def place(r, th, off):
        x0, z0 = WING_AT
        x, z = x0 - r * np.cos(th), z0 + r * np.sin(th)
        y = H.half(x, 3.05) + 0.20 + 0.80 * (r / 6.2) ** 2.2 + 0.24 * (z - 3.05)                # one smooth sweep, clear of the planks
        return np.stack([x, side * (y + off), z], 1)
    return place


feathers = Patches()
fan(feathers, tail, 3.9, 13, np.radians(-118), np.radians(118), (1, 0, 0))
for sd in (-1, 1):
    fan(feathers, wing(sd), 6.2, 7, np.radians(-10), np.radians(21), (0, sd, 0), r0=0.3, tiers=(1.0, 0.80, 0.60, 0.41, 0.24), hi=(200, 330), rows=9)

# ------------------------------------------------------------------ sails
X_MAIN, X_FORE = -0.9, 5.35


def sail_map(x, zt, zb, wt, wb, belly):
    def fn(U, V, off=0.0):
        b = np.sin(np.pi * np.clip(V, 0, 1) ** 0.75) * (0.35 + 0.65 * np.sin(np.pi * U))
        foot = 0.30 * np.sin(np.pi * U) * (1 - V)
        return np.stack([x + belly * b + off, (2 * U - 1) * (wb + (wt - wb) * V) * (1 - 0.05 * np.sin(np.pi * V)), zb + foot + (zt - zb - foot) * V], 1)
    return fn


def sail_art(wt, h):
    def art(U, V, P, pt):
        a, b = (2 * U - 1) * wt, V * h
        seam = np.abs(frac(U * 9) - 0.5) > 0.47
        reef = np.abs(frac(V * 6 + 0.5) - 0.5) < 0.012
        if pt is not None:
            pt.fill('cloth', rough=0.95)
            pt.blend((frac(U * 9 / 2) < 0.5) * 0.35, 'ivory').blend((fbm(P * 1.1, 4) > 0.15) * 0.25, 'cloth_dk').blend(seam * 0.55, 'cloth_dk').blend(reef * 0.5, 'cloth_dk')
        H_ = 0.012 * seam + 0.03 * np.sin(U * 9 * np.pi * 2) * np.sin(np.pi * V)
        r, th = np.hypot(a, b - 1.75), np.arctan2(a, b - 1.75)
        H_ = H_ + 0.5 * plumes(r, th, pt, (np.abs(th) < 1.92) & (r > 0.4), 2.75, 11, -1.92, 1.92, (1.0, 0.70), 0.02)
        disc = r < 0.95
        _paint(pt, disc, 'crimson'); _paint(pt, disc & (r > 0.86), 'gold', 0.0); _paint(pt, (r < 0.95 + 0.0) & (r > 0.72) & (np.cos(16 * th) > 0.2) & (r < 0.84), 'gold', 0.0)
        y = b - 0.62
        v = vel(a, y - 0.95, 2.5)
        shaft = (np.abs(a) < 0.055) & (y > -0.35) & (y < 1.0)
        knob = np.hypot(a, (y - 0.88) * 1.5) < 0.17
        _paint(pt, v > -0.05, 'teak_dk'); _paint(pt, (v > 0) | shaft | knob, 'gold'); _paint(pt, v > 0.13, 'copper'); _paint(pt, (v > 0.18), 'gold')
        _paint(pt, (np.abs(a) < 0.035) & (v > 0.05), 'gold_dk')
        e = np.minimum(np.minimum(U, 1 - U) * 2 * wt, np.minimum(V, 1 - V) * h)
        side = np.minimum(U, 1 - U) * 2 * wt < np.minimum(V, 1 - V) * h
        petals(np.where(side, b, a), np.clip(e / 0.40, 0, 1), pt, e < 0.40, 0.42, deep=0.004)
        if pt is not None:
            pt.metal[:] = 0
        return H_
    return art


sails = Patches()
main_sail = sail_map(X_MAIN + 0.35, 11.0, 5.2, 3.9, 3.5, 1.0)
for s_ in (1, -1):
    sails.add(lambda U, V, s=s_: main_sail(U, V, 0.02 * s), (12, 9), (330, 260), (s_, 0, 0), sail_art(3.9, 5.8), grime=0.5)


def pennant(x, z, L=2.4, w=0.42, seed=0):
    f = lambda U, V, off=0: np.stack([x + L * U, 0.16 * np.sin(U * 7 + seed) * U ** 0.7 + off, z + (V - 0.5) * w * (1 - U * 0.96) - 0.30 * U ** 1.6 + 0.05 * np.sin(U * 9)], 1)
    for s in (1, -1):
        sails.add(lambda U, V, s=s: f(U, V, 0.012 * s), (14, 1), (90, 16), (0, s, 0),
                  lambda U, V, P, pt: _paint(pt, np.ones(len(U), bool), 'crimson') or _paint(pt, np.abs(V - 0.5) > 0.33, 'gold') or _paint(pt, np.hypot((U - 0.12) * L, (V - 0.5) * w) < 0.10, 'gold') or np.zeros(len(U)), grime=0.4)


pennant(X_MAIN, 13.35, 2.9); pennant(X_FORE + 0.55, 9.6, 2.1, 0.34, 2)

# ------------------------------------------------------------------ masts, spars, stairs, steering oars, hatch
wood, gilt, line = Members(1), Members(2), Members(3)
cols = H.colliders()
wood.pole((X_MAIN, 0, 1.6), (X_MAIN - 0.35, 0, 13.0), 0.20, 0.10)
wood.pole((X_FORE, 0, 2.5), (X_FORE + 0.5, 0, 9.3), 0.15, 0.08)
wood.pole((X_MAIN + 0.10, 0, 11.12), (X_MAIN + 0.10, 4.25, 11.05), 0.10, 0.055).pole((X_MAIN + 0.10, 0, 11.12), (X_MAIN + 0.10, -4.25, 11.05), 0.10, 0.055)
wood.pole((X_MAIN + 0.15, -3.75, 5.18), (X_MAIN + 0.15, 3.75, 5.18), 0.060)
wood.pole((X_FORE + 0.62, 0, 8.35), (X_FORE + 0.62, 2.75, 8.30), 0.075, 0.045).pole((X_FORE + 0.62, 0, 8.35), (X_FORE + 0.62, -2.75, 8.30), 0.075, 0.045)
for x, z, r in ((X_MAIN - 0.05, 3.4, 0.21), (X_MAIN - 0.10, 5.0, 0.20), (X_MAIN - 0.31, 11.9, 0.13), (X_FORE + 0.09, 3.9, 0.155), (X_FORE + 0.40, 8.0, 0.11)):
    gilt.pole((x, 0, z - 0.08), (x, 0, z + 0.08), r)
for y in (-4.25, 4.25):
    gilt.pole((X_MAIN + 0.10, y * 0.985, 11.05), (X_MAIN + 0.10, y * 1.05, 11.05), 0.085, 0.03)
gx = [GATE[1] - 0.12, GATE[2] + 0.12]
for x in gx:                                                            # posts of the boarding gap
    y = -float(H.half(x, 2.9)) + 0.06
    gilt.pole((x, y, 1.95), (x, y, 3.25), 0.095, 0.075).pole((x, y, 3.25), (x, y, 3.45), 0.12, 0.03)
for y in (-1.95, 1.95):
    cols.append(stairs(wood, -2.75, MAIN, -4.42, AFT, y, 0.95, 6))
for y in (-1.70, 1.70):
    cols.append(stairs(wood, 3.75, MAIN, 4.92, FORE, y, 0.90, 4))
for y in (-1, 1):                                                       # steering oars, slung on the quarters
    a, b = np.array([-7.1, y * 1.95, 5.35]), np.array([-9.9, y * 3.0, -0.9])
    wood.pole(a, a + (b - a) * 0.72, 0.075, 0.085)
    F = align_z(nrm(b - a))
    d = nrm(b - a); fwd = nrm(np.cross((0, y, 0.25), d))
    wood.block(a + (b - a) * 0.84, (0.05, 0.36, 1.05), R=np.stack([np.cross(fwd, d), fwd, d], 1), r=0.03)
    wood.block((-8.05, y * float(H.half(-8.05, 4.2)) + y * 0.12, 4.15), (0.16, 0.22, 0.10), r=0.02)
    wood.pole(a + [0.05, 0, 0], a + np.array([0.0, -y * 0.75, 0.05]), 0.04)
for x in (1.35, 2.75):                                                  # cargo hatch
    wood.block((x, 0, MAIN + 0.09), (0.07, 0.75, 0.10))
for y in (-0.72, 0.72):
    wood.block((2.05, y, MAIN + 0.09), (0.70, 0.06, 0.10))
for i in range(7):
    wood.block((1.52 + i * 0.177, 0, MAIN + 0.11), (0.045, 0.68, 0.035))
for i in range(4):
    wood.block((2.05, -0.48 + i * 0.32, MAIN + 0.135), (0.66, 0.045, 0.03))
cols.append(box_col((2.05, 0, MAIN + 0.08), (0.75, 0.78, 0.10)))
cols += [cyl_col((X_MAIN - 0.05, 0, 4.2), 0.21, 2.4), cyl_col((X_FORE + 0.08, 0, 4.4), 0.16, 1.6)]
furled = tube([(X_FORE + 0.66, -2.6, 8.12, 0.07), (X_FORE + 0.70, -1.7, 8.04, 0.16), (X_FORE + 0.72, -0.6, 8.05, 0.20), (X_FORE + 0.72, 0.6, 8.05, 0.20), (X_FORE + 0.70, 1.7, 8.04, 0.16), (X_FORE + 0.66, 2.6, 8.12, 0.07)])
furl = lambda: U(displace(furled, folds(16, 0.03, across=(0, 1, 0), stretch=5)), *[torus((X_FORE + 0.70, y, 8.10), 0.22, 0.022, R=rot((1, 0, 0), 90)) for y in (-2.0, -1.2, -0.4, 0.4, 1.2, 2.0)])

# rigging
top, ftop = (X_MAIN - 0.30, 0, 11.75), (X_FORE + 0.44, 0, 8.7)
rope = lambda a, b, r=0.022: line.pole(a, b, r)
for sd in (-1, 1):
    rope((X_MAIN - 0.33, 0, 12.4), (-9.0, sd * float(H.half(-9.0, 4.9)), float(H.sheer(-9.0)) + 0.05))
    for x in (-3.6, -2.6, -1.6):
        rope(top, (x, sd * float(H.half(x, 3.0)), float(H.sheer(x)) + 0.05))
    for x in (4.3, 5.2):
        rope(ftop, (x - 0.6, sd * float(H.half(x - 0.6, 3.1)), float(H.sheer(x - 0.6)) + 0.05), 0.018)
    rope((X_MAIN + 0.1, sd * 4.1, 11.05), (-7.2, sd * 1.9, float(H.sheer(-7.2)) + 0.05), 0.016)
    rope((X_MAIN + 0.1, sd * 4.1, 11.05), (X_MAIN - 0.32, 0, 12.6), 0.016)
    rope((X_FORE + 0.62, sd * 2.65, 8.30), (X_FORE + 0.48, 0, 9.1), 0.014)
    rope((X_MAIN + 0.15, sd * 3.7, 5.18), (-3.9, sd * 2.75, float(H.sheer(-3.9)) + 0.05), 0.018)
rope((X_MAIN - 0.33, 0, 12.4), (8.6, 0, 4.75)); rope(ftop, (9.6, 0, 5.0), 0.018)

# ------------------------------------------------------------------ gilt and bronze
Z = rot((0, 0, 1), 90)
SHRINE = np.array([-7.75, 0, AFT])
pillars = [(sx, sy) for sx in (-1, 1) for sy in (-1, 1)]
SIPHON = [(np.array([7.05, s * 1.30, FORE + 1.86]), rot((0, 0, 1), s * 13) @ rot((0, 1, 0), -4)) for s in (-1, 1)]
column = lambda c: U(turned([(0.13, 0), (0.13, 0.12), (0.085, 0.18), (0.075, 0.9), (0.10, 0.96), (0.075, 1.02), (0.075, 2.12), (0.12, 2.20), (0.15, 2.32), (0.15, 2.4)], sides=8, c=c))
col_low = lambda c: lathe([(0.13, 0), (0.13, 0.12), (0.08, 0.18), (0.078, 2.12), (0.15, 2.32), (0.15, 2.4)], 8, c=c)
at_pillar = [SHRINE + [sx * 0.66, sy * 0.72, 0.18] for sx, sy in pillars]
SHIELDS = [(x, s) for s in (-1, 1) for x in np.arange(-6.2, 2.0, 0.98) if not (s < 0 and GATE[1] - 0.6 < x < GATE[2] + 0.6)]


def shield_frame(x, s):
    z = float(H.sheer(x)) - 0.62
    y, e = float(H.half(x, z)), 0.05
    n = nrm(np.cross((2 * e, s * (float(H.half(x + e, z)) - float(H.half(x - e, z))), 0), (0, s * (float(H.half(x, z + e)) - float(H.half(x, z - e))), 2 * e)))
    n = n * np.sign(n[1] * s)
    return np.array([x, s * y, z]) + n * 0.03, align_z(n)


SF = [shield_frame(*q) for q in SHIELDS]
boss = [(0.36, 0.0), (0.37, 0.03), (0.34, 0.055), (0.20, 0.10), (0.12, 0.115), (0.11, 0.15), (0.06, 0.19), (0.0, 0.20)]
shields = lambda: U(*[turned(boss, c=c, R=R) for c, R in SF])


def shield_paint(v, tags, faces=None):
    out = metal('gold', 'gold_dk')(v, tags, faces)
    i = np.argmin(np.stack([np.linalg.norm(v - c, axis=1) for c, _ in SF]), 0)
    r = np.array([np.hypot(*((p - SF[k][0]) @ SF[k][1])[:2]) for k, p in zip(i, v)])
    m = (r < 0.30) & (r > 0.14)
    out[0][m] = out[0][m] * 0.25 + np.where((i[m] % 2 == 0)[:, None], PALETTE['crimson'], PALETTE['pea_blue']) * 0.75
    out[2][m] = 0
    return out


lamp = lambda c, k=1.0: U(turned([(0.03 * k, 0), (0.10 * k, 0.03 * k), (0.16 * k, 0.10 * k), (0.17 * k, 0.13 * k), (0.05 * k, 0.16 * k), (0.03 * k, 0.26 * k), (0.07 * k, 0.32 * k), (0.02 * k, 0.40 * k), (0.012 * k, 0.75 * k)], c=c))
LAMPS = [SHRINE + [0.92, s * 0.94, 2.00] for s in (-1, 1)]
hub = moved(turned([(0.62, -0.05), (0.62, 0.04), (0.50, 0.09), (0.44, 0.07), (0.30, 0.16), (0.12, 0.22), (0.0, 0.23)]), rot((0, 1, 0), 90), (TAIL_AT[0] + 0.06, 0, TAIL_AT[1]))
stem = tube([(8.0, 0, -0.15, 0.10), (8.9, 0, 0.9, 0.13), (9.9, 0, 2.4, 0.15), (10.5, 0, 3.7, 0.16)])
sternpost = tube([(-8.0, 0, -0.15, 0.10), (-9.2, 0, 1.2, 0.13), (-10.2, 0, 2.9, 0.15), (-10.8, 0, 4.3, 0.15), (-11.0, 0, 5.3, 0.14)])
shoulder = lambda s: moved(turned([(0.44, -0.16), (0.44, 0.05), (0.33, 0.10), (0.28, 0.08), (0.16, 0.16), (0.0, 0.21)]), align_z(nrm(np.array([0.35, s, 0.0]))), (8.62, s * (float(H.half(8.62, 3.25)) + 0.06), 3.25))
ENDS = ((-13, -5, -2), (13.5, 5, 15))


def big(sdf, budget, step, paint, mat='env_clay', density=1.0, cage=None, low=None):
    return EnvPiece(sdf=sdf, budget=budget, lo_step=step, paint=paint, mat=mat, density=density, cage=cage or max(0.02, step * 2.2), bounds=ENDS, low=low, crisp=False)


oily = lambda pt: np.max([1.2 - np.linalg.norm(pt.v - (c + R @ np.array([1.9, 0, 0])), axis=1) / 0.5 for c, R in SIPHON], 0)
ship = Model({
    'hull': H.build(Patches()).piece(density=0.95),
    'feathers': feathers.piece('env_clay', cage=0.12, ray=0.26, density=1.1),
    'sails': sails.piece('env_hide', cage=0.05, ray=0.12, density=1.0),
    'spars': built(wood, base='teak', seed=4, step=0.025),
    'lines': EnvPiece(sdf=lambda: line.sdf(0), low=lambda: line.low(3), lo_step=0.02, mat='env_rope', paint=plain('rope', 'wood_dk'), cage=0.02, density=0.5, bounds=ENDS),
    'bands': EnvPiece(sdf=lambda: gilt.sdf(0), low=lambda: gilt.low(8), lo_step=0.014, mat='env_clay', paint=metal(), cage=0.03, bounds=ENDS),
    'furl': big(furl, 420, 0.02, plain('cloth', 'cloth_dk', 0.95), 'env_hide'),
    'peacock': big(HEAD.sdf, 3600, 0.024, HEAD.paint, density=1.25),
    'posts': big(lambda: U(stem, sternpost, hub, shoulder(-1), shoulder(1), moved(spire_vel(1.15), None, (X_MAIN - 0.35, 0, 12.95)), moved(spire_vel(0.8), None, (X_FORE + 0.5, 0, 9.25))), 1500, 0.018, metal()),
    'siphons': big(lambda: U(*[moved(yali(), R, c) for c, R in SIPHON]), 2400, 0.013, metal('bronze', 'bronze_dk', oily, {'eye': ('crimson', 0), 'tooth': ('ivory', 0)}), density=1.7),
    'cauldron': big(lambda: U(moved(cauldron(), None, (6.35, 0, FORE)), *[tube([(6.55, s * 0.45, FORE + 0.95, 0.05), (6.75, s * 0.85, FORE + 1.15, 0.05), tuple(c - R @ np.array([0.02, 0, 0])) + (0.05,)]) for s, (c, R) in zip((-1, 1), SIPHON)],
                              tube([(6.8, 0, FORE + 0.75, 0.055), (7.5, 0, FORE + 0.55, 0.055), (8.2, 0, FORE + 0.75, 0.055), (8.9, 0, FORE + 1.1, 0.055)])), 1100, 0.015, metal('bronze', 'bronze_dk'), density=1.3),
    'shields': EnvPiece(sdf=shields, low=lambda: merge(*[lathe([(0.37, 0.0), (0.36, 0.05), (0.20, 0.10), (0.11, 0.15), (0.0, 0.20)], 10, c=c, R=R) for c, R in SF]), crisp=False, lo_step=0.014, mat='env_clay', paint=shield_paint, cage=0.03, bounds=ENDS),
    'columns': EnvPiece(sdf=lambda: U(*[column(c) for c in at_pillar]), low=lambda: merge(*[col_low(c) for c in at_pillar]), crisp=False, lo_step=0.012, mat='env_clay', paint=metal('crimson', 'teak_dk'), cage=0.03, bounds=ENDS),
    'plinth': big(lambda: U(box(SHRINE + [0, 0, 0.09], (0.95, 1.00, 0.09), 0.02), box(SHRINE + [0, 0, 2.64], (0.82, 0.88, 0.07), 0.01)), 60, 0.016, plain('teak_dk', 'crimson')),
    'roof': EnvPiece(sdf=lambda: moved(vimana(0.92, 1.95), None, SHRINE + [0, 0, 2.70]), low=lambda: (lambda v, f: ((v + (SHRINE + [0, 0, 2.70])).astype(np.float32), f))(*vimana_low(0.92, 1.95)), crisp=False, lo_step=0.015, mat='env_clay',
                     paint=metal('gold', 'gold_dk', tagged={'niche': ('crimson', 0)}), cage=0.08, bounds=ENDS, density=1.4),
    'murugan': big(lambda: moved(lambda q, f=murugan(): f(q / 1.2) * 1.2, Z, SHRINE + [-0.10, 0, 0.18]), 1900, 0.0085, metal('idol', 'bronze', tagged={'vel': ('gold', 0.6)}, shine=0.35), density=2.4),
    'lamps': big(lambda: U(*[lamp(c) for c in LAMPS], *[moved(standing_lamp(), None, (-4.85, s * 0.95, AFT)) for s in (-1, 1)]), 420, 0.010, metal(), density=1.3),
}, colliders=cols + [box_col(tuple(SHRINE + [0, 0, 0.09]), (0.95, 1.0, 0.09)), box_col(tuple(SHRINE + [-0.1, 0, 0.9]), (0.32, 0.32, 0.8)), cyl_col((6.35, 0, FORE + 0.7), 0.62, 0.75)]
    + [cyl_col(tuple(c + [0, 0, 1.0]), 0.13, 1.0) for c in at_pillar] + [cyl_col(tuple(c + R @ np.array([0.62, 0, -0.8])), 0.2, 0.9) for c, R in SIPHON],
    sockets={'fire_beak': (HEAD.muzzle, HEAD.fwd), **{n: (c + R @ np.array([1.9, 0, 0]), R[:, 0]) for n, (c, R) in zip(('fire_starboard', 'fire_port'), SIPHON)},
             'helm': ((-6.7, 0, AFT), (1, 0, 0)), 'gate': (((GATE[1] + GATE[2]) / 2, -3.0, MAIN), (0, -1, 0))})


# ------------------------------------------------------------------ the boarding plank: from the gate down to the sand, toward the bow
def gangplank(foot=(6.9, -8.6, -0.30), w=1.15):
    top = np.array([(GATE[1] + GATE[2]) / 2, -float(H.half(0, MAIN)) + 0.12, MAIN + 0.04])
    foot = np.array(foot, float)
    d = foot - top
    L = np.linalg.norm(d)
    d /= L
    s = nrm(np.cross(d, (0, 0, 1))); n = np.cross(s, d)
    R = np.stack([d, s, n], 1)
    M, G, J = Members(9), Members(10), []
    for i in range(4):
        M.block(top + d * L / 2 + s * (i - 1.5) * w / 4 + n * (0.0 + 0.004 * (i % 2)), (L / 2 + 0.06 * (i % 3), w / 8 - 0.008, 0.035), R=R, r=0.008)
    for t in np.arange(0.45, L - 0.2, 0.52):
        M.block(top + d * t + n * 0.055, (0.030, w / 2 - 0.04, 0.020), R=R, r=0.008)
    for t in (0.12, 0.5, 0.88):
        M.block(top + d * L * t - n * 0.07, (0.06, w / 2 + 0.06, 0.04), R=R, r=0.01)
    for e in (-1, 1):
        P = [top + d * L * t + s * e * (w / 2 + 0.02) for t in (0.06, 0.36, 0.66, 0.93)]
        for p in P:
            M.pole(p - n * 0.08, p + np.array([0, 0, 0.98]), 0.034, 0.028); G.pole(p + np.array([0, 0, 0.96]), p + np.array([0, 0, 1.10]), 0.05, 0.02)
        for a, b in zip(P[:-1], P[1:]):
            a, b = a + [0, 0, 0.90], b + [0, 0, 0.90]
            m = (a + b) / 2 - [0, 0, 0.16]
            J += [(a, m), (m, b)]
    for q in (0.42,):                                                    # a trestle under the middle, standing in the shallows
        c = top + d * L * q
        for e in (-1, 1):
            M.pole(c + s * e * 0.42 - n * 0.06, c + s * e * 0.75 + np.array([0, 0, -c[2] - 1.9]), 0.055)
        M.pole(c + s * -0.60 + np.array([0, 0, -0.55]), c + s * 0.60 + np.array([0, 0, -0.55]), 0.04)
    C = Members(11)
    for a, b in J:
        C.pole(a, b, 0.017)
    B = ((-3, -12, -4), (10, 0, 5))
    # box axes: local +y runs uphill
    up = -d
    ramp = box_col(tuple(top + d * L / 2 - n * 0.065), (w / 2, L / 2 + 0.05, 0.10), np.degrees(np.arctan2(-up[0], up[1])), np.degrees(np.arcsin(up[2])))
    wood_ = built(M, base='teak', seed=9, step=0.013)
    wood_.bounds = B
    return Model({'wood': wood_, 'cord': EnvPiece(sdf=lambda: C.sdf(0), low=lambda: C.low(4), lo_step=0.009, mat='env_rope', paint=plain('rope', 'wood_dk'), cage=0.015, bounds=B),
                  'caps': EnvPiece(sdf=lambda: G.sdf(0), low=lambda: G.low(6), lo_step=0.010, mat='env_clay', paint=metal(), cage=0.02, bounds=B)}, colliders=[ramp], sockets={'foot': (foot, d)})


ship.pieces['spars'].bounds = ENDS
ship.pieces['spars'].cage = 0.05
KIT = Kit('ship', palette=PALETTE, texture_res=4096, style={
    'tone': dict(steps=3, strength=0.12, warm=0.04, light=(0, 0, 1), top=0.04), 'glint': True,
    'pixel': dict(res=2048, colors=128, contrast=1.08, saturation=1.10), 'outline': dict(width=0.012, color=(0.05, 0.035, 0.03))},
    models={'galley': ship, 'gangplank': gangplank()})
