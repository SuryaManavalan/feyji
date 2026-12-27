"""Overgrown temple ruins, first centuries CE: laterite cores, sandstone dressings, corbelled gate, octagonal
lotus columns. Blocks laid dry; nothing uses a true arch or mortar."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit.env import *
use_palette(ENV_PALETTE)

SAND, LAT = 'sandstone', 'laterite'


def built_stone(M, budget, base=SAND, step=0.018, relief=None, spots=(), seed=0, cage=None, laid=True, **kw):
    """Masonry piece from Members: rounded, eroded, chipped, each block in its own tone."""
    def sdf():
        f = weathered(M.sdf(wear=0), 0.016, 5.5, seed)
        f = displace(f, lambda p: 0.006 * fbm(p * 24, 2, seed=seed + 1))
        f = displace(f, relief) if relief else f
        return bites(f, spots, seed=seed) if spots else f
    if base == LAT:
        kw.setdefault('pores', 0.7)
    if laid:                                       # many blocks: one clean box each; a lone stone is decimated from its sculpt
        return EnvPiece(sdf=sdf, low=lambda: M.low_blocks(seed=seed), lo_step=step, paint=stone(base, M, seed=seed, **kw), cage=0.045, ray=0.40, crisp=False)
    return EnvPiece(sdf=sdf, budget=budget, lo_step=step, paint=stone(base, M, seed=seed, **kw), cage=cage)


def carved(sdf, budget, step=0.014, base=SAND, seed=0, amp=0.008, **kw):
    return EnvPiece(sdf=lambda: weathered(sdf(), amp, 7.0, seed), budget=budget, lo_step=step, paint=stone(base, seed=seed, **kw))


def single(half, seed, base=SAND, spots=(), budget=90, **kw):
    M = Members(seed).block((0, 0, half[2]), half, r=0.03)
    return Model({'stone': built_stone(M, budget, base, 0.013, spots=spots, seed=seed, laid=False, **kw)}, colliders=[box_col((0, 0, half[2]), half)])


# ---- walls
wall = course_wall(3.0, 2.2, 0.55, seed=1)
wall_broken = course_wall(3.0, 2.2, 0.55, seed=2, top=lambda x: 1.75 - 0.62 * (x + 1.5) + 0.18 * np.sin(x * 5))
wall_low = course_wall(2.4, 0.95, 0.50, seed=3)
wall_window = course_wall(3.0, 2.2, 0.55, seed=6, hole=lambda x, z: abs(x) < 0.52 and 0.80 < z < 1.62)


def front_only(relief, y):
    """Keep a carved relief to the faces looking along Y."""
    return lambda p: relief(p) * (np.abs(p[:, 1]) > y)


def ink(relief, y):
    """Dirt in the sunk parts of a relief, so carving reads at game distance."""
    return lambda pt: pt.blend((relief(pt.v) < -0.05) * (np.abs(pt.v[:, 1]) > y) * 0.6, 'soot')


def frieze():
    M = Members(5).block((0, 0, 0.17), (1.05, 0.30, 0.20), r=0.02)
    return M


def rubble():
    M, rng = Members(8), np.random.default_rng(8)
    for i in range(13):
        a, d = i * 2.4, 0.16 + 0.27 * np.sqrt(i)
        h = np.array([rng.uniform(0.14, 0.30), rng.uniform(0.12, 0.22), rng.uniform(0.10, 0.17)])
        z = 0.10 + 0.42 * max(0, 1 - d / 0.95)
        M.block((np.cos(a) * d, np.sin(a) * d, z), h, R=rot((rng.normal(), rng.normal(), 0.2), rng.uniform(5, 38)) @ rot((0, 0, 1), rng.uniform(0, 180)), r=0.03)
    return M


def rubble_stack():
    """Fallen blocks somebody has piled up again: a rough cairn."""
    M, rng = Members(9), np.random.default_rng(9)
    z = 0.0
    for n, r in ((4, 0.42), (3, 0.30), (2, 0.18), (1, 0.0)):
        h = rng.uniform(0.13, 0.16)
        for i in range(n):
            a = 2 * np.pi * i / n + n
            M.block((np.cos(a) * r, np.sin(a) * r, z + h + rng.normal(0, 0.008)), (rng.uniform(0.25, 0.32), rng.uniform(0.19, 0.25), h),
                    R=rot((rng.normal(), rng.normal(), 0), rng.normal(0, 2.5)) @ rot((0, 0, 1), np.degrees(a) + 90 + rng.normal(0, 9)), r=0.03)
        z += 2 * h
    return M


arch, arch_broken = corbel_arch(seed=3), corbel_arch(seed=7, broken=True)
PIER = 1.5 / 2 + 0.75 / 2


def arch_cols(m, right):
    c = [box_col((-PIER, 0, 1.05), (0.375, 0.475, 1.2))]
    if right:
        c += [box_col((PIER, 0, 1.05), (0.375, 0.475, 1.2)), box_col((0, 0, m.top + 0.24), (1.31, 0.45, 0.30))]
        c += [box_col((s * 0.88, 0, (2.2 + m.top) / 2), (0.55, 0.46, (m.top - 2.2) / 2 + 0.02)) for s in (-1, 1)]
    else:
        c += [box_col((PIER, 0, 0.5), (0.375, 0.475, 0.72)), box_col((-0.95, 0, 2.45), (0.50, 0.45, 0.4))]
    return c


def lintel_relief():
    return scroll_relief(2.36, 2.66)


# ---- columns
whole = lambda: U(column_base(), column_shaft(), column_capital(), k=0.006)
SNAP = (0, 0, 1.55)


def toppled():
    """The shaft lies in two drums beside its own capital."""
    a = INT(column_shaft(z0=0.0, z1=2.2), slab((0, 0, 0.55), (0.12, 0.1, 1), 0.50), k=0.02)
    b = INT(column_shaft(z0=0.0, z1=2.2), slab((0, 0, 1.62), (-0.1, 0.12, 1), 0.52), k=0.02)
    lay = rot((0, 1, 0), 90)
    cap = moved(column_capital(z=0.0), rot((1, 0, 0.3), 152), (1.62, 0.46, 0.34))
    return U(moved(a, rot((0, 0, 1), 6) @ lay, (-1.35, 0, 0.20)), moved(b, rot((0, 0, 1), -13) @ lay, (-1.10, 0.10, 0.21)), cap)


YONI_TOP, SOCKET = 0.62, 0.18                       # height of the slab; depth of the hole (src/content/sites.js seats the lingam in it)


def yoni():
    """Shrine base (yoni pitha): square moulded plinth with a lotus band, a slab with a raised lip and a channel round the
    top that drains through a spout on +X, and a square socket for the lingam."""
    T = YONI_TOP
    f = turned([(0.62, -0.15), (0.62, 0.08), (0.56, 0.11), (0.56, 0.16), (0.47, 0.20), (0.44, 0.24), (0.44, 0.34), (0.47, 0.38), (0.57, 0.43),
                (0.57, 0.47), (0.60, 0.49), (0.60, T)], 4)
    f = displace(f, lambda p: -0.014 * (np.abs(p[:, 2] - 0.29) < 0.055) * (np.abs(np.sin(p[:, 0] * 22) * np.sin(p[:, 1] * 22 + 1.57)) > 0.35))

    def spout(p):                                   # tapers from the slab to a blunt lip
        t = np.clip((p[:, 0] - 0.5) / 0.52, 0, 1)
        d = np.stack([np.abs(p[:, 1]) - (0.17 - 0.075 * t), np.abs(p[:, 2] - (T - 0.075 + 0.012 * t)) - (0.075 - 0.012 * t), p[:, 0] - 1.02, 0.3 - p[:, 0]], 1)
        return d.max(1) * 0.9
    ring = SUB(box((0, 0, T), (0.515, 0.515, 0.045), 0.008), box((0, 0, T), (0.405, 0.405, 0.2), 0.008), k=0.004)
    drain = box((0.80, 0, T), (0.36, 0.045, 0.045), 0.008)
    return SUB(U(f, spout, k=0.02), U(ring, drain, box((0, 0, T), (0.17, 0.17, SOCKET), 0.006)), k=0.006)


def lingam():
    """Shrine stone in its three parts: square foot (hidden in the socket), octagonal middle, round shaft with a domed top.
    About the size of those found at Oc Eo, a little stouter so it reads from a distance. Stands on z = 0."""
    foot = box((0, 0, 0.16), (0.150, 0.150, 0.16), 0.012)
    octo = turned([(0.150, 0.30), (0.150, 0.56)], 8)
    shaft = turned([(0.150, 0.55), (0.153, 0.80), (0.150, 0.92), (0.132, 1.00), (0.098, 1.05), (0.050, 1.077), (0.0, 1.085)])
    return U(foot, octo, shaft, k=0.008)


# ---- growth on the stones
def ivy(edge, n, seed, y=0.31, length=(0.6, 1.4)):
    """Strands spilling over a wall's top edge on both faces. edge(x) -> height."""
    def f():
        C = Cards(seed)
        for i in range(n):
            x = C.rng.uniform(-1.35, 1.35)
            s, z = C.rng.choice((-1, 1)), edge(x)
            L = C.rng.uniform(*length)
            C.drape([(x, -s * 0.12, z + 0.05), (x, s * 0.20, z + 0.06), (x + 0.03, s * (y + 0.02), z - 0.10), (x + 0.02, s * (y + 0.03), z - L * 0.55),
                     (x + C.rng.uniform(-0.1, 0.1), s * (y + 0.02), z - L)], C.rng.uniform(0.34, 0.50), 'vine', side=(s, 0, 0), sway=0.02)
        for i in range(n // 2):
            x = C.rng.uniform(-1.3, 1.3)
            C.rosette((x, 0, edge(x)), 5, 0.42, 0.16, 'fern', rise=(20, 70), segs=2)
        return C
    return f


def fig():
    """A strangler fig has taken the column: its leaves spill out above the capital."""
    C = Cards(4)
    C.crown((0.05, 0.0, 3.75), (1.05, 1.0, 0.72), 30, 1.05, ['canopy_deep', 'canopy_lit'])
    for i in range(6):
        a = i * 1.05
        C.hanging((0.75 * np.cos(a), 0.75 * np.sin(a), 3.5), C.rng.uniform(0.8, 1.7), 0.36, C.rng.choice(['vine', 'roots']))
    return C


KIT = Kit('ruins', palette=ENV_PALETTE, texture_res=4096, style={
    'tone': dict(steps=3, strength=0.12, warm=0.04, light=(0, 0, 1), top=0.06),
    'pixel': dict(res=2048, colors=64, contrast=1.08, saturation=1.10), 'outline': dict(width=0.014, color=(0.05, 0.04, 0.03))}, models={
    'block': single((0.40, 0.27, 0.24), 21),
    'block_long': single((0.75, 0.27, 0.24), 22, spots=[((0.75, -0.27, 0.48), 0.16)], budget=130),
    'block_cube': single((0.34, 0.34, 0.33), 23, base=LAT),
    'block_broken': single((0.46, 0.30, 0.25), 24, spots=[((0.42, 0.25, 0.46), 0.30), ((-0.46, -0.3, 0.5), 0.15)], budget=170, mossy=0.65),
    'frieze': Model({'stone': built_stone(frieze(), 150, step=0.012, laid=False, relief=front_only(scroll_relief(0.05, 0.31, 0.022, 0.42), 0.24), extra=ink(scroll_relief(0.05, 0.31, -1, 0.42), 0.24), seed=25, mossy=0.35)},
                    colliders=[box_col((0, 0, 0.17), (1.05, 0.31, 0.20))]),
    'rubble': Model({'stone': built_stone(rubble(), 620, seed=26, mossy=0.6)}, colliders=[hull_col()]),
    'cairn': Model({'stone': built_stone(rubble_stack(), 460, LAT, step=0.015, laid=False, seed=27, mossy=0.45)}, colliders=[hull_col(hi=(9, 9, 0.62)), hull_col(lo=(-9, -9, 0.55))]),
    'wall': Model({'stone': built_stone(wall, 700, LAT, seed=1)}, foliage=ivy(lambda x: 2.2, 7, 1), colliders=[box_col((0, 0, 1.02), (1.5, 0.275, 1.16))]),
    'wall_window': Model({'stone': built_stone(wall_window, 700, LAT, seed=6)}, foliage=ivy(lambda x: 2.2, 4, 6),
                         colliders=[box_col((-1.02, 0, 1.02), (0.48, 0.275, 1.16)), box_col((1.02, 0, 1.02), (0.48, 0.275, 1.16)),
                                    box_col((0, 0, 0.33), (0.6, 0.275, 0.47)), box_col((0, 0, 1.92), (0.6, 0.275, 0.26))]),
    'wall_broken': Model({'stone': built_stone(wall_broken, 560, LAT, seed=2, mossy=0.6)}, foliage=ivy(lambda x: max(0.5, 1.9 - 0.62 * (x + 1.5)), 4, 2, length=(0.4, 0.9)),
                         colliders=[box_col((-1.0, 0, 0.82), (0.5, 0.275, 0.92)), box_col((0, 0, 0.42), (0.5, 0.275, 0.52)), box_col((1.0, 0, 0.12), (0.5, 0.275, 0.26))]),
    'wall_low': Model({'stone': built_stone(wall_low, 330, LAT, seed=3, mossy=0.6)}, colliders=[box_col((0, 0, 0.44), (1.2, 0.25, 0.56))]),
    'arch': Model({'stone': built_stone(arch, 900, seed=3, relief=front_only(lintel_relief(), 0.38))},
                  foliage=ivy(lambda x: arch.top + 0.30, 6, 3, y=0.46, length=(0.5, 1.2)), colliders=arch_cols(arch, True)),
    'arch_broken': Model({'stone': built_stone(arch_broken, 560, seed=7, mossy=0.6)}, colliders=arch_cols(arch_broken, False)),
    'steps': Model({'stone': built_stone(stairs(), 520, seed=30, mossy=0.5)},
                   colliders=[box_col((0, 0.17 * i, 0.10 * (i + 1) - 0.06), (1.1, 0.85 - 0.17 * i, 0.10 * (i + 1) + 0.03)) for i in range(5)]
                   + [box_col((s * 1.27, 0, 0.42), (0.16, 0.90, 0.58)) for s in (-1, 1)]),
    'paving': Model({'stone': built_stone(paving(), 420, seed=31, mossy=0.7, ground=0.25)}, colliders=[box_col((0, 0, 0.0), (1.24, 1.24, 0.09))]),
    'pillar': Model({'stone': carved(whole, 620, seed=32)}, colliders=[box_col((0, 0, 0.15), (0.40, 0.40, 0.32)), cyl_col((0, 0, 1.6), 0.27, 1.3), box_col((0, 0, 2.98), (0.39, 0.39, 0.15))]),
    'pillar_broken': Model({'stone': carved(lambda: broken_above(whole(), SNAP, (0.35, 0.2, 1), 0.10, 5.0, 3), 420, seed=33, mossy=0.65)},
                           colliders=[box_col((0, 0, 0.15), (0.40, 0.40, 0.32)), cyl_col((0, 0, 0.95), 0.27, 0.62)]),
    'pillar_fallen': Model({'stone': carved(toppled, 640, seed=34, mossy=0.7)}, colliders=[box_col((-0.80, 0.03, 0.2), (0.52, 0.22, 0.24), 6), box_col((0.52, -0.25, 0.2), (0.54, 0.22, 0.24), -13), ball_col((1.6, 0.4, 0.22), 0.36)]),
    'pillar_fig': Model({'stone': carved(whole, 520, seed=35, mossy=0.75),
                         'roots': EnvPiece(sdf=lambda: ribbed(strangler([(0, 0, -0.2, 0.40), (0, 0, 0.6, 0.30), (0, 0, 2.6, 0.25), (0, 0, 3.15, 0.42), (0, 0, 3.6, 0.10)], 10, 0.062, 5, 1.9), 0.006, 14), budget=900,
                                           lo_step=0.015, mat='env_bark', paint=bark('bark', (16, 16, 3), 0.3, seed=2))}, foliage=fig,
                        colliders=[box_col((0, 0, 0.15), (0.45, 0.45, 0.32)), cyl_col((0, 0, 1.6), 0.36, 1.5)]),
    'yoni': Model({'stone': carved(yoni, 560, 0.011, seed=36, amp=0.004, mossy=0.35)},
                  colliders=[box_col((0, 0, 0.235), (0.59, 0.59, 0.385)), box_col((0.80, 0, 0.545), (0.21, 0.12, 0.075))]),
    'lingam': Model({'stone': carved(lingam, 420, 0.009, seed=41, amp=0.0015, mossy=0.0, streaks=0.1, lichen=0.05)},          # boxes: it lies on its side
                    colliders=[box_col((0, 0, 0.16), (0.15, 0.15, 0.16)), box_col((0, 0, 0.44), (0.143, 0.143, 0.12)), box_col((0, 0, 0.81), (0.135, 0.135, 0.25))]),
    'stele': Model({'stone': carved(stele, 240, 0.0105, seed=37, amp=0.004, mossy=0.3, streaks=0.25, extra=lambda pt: pt.blend((inscription(0.42 * 0.80, 1.75 * 0.22, 1.75 * 0.80, -0.13 * 0.6)(pt.v) > 0) * 0.75, 'soot'))}, colliders=[box_col((0, 0, 0.8), (0.42, 0.13, 0.95)), box_col((0, 0, 0.05), (0.56, 0.31, 0.17))]),
})
