"""The lightless of the dark island (proposed): pale islanders who have lived so long without fire that their eyes have
grown over. Charcoal rubbed into the pale skin, chalk spirals and white hand prints on top; long matted hair, hide strips
hanging from the shoulders. Looks by spawn: hair or bald, strips or a hide, spirals."""
import os, sys, runpy
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit import *
BASE = runpy.run_path(os.path.join(os.path.dirname(__file__), "..", "cannibal_islander", "spec.py"))
body, k, T, H = BASE["body"], BASE["k"], BASE["T"], BASE["H"]
B = BASE["pieces"]
MARKS = [wash('soot', 0.62, face=0.45, scale=8.0, seed=3), spirals('chalk', at=(('chest', 0.0), ('forehead', 0.0)), turns=1.6, size=0.085, width=0.009), handprints('chalk', (('chest', -1), ('back', 1), ('face', 1)), amount=1.0),
         limb_bands('chalk', ((0.55, 0.012),), limbs=('forearm', 'shin'), amount=0.95)]
PAL = dict(film=(0.84, 0.86, 0.84), film_lt=(0.94, 0.95, 0.93), hide=(0.30, 0.25, 0.20), hide_dk=(0.13, 0.10, 0.08), hide_lt=(0.46, 0.39, 0.31))


def film(v, tags, faces=None):
    return Paint(v, tags).eyes(body.face, sclera='film', iris='film_lt', iris_light='film_lt', limbus='film', pupil='film_lt', vein='film',
                               iris_r=0.0062, pupil_r=0.001).out()


def hide(v, tags, faces=None):
    pt = Paint(v, tags, faces).fill('hide', rough=0.9)
    pt.patches('hide_dk', scale=9, cover=0.45, amount=0.7, seed=3)
    pt.patches('hide_lt', scale=17, cover=0.25, amount=0.5, seed=4)
    return finish(pt, dict(cavity=0.6, edge=0.45, dust_amt=0.2))


def strips():
    """Strips of hide hung from a cord over the shoulders, front and back, ragged at the ends."""
    out = []
    for i, (x, y) in enumerate([(-0.10, -1), (-0.04, -1), (0.05, -1), (0.11, -1), (-0.09, 1), (0.0, 1), (0.09, 1)]):
        a = T(x, 0.16 * y, 1.46)
        a = project(body.torso_sdf(), [a + A(0, 0.15 * y, 0)], (0, -y, 0), tmax=0.4)[0] + A(0, 0.010 * y, 0) * k
        L = (0.34 + 0.08 * ((i * 7) % 3)) * k
        pts = [a + A(0.01 * np.sin(t * 5 + i), 0.03 * y * t, -L * t) for t in np.linspace(0, 1, 7)]
        out.append(chain(pts, [0.016 * k * (1 - 0.4 * t) for t in np.linspace(0, 1, 7)]))
    return INT(U(*out, k=0.004), lambda p: -(body.torso_sdf()(p) - 0.006 * k), k=0.0) if False else SUB(U(*out, k=0.004), offset(body.torso_sdf(), 0.004 * k), k=0.003)


OPTIONAL = ['scalp', 'locks_L', 'locks_R', 'locks_back', 'mane', 'strips', 'hide', 'flap_front', 'flap_back', 'necklace']
pieces = {
    'brows': B['brows'], 'scalp': B['scalp'], 'locks_L': B['locks_L'], 'locks_R': B['locks_R'], 'locks_back': B['locks_back'],
    'wrap': B['wrap'], 'flap_front': B['flap_front'], 'flap_back': B['flap_back'], 'necklace': B['necklace'], 'rope': B['rope'],
    'mane': Piece(lambda: long_hair(body, [(s, az, ln, dict(radius=0.020, lift=0.010)) for s in (1, -1) for az, ln in
                                           ((60, 0.30), (85, 0.36), (110, 0.40), (135, 0.42), (160, 0.40), (178, 0.38))], seed=21),
                  700, 'hair_pale', BASE['paint_hair'], rig='Head', lo_step=0.0022),
    'strips': Piece(strips, 700, 'leather', hide, lo_step=0.0026, rig='transfer'),
    'hide': Piece(lambda: mantle(body, bottom=1.18, out=0.022, thick=0.008, back_drop=0.46, seed=12), 800, 'leather', hide, lo_step=0.0030),
}
CHARACTER = islander_tribe('islander_night', BASE, pieces, PAL, MARKS, OPTIONAL, eyes=film, rim=(0.78, 0.86, 0.88, 0.45),
                           outline={'mane': 0.6})
