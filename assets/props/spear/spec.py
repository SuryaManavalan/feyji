"""Spear: ~2.75 m (the point 1.75 m past the grip: real reach for a thrust), iron leaf blade with midrib, brass socket and butt ferrule, rope lashing.
Socket space: grip at the origin, point along +Y. Held with the 'polearm' grip."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit import *

PALETTE = dict(PROP_PALETTE)
use_palette(PALETTE)

BUTT = 1.0                     # grip-to-butt (characters plant the butt on the ground in idle)
LENGTH = 2.75                  # grip to point = LENGTH - BUTT: sets the thrust's reach (the hit test uses the exported length)

PROP = Prop(
    name='spear', grip='polearm', palette=PALETTE,
    pieces={'spear': Piece(lambda: spear((0, -BUTT, 0), (0, LENGTH - BUTT, 0), shaft_r=0.0125, head_len=0.24,
                                         head_w=0.026),
                           320, 'wood', solid('wood', 0.7, weather=PROP_WEATHER, blade=('iron', 0.35, 1.0),
                                              brass=('brass', 0.32, 1.0), rope=('rope', 0.9, 0.0)),
                           lo_step=0.0022)},
    box=((-0.06, -BUTT - 0.05, -0.06), (0.06, LENGTH - BUTT + 0.05, 0.06)),
)
