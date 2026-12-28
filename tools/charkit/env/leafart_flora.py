"""The second foliage atlas, 'flora': leaves and flowers of the islands after the first (kits with leaf_atlas='flora'). Drawn like leafart's
sheet, whose painters it uses; every cell keeps its own small palette, so a sprite added here changes no other sprite's colours.
The clear teal (GLOW) shines by itself in the game (render/envkit.js keys on it)."""
import numpy as np
from .leafart import vary, cluster, pinnate, vine, grass, G

C = lambda *a: np.asarray(a, float)
SCARLET, BLOOD, ORANGE = (0.88, 0.17, 0.07), (0.55, 0.07, 0.06), (0.97, 0.45, 0.12)
GOLD, GOLD_LT, OCHRE, OLIVE, OLIVE_DK = (0.86, 0.64, 0.17), (0.97, 0.84, 0.40), (0.62, 0.41, 0.14), (0.45, 0.43, 0.14), (0.25, 0.25, 0.09)
INK, PLUM, ASH, BONE = (0.09, 0.08, 0.13), (0.19, 0.16, 0.26), (0.40, 0.41, 0.46), (0.80, 0.78, 0.72)
GLOW, GLOW_LT = (0.06, 0.86, 0.76), (0.55, 1.0, 0.92)
TEAL_DK = (0.05, 0.27, 0.28)
JADE_DK, JADE, SILVER, SILVER_LT = (0.10, 0.25, 0.22), (0.24, 0.47, 0.37), (0.55, 0.68, 0.58), (0.80, 0.87, 0.77)
CORAL, PEARL, PINK = (0.93, 0.45, 0.46), (0.98, 0.91, 0.87), (0.96, 0.66, 0.68)
CRIMSON, VIOLET, DUSK, DUSK_LT, AMBER = (0.66, 0.09, 0.17), (0.36, 0.17, 0.40), (0.20, 0.23, 0.17), (0.40, 0.42, 0.24), (0.84, 0.46, 0.11)


def flower(p, c, r, petals, col, eye, width=0.7, turn=0.0):
    """One open flower seen from the front."""
    for i in range(petals):
        p.leaf(c, turn + 360 * i / petals, r, r * width, vary(p.rng, col, 0.08, 0.02), peak=0.6, rib=False, contrast=0.16, n=7)
    for i in range(4):
        p.leaf(c, turn + 90 * i + 20, r * 0.42, r * 0.34, eye, rib=False, n=5)


def flowering(leaves, col, eye, n=16, r=0.13, petals=5, width=0.8, spread=0.36, n_leaves=34, **kw):
    """A leafy spray with open flowers on top."""
    base = cluster(leaves, **{'n': n_leaves, 'spread': 0.34, **kw})

    def f(p):
        base(p)
        for i in range(n):
            a, d = i * 2.4 + p.rng.uniform(-0.3, 0.3), spread * np.sqrt((i + 0.4) / n)
            flower(p, (np.cos(a) * d, 0.52 + np.sin(a) * d), r * p.rng.uniform(0.8, 1.15), petals, vary(p.rng, col, 0.08), eye, width, p.rng.uniform(0, 72))
    return f


def umbrella(cols, layers=5, n=15):
    """Fine feathered leaves in flat tiers (flame tree, rain tree): airy, with sky between."""
    def f(p):
        for k in range(layers):
            y = 0.20 + 0.60 * k / (layers - 1)
            wide = np.sqrt(1 - 0.75 * ((y - 0.5) / 0.32) ** 2)
            for i in range(n):
                x = (-0.42 + 0.84 * (i + p.rng.uniform(0.1, 0.9)) / n) * wide
                c = cols[min(len(cols) - 1, int((k + p.rng.uniform(0, 1)) / layers * len(cols)))]
                a = np.degrees(np.arctan2(x, 0.35)) + p.rng.uniform(-25, 25)
                L = p.rng.uniform(0.13, 0.20)
                r = np.radians(a)
                y1 = y + p.rng.uniform(-0.05, 0.05)
                p.line([(x * 0.8, y - 0.05), (x + np.sin(r) * L * 0.8, y1 + np.cos(r) * L * 0.8)], OLIVE_DK, 0.008)
                for j in range(6):
                    t = (j + 1) / 7
                    q = (x + np.sin(r) * L * t, y1 + np.cos(r) * L * t)
                    for s in (-1, 1):
                        p.leaf(q, a + s * 62, 0.075 * (1.15 - 0.5 * t), 0.030, vary(p.rng, c), rib=False, n=5)
    return f


