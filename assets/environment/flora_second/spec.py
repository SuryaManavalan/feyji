"""The burning gorge: flame trees in flower, golden bamboo, pale tall trunks, dry gold grass, ochre limestone hung with vines."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit.env import *

PAL = {**ENV_PALETTE, **shades(flamebark=((0.44, 0.33, 0.25), (0.62, 0.50, 0.38), (0.24, 0.16, 0.12)), white=((0.76, 0.69, 0.56), (0.91, 0.86, 0.74), (0.47, 0.37, 0.27)),
                               bamboo=((0.78, 0.60, 0.19), (0.93, 0.80, 0.38), (0.47, 0.33, 0.11)), karst=((0.72, 0.53, 0.32), (0.87, 0.72, 0.50), (0.45, 0.28, 0.17)),
                               dead=((0.60, 0.50, 0.40), (0.78, 0.69, 0.57), (0.33, 0.24, 0.18))),
       'moss': (0.52, 0.42, 0.14), 'moss_lt': (0.68, 0.55, 0.21), 'lichen': (0.86, 0.70, 0.38), 'soot': (0.24, 0.13, 0.08)}
use_palette(PAL)

FA = Limbs([[(0, 0, -0.4, 0.50), (0.08, 0, 0.6, 0.34), (0.30, 0.1, 1.7, 0.29), (0.25, 0.05, 2.5, 0.27)]])
FA.grow((0.26, 0.05, 2.3), (0.1, 0, 1), 0.8, 0.24, levels=4, first=4, n=(2, 2), spread=54, up=0.08, wobble=0.18, shrink=0.98, thin=0.64, seed=8)
FB = Limbs([[(0, 0, -0.4, 0.38), (0.25, 0, 0.7, 0.26), (0.95, 0.1, 1.9, 0.22), (1.25, 0.05, 3.0, 0.19)]])
FB.grow((1.23, 0.05, 2.9), (0.35, 0, 1), 0.8, 0.17, levels=3, first=4, n=(2, 3), spread=50, up=0.1, wobble=0.2, shrink=1.05, thin=0.66, seed=12)


def flame(L, r, n):
    def f(C):
        crowns(C, L.tips, r, ['flame', 'flame', 'flame_green'], n=n, size=1.45, flat=0.33, lift=0.22, sway=0.15, under=0.62)
    return f


WH = Limbs([[(0, 0, -0.4, 0.44), (0.02, 0, 1.4, 0.29), (0.10, 0.05, 5.0, 0.24), (-0.05, 0.12, 8.4, 0.19), (0.05, 0.1, 9.8, 0.14)]])
for z, a, l in ((7.6, 20, 1.5), (8.5, 150, 1.6), (9.1, 265, 1.4), (9.7, 60, 1.3)):
    WH.grow((0, 0.1, z), (np.cos(np.radians(a)), np.sin(np.radians(a)), 0.9), l, 0.10, levels=2, n=(2, 2), spread=40, up=0.35, seed=int(z * 10))


def white_leaves(C):
    crowns(C, WH.tips, 1.15, ['gold_canopy', 'gold_canopy', 'flame_green'], n=15, size=1.2, flat=0.5, lift=0.15, sway=0.18)


DG = Limbs([[(0, 0, -0.5, 0.62), (0.05, 0, 0.9, 0.44), (0.02, 0.08, 4.0, 0.40), (0.15, 0.02, 8.5, 0.34), (0.05, 0, 12.6, 0.22)]])
for z, a, l, r in ((8.2, 30, 1.8, 0.15), (9.6, 190, 2.0, 0.15), (10.6, 290, 1.6, 0.13), (11.8, 100, 1.7, 0.12), (12.5, 210, 1.5, 0.12)):
    DG.grow((0.1, 0, z), (np.cos(np.radians(a)), np.sin(np.radians(a)), 0.8), l, r, levels=2, n=(2, 2), spread=42, up=0.2, wobble=0.25, seed=int(z * 7))


def clump(n=15, h=(5.0, 8.6), seed=14, spread=0.75):
    rng, M, tops = np.random.default_rng(seed), Members(seed), []
    for i in range(n):
        a, d = i * 2.4, spread * np.sqrt((i + 0.3) / n)
        x, y, H = np.cos(a) * d, np.sin(a) * d, rng.uniform(*h)
        lean = 0.07 + 0.17 * d / spread
        b = (x + np.cos(a) * H * lean, y + np.sin(a) * H * lean, H)
        M.pole((x, y, -0.15), b, 0.062 * rng.uniform(0.8, 1.15), 0.022, bow=0.16, nodes=True)
        tops.append(((x, y, 0), b, a))

    def leaves(C):
        for p0, p1, a in tops:
            p0, p1 = np.array(p0, float), np.array(p1, float)
            for t in (0.50, 0.64, 0.76, 0.86, 0.94, 0.99):
                y = a + C.rng.uniform(-1.3, 1.3)
                d = np.array([np.cos(y), np.sin(y), C.rng.uniform(-0.25, 0.35)])
                C.card(p0 + (p1 - p0) * t, np.cross(d, (0, 0, 1)), d, 1.6, 1.6, 'gold_bamboo', normal=d + np.array([0, 0, 0.9]), tint=0.72 + 0.40 * t, sway=(0.14 * t, 0.32 * t))
    return Model({'culms': built(M, base='bamboo', bamboo=True, wear=0.002, step=0.014, sides=5, density=0.6)}, foliage=leafy(leaves, seed), colliders=[cyl_col((0, 0, 1.2), spread * 0.95, 1.4)])


def cliff_vines(C):
    """Falls over an edge: the origin is on the rim, +Y is out over the drop."""
    for i in range(11):
        x, L, o = -1.5 + 3.0 * i / 10 + C.rng.uniform(-0.1, 0.1), C.rng.uniform(1.4, 3.6), C.rng.uniform(0.55, 1.0)
        C.drape([(x, -0.7, 0.10), (x + 0.05, 0.0, 0.16), (x, o * 0.75, -0.05), (x, o, -0.7), (x + C.rng.uniform(-0.2, 0.2), o + 0.05, -L)], 0.55, 'gold_vine', sway=0.10, tint=C.rng.uniform(0.75, 1.1))


def agave(C):
    C.rosette((0, 0, 0.0), 20, 0.95, 0.17, 'agave', rise=(12, 82), droop=(18, 34), segs=3, fold=28, sway=0.015, tint=(0.8, 1.12))


def fang(p):
    return karst(3.6, 0.85, seed=6)(p)


ochre = lambda seed, **k: stone('karst', mossy=0.32, lichen=0.2, streaks=0.65, seed=seed, **k)
KIT = flora_kit('flora_second', palette=PAL, models={
    'flame_tree': Model({'wood': FA.piece(bark('flamebark', (7, 7, 1.2), 0.2, seed=1, pale=0.25), rib=0.018, freq=7)}, foliage=leafy(flame(FA, 1.55, 17), 2), colliders=trunk_col(FA, 2.5)),
    'flame_lean': Model({'wood': FB.piece(bark('flamebark', (7, 7, 1.2), 0.2, seed=2, pale=0.35), rib=0.015, freq=8)}, foliage=leafy(flame(FB, 1.35, 18), 3), colliders=trunk_col(FB, 2.9)),
    'white_tree': Model({'wood': WH.piece(bark('white', (5, 5, 0.7), 0.10, seed=3), rib=0.012, freq=6)}, foliage=leafy(white_leaves, 4), colliders=trunk_col(WH, 6.0)),
    'dead_giant': Model({'wood': DG.piece(bark('dead', (6, 6, 0.5), 0.08, seed=4), rib=0.035, freq=5, step=0.034)}, colliders=trunk_col(DG, 8.0)),
    'gold_bamboo': clump(),
    'karst_fang': Model({'rock': EnvPiece(sdf=lambda: U(karst(3.8, 0.85, seed=6), moved(karst(2.3, 0.62, seed=9), t=(1.05, 0.35, 0)), k=0.15), budget=620, lo_step=0.036, paint=ochre(5, ground=1.0))},
                        foliage=leafy(lambda C: strands(C, [(0.62, -0.55, 2.2), (-0.85, 0.2, 2.1), (1.65, 0.2, 1.4), (0.1, 0.95, 2.2), (-0.35, -0.85, 1.9)], 'gold_vine', (1.2, 2.2), 0.5, 0.08), 6),
                        colliders=[cyl_col((0, 0, 1.0), 0.95, 1.3), cyl_col((0, 0, 2.7), 0.5, 0.7), cyl_col((1.05, 0.35, 0.8), 0.6, 1.0)]),
    'ochre_ledge': Model({'rock': EnvPiece(sdf=lambda: U(boulder((1.5, 1.05, 0.55), (0, 0, 0.25), 22, seed=21, strata=0.09), boulder((0.85, 0.75, 0.42), (-0.35, 0.15, 0.85), 18, seed=22, strata=0.08), k=0.03), budget=340, lo_step=0.024, paint=ochre(6))},
                         colliders=[hull_col(hi=(9, 9, 0.75)), hull_col(lo=(-9, -9, 0.6))]),
    'cliff_vines': plant(cliff_vines, 7),
    'dry_grass': plant(tufted('dry_grass', 6, 0.66, 0.50, 0.50), 8),
    'plume_grass': plant(tufted('plume', 6, 0.95, 1.45, 0.42), 9),
    'gold_fern': plant(lambda C: C.rosette((0, 0, 0.02), 13, 1.0, 0.31, 'gold_fern', rise=(22, 74), droop=(80, 95), segs=4), 10),
    'agave': plant(agave, 11),
    'ember_bush': plant(bushy(['gold_canopy', 'flame_green', 'gold_canopy'], 0.62), 12),
    'petals': plant(carpeted('petals', 6, 1.0, 1.5), 13),
})
