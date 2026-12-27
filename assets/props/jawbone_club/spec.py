"""Jawbone club: half a big animal's jaw tied to a crooked branch with gut, stained at the teeth. Nothing on it is carved.
Socket space: grip at the origin, head along +Y, teeth toward +X. Swings on the 'one_hand' clips."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit import *

PALETTE = dict(PROP_PALETTE, bark=(0.25, 0.18, 0.13), bark_lt=(0.42, 0.32, 0.23), bone=(0.76, 0.68, 0.52), bone_dk=(0.44, 0.34, 0.23), bone_lt=(0.88, 0.83, 0.70),
               tooth=(0.80, 0.70, 0.46), gut=(0.40, 0.25, 0.17), hair=(0.62, 0.54, 0.38), blood=(0.22, 0.06, 0.045))
use_palette(PALETTE)


def paint(v, tags, faces=None):
    pt = Paint(v, tags, faces).fill('bark', rough=0.92)
    pt.patches('bark_lt', scale=30, cover=0.40, amount=0.6, seed=3)
    b = pt.tag('bone') | pt.tag('tooth') | pt.tag('tusk')
    pt.where(b, 'bone', rough=0.60)
    pt.patches('bone_dk', scale=26, cover=0.45, amount=0.6, seed=7, mask=b)
    pt.blend(pt.ridge(0.010) * b * 0.5, 'bone_lt')
    pt.where(pt.tag('tooth') | pt.tag('tusk'), 'tooth', rough=0.35)
    pt.patches('blood', scale=48, cover=0.52, amount=0.75, seed=2, mask=b * np.clip((pt.x - 0.045) / 0.03, 0, 1))
    pt.where(pt.tag('cord'), 'gut', rough=0.55)
    pt.where(pt.tag('hair'), 'hair', rough=0.8)
    return finish(pt, dict(PROP_WEATHER, mottle=0.12))


PROP = Prop(name='jawbone_club', grip='one_hand', palette=PALETTE,
            pieces={'club': Piece(jawbone_club, 900, 'wood', paint, lo_step=0.0014, density=1.2)},
            style={'tone': dict(steps=3, strength=0.16, warm=0.02), 'pixel': dict(res=256, colors=40, contrast=1.08, saturation=1.0),
                   'outline': dict(width=0.008, color=(0.05, 0.035, 0.03))},
            box=((-0.08, -0.18, -0.07), (0.17, 0.62, 0.08)))