def blade(col, edge=None, ribs=3, width=0.86, peak=0.35):
    """One long strap leaf (screw pine, ti plant, agave)."""
    def f(p):
        if edge is not None:
            p.leaf((0, 0.0), 0, 0.985 * p.asp, width, edge, peak=peak, rib=False, n=26)
        p.leaf((0, 0.0), 0, 0.96 * p.asp, width * (0.78 if edge is not None else 1), col, peak=peak, contrast=0.30, n=26)
        for i in range(ribs):
            x = (i - (ribs - 1) / 2) * 0.17
            p.line([(x, 0.03), (x * 0.9, 0.5), (x * 0.25, 0.86)], C(*col) * 0.72, 0.03)
    return f


def disc(col, rim, veins=11, notch=True, eye=None):
    """A round floating leaf seen from above, centred in the cell."""
    def f(p):
        a = np.linspace(0.13 if notch else 0, 2 * np.pi - (0.13 if notch else 0), 40) + np.pi / 2
        r = 0.475 + 0.012 * np.sin(a * 7)
        ring = lambda k: np.concatenate([[(0, 0.5)], np.stack([np.cos(a) * r * k, 0.5 + np.sin(a) * r * k], 1)])
        p.poly(ring(1.0), rim)
        p.poly(ring(0.90), col)
        for i in range(8):                                                     # painted light: some wedges paler
            b = p.rng.uniform(0, 2 * np.pi)
            p.poly([(0, 0.5), (np.cos(b) * 0.40, 0.5 + np.sin(b) * 0.40), (np.cos(b + 0.35) * 0.40, 0.5 + np.sin(b + 0.35) * 0.40)], vary(p.rng, C(*col) * 1.10, 0.10))
        for i in range(veins):
            b = np.pi / 2 + 0.3 + (2 * np.pi - 0.6) * i / (veins - 1)
            p.line([(0, 0.5), (np.cos(b) * 0.42, 0.5 + np.sin(b) * 0.42)], C(*col) * 1.35 + 0.05, 0.014)
        if eye is not None:
            p.leaf((0, 0.46), 0, 0.09, 0.09, eye, rib=False)
    return f


def lotus(outer, inner, heart):
    """Lotus in flower from the side: three rows of cupped petals."""
    def f(p):
        p.line([(0, 0), (0, 0.3)], JADE_DK, 0.05)
        for n, spread, L, w, col in ((7, 82, 0.56, 0.26, outer), (6, 58, 0.62, 0.25, C(*outer) * 0.5 + C(*inner) * 0.5), (5, 30, 0.62, 0.24, inner)):
            for i in sorted(range(n), key=lambda i: -abs(i - (n - 1) / 2)):
                a = -spread + 2 * spread * i / (n - 1)
                p.leaf((np.sin(np.radians(a)) * 0.04, 0.24), a, L, w, vary(p.rng, col, 0.06, 0.02), bend=-np.radians(a) * 0.45, peak=0.55, contrast=0.13, n=10)
        for i in range(5):
            p.leaf((0, 0.30), -30 + 15 * i, 0.22, 0.05, heart, rib=False, n=5)
    return f


def carpet(cols, n=70, size=(0.13, 0.18), slim=0.5, fat=False):
    """Things fallen on the ground, seen from above."""
    def f(p):
        for i in range(n):
            a, r = p.rng.uniform(0, 2 * np.pi), 0.42 * np.sqrt(p.rng.uniform(0, 1))
            L = p.rng.uniform(*size)
            p.leaf((np.cos(a) * r, 0.5 + np.sin(a) * r), p.rng.uniform(0, 360), L, L * slim, vary(p.rng, cols[i % len(cols)]), n=7, rib=not fat)
    return f


def glow_mat(p):
    """Creeping threads of living light over black leaf mould, with small caps."""
    for i in range(13):
        a = i * 2.4
        pts = [(0, 0.5)]
        for k in range(5):
            a += p.rng.uniform(-0.7, 0.7)
            pts.append((np.clip(pts[-1][0] + np.cos(a) * 0.09, -0.46, 0.46), np.clip(pts[-1][1] + np.sin(a) * 0.09, 0.04, 0.96)))
        p.line(pts, TEAL_DK, 0.035)
        p.line(pts, GLOW, 0.012)
        for q in pts[2:]:
            r = p.rng.uniform(0.018, 0.045)
            p.leaf((q[0], q[1] - r), 0, r * 2, r * 2, GLOW if i % 3 else GLOW_LT, rib=False, n=6)


