"""Empty scabbard (shown at the hip while the sword is drawn). Socket space: scabbard throat at the origin, hilt along +Y,
scabbard curving down/back along -Y, thin across Z."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit import *

PALETTE = dict(PROP_PALETTE, steel=(0.62, 0.62, 0.60), leather=(0.27, 0.18, 0.12))
use_palette(PALETTE)

PATH = [(0.0, 0.0, 0.0), (-0.0357, -0.1455, 0.0571), (-0.0505, -0.3043, 0.0869), (-0.0445, -0.4403, 0.0942),
        (-0.0319, -0.5027, 0.0929)]
RADII = (0.022, 0.024, 0.022, 0.018, 0.011)
HILT = False

PROP = Prop(
    name='scabbard', grip='none', socket='hip_L', palette=PALETTE,
    pieces={'scabbard': Piece(lambda: sheathed_sword(PATH, RADII, hilt_dir=(0, 1, 0), flat_axis=(0, 0, 1), hilt=HILT),
                                    460, 'leather', solid('leather_dk', 0.5, weather=PROP_WEATHER, brass=('brass', 0.32, 1.0),
                                                          grip=('leather_dk', 0.6, 0.0)),
                                    lo_step=0.0022, density=1.2)},
    box=((-0.12, -0.56, -0.08), (0.08, 0.16, 0.16)),
)
