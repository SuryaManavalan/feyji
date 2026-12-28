"""The drowned island: mangroves on stilt roots, nipa palms, lotus and water lilies, breathing roots, driftwood and barnacled rock."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit.env import *

PAL = {**ENV_PALETTE, **shades(mangrove=((0.45, 0.41, 0.38), (0.67, 0.64, 0.58), (0.24, 0.21, 0.21)), drift=((0.63, 0.63, 0.60), (0.83, 0.82, 0.77), (0.37, 0.38, 0.38)),
                               wetrock=((0.40, 0.45, 0.44), (0.60, 0.65, 0.62), (0.21, 0.25, 0.26))),
       'moss': (0.20, 0.38, 0.32), 'moss_lt': (0.40, 0.57, 0.47), 'lichen': (0.90, 0.60, 0.57), 'pearl': (0.92, 0.88, 0.82), 'coral': (0.90, 0.47, 0.45), 'weed': (0.12, 0.26, 0.22), 'soil': (0.23, 0.23, 0.22)}
use_palette(PAL)

MA = Limbs([[(0, 0, 1.3, 0.20), (0.08, 0.05, 2.3, 0.18), (-0.10, 0.10, 3.6, 0.14), (0.05, 0, 4.8, 0.10)]]).add(*stilts(12, 1.9, 1.7, 0.062, 2))
MA.grow((0.0, 0.05, 4.4), (0, 0, 1), 1.1, 0.10, levels=3, first=4, n=(2, 2), spread=50, up=0.1, wobble=0.2, shrink=0.95, seed=3)
MA.grow((-0.05, 0.1, 3.3), (0.9, -0.5, 0.5), 1.3, 0.08, levels=2, n=(2, 2), spread=45, up=0.15, seed=4)
MB = Limbs([[(0, 0, 0.9, 0.18), (0.5, 0.1, 1.6, 0.16), (1.3, 0.2, 2.4, 0.13), (1.7, 0.1, 3.3, 0.09)], [(0, 0, 0.9, 0.17), (-0.5, 0.3, 1.8, 0.14), (-1.0, 0.2, 2.9, 0.09)]]).add(*stilts(11, 1.35, 1.9, 0.055, 7))
MB.add(*[[(1.3 + dx * 0.3, 0.2 + dy * 0.3, 2.3, 0.045), (1.4 + dx, 0.2 + dy, 1.2, 0.04), (1.4 + dx * 1.3, 0.2 + dy * 1.3, -0.35, 0.035)] for dx, dy in ((0.3, 0.4), (0.6, -0.3), (-0.1, -0.5))])
MB.grow((1.65, 0.1, 3.1), (0.5, 0, 1), 0.95, 0.08, levels=2, first=3, n=(2, 2), spread=50, up=0.1, seed=8)
MB.grow((-1.0, 0.2, 2.8), (-0.5, 0.1, 1), 0.95, 0.08, levels=2, first=3, n=(2, 2), spread=50, up=0.1, seed=9)
mang = lambda L, r, n: (lambda C: (crowns(C, L.tips, r, ['silver_canopy'], n=n, size=1.35, flat=0.5, lift=0.12, sway=0.12, under=0.45)))
wet = lambda seed: (lambda v, tags, faces=None: _wet(bark('mangrove', (10, 10, 1.6), 0.10, seed=seed)(v, tags, faces), v))


def _wet(out, v):
    """The tide's mark: dark weed below, a pale crust above it."""
    col, r, m, a = out
    z = v[:, 2] + 0.10 * fbm(v * 3.0, 2, seed=5)
    w = np.clip((0.55 - z) / 0.12, 0, 1)[:, None] * 0.72
    c = (np.exp(-((z - 0.66) / 0.09) ** 2) * (fbm(v * 24, 2, seed=6) > -0.05))[:, None] * 0.8
    col = col * (1 - w) + np.array(PAL['weed']) * w
    return col * (1 - c) + np.array(PAL['pearl']) * c, r, m, a


def nipa(C):
    for i in range(3):                                                         # fronds straight out of the mud, no trunk
        a = i * 2.1
        C.rosette((np.cos(a) * 0.45, np.sin(a) * 0.45, -0.3), 8, 3.9 - 0.5 * i, 1.05, 'nipa', rise=(52, 84), droop=(52, 72), segs=5, fold=22, sway=0.26, tint=(0.8, 1.12), yaw0=i * 47)


