"""The island of the king: silk-cotton trees on plank roots, frangipani, a golden bodhi, ti plants and croton, red lotus for the moat."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit.env import *

PAL = {**ENV_PALETTE, **shades(cotton=((0.56, 0.47, 0.46), (0.77, 0.68, 0.63), (0.30, 0.22, 0.27)), plumeria=((0.47, 0.41, 0.40), (0.66, 0.59, 0.54), (0.25, 0.20, 0.23)), bodhi=((0.50, 0.38, 0.30), (0.70, 0.56, 0.42), (0.28, 0.18, 0.17)),
                               dusk=((0.35, 0.28, 0.36), (0.55, 0.46, 0.52), (0.18, 0.13, 0.21))),
       'moss': (0.45, 0.36, 0.15), 'moss_lt': (0.70, 0.54, 0.22), 'lichen': (0.82, 0.62, 0.32), 'soil': (0.23, 0.15, 0.15)}
use_palette(PAL)

CROWS = [(0, 0, -0.4, 0.95), (0, 0, 2.2, 0.78), (0.15, 0.05, 6.5, 0.62), (0.0, 0.2, 11.0, 0.48), (0.1, 0.1, 13.4, 0.36)]
CO = Limbs([CROWS])
for z, a, l in ((9.6, 15, 3.0), (10.6, 140, 3.1), (11.6, 255, 2.8), (12.6, 70, 2.6), (13.2, 200, 2.4), (13.4, 320, 2.3)):
    CO.grow((0.05, 0.12, z), (np.cos(np.radians(a)), np.sin(np.radians(a)), 0.75), l, 0.25, levels=3, n=(2, 2), spread=40, up=0.1, wobble=0.18, shrink=0.62, seed=a)
rng = np.random.default_rng(6)
POUR = Limbs(n=4)
for i in range(9):                                                              # ropes of root running out between the planks and forking
    a, L = i * 0.70 + rng.uniform(-0.15, 0.15), rng.uniform(3.2, 5.2)
    P = lambda t, da=0.0, h=0.0, r=0.1: (np.cos(a + da) * L * t, np.sin(a + da) * L * t, h, r)
    b = rng.uniform(-0.25, 0.25)
    POUR.add([P(0.12, 0, 2.4, 0.20), P(0.26, b * 0.3, 0.75, 0.21), P(0.50, b, 0.17, 0.16), P(0.75, b * 1.8, 0.07, 0.11), P(1.0, b * 1.3, -0.12, 0.05)],
             [P(0.45, b * 0.9, 0.18, 0.12), P(0.66, b + 0.25, 0.10, 0.09), P(0.90, b + 0.42, -0.10, 0.04)])

CB = Limbs([[(0, 0, -0.4, 0.55), (0.1, 0, 1.4, 0.36), (-0.12, 0.1, 4.2, 0.29), (0.1, 0.05, 6.8, 0.20)]])
for z, a, l in ((5.2, 40, 1.9), (6.0, 170, 2.0), (6.6, 290, 1.8), (6.8, 80, 1.5)):
    CB.grow((0, 0.05, z), (np.cos(np.radians(a)), np.sin(np.radians(a)), 0.8), l, 0.13, levels=2, n=(2, 3), spread=42, up=0.15, seed=a)

PL = Limbs([[(0, 0, -0.3, 0.27), (0.10, 0, 0.5, 0.20), (-0.05, 0.1, 1.2, 0.18)]])
PL.grow((-0.05, 0.1, 1.1), (0, 0, 1), 0.75, 0.15, levels=4, first=3, n=(2, 2), spread=46, up=0.22, wobble=0.22, shrink=0.86, thin=0.74, seed=21)
BO = Limbs([[(0, 0, -0.3, 0.48), (0.05, 0, 0.8, 0.34), (0.2, 0.1, 2.0, 0.29)]])
for a, z, l, up in ((20, 1.8, 2.5, 0.65), (150, 1.95, 2.3, 1.15), (265, 1.7, 2.1, 0.55)):                # three arms, three clouds of leaves, sky between
    BO.grow((0.18, 0.1, z), (np.cos(np.radians(a)), np.sin(np.radians(a)), up), l, 0.19, levels=2, n=(3, 3), spread=36, up=0.15, wobble=0.14, shrink=0.36, seed=a)


def cotton_leaves(C):
    crowns(C, CO.tips, 1.9, ['dusk_canopy', 'dusk_canopy', 'king_gold'], n=17, size=2.0, flat=0.42, lift=0.3, sway=0.18)
    strands(C, [CO.at(i, 0.6) for i in range(1, len(CO.rows), 2)], 'dusk_vine', (2.0, 5.5), 0.6, 0.30, 4)


def plumeria(C):
    for q, d in PL.tips:                                                        # a posy at the end of every bare finger
        C.rosette(q, 5, 0.55, 0.14, 'pandan', rise=(-5, 45), droop=(30, 50), segs=2, sway=0.07, tint=(0.75, 1.05))
        C.crown((q[0], q[1], q[2] + 0.10), (0.36, 0.36, 0.24), 6, 0.74, ['frangipani'], sway=0.07, under=0.92)


def ti(C):
    for x, y, h, n in ((0, 0, 0.75, 12), (0.35, 0.2, 0.45, 9), (-0.2, 0.35, 0.25, 8)):
        C.strip([(x, y, -0.05), (x, y, h * 0.5), (x, y, h + 0.05)], (1, 0, 0), 0.07, 'pandan', tint=(0.6, 0.35, 0.35), sway=(0, 0.02))
        C.rosette((x, y, h), n, 0.78, 0.17, 'ti_red', rise=(15, 80), droop=(50, 80), segs=3, fold=20, sway=0.08, tint=(0.7, 1.12), yaw0=x * 200)


cot = lambda seed: bark('cotton', (5, 5, 0.6), 0.22, seed=seed, ground=1.6)
KIT = flora_kit('flora_king', palette=PAL, models={
    'cotton_giant': Model({'wood': CO.piece(cot(1), rib=0.030, freq=4.5, step=0.040, cage=0.12, ray=0.35, sides=(11, 6, 5)),
                           'planks': EnvPiece(sdf=lambda: ribbed(buttresses(8, 4.2, 3.3, 0.15, 0.75, 9, 0.16), 0.03, 4.5), budget=1500, lo_step=0.042, mat='env_bark', paint=cot(2), density=0.6),
                           'pour': POUR.piece(cot(3), rib=0.014, freq=7, step=0.034, sides=(7, 6, 5))},
                          foliage=leafy(cotton_leaves, 2), colliders=[cyl_col((0, 0, 0.8), 1.5, 1.2), cyl_col((0.05, 0, 5.5), 0.75, 5.2)]),
    'cotton_tree': Model({'wood': CB.piece(cot(4), rib=0.018, freq=6),
                          'planks': EnvPiece(sdf=lambda: ribbed(buttresses(5, 1.7, 1.4, 0.10, 0.36, 4, 0.2), 0.02, 6), budget=480, lo_step=0.030, mat='env_bark', paint=cot(5), density=0.7)},
                         foliage=leafy(lambda C: (crowns(C, CB.tips, 1.35, ['dusk_canopy', 'dusk_canopy', 'king_gold'], n=16, size=1.5, flat=0.5, sway=0.15), strands(C, [CB.at(i, 0.7) for i in range(1, len(CB.rows), 3)], 'dusk_vine', (1, 2.4), 0.5)), 3),
                         colliders=trunk_col(CB, 4.5)),
    'frangipani': Model({'wood': PL.piece(bark('plumeria', (6, 6, 3), 0.1, rings=0.16, seed=6), rib=0.010, freq=8, step=0.018, sides=(8, 7, 5))}, foliage=leafy(plumeria, 4), colliders=trunk_col(PL, 1.4)),
    'gold_tree': Model({'wood': BO.piece(bark('bodhi', (7, 7, 1.1), 0.2, seed=7), rib=0.020, freq=7)}, foliage=leafy(lambda C: crowns(C, BO.tips, 0.95, ['king_gold'], n=14, size=1.15, flat=0.62, sway=0.16, under=0.55), 5), colliders=trunk_col(BO, 2.2)),
    'root_run': Model({'wood': Limbs([[(-2.2, 0, -0.12, 0.06), (-1.2, 0.35, 0.16, 0.13), (-0.2, -0.15, 0.10, 0.16), (0.9, 0.25, 0.24, 0.13), (2.1, 0.0, -0.12, 0.06)], [(-1.4, 0.3, 0.12, 0.10), (-0.7, 0.8, 0.12, 0.09), (0.3, 1.0, 0.05, 0.07), (1.0, 1.4, -0.12, 0.04)],
                                      [(-0.4, -0.1, 0.10, 0.12), (0.3, -0.7, 0.18, 0.10), (1.2, -0.8, 0.06, 0.07), (1.9, -1.2, -0.12, 0.04)], [(-1.9, -0.9, -0.10, 0.05), (-0.9, -0.6, 0.12, 0.09), (0.2, -0.1, 0.18, 0.10), (0.8, 0.8, 0.10, 0.07), (1.6, 1.0, -0.10, 0.04)]]).piece(cot(8), rib=0.010, freq=9, step=0.020)}),
    'dusk_rock': Model({'rock': EnvPiece(sdf=lambda: U(boulder((1.25, 0.95, 0.95), (0, 0, 0.45), 20, seed=41, lump=0.08), boulder((0.6, 0.55, 0.45), (0.95, -0.55, 0.18), 16, seed=42), k=0.05), budget=360, lo_step=0.024, paint=stone('dusk', mossy=0.5, lichen=0.3, streaks=0.3, seed=9))},
                       colliders=[hull_col(hi=(1.05, 9, 9)), hull_col(lo=(0.7, -9, -9), hi=(9, 0.0, 0.62))]),
    'ti_plant': plant(ti, 7),
    'croton': plant(bushy(['croton'], 0.60), 8),
    'dusk_grass': plant(tufted('dusk_grass', 6, 0.64, 0.46, 0.48), 9),
    'red_lotus': plant(lotus_bed('lotus_red', spread=1.4, leaf_tint=0.82), 10),
    'gold_litter': plant(carpeted('gold_litter', 6, 1.0, 1.4), 11),
})
