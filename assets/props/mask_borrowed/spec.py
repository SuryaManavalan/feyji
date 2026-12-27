"""The Borrowed Face: a tanned hide face pulled over the wearer's own and sewn, sitting a hand's breadth too high. Its eyes are
sewn shut on the wearer's brow; the wearer looks out of two rough holes in its cheeks. It has slipped to one side."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from mask_common import *
use_palette(PALETTE)

FACE = Face(face_width=1.05, jaw_width=0.95, chin_size=0.9, chin_square=0.3, cheekbones=0.8, cheek_hollow=0.5, brow_ridge=0.8,
            eye_open=0.20, eye_width=1.05, canthal_tilt=-10.0, hooded=1.0, nose_length=0.85, nose_width=1.10, nose_bridge=0.4,
            lip_size=1.15, lip_lower=1.3, mouth_width=1.05, nasolabial=1.8, brow_furrow=0.0, squint=0.0, mouth_corners=-1.6, age=1.0)
FACE.attach((0, -0.001, 0.027), K * 1.07)


def slip(p):
    """Skin that no longer fits: one half has slid down, the whole face leans."""
    q = np.array(p, float)
    w = np.clip(q[:, 0] / 0.05, -1, 1)
    q[:, 2] += 0.0055 * w + 0.0022 * np.sin(q[:, 0] * 70)
    q[:, 0] += 0.10 * (q[:, 2] - 0.02)
    return q


class Slipped:                                                                    # the same face, seen through slip()
    k = FACE.k
    sdf = staticmethod(lambda: warp(FACE.sdf(), slip))


def sculpt():
    f = mask_shell(Slipped, WEARER, thick=0.0012, gap=0.0032, least=0.0032, oval=(0.082, 0.092, 0.016), back=-0.006, ragged=0.007, seed=3)
    f = displace(f, folds(38, 0.0012, seed=8))
    for s in (1, -1):                                                             # the wearer's eye holes, hacked out
        E = WEARER.eye_centre(s)
        hole = lambda p, E=E, s=s: np.maximum(np.hypot((p[:, 0] - E[0]) / 1.25, (p[:, 2] - E[2]) * 1.15) - 0.0125 - 0.0022 * fbm(p * 170, 2, seed=5 + s), p[:, 1])
        f = SUB(f, hole, k=0.001)
        tag('raw', offset(hole, 0.0022))
    slit = lens_prism(FACE, (0.002, -0.0665), (0.021, 0.0050), -0.004)            # slack mouth
    f = SUB(f, lambda p: slit(slip(p)), k=0.001)
    sew = []
    for s in (1, -1):
        c = FACE.eye_centre(s)
        line = [c + A(x, -0.05, 0.002 * abs(x) / 0.014) for x in np.linspace(-0.015, 0.015, 5)]
        line = [l - (slip(l[None])[0] - l) * A(1, 0, 1) for l in line]
        sew.append(stitches(f, line, 6, 0.013, 0.0010, seed=11 + s))
    seam = [A(-0.030, -0.16, 0.100), A(-0.022, -0.16, 0.070), A(-0.026, -0.16, 0.045)]
    sew.append(stitches(f, seam, 7, 0.013, 0.0010, seed=20))
    return U(f, *sew)


def paint(pt):
    pt.fill('hide', rough=0.62)
    pt.patches('hide_dk', scale=12, cover=0.36, amount=0.55, seed=5)
    pt.patches('hide_lt', scale=17, cover=0.30, amount=0.50, seed=15)
    raw = Paint(slip(pt.v), None, pt.faces)
    q = (raw.v - FACE.c) / FACE.k
    pt.blend(pt.cavity(0.006) * 0.8, 'hide_dk')
    pt.blend(pt.ridge(0.010) * 0.3, 'hide_lt')
    m = np.hypot(q[:, 0] / 0.025, (q[:, 2] + 0.0665) / 0.0110)
    pt.blend(np.clip((1.15 - m) / 0.3, 0, 1) * (q[:, 1] < -0.07) * 0.55, 'skin_dark')
    for s in (1, -1):
        e = np.hypot((q[:, 0] - 0.032 * s) / 0.020, q[:, 2] / 0.011)
        pt.blend(np.clip(1.3 - e, 0, 1) * (q[:, 1] < -0.05) * 0.55, 'skin_dark')
        l = np.hypot(np.maximum(np.abs(q[:, 0] - 0.032 * s) - 0.013, 0), q[:, 2] + 0.0035)
        pt.blend((l < 0.0012) * (q[:, 1] < -0.05) * 0.9, 'char')
    pt.blend(pt.tag('raw') * 0.7, 'char')
    pt.where(pt.tag('stitch'), 'thread', rough=0.9)


PROP = mask_prop('mask_borrowed', sculpt, paint, 1300, mat='leather', detail=[(region(WEARER, 0, -0.003, 0.050, 0.016), 300)])