SPIKES = Limbs(n=2)
rng = np.random.default_rng(4)
for i in range(26):
    a, d, h = i * 2.4, 1.15 * np.sqrt((i + 0.5) / 26), rng.uniform(0.16, 0.48)
    x, y = np.cos(a) * d, np.sin(a) * d
    SPIKES.add([(x, y, -0.25, 0.030), (x + rng.uniform(-0.03, 0.03), y, h * 0.6, 0.022), (x + rng.uniform(-0.05, 0.05), y + rng.uniform(-0.04, 0.04), h, 0.010)])
DRIFT = Limbs([[(-1.7, 0.1, 0.10, 0.24), (-0.6, 0, 0.26, 0.21), (0.6, 0.12, 0.42, 0.16), (1.8, 0.0, 0.85, 0.09)]])
DRIFT.grow((0.6, 0.1, 0.42), (0.5, 0.8, 0.7), 0.9, 0.09, levels=2, n=(2, 2), up=0.1, wobble=0.25, seed=2).grow((1.4, 0.0, 0.7), (0.6, -0.7, 0.8), 0.8, 0.07, levels=2, n=(2, 2), up=0.1, wobble=0.25, seed=3)
DRIFT.add(*[[(-1.55, 0.1, 0.18, 0.12), (-2.0, 0.1 + 0.45 * np.cos(a), 0.18 + 0.4 * np.sin(a), 0.07), (-2.15, 0.1 + 0.9 * np.cos(a), 0.18 + 0.75 * np.sin(a), 0.025)] for a in (0.3, 1.3, 2.2, 3.0)])


def reef(size, c, seed, top):
    return lambda: displace(boulder(size, c, 20, seed=seed, lump=0.08), barnacles(top, 0.55, 0.11, 0.035, seed))


KIT = flora_kit('flora_third', palette=PAL, models={
    'mangrove': Model({'wood': MA.piece(wet(1), rib=0.010, freq=11, step=0.024)}, foliage=leafy(mang(MA, 1.25, 17), 2), colliders=[cyl_col((0, 0, 1.0), 0.55, 1.2), cyl_col((0, 0.05, 3.0), 0.19, 1.2)]),
    'mangrove_low': Model({'wood': MB.piece(wet(2), rib=0.010, freq=11, step=0.022)}, foliage=leafy(mang(MB, 1.2, 17), 3), colliders=[cyl_col((0, 0, 0.7), 0.55, 0.9)]),
    'nipa': plant(nipa, 4),
    'breathers': Model({'roots': SPIKES.piece(wet(3), rib=0.004, freq=20, step=0.011, sides=(5, 5, 4), cage=0.02, ray=0.07)}),
    'driftwood': Model({'wood': DRIFT.piece(bark('drift', (1.0, 8, 8), 0.12, seed=4), rib=0.014, freq=9, step=0.020)}, colliders=[box_col((-0.2, 0.05, 0.25), (1.6, 0.20, 0.26))]),
    'tide_rock': Model({'rock': EnvPiece(sdf=reef((1.0, 0.8, 0.85), (0, 0, 0.40), 3, 0.75), budget=300, lo_step=0.020, paint=stone('wetrock', mossy=0.45, lichen=0.3, seed=5, extra=tide(0.75, 0.55, 0.11, 3)))}, colliders=[hull_col()]),
    'tide_stack': Model({'rock': EnvPiece(sdf=lambda: displace(U(karst(3.0, 0.75, seed=12), moved(karst(1.7, 0.5, seed=13), t=(-0.9, 0.3, 0)), k=0.12), barnacles(0.9, 0.5, 0.12, 0.035, 4)), budget=560, lo_step=0.030, paint=stone('wetrock', mossy=0.5, lichen=0.25, streaks=0.5, seed=6, extra=tide(0.9, 0.5, 0.12, 4)))},
                        colliders=[cyl_col((0, 0, 1.0), 0.85, 1.4), cyl_col((-0.9, 0.3, 0.5), 0.5, 0.9)]),
    'lotus': plant(lotus_bed('lotus_pink'), 7),
    'lilies': plant(lotus_bed('lotus_pink', leaves=0, flowers=2, spread=1.2, h=0.12, pads=13), 8),
    'sea_grass': plant(tufted('sea_grass', 6, 0.85, 1.15, 0.50), 9),
    'silver_bush': plant(bushy(['silver_canopy'], 0.70), 10),
})
