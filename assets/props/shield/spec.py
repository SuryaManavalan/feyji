"""Brass round shield: domed face, rolled rim, boss and stud ring.
Socket space: centre of the rim plane at the origin, face (dome) toward +Z, +Y = up when worn."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit import *

PALETTE = dict(PROP_PALETTE, steel=(0.62, 0.62, 0.60), leather=(0.27, 0.18, 0.12))
use_palette(PALETTE)

PROP = Prop(
    name='shield', grip='none', socket='back', palette=PALETTE,
    pieces={'shield': Piece(lambda: round_shield((0, 0, 0), (0, 0, 1), radius=0.238), 650, 'brass',
                            solid('brass_dk', 0.4, 1.0, weather=PROP_WEATHER, brass_hi=('brass', 0.28, 1.0)),
                            density=0.65)},
    box=((-0.26, -0.26, -0.03), (0.26, 0.26, 0.12)),
)
