"""The Infant: a baby's face at the size of a man's, in chalky clay. Tiny shut mouth, almost no nose, eyes too big, too low
and too far apart, inlaid with shell and painted with irises that do not quite agree. The wearer sees through the nostrils."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from mask_common import *
use_palette(PALETTE)

FACE = Face(face_width=1.13, jaw_width=0.86, jaw_strength=0.7, chin_size=0.72, chin_square=0.0, cheekbones=0.55, brow_ridge=0.25,
            eye_spacing=1.20, eye_open=1.95, eye_width=1.28, canthal_tilt=2.0, hooded=0.0, lid_crease=0.6, nose_length=0.80, nose_width=0.74,
            nose_bridge=0.0, nose_tip=1.05, lip_size=0.92, lip_upper=1.35, mouth_width=0.50, nasolabial=0.0, brow_furrow=0.0, squint=0.0, mouth_corners=-1.1, age=0.0, lines=False)
FACE.attach((0, -0.002, -0.012), K * 1.13)
PUPIL = {1: (0.0030, -0.0008), -1: (0.0012, 0.0016)}                              # both a little to its left, not together


def sculpt():
    f = mask_shell(FACE, WEARER, thick=0.0012, oval=(0.083, 0.100, -0.012), ragged=0.0015, seed=2)
    for s in (1, -1):                                                             # fat cheeks
        f = U(f, ellipsoid(FACE.H(0.036 * s, -0.064, -0.046), A(0.024, 0.021, 0.024) * FACE.k), k=0.016)
    f = INT(f, lambda p: 0.0025 - WEARER.sdf()(p))
    discs = []
    for s in (1, -1):
        E = FACE.eye_centre(s)
        cut = lambda p, s=s, E=E: np.maximum(FACE.aperture(p, s), p[:, 1] - E[1] + 0.004)
        f = SUB(f, cut, k=0.0008)
        discs.append(sphere(E + A(0, -0.0012, 0) * FACE.k, (FACE.EYE_R + 0.0014) * FACE.k))
    return U(f, tag('shell', INT(U(*discs), lambda p: 0.002 - WEARER.sdf()(p))))


def paint(pt):
    pt.fill('clay', rough=0.80)
    q = (pt.v - FACE.c) / FACE.k
    pt.patches('clay_dk', scale=14, cover=0.30, amount=0.30, seed=6)
    pt.blend(pt.cavity(0.0045) * 0.75, 'clay_dk')
    for s in (1, -1):
        d = np.hypot(q[:, 0] - 0.044 * s, q[:, 2] + 0.044) / 0.020
        pt.blend(np.clip(1.15 - d, 0, 1) * (q[:, 1] < -0.02) * 0.22, 'skin_red')
    m = np.hypot(q[:, 0] / 0.0125, (q[:, 2] + 0.0665) / 0.0085)
    pt.blend(np.clip((1.15 - m) / 0.3, 0, 1) * (q[:, 1] < -0.08) * 0.45, 'lips')
    dl = near_mouth(pt, FACE)
    pt.blend(dl * 0.9, 'gum')
    pt.blend(np.clip((q[:, 1] + 0.030) / 0.02, 0, 1) * 0.6, 'clay_dk')
    pt.where(pt.tag('shell'), 'shell', rough=0.10)
    for s in (1, -1):
        e = (pt.v - FACE.eye_centre(s)) / FACE.k
        r = np.hypot(e[:, 0] - PUPIL[s][0], e[:, 2] - PUPIL[s][1])
        on = pt.tag('shell') & (np.abs(e[:, 0]) < 0.02)                              # an iris painted with great care
        pt.where(on & (r < 0.0062), 'iris', rough=0.1)
        pt.blend(on * np.clip(1 - np.abs(r - 0.0040) / 0.0016, 0, 1) * 0.6, 'iris_lt')
        pt.blend(on * (np.abs(r - 0.0060) < 0.0008) * 0.85, 'pin')
        pt.where(on & (r < 0.0025), 'pin', rough=0.1)


PROP = mask_prop('mask_infant', sculpt, paint, 1300,
                 detail=[(region(FACE, 0, -0.003, 0.062, 0.018), 550), (region(FACE, 0, -0.066, 0.016, 0.010), 90)])
