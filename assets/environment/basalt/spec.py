"""The temple of the dark island: carved from living black rock, never built. A colossus lies in the ground: its calm face looks up out of the hill,
its hand holds a lamp. Lamps are stone bowls at the foot of pillars; the walls are columnar basalt, and the marks on the slabs are chalk."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit.env import *

PAL = {**ENV_PALETTE,
       'basalt': (0.25, 0.25, 0.272), 'basalt_lt': (0.37, 0.375, 0.39), 'basalt_dk': (0.105, 0.105, 0.125),
       'lichen': (0.62, 0.64, 0.58), 'moss': (0.135, 0.20, 0.185), 'moss_lt': (0.22, 0.34, 0.31), 'soot': (0.055, 0.055, 0.07), 'chalk': (0.88, 0.86, 0.79), 'ember': (0.55, 0.26, 0.10)}
use_palette(PAL)


def rock(sdf, budget=0, step=0.018, seed=0, low=None, members=None, extra=None, mossy=0.25, amp=0.012, lichen=0.045, edge=0.85, density=1.0, cage=None, ray=None, streaks=0.2):
    kw = dict(budget=budget) if budget else dict(low=low, crisp=False)
    return EnvPiece(sdf=lambda: weathered(sdf(), amp, 5.0, seed), lo_step=step, density=density, cage=cage or 0.05, ray=ray or 0.3,
                    paint=stone('basalt', members, mossy=mossy, lichen=lichen, streaks=streaks, edge=edge, seed=seed, extra=extra), **kw)


def shafts(C, seed, **kw):
    return rock(C.sdf, 0, 0.018, seed, low=C.low, members=C, amp=0.008, cage=0.05, **kw)


def soot_at(z, r=0.42, c=(0, 0)):
    """An old lamp: soot and spilt oil in the bowl and up the stone behind it."""
    return lambda pt: pt.blend(np.clip(1.25 - np.hypot(pt.v[:, 0] - c[0], pt.v[:, 1] - c[1]) / r, 0, 1) * (np.abs(pt.v[:, 2] - z) < 0.12) * 0.9, 'soot')


# ------------------------------------------------------------------ the face
K = 37.0
FACE, HEAD = serene_face(K, tilt=25, roll=7, sink=0.066)


def great_face():
    """The face has grown together with the hill it was cut from: rock and broken columns close round the crown and the ears."""
    hill = rock_cut((4.4, 2.6, 5.0), 5, 18, (0, 0.08), 0.35, 0.2)
    left = rock_cut((1.9, 1.9, 3.9), 8, 12, (0.06, 0.05), 0.3, 0.2)
    right = rock_cut((1.8, 1.7, 2.7), 9, 12, (-0.05, 0.1), 0.3, 0.2)
    lap = rock_cut((3.6, 0.9, 0.75), 10, 14, (0, 0), 0.25)                      # the ground has risen to its chin
    body = U(moved(hill, None, (0.2, 3.9, 0)), moved(left, None, (-3.5, 1.9, 0)), moved(right, None, (3.5, 1.7, 0)), moved(lap, None, (0.2, -1.6, 0)), k=0.3)
    f = U(FACE, body, k=0.22)
    crack = tube([(*HEAD(0.030, -0.085, 0.075), 0.10), (*HEAD(0.042, -0.095, 0.045), 0.07), (*HEAD(0.050, -0.090, 0.018), 0.06), (*HEAD(0.066, -0.070, -0.010), 0.05), (*HEAD(0.062, -0.060, -0.045), 0.03)], 5)
    crack = displace(crack, lambda p: 0.05 * fbm(p * 4, 2, seed=2))
    f = SUB(f, crack, k=0.03)
    f = displace(f, lambda p: 0.030 * np.clip(fbm(p * np.array([1.0, 1.0, 0.8]), 3, seed=7) * 3 - 0.9, 0, 1))
    return INT(f, plane((0, 0, -1), 0.7))


def face_paint(pt):
    """Tears of white lime from the shut eyes; chalk hands as high as people could reach; ash on the upturned skin."""
    n = fbm(pt.v * np.array([4.5, 4.5, 0.6]), 3, seed=4)
    for a in (1, -1):
        e = HEAD(a * 0.034, -0.092, -0.010)
        w = np.clip(1 - np.abs(pt.v[:, 0] - e[0] - 0.12 * n) / 0.42, 0, 1) * np.clip((e[2] - pt.v[:, 2]) / 0.25, 0, 1) * np.clip(1 - (e[2] - pt.v[:, 2]) / 3.6, 0, 1) * (pt.v[:, 1] < e[1] + 0.9)
        pt.blend(np.clip(w * (0.5 + n * 1.3), 0, 1) * 0.35, 'chalk')
    # the front of the head is worn pale; and the people of the dark have drawn its features after, so that it can be seen asleep by the light of one lamp
    M = np.array([HEAD(*e) - HEAD(0, 0, 0) for e in np.eye(3)])                    # rows: the head's axes in model space
    h = (pt.v - HEAD(0, 0, 0)) @ np.linalg.inv(M)
    face = (h[:, 1] < -0.02) * (np.abs(h[:, 0]) < 0.088) * (h[:, 2] < 0.10)
    pt.blend(face * np.clip(0.50 + n * 0.5, 0.2, 0.75), 'basalt_lt')
    def line(pts, w):
        """A chalk line on the face: points (x, z) of the head."""
        q, d = h[:, [0, 2]], np.full(len(h), 9.0)
        for a_, b_ in zip(np.array(pts[:-1]), np.array(pts[1:])):
            t = np.clip(((q - a_) @ (b_ - a_)) / ((b_ - a_) @ (b_ - a_)), 0, 1)
            d = np.minimum(d, np.linalg.norm(q - a_ - t[:, None] * (b_ - a_), axis=1))
        pt.blend((d < w) * face * (fbm(pt.v * 5, 2, seed=8) > -0.30) * 0.9, 'chalk')
    for a in (1, -1):
        line([(a * 0.007, 0.0165), (a * 0.022, 0.0262), (a * 0.040, 0.0262), (a * 0.058, 0.0155)], 0.0019)                # brow
        line([(a * 0.013, -0.0045), (a * 0.020, -0.0078), (a * 0.028, -0.0096), (a * 0.040, -0.0092), (a * 0.054, -0.0022)], 0.0020)  # shut lids
        for x, z, dx in ((0.019, -0.012, -0.002), (0.027, -0.0145, 0), (0.035, -0.0145, 0.001), (0.043, -0.0125, 0.003)):
            line([(a * x, z), (a * (x + dx), z - 0.008)], 0.0013)
    line([(-0.034, -0.0608), (-0.022, -0.0665), (0, -0.0655), (0.022, -0.0665), (0.034, -0.0608)], 0.0016)
    for z in (0.030, 0.0225, 0.0150):
        line([(-0.0012, z), (0.0012, z)], 0.0022)
    lip = pt.v[:, 1] < 1.0
    for i, (x, z, k) in enumerate(((-1.5, 1.05, 'hands'), (-1.05, 0.70, 'hands'), (1.35, 0.95, 'hands'), (0.95, 0.55, 'hands'), (1.75, 1.5, 'hands'), (-2.0, 1.55, 'rings'))):
        pt.blend(chalk(k, (x, z), 0.24 + 0.02 * i, 0.03, 9.0)(pt.v) * lip * 0.8, 'chalk')


# ------------------------------------------------------------------ lamps: the bowl's rim is at 1.35 m, centred on the origin (gameplay/systems/FireSystem.js, POST)
RIM = 1.35
BOWL, BOWL_LOW = lamp_bowl(RIM)
bowl = lambda seed: rock(lambda: BOWL, 0, 0.011, seed, low=lambda: BOWL_LOW, amp=0.004, extra=soot_at(RIM - 0.06), density=1.6, cage=0.04)


def monolith(h=4.4, seed=1, snap=None):
    """A leaning pillar with a sleeping face over a niche, behind the bowl."""
    f = turned([(0.62, -0.5), (0.60, 0.4), (0.52, 0.55), (0.50, h * 0.80), (0.58, h * 0.83), (0.58, h * 0.87), (0.46, h * 0.90), (0.34, h * 0.97), (0.10, h)], 4)
    f = displace(f, lambda p: -0.022 * (np.abs(np.abs(p[:, 0]) - 0.36) < 0.05) * (p[:, 1] < 0) * (p[:, 2] > 0.6) * (p[:, 2] < h * 0.78))
    f = SUB(f, lambda p: np.maximum(np.maximum(np.abs(p[:, 0]) - 0.30, np.abs(p[:, 1] + 0.5) - 0.20), np.abs(p[:, 2] - 1.75) - 0.42 + 0.9 * np.maximum(np.abs(p[:, 0]) - 0.1, 0)), k=0.02)
    g, _ = serene_face(3.6, tilt=0, roll=0, sink=0.0)
    f = U(f, moved(g, None, (0, -0.30, 2.42)), k=0.05)
    f = moved(f, rot((1, 0, 0), -4) @ rot((0, 1, 0), 3), (0, 0.98, 0))
    if snap:
        f = broken_above(f, (0, 0.98, snap), (0.35, 0.15, 1), 0.14, 2.6, seed)
    return f


BACK = Columns([(-0.62, 0.95, 2.6), (0.0, 0.98, 4.6), (0.62, 0.95, 3.7), (-0.93, 1.5, 3.2), (-0.31, 1.52, 5.2), (0.31, 1.52, 4.3), (0.93, 1.5, 2.2), (1.24, 0.95, 1.2), (-1.24, 0.98, 1.5), (0.0, 2.05, 3.4)], 0.31, 21, (0.03, 0.02))
HAND = cupped_hand(1.0)


def hand():
    f = displace(HAND, lambda p: -0.0)
    lines = [tube([(-0.5, -0.30, 0.0, 0.02), (0.0, -0.05, 0.0, 0.03), (0.5, 0.25, 0.0, 0.02)])]
    ring = [torus((x, 1.0, 1.16), 0.185, 0.035, rot((1, 0, 0), 8)) for x in (-0.23,)]
    return U(f, *ring, k=0.01)


# ------------------------------------------------------------------ floor, steps, doorway
S_HALF, S_TOP = 3.7, 1.0


def shelf():
    """The rock shelf the shrine stands on: cut flat on top, rough at the sides, with channels that lead round the middle to the edge."""
    f = displace(rock_cut((S_HALF + 1.25, S_HALF + 1.25, 3.0), 31, 26, (0, 0), 0.25, 0.10), lambda p: 0)
    f = INT(f, box((0, 0, 0), (S_HALF + 0.12, S_HALF + 0.12, S_TOP), 0.05), k=0.10)
    r = lambda p: np.hypot(p[:, 0], p[:, 1] + 0.9)
    top = lambda p: np.clip((p[:, 2] - S_TOP + 0.12) / 0.06, 0, 1)

    def cut(p):
        R, a = r(p), np.arctan2(p[:, 1] + 0.9, p[:, 0])
        c = np.minimum(np.abs(R - 1.45), np.abs(R - 2.30))
        ray_ = np.where((R > 1.45) & (R < 9), np.abs(np.sin(a * 4)) * R / 4, 9)
        cups = np.hypot((a / (np.pi / 12) - np.round(a / (np.pi / 12))) * np.pi / 12 * 1.88, R - 1.88) - 0.05
        return 0.045 * np.clip(1 - np.minimum(np.minimum(c, ray_), cups) / 0.05, 0, 1) * top(p)
    return displace(f, cut)


def shelf_chalk(pt):
    R, a = np.hypot(pt.v[:, 0], pt.v[:, 1] + 0.9), np.arctan2(pt.v[:, 1] + 0.9, pt.v[:, 0])
    top = pt.v[:, 2] > S_TOP - 0.05
    dust = fbm(pt.v * 13, 2, seed=9) > -0.25
    pt.blend(((np.abs(R - 2.72 - 0.05 * np.sin(a * 24)) < 0.04) | ((np.abs(R - 2.95) < 0.10) & (np.abs(((a / (np.pi / 15)) % 1) - 0.5) < 0.14))) * top * dust * 0.75, 'chalk')


def cut_steps(w=3.4, n=5, rise=0.20, run=0.34):
    """Five steps hewn out of one tongue of rock, worn hollow in the middle."""
    d = n * run / 2
    st = [box((0, (i * run) / 2 + 0.05, rise * (i + 1) - 0.6), (w / 2 + 0.05, d - i * run / 2 + 0.05, 0.6), 0.025) for i in range(n)]
    st = displace(U(*st), lambda p: 0.022 * np.exp(-(p[:, 0] / 0.7) ** 2))
    side = [moved(rock_cut((0.34, 1.02, 0.85), 43 + k, 10, (0, 0.12), 0.25, 0.15), None, (a * (w / 2 + 0.30), 0.12, 0)) for k, a in enumerate((-1, 1))]
    return U(st, *side, k=0.02)


def doorway():
    """A door cut into an outcrop: frame within frame, going down into the dark. It leads nowhere any more."""
    f = rock_cut((2.7, 1.9, 4.5), 41, 17, (0.04, 0.10), 0.35)
    f = displace(f, lambda p: 0)
    y = -1.75
    front = plane((0, -1, 0.07), 1.55)
    f = INT(f, front, k=0.05)
    door = lambda w, h, dep: (lambda p: np.maximum(np.maximum(np.abs(p[:, 0]) - w * (1 - 0.07 * p[:, 2]), p[:, 2] - h), np.maximum(p[:, 1] - y - dep, y - 1 - p[:, 1])) * 0.95)
    f = SUB(f, U(door(1.18, 3.05, 0.42), door(0.92, 2.78, 0.68), door(0.66, 2.5, 1.9)), k=0.015)
    return displace(f, lambda p: 0.09 * (np.abs(lens2(p[:, 0], p[:, 2] - 3.42, 0.62, 0.28, 0.28)) < 0.06) * (p[:, 1] < y + 0.6) + 0.09 * (np.hypot(p[:, 0], p[:, 2] - 3.42) < 0.14) * (p[:, 1] < y + 0.6))


dark_in = lambda pt: pt.blend(np.clip((pt.v[:, 1] + 1.12) / 0.5, 0, 1) * (np.abs(pt.v[:, 0]) < 0.70) * (pt.v[:, 2] < 2.55) * (pt.v[:, 2] > -0.2) * 0.95, 'soot')


def slab_stone(w, h, t, seed, lean=(0, 0)):
    return lambda: INT(rock_cut((w, t, h), seed, 12, lean, 0.4, 0.10), plane((0, -1, 0.02), t * 0.72), k=0.03)


def shards():
    M, rng = Members(61), np.random.default_rng(61)
    for i in range(11):
        a, d = i * 2.4, 0.85 * np.sqrt((i + 0.4) / 11)
        k = rng.uniform(0.7, 1.2)
        M.pole((np.cos(a) * d - 0.2, np.sin(a) * d, 0.12), (np.cos(a) * d + rng.uniform(0.3, 0.7), np.sin(a) * d + rng.uniform(-0.4, 0.4), 0.16 + 0.55 * max(0, 1 - d)), 0.20 * k, 0.19 * k)
    return M


SH = shards()
WALLC = Columns([(x * 0.52 + 0.26 * (j % 2) - 1.55, j * 0.45 - 0.22, 1.5 + 0.55 * np.sin(x * 1.7 + j) + 0.25 * np.sin(x * 4.1)) for x in range(7) for j in range(2)], 0.26, 22, (0.02, 0.05))
CLUSTER = Columns(Columns.cluster(19, 0.33, lambda x, y: 4.6 - 1.5 * np.hypot(x - 0.3, y) + 0.4 * np.sin(x * 5), 23), 0.33, 23, (-0.03, 0.03))
CAUSE = Columns(Columns.cluster(14, 0.34, lambda x, y: 0.55 - 0.22 * np.hypot(x, y) + 0.16 * np.sin(x * 4 + y * 3), 24, 0.3), 0.34, 24)
no = dict(climb=False)
wick = {'wick': ((0, 0, RIM - 0.05), (0, 0, 1))}                                  # where the flame stands (render/FireView.js)
post = [cyl_col((0, 0, 0.55), 0.40, 0.72, **no)]
KIT = Kit('basalt', palette=PAL, texture_res=4096, style={
    'tone': dict(steps=3, strength=0.14, warm=0.02, light=(0, 0, 1), top=0.09),
    'pixel': dict(res=2048, colors=64, contrast=1.10, saturation=1.08), 'outline': dict(width=0.014, color=(0.025, 0.025, 0.035))}, models={
    'great_face': Model({'rock': rock(great_face, 7800, 0.032, 1, extra=face_paint, mossy=0.38, amp=0.018, lichen=0.03, density=1.0, cage=0.08, ray=0.3, streaks=0.3)},
                        colliders=[hull_col(lo=(-2.9, -9, -1), hi=(2.9, 1.6, 2.2)) | no, hull_col(lo=(-2.9, -9, 1.6), hi=(2.9, 9, 5.0)) | no, hull_col(lo=(-2.6, 0.2, 4.4), hi=(2.8, 9, 99)) | no,
                                   hull_col(lo=(-99, -9, -1), hi=(-2.2, 9, 99)) | no, hull_col(lo=(2.4, -9, -1), hi=(99, 9, 3.0)) | no, hull_col(lo=(-3.8, 2.4, -1), hi=(4.2, 99, 9)) | no]),
    'lamp_pillar': Model({'rock': rock(lambda: monolith(4.6, 11), 1500, 0.015, 11, mossy=0.2, density=1.1), 'bowl': bowl(12)}, colliders=post + [box_col((0, 0.98, 2.0), (0.56, 0.54, 2.5), **no)], sockets=wick),
    'lamp_pillar_broken': Model({'rock': rock(lambda: monolith(4.6, 13, 3.15), 1300, 0.015, 13, mossy=0.35, density=1.1), 'bowl': bowl(14)}, colliders=post + [box_col((0, 0.98, 1.3), (0.56, 0.54, 1.75), **no)], sockets=wick),
    'lamp_columns': Model({'rock': shafts(BACK, 15), 'bowl': bowl(16)}, colliders=post + [box_col((0, 1.40, 1.3), (1.15, 0.72, 1.7), **no), box_col((0, 1.45, 3.6), (0.5, 0.5, 1.1), **no)], sockets=wick),
    'lamp_hand': Model({'rock': rock(hand, 1900, 0.016, 17, mossy=0.28, amp=0.010, density=1.2), 'bowl': rock(lambda: lamp_bowl(RIM, stand=False)[0], 0, 0.011, 18, low=lambda: lamp_bowl(RIM, stand=False)[1], amp=0.004, extra=soot_at(RIM - 0.06), density=1.6, cage=0.04)},
                       colliders=[cyl_col((0, 0, 0.5), 0.60, 0.8, **no), box_col((0, 0.92, 1.0), (0.80, 0.30, 1.35), **no), box_col((0.92, 0.0, 0.85), (0.22, 0.25, 0.85), **no)], sockets=wick),
    'shelf': Model({'rock': rock(shelf, 1100, 0.026, 19, extra=shelf_chalk, mossy=0.3, amp=0.010, density=0.9, cage=0.06)}, colliders=[box_col((0, 0, 0.24), (3.72, 3.72, 0.755))]),
    'steps': Model({'rock': rock(cut_steps, 620, 0.018, 20, mossy=0.3, amp=0.008)}, colliders=[box_col((0, 0.17 * i, 0.10 * (i + 1) - 0.06), (1.72, 0.85 - 0.17 * i, 0.10 * (i + 1) + 0.03)) for i in range(5)]
                   + [box_col((s * 2.0, 0.12, 0.3), (0.26, 0.95, 0.5)) for s in (-1, 1)]),
    'doorway': Model({'rock': rock(doorway, 2100, 0.024, 21, extra=dark_in, mossy=0.32, amp=0.016, cage=0.07)}, colliders=[hull_col(hi=(99, 99, 2.4)) | no, hull_col(lo=(-99, -99, 2.0)) | no]),
    'columns': Model({'rock': shafts(CLUSTER, 23)}, colliders=[cyl_col((0, 0, 1.0), 1.45, 1.5, **no), cyl_col((0.1, 0, 3.0), 0.9, 1.0, **no)]),
    'columns_wall': Model({'rock': shafts(WALLC, 22)}, colliders=[box_col((0.05, 0.03, 0.75), (1.85, 0.46, 1.2), **no)]),
    'columns_low': Model({'rock': shafts(CAUSE, 24)}, colliders=[cyl_col((0, 0, 0.05), 1.2, 0.42)]),
    'slab_eye': Model({'rock': rock(slab_stone(0.95, 3.2, 0.34, 51, (0.06, 0.03)), 260, 0.018, 25, extra=chalked([chalk('eye', (0.12, 2.0), 0.52, 0.05), chalk('hands', (-0.32, 1.0), 0.26, 0.03), chalk('hands', (0.35, 0.85), 0.25, 0.03), chalk('ladder', (-0.45, 1.75), 0.30, 0.03)]), density=1.1)}, colliders=[hull_col()]),
    'slab_spiral': Model({'rock': rock(slab_stone(1.25, 2.3, 0.38, 52, (-0.08, 0.02)), 260, 0.018, 26, extra=chalked([chalk('rings', (-0.15, 1.2), 0.62, 0.05), chalk('sun', (0.72, 0.7), 0.28, 0.03), chalk('hands', (-0.85, 0.5), 0.22, 0.03)]), density=1.1)}, colliders=[hull_col()]),
    'block': Model({'rock': rock(lambda: box((0, 0, 0.24), (0.40, 0.27, 0.24), 0.03), 110, 0.013, 28)}, colliders=[box_col((0, 0, 0.24), (0.40, 0.27, 0.24))]),      # loose: for the grave (content/sides.js)
    'shards': Model({'rock': rock(lambda: SH.sdf(wear=0.01), 0, 0.016, 27, low=lambda: SH.low(6), members=SH, amp=0.008)}, colliders=[hull_col()]),
})
