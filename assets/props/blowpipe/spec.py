"""Blowpipe: a long scorched cane with a bone mouthpiece, thorn darts tied along it. Socket space: grip at the origin, the
dart leaves along +Y, the mouthpiece is at -Y (meta 'mouth'; darts leave from 'muzzle')."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit import *

PALETTE = dict(PROP_PALETTE, cane=(0.55, 0.44, 0.25), cane_dk=(0.32, 0.23, 0.13), char=(0.09, 0.07, 0.055), bone=(0.80, 0.73, 0.58), gut=(0.38, 0.24, 0.16),
               hair=(0.62, 0.54, 0.38), dart=(0.20, 0.13, 0.09), fluff=(0.80, 0.76, 0.66), poison=(0.22, 0.27, 0.10))
use_palette(PALETTE)


def paint(v, tags, faces=None):
    pt = Paint(v, tags, faces).fill('cane', rough=0.62)
    pt.patches('cane_dk', scale=22, cover=0.45, amount=0.7, seed=3)
    pt.patches('char', scale=13, cover=0.26, amount=0.8, seed=9)
    for t, c, r in (('node', 'cane_dk', 0.8), ('bone', 'bone', 0.5), ('cord', 'gut', 0.6), ('hair', 'hair', 0.85), ('dart', 'dart', 0.5), ('fluff', 'fluff', 0.95), ('bore', 'char', 1.0)):
        pt.where(pt.tag(t), c, rough=r)
    pt.blend(pt.tag('dart') * np.clip((pt.y - 0.42) / 0.02, 0, 1), 'poison')
    return finish(pt, dict(PROP_WEATHER, mottle=0.10))


PROP = Prop(name='blowpipe', grip='one_hand', palette=PALETTE,
            pieces={'pipe': Piece(blowpipe, 700, 'wood', paint, lo_step=0.0014, density=1.0)},
            style={'tone': dict(steps=3, strength=0.16, warm=0.02), 'pixel': dict(res=256, colors=40, contrast=1.08, saturation=1.0),
                   'outline': dict(width=0.007, color=(0.05, 0.035, 0.03))},
            meta={'mouth': (0.0, -0.45, 0.0), 'muzzle': (0.0, 1.02, 0.0)},
            box=((-0.07, -0.50, -0.07), (0.07, 1.08, 0.07)))
