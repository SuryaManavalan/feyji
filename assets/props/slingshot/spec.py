"""Slingshot: a forked hardwood branch with a hide-wrapped grip, brass butt cap, red binding, twisted sinew cords and a
hide pouch (no rubber: the setting is the early first millennium). Socket space: grip at the origin, fork up +Y, arms
spread along Z. Held in hand_L: the shot flies toward +X (the fingers) and the pouch is pulled toward -X (the archer).
The pouch moves at runtime through the shape keys pouch_x / pouch_y / pouch_z (1.0 = one metre); the cords follow."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit import *

PALETTE = dict(PROP_PALETTE, wood=(0.40, 0.25, 0.13), wood_lt=(0.58, 0.41, 0.23), bark=(0.21, 0.15, 0.10),
               hide=(0.45, 0.29, 0.16), hide_dk=(0.26, 0.155, 0.09), sinew=(0.74, 0.64, 0.45), red=(0.42, 0.10, 0.07))
use_palette(PALETTE)

TIP = (0.0, 0.184, 0.072)                     # where the cords leave the fork (mirrored in Z)
POUCH = (-0.080, 0.112, 0.0)                   # pouch at rest
END = (-0.080, 0.112, 0.029)                   # where a cord meets the pouch (mirrored in Z)
TIE = (0.0, TIP[1] - 0.012, TIP[2])           # inside the whipping


def paint_fork(v, tags, faces=None):
    pt = Paint(v, tags, faces).fill('wood', rough=0.68)
    pt.patches('wood_lt', scale=34, cover=0.40, amount=0.55, seed=3)
    pt.patches('bark', scale=26, cover=0.34, amount=0.85, seed=8, mask=np.clip((pt.y - 0.05) / 0.02, 0, 1))   # bark left on the arms
    for t, c, r, m in (('cut', 'wood_lt', 0.8, 0), ('grip', 'hide_dk', 0.72, 0), ('cord', 'red', 0.85, 0),
                       ('sinew', 'sinew', 0.8, 0), ('brass', 'brass', 0.32, 1.0)):
        pt.where(pt.tag(t), c, rough=r, metal=m)
    return finish(pt, PROP_WEATHER)


def paint_pouch(v, tags, faces=None):
    pt = Paint(v, tags, faces).fill('hide', rough=0.82)
    pt.patches('hide_dk', scale=60, cover=0.40, amount=0.6, seed=5)
    pt.where(pt.tag('sinew'), 'sinew', rough=0.8)
    return finish(pt, PROP_WEATHER)


def cord(s):
    a, b = A(*TIE) * A(1, 1, s), A(*END) * A(1, 1, s)
    along = lambda p: np.clip((p - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)      # 0 at the fork, 1 at the pouch
    return Piece(lambda: slingshot_cord(a, b, r=0.0042), 72, 'wood', solid('sinew', 0.8, weather=PROP_WEATHER), lo_step=0.0011,
                 density=0.7, drive=along)


PROP = Prop(
    name='slingshot', grip='slingshot', socket='hand_L', palette=PALETTE,
    pieces={'fork': Piece(lambda: slingshot_fork(TIP, arm_r=0.0135, tip_r=0.0100), 700, 'wood', paint_fork, lo_step=0.0012, density=1.3),
            'cord_l': cord(1), 'cord_r': cord(-1),
            'pouch': Piece(lambda: slingshot_pouch(POUCH, half=(0.0050, 0.0195, 0.030), cup=-0.012), 200, 'wood', paint_pouch, lo_step=0.0010, density=1.2,
                           drive=lambda p: np.ones(len(p)))},
    drives={'pouch_x': (1, 0, 0), 'pouch_y': (0, 1, 0), 'pouch_z': (0, 0, 1)},
    meta={'pouch': POUCH, 'tips': [TIP, (TIP[0], TIP[1], -TIP[2])], 'max_draw': 0.45},
    # small object, small atlas: keeps its texels about as big as the characters'
    style={'tone': dict(steps=3, strength=0.16, warm=0.03), 'pixel': dict(res=128, colors=32, contrast=1.08, saturation=1.0),
           'outline': dict(width=0.007, color=(0.05, 0.035, 0.03))},
    box=((-0.13, -0.12, -0.12), (0.05, 0.23, 0.12)),
)
