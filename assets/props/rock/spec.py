"""Knapped stone: a fist-and-a-half of dark green-grey rock with sharp flaked facets. Bashed with in the hand,
thrown, or found lying on the ground (closed all round, no "hidden" side). Socket space: the fist's centre is the
origin, the stone sits against the palm (+Z)."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit import *

PALETTE = dict(PROP_PALETTE, stone=(0.33, 0.34, 0.29), stone_lt=(0.47, 0.47, 0.40), stone_dk=(0.20, 0.21, 0.18),
               moss=(0.27, 0.30, 0.17), blood=(0.24, 0.07, 0.05))
use_palette(PALETTE)


def paint_rock(v, tags, faces=None):
    pt = Paint(v, tags, faces).fill('stone', rough=0.88)
    pt.patches('stone_dk', scale=30, cover=0.45, amount=0.6, seed=4)
    pt.patches('moss', scale=22, cover=0.30, amount=0.45, seed=9)
    pt.blend(pt.ridge(0.010) * 0.9, 'stone_lt')                       # freshly struck edges
    tip = np.clip((pt.y - 0.045) / 0.02, 0, 1)
    pt.patches('blood', scale=60, cover=0.42, amount=0.55, seed=2, mask=tip)   # old stain on the striking end
    return finish(pt, dict(PROP_WEATHER, edge=0.2, mottle=0.08))


PROP = Prop(
    name='rock', grip='one_hand', palette=PALETTE,
    pieces={'rock': Piece(lambda: rock(), 180, 'stone', paint_rock, lo_step=0.0014)},
    # small object, small atlas: keeps its texels about as big as the characters'
    style={'tone': dict(steps=3, strength=0.16, warm=0.03), 'pixel': dict(res=128, colors=24, contrast=1.08, saturation=1.0),
           'outline': dict(width=0.007, color=(0.05, 0.035, 0.03))},
    box=((-0.10, -0.10, -0.08), (0.10, 0.12, 0.14)),
)
