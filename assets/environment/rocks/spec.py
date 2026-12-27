"""Rocks: river boulders, slabs, stacks, a cliff piece and a karst pinnacle, shared by every outdoor level."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit.env import *
use_palette(ENV_PALETTE)


def rock(sdf, budget, step, cols, base='basalt', seed=0, **kw):
    return Model({'rock': EnvPiece(sdf=sdf, budget=budget, lo_step=step, paint=stone(base, seed=seed, **kw))}, colliders=cols)


def pebbles():
    rng = np.random.default_rng(5)
    parts = []
    for i in range(9):
        a, d = i * 2.4, 0.13 + 0.10 * i ** 0.75
        s = rng.uniform(0.06, 0.15)
        parts.append(boulder((s * 1.25, s, s * 0.7), (np.cos(a) * d, np.sin(a) * d, s * 0.35), 14, seed=20 + i, grain=0.006))
    return U(*parts)


def stack():
    return U(boulder((0.95, 0.80, 0.42), (0, 0, 0.26), seed=11), boulder((0.62, 0.70, 0.34), (0.12, -0.05, 0.92), seed=12),
             boulder((0.40, 0.36, 0.24), (-0.06, 0.05, 1.42), seed=13))


KIT = Kit('rocks', palette=ENV_PALETTE, models={
    'boulder_a': rock(lambda: boulder((1.05, 0.85, 0.72), (0, 0, 0.42), seed=1), 260, 0.022, [hull_col()], seed=1, mossy=0.55),
    'boulder_b': rock(lambda: boulder((0.72, 0.90, 0.95), (0, 0, 0.60), 18, seed=2, strata=0.05), 260, 0.020, [hull_col()], seed=2, mossy=0.45),
    'boulder_c': rock(lambda: boulder((0.50, 0.42, 0.34), (0, 0, 0.18), 16, seed=3), 140, 0.012, [hull_col()], seed=3, mossy=0.5),
    'boulder_big': rock(lambda: U(boulder((2.0, 1.6, 1.45), (0, 0, 0.80), 26, seed=4, lump=0.09), boulder((1.0, 0.9, 0.7), (1.55, -0.75, 0.32), seed=5), k=0.08),
                        480, 0.036, [hull_col(hi=(1.35, 9, 9)), hull_col(lo=(1.0, -9, -9), hi=(9, 0.1, 1.05))], seed=4, mossy=0.6, ground=1.0),
    'slab': rock(lambda: boulder((1.35, 0.95, 0.30), (0, 0, 0.17), 20, seed=6, lump=0.04, strata=0.05), 220, 0.022, [hull_col()], seed=6, mossy=0.6),
    'stack': rock(stack, 420, 0.022, [hull_col(hi=(9, 9, 0.70)), hull_col(lo=(-9, -9, 0.62), hi=(9, 9, 1.25)), hull_col(lo=(-9, -9, 1.20))], seed=7, mossy=0.5),
    'pebbles': rock(pebbles, 320, 0.007, [], seed=8, mossy=0.35),
    'cliff': rock(lambda: displace(U(*[boulder((w, 0.95, h), (x, y, h * 0.62), 24, seed=30 + i, strata=0.07, lump=0.08, cut=(0.86, 1.0))
                                       for i, (x, y, w, h) in enumerate([(-1.35, 0, 1.25, 1.9), (0.15, 0.12, 1.15, 2.45), (1.45, -0.05, 1.05, 1.6)])], k=0.10),
                                 lambda p: 0.06 * fbm(p * np.array([4, 4, 0.8]), 2, seed=9)),
                  760, 0.036, [hull_col(hi=(-0.65, 9, 9)), hull_col(lo=(-0.75, -9, -9), hi=(0.95, 9, 9)), hull_col(lo=(0.85, -9, -9))],
                  base='karst', seed=9, mossy=0.55, streaks=0.6),
    'karst': rock(lambda: karst(6.5, 1.15, seed=2), 700, 0.045, [cyl_col((0, 0, 1.6), 1.35, 2.0), cyl_col((0, 0, 4.2), 0.80, 1.2)], base='karst', seed=10, mossy=0.5, streaks=0.75, ground=1.5),
})
