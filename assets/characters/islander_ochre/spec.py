"""The ochre people of the burning gorge (proposed): the same pale, starved, spirit-taken bodies as every islander, smeared
with red earth: hand prints and stripes over bare, blotched skin. Hair drawn up into a knot with a fan of feathers, a bone
through the nose, a woven collar. Looks by spawn (content/characters.js): knot or loose locks, plume, nose bone, collar,
a pelt and trophies for the big ones."""
import os, sys, runpy
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit import *
BASE = runpy.run_path(os.path.join(os.path.dirname(__file__), "..", "cannibal_islander", "spec.py"))
body, k, T, H = BASE["body"], BASE["k"], BASE["T"], BASE["H"]
B = BASE["pieces"]
MARKS = [handprints('earth', (('chest', 1), ('chest', -1), ('back', -1), ('thigh', 1), ('face', -1))),
         limb_bands('earth', ((0.20, 0.010), (0.30, 0.010), (0.40, 0.010)), limbs=('arm', 'shin'), amount=0.85),
         trunk_lines('earth', n=2, spread=0.03, top=1.20, length=0.16, amount=0.75), face_band('earth', 'eyes', 0.7)]
PAL = dict(earth=(0.56, 0.17, 0.09), earth_dk=(0.32, 0.09, 0.05), rattan=(0.50, 0.34, 0.17), rattan_dk=(0.22, 0.13, 0.06),
           feather=(0.70, 0.46, 0.18), feather_tip=(0.10, 0.07, 0.06), pelt=(0.36, 0.27, 0.18), pelt_dk=(0.17, 0.12, 0.08))


def feathers(v, tags, faces=None):
    pt = Paint(v, tags, faces).fill('feather', rough=0.7)
    pt.blend(np.clip((pt.z - H(0, 0, 0.30)[2]) / (0.08 * k), 0, 1), 'feather_tip')
    pt.where(pt.tag('quill'), 'bone', rough=0.5)
    return finish(pt, dict(cavity=0.3, edge=0.3, dust_amt=0.0))


def pelt(v, tags, faces=None):
    pt = Paint(v, tags, faces).fill('pelt', rough=0.95)
    pt.patches('pelt_dk', scale=12, cover=0.5, amount=0.8, seed=4)
    pt.blend(pt.cavity(0.006) * 0.8, 'pelt_dk')
    return finish(pt, dict(cavity=0.6, edge=0.4, dust_amt=0.2))


OPTIONAL = ['knot', 'plume', 'locks_L', 'locks_R', 'locks_back', 'nosebone', 'collar', 'pelt', 'necklace', 'flap_front', 'flap_back']
pieces = {
    'brows': B['brows'], 'scalp': B['scalp'], 'locks_L': B['locks_L'], 'locks_R': B['locks_R'], 'locks_back': B['locks_back'],
    'wrap': B['wrap'], 'flap_front': B['flap_front'], 'flap_back': B['flap_back'], 'necklace': B['necklace'], 'rope': B['rope'],
    'knot': Piece(lambda: topknot(body, pos=(0.0, 0.020, 0.135), size=(0.032, 0.032, 0.045)), 260, 'hair_pale', BASE['paint_hair'],
                  rig='Head', lo_step=0.0022, box=tall_box(body)),
    'plume': Piece(lambda: plume(body, at=(0.0, 0.030, 0.165), fan=((-42, 0.17), (-21, 0.22), (0, 0.26), (21, 0.22), (42, 0.17)), lean=-20, width=0.026),
                   600, 'cloth', feathers, rig='Head', lo_step=0.0012, box=tall_box(body)),
    'nosebone': Piece(lambda: nose_bone(body), 90, 'bead', solid('bone', 0.5), rig='Head', lo_step=0.0010),
    'collar': Piece(lambda: collar(body), 420, 'leather', weave('rattan', 'rattan_dk', cell=0.010), lo_step=0.0022, rig='transfer'),
    'pelt': Piece(lambda: mantle(body, bottom=1.20, out=0.030, thick=0.012, back_drop=0.30, seed=6), 700, 'leather', pelt, lo_step=0.0030),
}
CHARACTER = islander_tribe('islander_ochre', BASE, pieces, PAL, MARKS, OPTIONAL, outline={'plume': 0.4, 'nosebone': 0.0})
