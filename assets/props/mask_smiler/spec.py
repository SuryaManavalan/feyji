"""The Smiler: a waxy, ageless, hairless human face, a little too large for the head under it. The mouth is delighted and
far too wide, with too many real teeth; the eyes are frightened, and the wearer's own milk-white eyes move behind them."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from mask_common import *
use_palette(PALETTE)

FACE = Face(face_width=1.04, jaw_width=0.94, jaw_strength=0.85, chin_size=0.95, chin_square=0.0, cheekbones=1.35, brow_ridge=0.55,
            eye_open=1.75, eye_width=1.06, canthal_tilt=-3.0, hooded=0.0, lid_crease=1.6, nose_width=0.86, nose_bridge=0.8, nose_tip=0.9,
            lip_size=0.5, mouth_width=1.0, nasolabial=2.6, brow_furrow=0.0, squint=0.0, mouth_corners=1.0, age=0.0, lines=False)
FACE.attach((0, -0.002, -0.001), K * 1.09)
HALF, Z, BEND, GAPE = 0.0385, -0.0660, 0.0165, 0.0072


def sculpt():
    shell = mask_shell(FACE, WEARER, thick=0.0012, ragged=0.0015, seed=1)
    for s in (1, -1):
        shell = SUB(shell, lambda p, s=s: np.maximum(FACE.aperture(p, s), p[:, 1] - 0.0), k=0.0008)
    return grin(FACE, shell, HALF, Z, BEND, GAPE)


def paint(pt):
    pt.fill('skin', rough=0.34)                                                   # wax: too even, too shiny
    pt.face(FACE, stubble=0.0, brows=False, zones=0.8, creases=0.9)
    q = (pt.v - FACE.c) / FACE.k
    for s in (1, -1):                                                             
        e = np.hypot((q[:, 0] - 0.032 * s) / 0.024, (q[:, 2] + 0.004) / 0.017)
        pt.blend(np.clip(1.3 - e, 0, 1) * (q[:, 1] < -0.05) * 0.55, 'skin_dark')  # sleepless rims
    pt.patches('clay_dk', scale=24, cover=0.20, amount=0.35, seed=4)
    pt.blend(np.clip((q[:, 1] + 0.030) / 0.02, 0, 1) * 0.6, 'hide_dk')            # handled, dirty edge
    pt.blend(pt.tag('lip') * 0.60, 'lips')
    pt.where(pt.tag('gum'), 'gum', rough=0.5)
    pt.where(pt.tag('tooth'), 'tooth', rough=0.25)


PROP = mask_prop('mask_smiler', sculpt, paint, 1800,
                 detail=[(region(FACE, 0, -0.060, 0.044, 0.020), 750), (region(FACE, 0, -0.003, 0.052, 0.016), 350)])
