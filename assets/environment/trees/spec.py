"""Rainforest and shore trees: a buttressed giant, mid-storey trees, coconut and fan palms, banana, bamboo, deadwood."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit.env import *
use_palette(ENV_PALETTE)


def trunk(sdf, budget, step, base='bark', **kw):
    return EnvPiece(sdf=sdf, budget=budget, lo_step=step, mat='env_bark', paint=bark(base, **kw), density=0.7)


def at(rows, t):
    """Point part-way along a trunk."""
    S = spline(rows, 8)
    return S[int(round(t * (len(S) - 1)))][:3]


# ---- giant: 15 m, plank buttresses, high crown
G_ROWS = [(0, 0, -0.4, 0.62), (0, 0, 1.6, 0.52), (0.12, 0.05, 5.0, 0.42), (0.05, 0.22, 8.6, 0.36), (0.2, 0.2, 11.2, 0.25)]
G_LIMBS = [((0.05, 0.22, 8.2), (2.4, 0.9, 10.4), (3.5, 1.2, 11.2)), ((0.08, 0.2, 8.9), (-1.7, 1.9, 10.9), (-2.4, 2.8, 11.6)),
           ((0.1, 0.2, 9.4), (-1.5, -1.9, 11.2), (-2.2, -2.7, 11.9)), ((0.2, 0.2, 10.4), (1.3, -1.6, 12.2), (1.9, -2.3, 12.9)), ((0.2, 0.2, 11.0), (0.3, 0.5, 12.8), (0.3, 0.6, 13.6))]


def limbs(L, r0, r1):
    return U(*[tube([(*a, r0), (*b, (r0 + r1) / 2), (*c, r1)], 4) for a, b, c in L], k=0.10)


def giant_leaves():
    C = Cards(1)
    for (_, _, c), r in zip(G_LIMBS, (1.9, 1.8, 1.8, 1.7, 2.1)):
        C.crown((c[0], c[1], c[2] + 0.3), (r, r, r * 0.62), 40, 1.9, ['canopy_deep', 'canopy_deep', 'canopy_lit'], sway=0.16)
    for i in range(12):
        a, k = i * 2.4, C.rng.uniform(1.2, 3.2)
        C.hanging((np.cos(a) * k, np.sin(a) * k, 10.9), C.rng.uniform(2.0, 5.5), 0.6, C.rng.choice(['vine', 'roots', 'vine']), segs=4, sway=0.22)
    for z, a in ((4.2, 40), (6.4, 200), (8.3, 310)):                       # bird's-nest ferns perched on the trunk
        r = np.radians(a)
        C.rosette((0.1 + np.cos(r) * 0.42, 0.1 + np.sin(r) * 0.42, z), 8, 0.9, 0.24, 'banana', rise=(25, 70), segs=3)
    return C


M_ROWS = [(0, 0, -0.3, 0.30), (0.05, 0, 1.2, 0.21), (-0.10, 0.10, 3.2, 0.17), (0.10, 0.05, 5.2, 0.12)]
M_LIMBS = [((-0.08, 0.1, 3.4), (1.1, 0.5, 4.8), (1.6, 0.7, 5.4)), ((0, 0.1, 4.1), (-1.0, 0.9, 5.4), (-1.4, 1.2, 5.9)), ((0.05, 0.05, 4.6), (-0.4, -1.1, 5.9), (-0.6, -1.5, 6.4))]


def mid_leaves(sprites, seed, extra=True):
    def f():
        C = Cards(seed)
        for (_, _, c), r in zip(M_LIMBS, (1.35, 1.30, 1.25)):
            C.crown((c[0], c[1], c[2] + 0.2), (r, r, r * 0.68), 28, 1.45, sprites, sway=0.13)
        C.crown((0.1, 0.05, 6.15), (1.45, 1.45, 1.05), 34, 1.45, sprites, sway=0.13)
        if extra:
            for i in range(5):
                C.hanging((np.cos(i * 1.9) * 1.1, np.sin(i * 1.9) * 1.1, 5.2), C.rng.uniform(1.0, 2.4), 0.45, 'vine', sway=0.16)
        return C
    return f


def sapling_leaves():
    C = Cards(7)
    C.crown((0.08, 0, 2.35), (0.85, 0.85, 0.75), 26, 0.95, ['canopy_lit', 'canopy_fine'])
    return C


# ---- fig: many trunks grown together, prop roots
F_ROWS = [(0, 0, -0.3, 0.55), (0, 0, 1.0, 0.42), (0.1, 0, 3.0, 0.38), (0, 0.1, 4.6, 0.30)]
F_LIMBS = [((0, 0, 3.2), (2.2, 0.4, 4.7), (3.5, 0.6, 5.0)), ((0, 0, 3.5), (-1.9, 1.3, 5.0), (-3.0, 2.0, 5.3)), ((0, 0, 3.4), (-0.7, -2.1, 5.0), (-1.1, -3.2, 5.3)), ((0, 0, 4.2), (0.6, 1.8, 5.8), (0.8, 2.6, 6.2))]
F_PROPS = [(2.5, 0.45, 4.6), (-2.2, 1.55, 4.9), (-0.85, -2.45, 4.9), (3.1, 0.55, 4.8)]


def fig_trunk():
    drops = [tube([(x + 0.12, y - 0.1, -0.2, 0.10), (x, y, h * 0.5, 0.055), (x, y, h, 0.075)], 4) for x, y, h in F_PROPS]
    return U(tube(F_ROWS, 5), strangler([(*r[:3], r[3] * 0.92) for r in F_ROWS], 10, 0.12, 3, 1.9), limbs(F_LIMBS, 0.24, 0.10), *drops, k=0.09)


def fig_leaves():
    C = Cards(9)
    for (_, _, c), r in zip(F_LIMBS, (1.8, 1.7, 1.7, 1.7)):
        C.crown((c[0] * 0.9, c[1] * 0.9, c[2] + 0.5), (r, r, r * 0.55), 36, 1.6, ['canopy_deep', 'canopy_fine'], sway=0.12)
    C.crown((0, 0, 6.6), (2.0, 2.0, 1.0), 36, 1.6, ['canopy_deep', 'canopy_fine'], sway=0.12)
    for i in range(14):
        a, k = i * 2.4, 0.8 + 2.2 * np.sqrt(i / 14)
        C.hanging((np.cos(a) * k, np.sin(a) * k, 5.1), C.rng.uniform(1.0, 2.8), 0.5, C.rng.choice(['roots', 'roots', 'vine']), segs=3, sway=0.18)
    return C


# ---- palms
def palm(rows, seed, n=15, length=2.9, dead=3, nuts=True):
    top = np.array(rows[-1][:3])
    def leaves():
        C = Cards(seed)
        C.rosette(top + [0, 0, 0.05], n, length, length * 0.42, 'palm', rise=(8, 78), droop=(75, 100), segs=6, fold=22, sway=0.30, tint=(0.85, 1.1))
        for i in range(dead):
            C.frond(top - [0, 0, 0.05], i * 130 + 40, length * 0.72, length * 0.32, 'palm_dead', rise=-25, droop=60, segs=4, fold=24, sway=0.12)
        return C
    def body():
        t = ringed(tube(rows, 6), 0.010, 0.15)
        t = U(t, ellipsoid(top - [0, 0, 0.05], (0.17, 0.17, 0.26)), k=0.05)
        if nuts:
            t = U(t, *[tag('nut', ellipsoid(top + [np.cos(a) * 0.21, np.sin(a) * 0.21, -0.24 - 0.05 * (i % 2)], (0.115, 0.115, 0.14))) for i, a in enumerate(np.arange(5) * 1.26)], k=0.01)
        return t
    base = bark('palm', (14, 14, 3), 0.2, rings=0.15, seed=seed)
    def paint(v, tags, faces=None):
        col, r, m, a = base(v, tags, faces)
        nut = np.asarray(tags) == 'nut'
        col[nut] = np.array((0.42, 0.45, 0.16)) * (0.85 + 0.3 * np.clip(fbm(v[nut] * 8, 2) + 0.5, 0, 1))[:, None]
        return col, r, m, a
    mid = at(rows, 0.5)
    cols = [cyl_col((*at(rows, t)[:2], at(rows, t)[2]), 0.17, rows[-1][2] / 8 + 0.1) for t in (0.12, 0.37, 0.62, 0.87)]
    return Model({'trunk': EnvPiece(sdf=body, budget=430, lo_step=0.018, mat='env_bark', paint=paint, density=0.9)}, foliage=leaves, colliders=cols)


def fan_palm():
    rows = [(0, 0, -0.2, 0.13), (0.03, 0, 1.0, 0.10), (0, 0.03, 2.1, 0.095)]
    def leaves():
        C = Cards(12)
        for i in range(12):
            t, a = i / 11, np.radians(i * 137.5)
            el = np.radians(5 + 70 * t)
            d = np.array([np.cos(a) * np.cos(el), np.sin(a) * np.cos(el), np.sin(el)])
            r = np.cross(d, (0, 0, 1)); s = 1.55 * C.rng.uniform(0.85, 1.1)
            up = np.cross(r, d)
            P = np.array([0, 0.03, 2.1]) + np.outer(np.linspace(0, 1, 4), d) * s - np.outer(np.linspace(0, 1, 4) ** 2.2, (0, 0, 1)) * s * 0.30
            C.strip(P, r, s, 'fan', fold=20, tint=0.85 + 0.25 * t, sway=(0, 0.14))
        return C
    return Model({'trunk': trunk(lambda: displace(ringed(tube(rows, 5), 0.012, 0.09), lambda p: 0.012 * fbm(p * 22, 2)), 170, 0.012, 'palm', stretch=(18, 18, 5), rings=0.09, mossy=0.3)},
                 foliage=leaves, colliders=[cyl_col((0, 0, 1.0), 0.14, 1.1)])


def banana_plant():
    S = [((0, 0), 1.9, 0.11, 0), ((0.42, 0.18), 1.25, 0.08, 3), ((-0.22, 0.42), 0.8, 0.06, 5)]
    def leaves():
        C = Cards(13)
        for (x, y), h, r, k in S:
            C.rosette((x, y, h - 0.05), 8 if k == 0 else 5, 1.25 * h ** 0.55 + 0.3, 0.36 * h ** 0.4 + 0.10, 'banana', rise=(38, 84), droop=(60, 105), segs=5, fold=14, sway=0.20, yaw0=k * 40)
        C.frond((0, 0, 1.55), 200, 1.1, 0.30, 'palm_dead', rise=-35, droop=50, segs=3)
        return C
    stems = lambda: ribbed(U(*[tube([(x, y, -0.15, r * 1.35), (x, y, h * 0.5, r), (x, y, h, r * 0.62)], 4) for (x, y), h, r, _ in S], k=0.03), 0.010, 12)
    return Model({'stem': EnvPiece(sdf=stems, budget=240, lo_step=0.012, mat='env_bark', paint=plain('bamboo', 'bamboo_dk', 0.7, scale=3.0, after=lambda pt: pt.blend((fbm(pt.v * np.array([14, 14, 1.6]), 2) > 0.12) * 0.55, 'palm')))},
                 foliage=leaves, colliders=[cyl_col((0, 0, 0.9), 0.14, 1.0)])


def bamboo_clump(n=13, h=(4.6, 7.2), seed=14, spread=0.62):
    rng = np.random.default_rng(seed)
    M = Members(seed)
    tops = []
    for i in range(n):
        a, d = i * 2.4, spread * np.sqrt((i + 0.3) / n)
        x, y, H = np.cos(a) * d, np.sin(a) * d, rng.uniform(*h)
        lean = 0.10 + 0.16 * d / spread
        b = (x + np.cos(a) * H * lean, y + np.sin(a) * H * lean, H)
        M.pole((x, y, -0.15), b, 0.050 * rng.uniform(0.8, 1.15), 0.020, bow=0.10, nodes=True)
        tops.append(((x, y, 0), b, a))
    def leaves():
        C = Cards(seed)
        for (p0, p1, a) in tops:
            p0, p1 = np.array(p0, float), np.array(p1, float)
            for t in (0.46, 0.58, 0.68, 0.76, 0.84, 0.91, 0.98):
                c = p0 + (p1 - p0) * t
                y = a + C.rng.uniform(-1.3, 1.3)
                d = np.array([np.cos(y), np.sin(y), C.rng.uniform(-0.1, 0.5)])
                C.card(c, np.cross(d, (0, 0, 1)), d, 1.55, 1.55, 'bamboo', normal=d + np.array([0, 0, 0.9]), tint=0.7 + 0.42 * t, sway=(0.12 * t, 0.26 * t))
        return C
    pc = built(M, base='bamboo', bamboo=True, wear=0.002, step=0.014, sides=5, density=0.6)
    return Model({'culms': pc}, foliage=leaves, colliders=[cyl_col((0, 0, 1.2), spread * 0.95, 1.4)])


def log_growth():
    C = Cards(15)
    for x, s in ((-0.8, 1), (0.1, -1), (0.9, 1)):
        C.rosette((x, 0.1 * s, 0.66), 6, 0.5, 0.18, 'fern', rise=(15, 70), segs=2)
    C.patch((-0.2, 0.05, 0.64), 0.7, 'creeper', curl=-0.10)
    return C


KIT = Kit('trees', palette=ENV_PALETTE, texture_res=4096, style={
    'tone': dict(steps=3, strength=0.10, warm=0.04, light=(0, 0, 1), top=0.05),
    'pixel': dict(res=1024, colors=64, contrast=1.08, saturation=1.10), 'outline': dict(width=0.014, color=(0.05, 0.04, 0.03))}, models={
    'giant': Model({'trunk': trunk(lambda: ribbed(U(tube(G_ROWS, 5), buttresses(7, 2.7, 2.0, 0.12, 0.5, 1), limbs(G_LIMBS, 0.22, 0.09), k=0.20), 0.035, 5.0), 1500, 0.040, mossy=0.5, ground=3.0, stretch=(6, 6, 0.8), pale=0.35)},
                   foliage=giant_leaves, colliders=[cyl_col((0, 0, 0.5), 0.95, 0.8), cyl_col((0, 0, 4.0), 0.52, 4.2)]),
    'fig': Model({'trunk': trunk(lambda: ribbed(fig_trunk(), 0.016, 8.0), 1500, 0.030, mossy=0.45, ground=1.5, stretch=(9, 9, 1.4))}, foliage=fig_leaves,
                 colliders=[cyl_col((0, 0, 1.7), 0.62, 2.0)] + [cyl_col((x, y, h / 2), 0.10, h / 2) for x, y, h in F_PROPS]),
    'tree_a': Model({'trunk': trunk(lambda: ribbed(U(tube(M_ROWS, 6), buttresses(4, 0.7, 0.6, 0.06, 0.2, 2), limbs(M_LIMBS, 0.10, 0.045), k=0.07), 0.016, 9.0), 620, 0.020, mossy=0.45, seed=2)},
                    foliage=mid_leaves(['canopy_lit', 'canopy_deep'], 2), colliders=[cyl_col((0, 0, 1.7), 0.24, 1.9)]),
    'tree_b': Model({'trunk': trunk(lambda: moved(ribbed(U(tube(M_ROWS, 6), limbs(M_LIMBS, 0.09, 0.04), k=0.07), 0.012, 9.0), rot((0, 0, 1), 0)), 520, 0.020, mossy=0.25, seed=5, pale=0.6)},
                    foliage=mid_leaves(['canopy_fine', 'canopy_fine', 'canopy_lit'], 6, False), colliders=[cyl_col((0, 0, 1.7), 0.22, 1.9)]),
    'sapling': Model({'trunk': trunk(lambda: tube([(0, 0, -0.15, 0.055), (0.05, 0.02, 1.0, 0.040), (0.08, 0, 2.3, 0.022)], 6), 70, 0.010, seed=7, mossy=0.2)}, foliage=sapling_leaves, colliders=[cyl_col((0.03, 0, 0.9), 0.08, 1.0)]),
    'palm_tall': palm([(0, 0, -0.3, 0.27), (0.10, 0, 0.7, 0.17), (0.55, 0.1, 3.6, 0.135), (0.75, 0.15, 6.6, 0.11)], 10),
    'palm_lean': palm([(0, 0, -0.3, 0.26), (0.45, 0, 0.5, 0.17), (2.0, 0.1, 2.5, 0.13), (3.0, 0.15, 4.9, 0.11)], 11),
    'palm_young': palm([(0, 0, -0.2, 0.19), (0.03, 0, 0.35, 0.14), (0.05, 0.02, 0.9, 0.11)], 16, n=11, length=2.1, dead=2, nuts=False),
    'fan_palm': fan_palm(),
    'banana': banana_plant(),
    'bamboo': bamboo_clump(),
    'log': Model({'wood': EnvPiece(sdf=lambda: hollow_log(), budget=420, lo_step=0.018, mat='env_bark', paint=bark('bark', (9, 1.1, 9), 0.7, seed=3, ground=0.2))},
                 foliage=log_growth, colliders=[box_col((0, 0, 0.28), (1.45, 0.30, 0.34))]),
    'stump': Model({'wood': EnvPiece(sdf=lambda: stump(), budget=360, lo_step=0.018, mat='env_bark', paint=bark('bark', (9, 9, 1.4), 0.5, seed=4))}, colliders=[cyl_col((0, 0, 0.28), 0.46, 0.36)]),
})
