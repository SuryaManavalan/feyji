"""Felling axe: forged iron head with a flared bit on a wooden haft. The tool for trees and anything of timber.
Socket space: grip at the origin, head along +Y, edge toward +X. Swings on the 'one_hand' clips."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit import *

PALETTE = dict(PROP_PALETTE, haft=(0.40, 0.27, 0.15), haft_dk=(0.26, 0.17, 0.10), iron=(0.30, 0.30, 0.30), iron_dk=(0.19, 0.185, 0.185),
               edge=(0.66, 0.66, 0.63), rust=(0.36, 0.20, 0.11), hide=(0.30, 0.19, 0.12), cord=(0.55, 0.44, 0.28))
use_palette(PALETTE)


def paint(v, tags, faces=None):
    pt = Paint(v, tags, faces).fill('haft', rough=0.75)
    pt.patches('haft_dk', scale=26, cover=0.42, amount=0.55, seed=3)
    pt.where(pt.tag('grip'), 'hide', rough=0.7)
    pt.where(pt.tag('cord'), 'cord', rough=0.8)
    i = pt.tag('blade')
    pt.where(i, 'iron', rough=0.45)
    pt.patches('iron_dk', scale=34, cover=0.45, amount=0.6, seed=5, mask=i)
    pt.patches('rust', scale=44, cover=0.34, amount=0.5, seed=8, mask=i)
    pt.where(pt.tag('edge'), 'edge', rough=0.3)
    return finish(pt, dict(PROP_WEATHER, mottle=0.08))


PROP = Prop(name='axe', grip='one_hand', palette=PALETTE,
            pieces={'axe': Piece(axe, 420, 'wood', paint, lo_step=0.0014, density=1.4)},
            style={'tone': dict(steps=3, strength=0.16, warm=0.02), 'pixel': dict(res=256, colors=40, contrast=1.08, saturation=1.0),
                   'outline': dict(width=0.008, color=(0.05, 0.035, 0.03))},
            box=((-0.07, -0.17, -0.06), (0.19, 0.50, 0.06)))
