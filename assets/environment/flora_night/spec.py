"""The dark island: dead white trees, weeping black figs, thorn, ash ferns, basalt columns, and fungi that are the only light."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit.env import *

PAL = {**ENV_PALETTE, **shades(bonewood=((0.72, 0.70, 0.66), (0.90, 0.88, 0.83), (0.36, 0.35, 0.37)), ink=((0.15, 0.14, 0.18), (0.29, 0.27, 0.34), (0.065, 0.06, 0.08)),
                               basalt=((0.215, 0.215, 0.235), (0.37, 0.375, 0.39), (0.105, 0.105, 0.125))),
       'glow': (0.03, 0.84, 0.74), 'glow_lt': (0.45, 1.0, 0.90), 'cap': (0.13, 0.22, 0.27), 'stalk': (0.62, 0.66, 0.68),
       'moss': (0.12, 0.15, 0.17), 'moss_lt': (0.24, 0.28, 0.30), 'lichen': (0.55, 0.57, 0.58), 'soil': (0.09, 0.085, 0.10), 'heart': (0.80, 0.76, 0.68)}
use_palette(PAL)

BA = Limbs([[(0, 0, -0.4, 0.42), (0.10, 0, 0.8, 0.28), (-0.18, 0.12, 2.3, 0.23), (0.15, 0.0, 4.0, 0.18)]])
BA.grow((0.15, 0, 3.9), (0.2, 0.1, 1), 1.7, 0.16, levels=4, first=3, n=(2, 2), spread=36, up=0.05, wobble=0.30, shrink=0.72, thin=0.62, seed=5)
BA.grow((-0.12, 0.08, 2.5), (-1, 0.4, 0.5), 1.5, 0.12, levels=3, n=(2, 2), spread=40, up=0.1, wobble=0.32, shrink=0.7, seed=6)
BA.add([(0, 0, 0.35, 0.18), (0.7, 0.3, 0.12, 0.10), (1.2, 0.6, -0.15, 0.05)], [(0, 0, 0.35, 0.18), (-0.6, 0.4, 0.12, 0.11), (-1.2, 0.5, -0.15, 0.05)], [(0, 0, 0.35, 0.17), (0.0, -0.7, 0.12, 0.10), (0.2, -1.2, -0.15, 0.05)])
BB = Limbs([[(0, 0, -0.4, 0.34), (0.25, 0, 0.9, 0.24), (0.9, 0.1, 2.4, 0.17), (1.0, 0.3, 3.7, 0.11)], [(0.1, 0, 0.5, 0.20), (-0.45, 0.2, 1.7, 0.15), (-0.9, 0.0, 3.0, 0.10)]])
BB.grow((1.0, 0.3, 3.6), (0.4, 0.2, 1), 1.2, 0.10, levels=3, n=(2, 2), spread=42, up=0.0, wobble=0.34, seed=9)
BB.grow((-0.9, 0.0, 2.9), (-0.5, -0.3, 1), 1.1, 0.09, levels=3, n=(2, 2), spread=42, up=0.0, wobble=0.34, seed=10)

FROWS = [(0, 0, -0.3, 0.50), (0.05, 0, 1.2, 0.36), (-0.05, 0.05, 3.0, 0.32), (0, 0.1, 4.4, 0.24)]
FI = Limbs([FROWS])
for a, z, l in ((10, 3.4, 2.6), (95, 3.9, 2.4), (170, 3.2, 2.7), (250, 3.7, 2.5), (320, 4.3, 2.0)):
    FI.grow((0, 0.05, z), (np.cos(np.radians(a)), np.sin(np.radians(a)), 0.75), l, 0.16, levels=2, n=(2, 3), spread=38, up=-0.25, wobble=0.12, shrink=0.6, seed=a)


def fig_leaves(C):
    crowns(C, FI.tips, 1.15, ['ink_canopy'], n=13, size=1.35, flat=0.45, lift=0.1, sway=0.10, under=0.55)
    C.crown((0, 0.1, 5.3), (1.7, 1.7, 0.8), 24, 1.5, ['ink_canopy'], sway=0.10, under=0.55)
    pts = [FI.at(i, t) for i in range(1, len(FI.rows)) for t in (0.45, 0.8, 1.0)]
    strands(C, pts, 'weep', (1.6, 3.4), 0.95, 0.30, 4)
    strands(C, pts[1::6], 'light_threads', (0.9, 1.9), 0.42, 0.24, 3)


THORN = Limbs(n=5)
rng = np.random.default_rng(31)
for i in range(9):                                                              # arching canes, thorns along them
    a, L, h = i * 2.4, rng.uniform(0.7, 1.3), rng.uniform(0.6, 1.45)
    d, s = np.array([np.cos(a), np.sin(a), 0]), np.array([-np.sin(a), np.cos(a), 0]) * rng.uniform(-0.3, 0.3)
    b = -d * 0.35 * rng.uniform(0.3, 1)
    P = [(*(b - [0, 0, 0.2]), 0.050), (*(b + d * L * 0.3 + s + [0, 0, h * 0.85]), 0.042), (*(b + d * L * 0.8 + s * 1.6 + [0, 0, h]), 0.032), (*(b + d * L * 1.35 + s * 1.2 + [0, 0, h * 0.35]), 0.018)]
    THORN.add(P)
    for t in (0.36, 0.52, 0.68, 0.84):
        q, o = spline(P, 8)[int(t * 24)][:3], nrm(rng.normal(0, 1, 3) + [0, 0, 0.6])
        THORN.add([(*q, 0.022), (*(q + o * 0.09), 0.013), (*(q + o * 0.19), 0.003)])


def lit_caps(specs, budget, step, style='bell', brackets=()):
    """Mushrooms with dark caps and shining gills, rims and spots. specs: [(x, y, height, cap radius, cap height, stem radius, lean)]"""
    def sdf():
        return U(*[mushroom((x, y, 0), h, r, ch, sr, (np.cos(i * 2.1) * l, np.sin(i * 2.1) * l), style, i) for i, (x, y, h, r, ch, sr, l) in enumerate(specs)], *brackets, k=0.004)
    C0 = np.array([(x + np.cos(i * 2.1) * l, y + np.sin(i * 2.1) * l, h) for i, (x, y, h, r, ch, sr, l) in enumerate(specs)])
    R0 = np.array([s[3] for s in specs])

    def rule(v, tags, faces=None):
        pt = Paint(v, tags, faces).fill('stalk', rough=0.7)
        d = np.stack([np.linalg.norm(v - c, axis=1) / r for c, r in zip(C0, R0)])
        i = d.argmin(0)
        q = v - C0[i]
        rr, cap = np.hypot(q[:, 0], q[:, 1]) / R0[i], pt.tag('cap')
        pt.where(cap, 'cap', rough=0.4)
        pt.blend(cap * np.clip((rr - 0.80) / 0.12, 0, 1), 'glow')
        pt.blend(cap * (fbm(v * (3.4 / R0[i])[:, None], 2, seed=4) > 0.36), 'glow')
        pt.where(pt.tag('gill'), 'glow_lt', rough=0.6)
        pt.blend((~cap & ~pt.tag('gill')) * np.clip((v[:, 2] - C0[i][:, 2] * 0.45) / (C0[i][:, 2] * 0.5), 0, 1) * 0.75, 'glow')
        return pt.out()
    return EnvPiece(sdf=sdf, budget=budget, lo_step=step, mat='env_fungus', paint=rule, cage=step * 3, density=3.0 if step < 0.01 else 1.0)


def snag():
    return broken_above(ribbed(tube([(0, 0, -0.3, 0.42), (0.03, 0, 0.5, 0.30), (0.12, 0.05, 2.6, 0.22)], 5), 0.02, 9), (0.1, 0, 2.0), (0.5, 0.2, 1), 0.18, 5.0, 2)


SHELVES = [(0.2, 0.50, 0.26), (0.7, 0.85, 0.22), (-0.2, 1.15, 0.18), (2.4, 0.70, 0.24), (2.9, 1.10, 0.17), (4.4, 0.45, 0.21), (4.0, 1.35, 0.17), (0.5, 1.50, 0.12)]


def shelf_rule(v, tags, faces=None):
    pt = Paint(v, tags, faces).fill('cap', rough=0.6)
    r = np.hypot(v[:, 0] - 0.05, v[:, 1])
    pt.blend(np.clip((r - 0.36) / 0.07, 0, 1), 'glow')
    pt.where(pt.tag('gill'), 'glow_lt', rough=0.7)
    return pt.out()


hexes = lambda n, s, h, seed: [(np.cos(i * 2.4) * s * np.sqrt(i / n), np.sin(i * 2.4) * s * np.sqrt(i / n), 0.27 + 0.05 * np.sin(i * 5.1), h * (1 - 0.62 * np.sqrt(i / n)) * (0.85 + 0.3 * ((i * 7 + seed) % 5) / 5)) for i in range(n)]
dark = lambda seed: stone('basalt', mossy=0.15, lichen=0.10, streaks=0.2, edge=0.75, seed=seed)
bone = lambda seed: bark('bonewood', (7, 7, 0.8), 0.0, seed=seed)
KIT = flora_kit('flora_night', palette=PAL, glow=1.0, outline=dict(width=0.014, color=(0.018, 0.018, 0.03)), models={
    'bone_tree': Model({'wood': BA.piece(bone(1), rib=0.016, freq=8)}, colliders=trunk_col(BA, 3.2)),
    'bone_fork': Model({'wood': BB.piece(bone(2), rib=0.014, freq=9)}, colliders=trunk_col(BB, 1.6, 0.27)),
    'black_fig': Model({'wood': FI.piece(bark('ink', (8, 8, 1.2), 0.15, seed=3), rib=0.02, freq=7),
                        'roots': EnvPiece(sdf=lambda: strangler([(*r[:3], r[3] * 0.95) for r in FROWS], 9, 0.11, 3, 2.1), budget=900, lo_step=0.030, mat='env_bark', paint=bark('ink', (8, 8, 1.2), 0.2, seed=4), density=0.7)},
                       foliage=leafy(fig_leaves, 3), colliders=[cyl_col((0, 0, 1.7), 0.55, 2.0)]),
    'thorn': Model({'cane': THORN.piece(bark('ink', (14, 14, 3), 0.0, seed=5), rib=0.003, freq=20, k=0.01, step=0.010, cage=0.02, ray=0.07, sides=(4, 4, 3), bends=3)},
                   foliage=leafy(lambda C: [C.card((np.cos(a) * 0.3, np.sin(a) * 0.3, -0.03), (-np.sin(a), np.cos(a), 0), (np.cos(a) * 0.5, np.sin(a) * 0.5, 1), 1.25, 1.05, 'thorns', normal=(0, 0, 1), sway=(0, 0.02)) for a in (0.3, 2.3, 4.5)], 5)),
    'columns': Model({'rock': EnvPiece(sdf=lambda: prisms(hexes(13, 1.35, 3.6, 1), 1), budget=700, lo_step=0.028, paint=dark(6))}, colliders=[cyl_col((0, 0, 0.8), 1.35, 1.0), cyl_col((0, 0, 2.2), 0.55, 0.8)]),
    'column_steps': Model({'rock': EnvPiece(sdf=lambda: prisms(hexes(9, 1.15, 1.15, 3), 7, 0.03), budget=440, lo_step=0.024, paint=dark(7))}, colliders=[cyl_col((0, 0, 0.25), 1.2, 0.45)]),
    'glow_troop': Model({'caps': lit_caps([(0, 0, 0.34, 0.12, 0.13, 0.020, 0.03), (0.22, 0.10, 0.24, 0.09, 0.10, 0.016, 0.04), (-0.17, 0.16, 0.20, 0.08, 0.09, 0.014, 0.03), (0.05, -0.24, 0.28, 0.10, 0.11, 0.017, 0.05), (-0.25, -0.12, 0.14, 0.06, 0.07, 0.012, 0.02), (0.30, -0.14, 0.13, 0.055, 0.06, 0.011, 0.02)], 620, 0.006)}),
    'glow_tower': Model({'caps': lit_caps([(0, 0, 2.3, 0.80, 0.55, 0.12, 0.18), (0.75, 0.35, 1.45, 0.52, 0.38, 0.085, 0.14), (-0.45, 0.60, 0.95, 0.36, 0.28, 0.06, 0.08), (0.20, -0.60, 0.60, 0.24, 0.20, 0.045, 0.05)], 900, 0.022, 'parasol')}, colliders=[cyl_col((0, 0, 1.0), 0.15, 1.2)]),
    'glow_snag': Model({'wood': EnvPiece(sdf=snag, budget=300, lo_step=0.018, mat='env_bark', paint=bone(8)),
                        'shelf': EnvPiece(sdf=lambda: U(*[bracket((np.cos(a) * 0.27 + 0.04, np.sin(a) * 0.27, z), (np.cos(a), np.sin(a), 0), r, r * 0.26, i) for i, (a, z, r) in enumerate(SHELVES)], k=0.01), budget=480, lo_step=0.010, mat='env_fungus', paint=shelf_rule)},
                       colliders=[cyl_col((0.05, 0, 0.9), 0.30, 1.1)]),
    'ash_fern': plant(lambda C: C.rosette((0, 0, 0.02), 13, 1.05, 0.33, 'ash_fern', rise=(22, 74), droop=(80, 95), segs=4), 9),
    'ink_bush': plant(bushy(['ink_canopy'], 0.62), 10),
    'ash_grass': plant(tufted('ash_grass', 5, 0.62, 0.46, 0.44), 11),
    'bone_litter': plant(carpeted('bone_litter', 5, 0.95, 0.9), 12),
    'glow_mat': plant(carpeted('glow_mat', 2, 1.6, 0.7, 0.03), 13),
})
