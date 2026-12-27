"""The level-one ship: a plain Chola patrol boat, the kind sent on a routine run to clear an island, not the king's barge
(that is ship/galley, the peacock, kept for later). Same building language as the galley (charkit.env.ship): a sewn-plank,
double-ended hull with high posts, steering oars on the quarters, a tall oblong sail. What makes it a working boat:
one mast, a sun-faded and patched sail with a single red-ochre disc, plain timber posts, a painted eye at each bow,
hide shields on the rails, a woven mat awning at the stern for the crew, and the cargo of a short voyage (water jars,
sacks, coiled rope, spare oars). Colours: teak, tar, rope, cloth, hide, one faded red ochre and a little bronze.
Ship space: x forward, z = 0 at the waterline. Shares its frame with ship/galley, so landing.js places it the same way."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit.env import *
from charkit.env.patches import *
from charkit.env.patches import _paint
from charkit.env.ship import *
from charkit.env.statuary import metal
from charkit.env.emblems import tiger_fish, decal, TIGER_FISH
use_palette({**ENV_PALETTE,
    'teak': (0.47, 0.30, 0.17), 'teak_lt': (0.64, 0.47, 0.29), 'teak_dk': (0.25, 0.15, 0.09), 'tar': (0.11, 0.08, 0.07), 'weed': (0.24, 0.31, 0.15),
    'ochre': (0.62, 0.24, 0.12), 'saffron': (0.86, 0.55, 0.18), 'saffron_lt': (0.84, 0.66, 0.29), 'ink': (0.09, 0.07, 0.05), 'ochre_dk': (0.42, 0.16, 0.09), 'cloth': (0.86, 0.79, 0.64), 'cloth_dk': (0.64, 0.54, 0.38), 'patch': (0.74, 0.62, 0.44),
    'mat': (0.70, 0.57, 0.34), 'mat_dk': (0.45, 0.34, 0.19), 'bronze': (0.58, 0.40, 0.20), 'bronze_dk': (0.24, 0.27, 0.20),
    'ember': (0.98, 0.52, 0.16),
    'eye_w': (0.90, 0.86, 0.76), 'eye_k': (0.06, 0.05, 0.05), 'jar': (0.66, 0.38, 0.23), 'jar_dk': (0.38, 0.20, 0.12), 'sack': (0.72, 0.64, 0.48)})
from charkit.paint import PALETTE

MAIN, AFT = 1.65, 2.35                                # deck heights
HOLD = (-4.4, 0.9, -0.6)                              # the hold under the main deck: x from, x to, floor (aft of the mast step,
                                                      # where the beached hull clears the sand); the cook's galley
HATCH = (-3.75, -0.95, -0.42, 0.42)                   # its opening on the centreline; stairs down it from its aft end, forward
QD_Y = 1.55                                           # the quarterdeck stairs, either side (clear of the way to the hatch)
HEARTH = (0.5, -1.0)                                  # the sand-box hearth, against the forward bulkhead, starboard
COOK = ((-0.25, -1.0), (1, 0, 0))                     # where the cook stands at it, and his facing (to the hearth)
LAMP = (-1.0, 1.0, 1.2)                               # a hanging oil lamp, port side
GATE = (-1, -0.95, 0.45)                              # the boarding gap: starboard side (-y), amidships (as on the galley)


class WorkHull(Hull):
    """The galley's hull with the ornament taken off: sewn strakes, tar and weed below the water, one tarred wale and a
    faded red-ochre stripe under the rail, a painted eye on each bow, plain timber inside."""
    EYE = (6.15, 1.55)                                # x, z of the eye on the bow

    def planking(self, U, V, P, pt):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        u, q = self.find(x, z)
        au = np.abs(u)
        K, fair = -self.draft + (self.draft - 0.15) * au ** 4, self.side + np.where(u > 0, self.bow * au ** 2.4, self.stern * au ** 1.8)
        k = np.clip((z - K) / (fair - K), 0, 2) ** (1 / (1.7 - 0.6 * au ** 2)) * self.strakes
        f, row = frac(k), np.floor(k)
        a = u * self.L / 2
        H = 0.016 * (1 - f) - 0.022 * (np.minimum(f, 1 - f) < 0.07)
        butt = frac(a / 3.1 + row * 0.37) < 0.006
        sewn = (np.minimum(f, 1 - f) < 0.17) & (frac(a / 0.17) < 0.34)
        H = H - 0.012 * butt + 0.012 * sewn
        d = self.sheer(a) - z                                                           # below the rail
        wale = (d > 0.30) & (d < 0.44)
        stripe = (d > 0.10) & (d < 0.27)
        ex, ez = self.EYE
        r = np.hypot((x - ex) / 0.42, (z - ez) / 0.20)
        lid = r < 1.0
        iris = np.hypot((x - ex - 0.06) / 0.17, (z - ez) / 0.17) < 1.0
        if pt is not None:
            pt.fill('teak', rough=0.85)
            t = np.random.default_rng(5).uniform(-1, 1, 999)[(row * 7 + np.floor(a / 3.1 + row * 0.37) * 31).astype(int) % 999]
            pt.blend(np.clip(t, 0, 1) * 0.35, 'teak_lt').blend(np.clip(-t, 0, 1) * 0.5, 'teak_dk')
            pt.blend((fbm(np.stack([a * 1.6, z * 26, 0 * a], 1), 3) > 0.1) * 0.4, 'teak_dk')
            pt.blend(sewn * 0.75, 'rope')
            wet = smooth01((0.34 + 0.12 * fbm(P * 1.5, 2) - z) / 0.12)
            pt.blend(wet * 0.92, 'tar').blend(wet * (z > 0.02) * (fbm(P * 9, 2) > 0.2) * 0.75, 'weed')
            pt.blend(np.exp(-((z - 0.38) / 0.08) ** 2) * 0.55, (0.80, 0.76, 0.66))              # salt line
            pt.blend(wale * 0.85, 'tar')
            worn = fbm(P * np.array([3, 3, 12]), 3)
            pt.blend(stripe * np.clip(0.85 - 0.6 * (worn > 0.2), 0, 1), 'ochre')              # faded, flaking
            pt.where(lid, 'eye_w', rough=0.7).where(iris, 'eye_k', rough=0.6)
        return H + 0.02 * wale + 0.004 * lid

    def _rail_art(self, U, V, P, pt):
        m = V < 0.4
        if pt is not None:
            pt.where(m, 'teak_dk', rough=0.7)
            pt.blend(m * (fbm(P * np.array([2, 30, 30]), 2) > 0.15) * 0.4, 'teak')
        return self._top(U, V, P, pt) + 0.01 * m

    def _lining(self, U, V, P, pt):
        x = P[:, 0]
        rib = np.abs(frac(x / 0.9) - 0.5) * 0.9 < 0.07
        seam = frac(P[:, 2] / 0.21) < 0.08
        if pt is not None:
            pt.fill('teak', rough=0.85).where(rib, 'teak_dk')
            pt.blend((fbm(P * np.array([1.6, 26, 26]), 3) > 0.1) * 0.35, 'teak_dk')
        return 0.045 * rib - 0.014 * seam * ~rib

    def _screen(self, U, V, P, pt):
        """The wall under the raised aft deck: plain vertical boards."""
        y = P[:, 1]
        gap = frac(y / 0.24) < 0.06
        if pt is not None:
            pt.fill('teak', rough=0.85).where(gap, 'teak_dk')
            pt.blend((fbm(P * np.array([30, 4, 30]), 3) > 0.1) * 0.35, 'teak_dk')
        return -0.012 * gap


H = WorkHull(L=17.0, B=2.75, side=2.55, draft=0.95, bow=1.7, stern=1.5, castle=0.45, fore=0.0, keel=0.75,
             decks=((-8.5, -4.6, AFT), (-4.6, 8.5, MAIN)), gate=GATE, strakes=11, holds=(HOLD,), hatches=(HATCH,))

# ------------------------------------------------------------------ the sail: faded, patched, one red-ochre disc
X_MAST = 0.4


def sail_map(x, zt, zb, wt, wb, belly):
    def fn(U, V, off=0.0):
        b = np.sin(np.pi * np.clip(V, 0, 1) ** 0.75) * (0.35 + 0.65 * np.sin(np.pi * U))
        foot = 0.25 * np.sin(np.pi * U) * (1 - V)
        return np.stack([x + belly * b + off, (2 * U - 1) * (wb + (wt - wb) * V) * (1 - 0.05 * np.sin(np.pi * V)), zb + foot + (zt - zb - foot) * V], 1)
    return fn


def sail_art(wt, h):
    def art(U, V, P, pt):
        a, b = (2 * U - 1) * wt, V * h
        seam = np.abs(frac(U * 8) - 0.5) > 0.47
        rng = np.random.default_rng(11)
        patches = np.zeros(len(U), bool)
        for cx, cy, w, hh in rng.uniform([-1, 0.1, 0.25, 0.2], [1, 0.95, 0.6, 0.5], (5, 4)):
            patches |= (np.abs(a - cx * wt * 0.8) < w) & (np.abs(b - cy * h) < hh)
        r = np.hypot(a, (b - h * 0.55) * 1.0)
        disc = r < 1.05
        if pt is not None:
            pt.fill('cloth', rough=0.95)
            pt.blend((fbm(P * 0.9, 4) > 0.1) * 0.35, 'cloth_dk').blend(seam * 0.55, 'cloth_dk')
            pt.blend(patches * 0.8, 'patch').blend((V < 0.25) * smooth01((0.25 - V) / 0.25) * 0.4, 'cloth_dk')   # stained low
            pt.blend(disc * np.clip(0.8 - 0.5 * (fbm(P * 2.2, 3) > 0.25), 0, 1), 'ochre')
            pt.blend((np.abs(r - 1.05) < 0.05) * 0.6, 'ochre_dk')
        stitch = patches & (frac(a * 30) < 0.3)
        return 0.012 * seam + 0.03 * np.sin(U * 8 * np.pi * 2) * np.sin(np.pi * V) + 0.004 * stitch
    return art


sails = Patches()
main_sail = sail_map(X_MAST + 0.3, 9.2, 4.0, 3.2, 2.9, 0.85)
for s_ in (1, -1):
    sails.add(lambda U, V, s=s_: main_sail(U, V, 0.02 * s), (12, 9), (260, 200), (s_, 0, 0), sail_art(3.2, 5.2), grime=0.7)


def pennant(x, z, L=1.8, w=0.30, seed=0):
    f = lambda U, V, off=0: np.stack([x - L * U, 0.14 * np.sin(U * 7 + seed) * U ** 0.7 + off, z + (V - 0.5) * w * (1 - U * 0.95) - 0.25 * U ** 1.6], 1)
    for s in (1, -1):
        sails.add(lambda U, V, s=s: f(U, V, 0.012 * s), (12, 1), (70, 12), (0, s, 0),
                  lambda U, V, P, pt: _paint(pt, np.ones(len(U), bool), 'ochre') or np.zeros(len(U)), grime=0.6)


# the Chola tiger flag, flown from a staff at the masthead: the tiger rampant facing the staff, its lower half a fish
FLAG = dict(x=X_MAST - 0.27, z0=10.95, z1=12.35, L=2.5, top=12.3, h=1.45)
EMBLEM = tiger_fish()
INK = {TIGER_FISH['body']: 'saffron', TIGER_FISH['fish']: 'saffron_lt', TIGER_FISH['dark']: 'ink', TIGER_FISH['outline']: 'ink', TIGER_FISH['light']: 'eye_w'}


def flag_map(U, V, off=0.0):
    F = FLAG
    droop = 0.10 * U ** 1.5
    return np.stack([F['x'] - F['L'] * U, 0.13 * np.sin(U * 6.0 + 0.5) * U ** 0.8 + 0.04 * np.sin(V * 3 + U * 9) * U + off,
                     F['top'] - F['h'] * (1 - V) - droop - 0.05 * np.sin(U * 4) * U], 1)


def flag_art(face):
    def art(U, V, P, pt):
        hem = (np.minimum(V, 1 - V) < 0.05) | (U > 0.96)
        s = 1 - U if face < 0 else U                                  # the tiger faces the staff on both faces
        k = decal(EMBLEM, s, V, fit=(0.05, 0.09, 0.95, 0.91))
        if pt is not None:
            pt.fill('ochre', rough=0.95).blend((fbm(P * 1.8, 3) > 0.25) * 0.25, 'ochre_dk')
            pt.where(hem, 'cloth')
            for i, col in INK.items():
                pt.where(k == i, col, rough=0.95)
            pt.blend((fbm(P * 2.5, 3) > 0.3) * 0.15, 'cloth_dk')                 # sun and salt
        return 0.004 * hem + 0.02 * np.sin(U * 6 * np.pi) * U
    return art


for s_ in (1, -1):
    sails.add(lambda U, V, s=s_: flag_map(U, V, 0.008 * s), (16, 8), (400, 240), (0, s_, 0), flag_art(s_), grime=0.5)

# ------------------------------------------------------------------ mast, yards, posts, stairs, steering oars, oars, awning frame
wood, line = Members(1), Members(3)
cols = H.colliders()
wood.pole((X_MAST + 0.052, 0, HOLD[2]), (X_MAST - 0.25, 0, 11.0), 0.17, 0.09)                     # mast, stepped on the keelson in the hold
wood.pole((X_MAST - 0.25, 0, 10.6), (X_MAST - 0.29, 0, 12.55), 0.06, 0.04)                          # the flagstaff
wood.pole((X_MAST - 0.29, 0, 12.55), (X_MAST - 0.29, 0, 12.7), 0.07, 0.02)                           # its finial
wood.pole((X_MAST + 0.08, 0, 9.3), (X_MAST + 0.08, 3.5, 9.22), 0.09, 0.05).pole((X_MAST + 0.08, 0, 9.3), (X_MAST + 0.08, -3.5, 9.22), 0.09, 0.05)
wood.pole((X_MAST + 0.12, -3.1, 3.98), (X_MAST + 0.12, 3.1, 3.98), 0.055)                        # boom
for z in (3.1, 4.4):                                                                             # mast bands: lashing, not gilt
    for i in range(5):
        line.pole((X_MAST - 0.03 * (z / 10), 0, z + i * 0.045 - 0.09), (X_MAST - 0.03 * (z / 10), 0, z + i * 0.045 - 0.07), 0.18)
stem = tube([(6.4, 0, -0.15, 0.10), (7.2, 0, 0.8, 0.12), (8.0, 0, 2.1, 0.13), (8.45, 0, 3.6, 0.12), (8.55, 0, 4.3, 0.09)])
sternpost = tube([(-6.6, 0, -0.15, 0.10), (-7.5, 0, 1.0, 0.12), (-8.25, 0, 2.5, 0.13), (-8.6, 0, 3.7, 0.12), (-8.7, 0, 4.4, 0.10)])
for y in (-1, 1):                                                                                # steering oars on the quarters
    a, b = np.array([-6.0, y * 1.55, 3.9]), np.array([-8.3, y * 2.45, -0.8])
    wood.pole(a, a + (b - a) * 0.72, 0.065, 0.075)
    d = nrm(b - a); fwd = nrm(np.cross((0, y, 0.25), d))
    wood.block(a + (b - a) * 0.84, (0.045, 0.30, 0.90), R=np.stack([np.cross(fwd, d), fwd, d], 1), r=0.03)
    wood.block((-6.75, y * float(H.half(-6.75, 3.1)) + y * 0.10, 3.1), (0.14, 0.20, 0.09), r=0.02)
for y in (-QD_Y, QD_Y):
    cols.append(stairs(wood, -3.0, MAIN, -4.58, AFT, y, 0.8, 4))
# ------------------------------------------------------------------ the hold: stairs down the hatch, its rail, beams, hearth, lamp
cols.append(stairs(wood, HATCH[1] - 0.05, HOLD[2], HATCH[0] + 0.05, MAIN, 0, 0.8, 10))
hy = HATCH[3] + 0.05
for x in (HATCH[0], (HATCH[0] + HATCH[1]) / 2, HATCH[1]):                                       # a rail round three sides; the aft end is the way down
    for s in (-1, 1):
        wood.pole((x, s * hy, MAIN - 0.02), (x, s * hy, MAIN + 0.95), 0.04, 0.035)
for s in (-1, 1):
    for z in (0.5, 0.92):
        wood.pole((HATCH[0], s * hy, MAIN + z), (HATCH[1], s * hy, MAIN + z), 0.028)
    wood.block(((HATCH[0] + HATCH[1]) / 2, s * (HATCH[3] + 0.04), MAIN + 0.03), ((HATCH[1] - HATCH[0]) / 2 + 0.06, 0.05, 0.05), r=0.01)   # coaming
    cols.append(box_col(((HATCH[0] + HATCH[1]) / 2, s * hy, MAIN + 0.5), ((HATCH[1] - HATCH[0]) / 2 + 0.04, 0.05, 0.5), climb=False))
for z in (0.5, 0.92):
    wood.pole((HATCH[1], -hy, MAIN + z), (HATCH[1], hy, MAIN + z), 0.028)
wood.block((HATCH[1] + 0.02, 0, MAIN + 0.03), (0.05, HATCH[3] + 0.06, 0.05), r=0.01)
cols.append(box_col((HATCH[1], 0, MAIN + 0.5), (0.05, hy + 0.04, 0.5), climb=False))
for x in np.arange(HOLD[0] + 0.45, HOLD[1] - 0.2, 0.95):                                         # deck beams overhead, clear of the hatch
    w = float(H.half(x, MAIN - 0.2)) - 0.16
    if HATCH[0] - 0.1 < x < HATCH[1] + 0.1:
        for s in (-1, 1):
            wood.block((x, s * (w + HATCH[3] + 0.06) / 2, MAIN - H.slab - 0.06), (0.06, (w - HATCH[3] - 0.06) / 2, 0.06), r=0.01)
    else:
        wood.block((x, 0, MAIN - H.slab - 0.06), (0.06, w, 0.06), r=0.01)
cols.append(cyl_col((X_MAST + 0.04, 0, (HOLD[2] + MAIN) / 2), 0.18, (MAIN - HOLD[2]) / 2))
hx, hy_ = HEARTH                                                                                 # the hearth: a timber box of sand
wood.block((hx, hy_, HOLD[2] + 0.22), (0.36, 0.36, 0.22), r=0.015)
cols.append(box_col((hx, hy_, HOLD[2] + 0.3), (0.38, 0.38, 0.3), climb=False))
for i, (x, y) in enumerate(((-3.3, -0.75), (-3.2, -0.5), (-3.1, 0.7))):                       # firewood and a sack by the aft bulkhead
    for j in range(3):
        wood.pole((x - 0.3, y + 0.09 * j, HOLD[2] + 0.06 + 0.1 * (i == 1)), (x + 0.3, y + 0.09 * j + 0.03, HOLD[2] + 0.06 + 0.1 * (i == 1)), 0.045)
line.pole((LAMP[0], LAMP[1], MAIN - H.slab), (LAMP[0], LAMP[1], LAMP[2] + 0.1), 0.012)
gx = [GATE[1] - 0.10, GATE[2] + 0.10]
for x in gx:                                                                                     # posts of the boarding gap
    yy = -float(H.half(x, 2.55)) + 0.05
    wood.pole((x, yy, MAIN - 0.05), (x, yy, MAIN + 1.05), 0.08, 0.07)
# spare oars racked along the port rail, a hatch amidships
for i in range(5):
    wood.pole((-3.2, 1.05 - i * 0.09, MAIN + 0.12 + 0.05 * (i % 2)), (5.6, 1.05 - i * 0.09, MAIN + 0.12 + 0.05 * (i % 2)), 0.032)
    wood.block((5.85, 1.05 - i * 0.09, MAIN + 0.12 + 0.05 * (i % 2)), (0.32, 0.012, 0.09), r=0.01)
for x in (2.2, 3.4):
    wood.block((x, -0.3, MAIN + 0.08), (0.06, 0.6, 0.09))
for i in range(6):
    wood.block((2.38 + i * 0.17, -0.3, MAIN + 0.10), (0.04, 0.55, 0.03))
cols.append(box_col((2.8, -0.3, MAIN + 0.07), (0.65, 0.62, 0.09)))
cols.append(cyl_col((X_MAST - 0.05, 0, 3.4), 0.18, 1.7))
# the awning over the aft deck: four posts and a ridge, the mat is a sheet (below)
AW = (-8.0, -4.9, AFT, 1.05, 1.85)                     # x from, x to, deck, half width, height
for x in (AW[0], AW[1]):
    for s in (-1, 1):
        wood.pole((x, s * AW[3], AW[2]), (x, s * AW[3] * 0.92, AW[2] + AW[4]), 0.05, 0.045)
        cols.append(cyl_col((x, s * AW[3] * 0.96, AW[2] + AW[4] / 2), 0.06, AW[4] / 2, climb=False))
    wood.pole((x, -AW[3], AW[2] + AW[4]), (x, AW[3], AW[2] + AW[4]), 0.04)
wood.pole((AW[0] - 0.2, 0, AW[2] + AW[4] + 0.42), (AW[1] + 0.2, 0, AW[2] + AW[4] + 0.42), 0.045)

# rigging
top = (X_MAST - 0.22, 0, 10.4)
rope = lambda a, b, r=0.02: line.pole(a, b, r)
for sd in (-1, 1):
    rope((X_MAST - 0.24, 0, 10.8), (-7.4, sd * float(H.half(-7.4, 3.6)), float(H.sheer(-7.4)) + 0.05))
    for x in (-2.4, -1.4):
        rope(top, (x, sd * float(H.half(x, 2.4)), float(H.sheer(x)) + 0.05))
    rope((X_MAST + 0.08, sd * 3.35, 9.22), (-5.6, sd * 1.5, float(H.sheer(-5.6)) + 0.05), 0.015)
    rope((X_MAST + 0.08, sd * 3.35, 9.22), (X_MAST - 0.24, 0, 10.9), 0.015)
    rope((X_MAST + 0.12, sd * 2.95, 3.98), (-2.6, sd * 2.4, float(H.sheer(-2.6)) + 0.05), 0.016)
rope((X_MAST - 0.24, 0, 10.8), (8.3, 0, 3.9))

# ------------------------------------------------------------------ the mat awning: one woven sheet, two faces
awning = Patches()


def mat_map(U, V, off=0.0):
    x = AW[0] - 0.15 + (AW[1] - AW[0] + 0.3) * U
    th = (2 * V - 1) * 1.15
    y, z = np.sin(th) * (AW[3] + 0.12), AW[2] + AW[4] + 0.42 * np.cos(th) - 0.06 * (1 - np.cos(th)) + off
    return np.stack([x, y * (1 + 0.04 * np.sin(U * np.pi)), z - 0.05 * np.sin(np.pi * U)], 1)


def mat_art(U, V, P, pt):
    a, b = P[:, 0] * 9, V * 30
    weave = (np.floor(a) + np.floor(b)) % 2 == 0
    if pt is not None:
        pt.fill('mat', rough=0.95).blend(weave * 0.35, 'mat_dk').blend((fbm(P * 1.4, 3) > 0.2) * 0.3, 'mat_dk')
    return 0.006 * weave


for s_ in (1, -1):
    awning.add(lambda U, V, s=s_: mat_map(U, V, 0.012 * s), (8, 10), (160, 140), (0, 0, s_), mat_art, grime=0.6)

# ------------------------------------------------------------------ hide shields, cargo
SHIELDS = [(x, s) for s in (-1, 1) for x in np.arange(-4.2, 4.4, 1.05) if not (s < 0 and GATE[1] - 0.55 < x < GATE[2] + 0.55)]


def shield_frame(x, s):
    z = float(H.sheer(x)) - 0.45
    y, e = float(H.half(x, z)), 0.05
    n = nrm(np.cross((2 * e, s * (float(H.half(x + e, z)) - float(H.half(x - e, z))), 0), (0, s * (float(H.half(x, z + e)) - float(H.half(x, z - e))), 2 * e)))
    n = n * np.sign(n[1] * s)
    return np.array([x, s * y, z]) + n * 0.03, align_z(n)


SF = [shield_frame(*q) for q in SHIELDS]
boss = [(0.34, 0.0), (0.35, 0.03), (0.32, 0.05), (0.22, 0.07), (0.10, 0.08), (0.09, 0.12), (0.0, 0.14)]
shields = lambda: U(*[turned(boss, c=c, R=R) for c, R in SF])


def shield_paint(v, tags, faces=None):
    out = hide(base='hide', seed=2)(v, tags, faces)
    i = np.argmin(np.stack([np.linalg.norm(v - c, axis=1) for c, _ in SF]), 0)
    r = np.array([np.hypot(*((p - SF[k][0]) @ SF[k][1])[:2]) for k, p in zip(i, v)])
    rim, bs = r > 0.31, r < 0.11
    out[0][rim] = PALETTE['teak_dk']
    out[0][bs] = np.array(PALETTE['bronze_dk']) * 0.6 + np.array(PALETTE['bronze']) * 0.4
    out[0][(r > 0.2) & (r < 0.24) & (i % 3 == 0)] = PALETTE['ochre']          # a painted ring on every third
    return out


jar = lambda c, k=1.0: turned([(0.0, 0), (0.10 * k, 0.0), (0.20 * k, 0.12 * k), (0.24 * k, 0.30 * k), (0.20 * k, 0.48 * k), (0.09 * k, 0.58 * k),
                               (0.08 * k, 0.64 * k), (0.11 * k, 0.68 * k), (0.0, 0.69 * k)], sides=10, c=c)
JARS = [(-2.2, -1.05, 1.0), (-2.6, -1.45, 0.9), (-1.75, -1.45, 1.05), (-2.25, -1.75, 0.85), (5.2, 0.15, 0.95), (5.6, -0.35, 0.85),
        (-2.5, 0.95, 0.85), (-1.95, 1.0, 0.75)]                                                     # the last two: down in the hold
JAR_Z = lambda x, y: HOLD[2] if HOLD[0] < x < HOLD[1] and y > 0.5 else MAIN
SACKS = [(3.9, -0.7, 0.0), (4.35, -0.95, 0.4), (4.15, -0.45, 1.1), (4.15, -0.75, 0.0)]
sacks = lambda: U(*[moved(box((0, 0, 0.16), (0.34, 0.22, 0.15), r=0.12), rot((0, 0, 1), np.degrees(a) * 30), (x, y, MAIN + (0.30 if i == 2 else 0.0))) for i, (x, y, a) in enumerate(SACKS)])
coils = lambda: U(*[torus((x, y, MAIN + 0.05 + 0.045 * j), 0.24 - 0.03 * j, 0.035) for x, y in ((6.2, -0.45), (5.6, 0.45)) for j in range(3)])
# the hearth's stones and cooking pot, the lamp: clay; the embers: painted, lit at runtime (sockets hearth, lamp)
_hz = HOLD[2] + 0.44
pot = lambda: U(*[sphere((HEARTH[0] + 0.17 * np.cos(a), HEARTH[1] + 0.17 * np.sin(a), _hz + 0.04), 0.07) for a in (0.3, 2.4, 4.5)],
                turned([(0.0, 0.0), (0.13, 0.0), (0.19, 0.08), (0.20, 0.16), (0.16, 0.24), (0.17, 0.27), (0.0, 0.27)], sides=10, c=(HEARTH[0], HEARTH[1], _hz + 0.09)),
                turned([(0.0, 0.0), (0.06, 0.0), (0.08, 0.04), (0.035, 0.07), (0.03, 0.10), (0.0, 0.10)], sides=8, c=(LAMP[0], LAMP[1], LAMP[2])))
embers = lambda: U(*[sphere((HEARTH[0] + dx, HEARTH[1] + dy, _hz - 0.02), r) for dx, dy, r in ((0, 0, 0.08), (0.07, -0.05, 0.05), (-0.06, 0.06, 0.055), (0.05, 0.08, 0.045), (-0.08, -0.06, 0.05))])

ENDS = ((-10, -4.5, -1.6), (10, 4.5, 12))


def big(sdf, budget, step, paint, mat='env_clay', density=1.0, cage=None, low=None):
    return EnvPiece(sdf=sdf, budget=budget, lo_step=step, paint=paint, mat=mat, density=density, cage=cage or max(0.02, step * 2.2), bounds=ENDS, low=low, crisp=False)


boat = Model({
    'hull': H.build(Patches()).piece(density=0.9),
    'sails': sails.piece('env_hide', cage=0.05, ray=0.12, density=0.9),
    'awning': awning.piece('env_hide', cage=0.04, ray=0.10, density=0.8),
    'spars': built(wood, base='teak', seed=4, step=0.025),
    'lines': EnvPiece(sdf=lambda: line.sdf(0), low=lambda: line.low(3), lo_step=0.02, mat='env_rope', paint=plain('rope', 'wood_dk'), cage=0.02, density=0.5, bounds=ENDS),
    'posts': big(lambda: U(stem, sternpost), 500, 0.02, plain('teak_dk', 'tar', 0.8)),
    'shields': EnvPiece(sdf=shields, low=lambda: merge(*[lathe([(0.35, 0.0), (0.34, 0.04), (0.22, 0.07), (0.10, 0.09), (0.0, 0.14)], 10, c=c, R=R) for c, R in SF]),
                        crisp=False, lo_step=0.014, mat='env_hide', paint=shield_paint, cage=0.03, bounds=ENDS),
    'jars': big(lambda: U(*[jar((x, y, JAR_Z(x, y)), k) for x, y, k in JARS]), 700, 0.014, plain('jar', 'jar_dk', 0.85)),
    'hearth': big(pot, 500, 0.012, plain('jar_dk', 'tar', 0.85)),
    'embers': big(embers, 300, 0.012, plain('ember', 'ochre', 0.9)),
    'sacks': big(sacks, 500, 0.02, plain('sack', 'cloth_dk', 0.95), 'env_hide'),
    'coils': big(coils, 500, 0.012, plain('rope', 'wood_dk', 0.95), 'env_rope'),
}, colliders=cols + [cyl_col((x, y, JAR_Z(x, y) + 0.33 * k), 0.23 * k, 0.33 * k) for x, y, k in JARS] + [box_col((4.15, -0.7, MAIN + 0.25), (0.45, 0.45, 0.25))],
    sockets={'helm': ((-6.0, 0, AFT), (1, 0, 0)), 'gate': (((GATE[1] + GATE[2]) / 2, -2.6, MAIN), (0, -1, 0)),
             'hearth': ((HEARTH[0], HEARTH[1], HOLD[2] + 0.62), (0, 0, 1)), 'lamp': ((LAMP[0], LAMP[1], LAMP[2] + 0.03), (0, 0, -1)),
             'cook': ((COOK[0][0], COOK[0][1], HOLD[2]), COOK[1]), 'hatch': ((HATCH[0], 0, MAIN), (1, 0, 0))})


# ------------------------------------------------------------------ the boarding plank: from the gate down to the sand, toward the bow
def gangplank(foot=(6.9, -8.6, -0.30), w=1.05):
    top = np.array([(GATE[1] + GATE[2]) / 2, -float(H.half(0, MAIN)) + 0.12, MAIN + 0.04])
    foot = np.array(foot, float)
    d = foot - top
    L = np.linalg.norm(d)
    d /= L
    s = nrm(np.cross(d, (0, 0, 1))); n = np.cross(s, d)
    R = np.stack([d, s, n], 1)
    M, C, J = Members(9), Members(11), []
    for i in range(3):
        M.block(top + d * L / 2 + s * (i - 1) * w / 3 + n * (0.004 * (i % 2)), (L / 2 + 0.05 * (i % 2), w / 6 - 0.008, 0.035), R=R, r=0.008)
    for t in np.arange(0.45, L - 0.2, 0.55):
        M.block(top + d * t + n * 0.055, (0.030, w / 2 - 0.04, 0.020), R=R, r=0.008)
    for t in (0.15, 0.85):
        M.block(top + d * L * t - n * 0.07, (0.06, w / 2 + 0.05, 0.04), R=R, r=0.01)
    for e in (-1, 1):                                                    # a rope handrail on stakes
        P = [top + d * L * t + s * e * (w / 2 + 0.02) for t in (0.08, 0.5, 0.92)]
        for p in P:
            M.pole(p - n * 0.08, p + np.array([0, 0, 0.95]), 0.03, 0.026)
        for a, b in zip(P[:-1], P[1:]):
            a, b = a + [0, 0, 0.88], b + [0, 0, 0.88]
            m = (a + b) / 2 - [0, 0, 0.18]
            J += [(a, m), (m, b)]
    c = top + d * L * 0.42                                               # a trestle in the shallows
    for e in (-1, 1):
        M.pole(c + s * e * 0.40 - n * 0.06, c + s * e * 0.70 + np.array([0, 0, -c[2] - 1.9]), 0.05)
    for a, b in J:
        C.pole(a, b, 0.016)
    B = ((-3, -12, -4), (10, 0, 5))
    up = -d
    ramp = box_col(tuple(top + d * L / 2 - n * 0.065), (w / 2, L / 2 + 0.05, 0.10), np.degrees(np.arctan2(-up[0], up[1])), np.degrees(np.arcsin(up[2])))
    wood_ = built(M, base='teak', seed=9, step=0.013)
    wood_.bounds = B
    return Model({'wood': wood_, 'cord': EnvPiece(sdf=lambda: C.sdf(0), low=lambda: C.low(4), lo_step=0.009, mat='env_rope', paint=plain('rope', 'wood_dk'), cage=0.015, bounds=B)},
                 colliders=[ramp], sockets={'foot': (foot, d)})


boat.pieces['spars'].bounds = ENDS
boat.pieces['spars'].cage = 0.05
KIT = Kit('longboat', palette=PALETTE, texture_res=2048, style={
    'tone': dict(steps=3, strength=0.12, warm=0.04, light=(0, 0, 1), top=0.04), 'glint': False,
    'pixel': dict(res=1024, colors=96, contrast=1.06, saturation=1.0), 'outline': dict(width=0.012, color=(0.05, 0.035, 0.03))},
    models={'boat': boat, 'gangplank': gangplank()})
