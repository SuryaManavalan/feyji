"""Drawn sword: gently curved single-edged blade, brass guard and pommel, wrapped grip.
Socket space: grip at the origin, blade along +Y, edge toward +X. 'one_hand' grip; while held,
the hip shows the empty scabbard."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit import *

PALETTE = dict(PROP_PALETTE, steel=(0.62, 0.62, 0.60), leather=(0.27, 0.18, 0.12))
use_palette(PALETTE)

PROP = Prop(
    name='sword', grip='one_hand', palette=PALETTE, holster=('hip_L', 'scabbard'),
    pieces={'sword': Piece(lambda: sword(), 360, 'brass',
                           solid('steel', 0.3, 1.0, weather=PROP_WEATHER, brass=('brass', 0.32, 1.0),
                                 grip=('leather_dk', 0.6, 0.0)),
                           lo_step=0.0012, density=1.3)},
    box=((-0.08, -0.08, -0.04), (0.08, 0.82, 0.04)),
)
