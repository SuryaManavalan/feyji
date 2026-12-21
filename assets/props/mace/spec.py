"""Flanged mace: wooden haft, leather grip, brass pommel and collar, iron eight-flanged head.
Socket space: grip at the origin, head along +Y. Held with the 'one_hand' grip."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit import *

PALETTE = dict(PROP_PALETTE)
use_palette(PALETTE)

PROP = Prop(
    name='mace', grip='one_hand', palette=PALETTE,
    pieces={'mace': Piece(lambda: mace(), 420, 'wood',
                          solid('wood_dk', 0.7, weather=PROP_WEATHER, blade=('iron', 0.38, 1.0),
                                brass=('brass', 0.32, 1.0), grip=('leather_dk', 0.6, 0.0)),
                          lo_step=0.0014, density=1.4)},
    box=((-0.08, -0.14, -0.08), (0.08, 0.52, 0.08)),
)