def weeping(p):
    """Black fig: long threads with narrow leaves, hanging (attachment at y = 1)."""
    for k in range(5):
        x0, L = -0.34 + 0.17 * k + p.rng.uniform(-0.04, 0.04), p.rng.uniform(0.62, 1.0)
        y = np.linspace(1, 1 - L, 18)
        x = x0 + 0.05 * np.sin(y * 9 + k)
        p.line(np.stack([x, y], 1), INK, 0.025)
        for i in range(24):
            t = p.rng.uniform(0.03, 0.98)
            c = [INK, PLUM, PLUM, C(*ASH) * 0.8][int(p.rng.integers(4))]
            p.leaf((np.interp(1 - t * L, y[::-1], x[::-1]), 1 - t * L), p.rng.choice((-1, 1)) * p.rng.uniform(145, 172), 0.34 * p.rng.uniform(0.6, 1.0), 0.09, vary(p.rng, c), n=6)


def thread_lights(p):
    """Hanging threads with beads of light."""
    for k in range(4):
        x0, L = -0.30 + 0.2 * k, p.rng.uniform(0.5, 1.0)
        y = np.linspace(1, 1 - L, 14)
        x = x0 + 0.04 * np.sin(y * 11 + k)
        p.line(np.stack([x, y], 1), TEAL_DK, 0.03)
        for t in np.linspace(0.15, 0.97, 9):
            r = p.rng.uniform(0.04, 0.09)
            q = 1 - t * L
            p.leaf((np.interp(q, y[::-1], x[::-1]), q - r / p.asp), 0, r * 2, r * 1.7, GLOW if p.rng.random() < 0.7 else GLOW_LT, rib=False, n=6)


def plume(cols, head):
    """Tall grass with feathery heads."""
    base = grass(cols, n=30, w=0.05)

    def f(p):
        base(p)
        for i in range(7):
            x, a = p.rng.uniform(-0.28, 0.28), 0
            tip = (x * 1.35, p.rng.uniform(0.70, 0.92))
            p.line([(x * 0.6, 0), tip], OCHRE, 0.018)
            for j in range(18):
                t = j / 18
                for s in (-1, 1):
                    p.leaf((tip[0] - x * 0.35 * t, tip[1] - 0.24 * t), s * (18 + 22 * t), 0.13, 0.030, vary(p.rng, head), rib=False, n=5)
    return f


def torch(p):
    """Torch ginger: a tall stalk with one waxy red cone."""
    p.line([(0, 0), (0, 0.72)], G['stem'], 0.09)
    for k in range(6):
        for s in (-1, 1):
            p.leaf((0, 0.66 + k * 0.035), s * (80 - k * 12), 0.40 - k * 0.03, 0.20, vary(p.rng, (0.86, 0.14, 0.20) if k % 2 else (0.95, 0.34, 0.36), 0.07), peak=0.6, contrast=0.2, n=8)


def thorn_spray(p):
    """Bare black twigs with long thorns."""
    for i in range(9):
        a, q = np.radians(-75 + 150 * i / 8 + p.rng.uniform(-8, 8)), np.array([0.0, 0.02])
        for k in range(6):
            a += p.rng.uniform(-0.45, 0.45)
            n = q + np.array([np.sin(a), np.cos(a)]) * 0.14
            p.line([q, n], vary(p.rng, PLUM), 0.030 - 0.003 * k)
            for s in (-1, 1):
                p.leaf(q * 0.5 + n * 0.5, np.degrees(a) + s * 60, 0.09, 0.022, ASH, rib=False, n=4)
            q = n


