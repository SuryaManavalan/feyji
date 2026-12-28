"""New growth for the first, green island: a spreading rain tree, tree ferns, screw pines on stilts, torch ginger."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit.env import *

PAL = {**ENV_PALETTE, **shades(rain=((0.33, 0.27, 0.21), (0.52, 0.45, 0.35), (0.17, 0.13, 0.10)), fibre=((0.30, 0.20, 0.13), (0.46, 0.33, 0.20), (0.15, 0.10, 0.07)),
                               pine=((0.50, 0.42, 0.32), (0.68, 0.60, 0.47), (0.28, 0.22, 0.16)))}
use_palette(PAL)

RAIN = Limbs([[(0, 0, -0.4, 0.60), (0.05, 0, 0.7, 0.42), (-0.12, 0.08, 1.9, 0.38), (0.05, 0.05, 3.0, 0.36)]])
RAIN.grow((0.05, 0.05, 2.7), (0, 0, 1), 0.9, 0.30, levels=4, first=5, n=(2, 2), spread=60, up=0.03, wobble=0.12, shrink=1.08, thin=0.62, seed=4)


def rain_leaves(C):
    crowns(C, RAIN.tips, 1.7, ['rain_canopy'], n=12, size=1.9, flat=0.24, lift=0.25, sway=0.14)
    for i in range(6, len(RAIN.rows), 8):                                   # ferns living on its limbs
        p = RAIN.at(i, 0.35)
        C.rosette(p + [0, 0, 0.08], 6, 0.75, 0.22, 'lush_fern', rise=(10, 65), segs=3)


FERN = [(0, 0, -0.3, 0.20), (0.05, 0.02, 0.8, 0.12), (0.22, 0.05, 2.0, 0.11), (0.30, 0.02, 3.3, 0.13)]


def treefern(C):
    top = np.array(FERN[-1][:3])
    C.rosette(top + [0, 0, 0.05], 17, 2.15, 0.62, 'lush_fern', rise=(5, 72), droop=(70, 92), segs=5, fold=18, sway=0.24)
    for i in range(6):
        C.frond(top - [0, 0, 0.12], i * 63 + 20, 1.2, 0.36, 'lush_fern', rise=-45, droop=35, segs=3, tint=(0.75, 0.48, 0.30), sway=0.10)


HEADS = [(0.05, 0, 3.3), (0.95, 0.45, 2.9), (-0.75, 0.65, 2.7)]
PINE = Limbs([[(0, 0, 0.9, 0.12), (0, 0, 1.7, 0.11), (0.05, 0, 2.4, 0.09), (*HEADS[0], 0.07)], [(0, 0, 1.6, 0.09), (0.55, 0.25, 2.1, 0.08), (*HEADS[1], 0.06)],
              [(0, 0, 1.4, 0.09), (-0.45, 0.35, 1.9, 0.08), (*HEADS[2], 0.06)]]).add(*stilts(9, 1.35, 0.75, 0.042, 3, 0.10, 0))


def pandan(C):
    for i, h in enumerate(HEADS):
        for k, (n, L, rise) in enumerate(((13, 1.45, (0, 40)), (9, 1.2, (45, 80)))):
            C.rosette(h, n, L, 0.15, 'pandan', rise=rise, droop=(75, 95), segs=4, fold=30, sway=0.16, yaw0=i * 50 + k * 20)


def ginger(C):
    for i in range(8):
        a, t = i * 2.4, i / 8
        d = np.array([np.cos(a), np.sin(a), 0]) * 0.28
        P = [d * 0.3, d * 1.2 + [0, 0, 0.75], d * 2.6 + [0, 0, 1.45 + 0.3 * t]]
        C.strip([P[0] - [0, 0, 0.05], P[0] * 0.3 + P[1] * 0.7, P[1] * 0.6 + P[2] * 0.4, P[2]], (np.sin(a), -np.cos(a), 0), 0.055, 'pandan', tint=(0.7, 0.8, 0.6), sway=(0, 0.08))
        for k in range(5):                                                   # leaves in two rows up an arching cane
            u = 0.35 + 0.14 * k
            p = (1 - u) * (1 - u) * P[0] + 2 * u * (1 - u) * P[1] + u * u * P[2]
            C.frond(p, np.degrees(a) + (80 if k % 2 else -80), 0.62, 0.16, 'pandan', rise=30, droop=70, segs=2, fold=14, sway=0.09, tint=0.8 + 0.08 * k)
    for i in range(4):
        a = i * 1.7 + 0.5
        for q in (0, 90):
            b = np.radians(q + 30 * i)
            C.card((np.cos(a) * 0.25, np.sin(a) * 0.25, 0), (np.cos(b), np.sin(b), 0), (np.cos(a) * 0.15, np.sin(a) * 0.15, 1), 0.34, 0.95, 'torch', normal=(0, 0, 1), sway=(0, 0.05))


KIT = flora_kit('flora_first', palette=PAL, models={
    'rain_tree': Model({'wood': RAIN.piece(bark('rain', (6, 6, 1.0), 0.6, ground=2.5, seed=1), rib=0.022, freq=6, sides=(8, 5, 3)),
                        'foot': EnvPiece(sdf=lambda: ribbed(buttresses(6, 0.9, 1.0, 0.13, 0.42, 5, 0.4), 0.02, 7), budget=300, lo_step=0.03, mat='env_bark', paint=bark('rain', (6, 6, 1.0), 0.7, ground=2.0, seed=2), density=0.7)},
                       foliage=leafy(rain_leaves, 2), colliders=trunk_col(RAIN, 3.0)),
    'tree_fern': Model({'trunk': Limbs([FERN]).piece(bark('fibre', (22, 22, 7), 0.35, rings=0.11, seed=3), rib=0.035, freq=16, step=0.016, sides=(9, 9, 9))}, foliage=leafy(treefern, 3), colliders=trunk_col(Limbs([FERN]), 3.2, 0.15)),
    'screw_pine': Model({'wood': PINE.piece(bark('pine', (14, 14, 4), 0.1, rings=0.10, seed=4), rib=0.008, freq=14, step=0.016)}, foliage=leafy(pandan, 4), colliders=[cyl_col((0, 0, 1.2), 0.24, 1.3)]),
    'torch_ginger': plant(ginger, 5),
    'ferns': plant(lambda C: [C.rosette((x, y, 0.02), 8, L, L * 0.27, 'lush_fern', rise=(20, 72), droop=(80, 95), segs=3) for x, y, L in ((0, 0, 1.15), (0.7, 0.35, 0.8), (-0.35, 0.75, 0.7))], 6),
})
