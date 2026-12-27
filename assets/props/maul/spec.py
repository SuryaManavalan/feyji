"""Quarry maul: a river stone bound into a split branch with rawhide. The tool for masonry and boulders.
Socket space: grip at the origin, head along +Y, striking faces at +-X. Swings on the 'one_hand' clips."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit import *

PALETTE = dict(PROP_PALETTE, haft=(0.36, 0.25, 0.15), haft_dk=(0.23, 0.155, 0.10), stone=(0.37, 0.37, 0.34), stone_lt=(0.55, 0.54, 0.49),
               stone_dk=(0.23, 0.235, 0.22), hide=(0.30, 0.19, 0.12), cord=(0.56, 0.42, 0.26), grit=(0.66, 0.55, 0.40))
use_palette(PALETTE)


def paint(v, tags, faces=None):
    pt = Paint(v, tags, faces).fill('haft', rough=0.8)
    pt.patches('haft_dk', scale=26, cover=0.42, amount=0.55, seed=3)
    pt.where(pt.tag('grip'), 'hide', rough=0.7)
    s = pt.tag('stone')
    pt.where(s, 'stone', rough=0.9)
    pt.patches('stone_dk', scale=28, cover=0.45, amount=0.6, seed=4, mask=s)
    pt.blend(pt.ridge(0.010) * s * 0.8, 'stone_lt')
    pt.patches('grit', scale=60, cover=0.5, amount=0.6, seed=6, mask=s * np.clip((np.abs(pt.x) - 0.066) / 0.02, 0, 1))   # dust of what it broke
    pt.where(pt.tag('cord'), 'cord', rough=0.7)
    return finish(pt, dict(PROP_WEATHER, mottle=0.08))


PROP = Prop(name='maul', grip='one_hand', palette=PALETTE,
            pieces={'maul': Piece(maul, 620, 'wood', paint, lo_step=0.0014, density=1.4)},
            style={'tone': dict(steps=3, strength=0.16, warm=0.02), 'pixel': dict(res=256, colors=40, contrast=1.08, saturation=1.0),
                   'outline': dict(width=0.008, color=(0.05, 0.035, 0.03))},
            box=((-0.13, -0.18, -0.10), (0.13, 0.52, 0.10)))