FLORA = {
    # long ones
    'weep':          ((128, 384), weeping),
    'light_threads': ((96, 384), thread_lights),
    'gold_vine':     ((96, 384), vine(OCHRE, GOLD)),
    'dusk_vine':     ((96, 384), vine(VIOLET, AMBER)),
    'pandan':        ((64, 384), blade((0.33, 0.50, 0.20), (0.55, 0.64, 0.30))),
    'agave':         ((80, 384), blade((0.52, 0.56, 0.36), (0.80, 0.50, 0.22))),
    'ti_red':        ((96, 384), blade(CRIMSON, (0.93, 0.33, 0.36), 5)),
    'nipa':          ((192, 384), pinnate(JADE, SILVER, n=26, width=0.085, droop=0.25, ang=50, length=0.56)),
    'ash_fern':      ((128, 384), pinnate(PLUM, ASH, n=34, width=0.085, droop=0.2, ang=74, length=0.50, start=0.05)),
    'gold_fern':     ((128, 384), pinnate(OLIVE, GOLD, n=34, width=0.085, droop=0.2, ang=74, length=0.50, start=0.05)),
    'lush_fern':     ((128, 384), pinnate(G['deep'], G['lit'], n=36, width=0.080, droop=0.3, ang=70, length=0.52, start=0.05)),
    # crowns
    'flame':         ((256, 256), flowering([OLIVE_DK, OLIVE, (0.62, 0.20, 0.10), (0.85, 0.42, 0.14)], (0.86, 0.31, 0.12), GOLD_LT, n=30, r=0.13, petals=5, width=0.85, spread=0.40)),
    'flame_green':   ((256, 256), umbrella([OLIVE_DK, OLIVE, (0.55, 0.55, 0.18), SCARLET, ORANGE])),
    'gold_canopy':   ((256, 256), cluster([OLIVE_DK, OCHRE, GOLD, GOLD, GOLD_LT], n=80, size=(0.13, 0.20), slim=0.6)),
    'gold_bamboo':   ((256, 256), cluster([OLIVE, OLIVE, GOLD, GOLD_LT], n=95, size=(0.20, 0.32), slim=0.16)),
    'rain_canopy':   ((256, 256), umbrella([G['deep'], G['mid'], G['mid'], G['lit'], G['lime']], layers=6, n=17)),
    'ink_canopy':    ((256, 256), cluster([INK, INK, PLUM, PLUM, C(*ASH) * 0.75], n=70, size=(0.16, 0.25), slim=0.42)),
    'thorns':        ((256, 256), thorn_spray),
    'silver_canopy': ((256, 256), cluster([JADE_DK, JADE, JADE, SILVER, SILVER_LT], n=80, size=(0.15, 0.22), slim=0.46)),
    'dusk_canopy':   ((256, 256), cluster([DUSK, DUSK, VIOLET, DUSK_LT, (0.60, 0.42, 0.24)], n=80, size=(0.15, 0.23), slim=0.45)),
    'king_gold':     ((256, 256), cluster([(0.48, 0.20, 0.16), (0.60, 0.42, 0.24), (0.72, 0.57, 0.28), (0.72, 0.57, 0.28), (0.84, 0.74, 0.46)], n=80, size=(0.15, 0.22), slim=0.66)),
    'croton':        ((256, 256), cluster([VIOLET, CRIMSON, CRIMSON, (0.88, 0.30, 0.16), GOLD], n=60, size=(0.20, 0.30), slim=0.34)),
    'frangipani':    ((256, 256), flowering([(0.20, 0.31, 0.13), (0.33, 0.46, 0.18), (0.50, 0.60, 0.26)], (1.0, 0.95, 0.82), (0.98, 0.72, 0.14), n=11, r=0.145, petals=5, width=0.62, spread=0.27, n_leaves=26, slim=0.36, size=(0.30, 0.42))),
    # water
    'lotus_leaf':    ((256, 256), disc((0.30, 0.52, 0.40), SILVER, 15, notch=False, eye=SILVER_LT)),
    'lily_pad':      ((192, 192), disc((0.27, 0.46, 0.36), CORAL, 11)),
    'lotus_pink':    ((160, 160), lotus(CORAL, PEARL, GOLD)),
    'lotus_red':     ((160, 160), lotus((0.60, 0.05, 0.14), (0.95, 0.36, 0.32), GOLD_LT)),
    'sea_grass':     ((160, 256), grass([JADE_DK, JADE, SILVER], n=30, w=0.075)),
    # tufts and ground
    'dry_grass':     ((192, 128), grass([OCHRE, GOLD, GOLD, GOLD_LT], n=52)),
    'plume':         ((192, 256), plume([OCHRE, GOLD, GOLD_LT], (0.90, 0.79, 0.58))),
    'ash_grass':     ((192, 128), grass([INK, PLUM, ASH, BONE], n=44)),
    'dusk_grass':    ((192, 128), grass([VIOLET, DUSK_LT, AMBER, GOLD], n=52)),
    'torch':         ((96, 256), torch),
    'petals':        ((192, 192), carpet([SCARLET, SCARLET, BLOOD, ORANGE], 60, (0.09, 0.13), 0.75, True)),
    'gold_litter':   ((192, 192), carpet([GOLD, AMBER, GOLD_LT, CRIMSON, GOLD], 80, (0.12, 0.17), 0.62)),
    'bone_litter':   ((192, 192), carpet([ASH, BONE, PLUM, INK], 60, (0.10, 0.18), 0.26)),
    'glow_mat':      ((256, 256), glow_mat),
}
