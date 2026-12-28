"""The tide people of the drowned island (proposed): pale islanders crusted white with salt, stained coral-pink and blue-green
as if they had lain in the shallows. Fish-skull masks, cloaks of old net, coral grown out of the shoulders, shell at the arms.
Looks by spawn: mask or bare face, net, coral, locks."""
import os, sys, runpy
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit import *
BASE = runpy.run_path(os.path.join(os.path.dirname(__file__), "..", "cannibal_islander", "spec.py"))
body, k, T, H = BASE["body"], BASE["k"], BASE["T"], BASE["H"]
B = BASE["pieces"]
MARKS = [wash('salt', 0.45, scale=12, face=0.3, seed=8), flakes('coral', cover=0.22, scale=14, amount=0.55, seed=9),
         flakes('sea', cover=0.18, scale=10, amount=0.5, seed=10), face_band('sea', 'tears', 0.7)]
PAL = dict(salt=(0.90, 0.91, 0.88), coral=(0.72, 0.38, 0.34), coral_dk=(0.45, 0.20, 0.18), sea=(0.30, 0.50, 0.46),
           net=(0.52, 0.46, 0.34), net_gap=(0.14, 0.13, 0.11), pearl=(0.86, 0.84, 0.78), shell_dk=(0.45, 0.38, 0.32))


def corals(v, tags, faces=None):
    pt = Paint(v, tags, faces).fill('coral', rough=0.6)
    pt.blend(pt.cavity(0.004) * 0.9, 'coral_dk')
    pt.patches('pearl', scale=30, cover=0.25, amount=0.6, seed=5)
    return finish(pt, dict(cavity=0.5, edge=0.3))


OPTIONAL = ['visor', 'net', 'coral', 'shells', 'locks_L', 'locks_R', 'locks_back', 'scalp', 'necklace', 'flap_front', 'flap_back']
pieces = {
    'brows': B['brows'], 'scalp': B['scalp'], 'locks_L': B['locks_L'], 'locks_R': B['locks_R'], 'locks_back': B['locks_back'],
    'wrap': B['wrap'], 'flap_front': B['flap_front'], 'flap_back': B['flap_back'], 'necklace': B['necklace'], 'rope': B['rope'],
    'visor': Piece(lambda: fish_visor(body), 520, 'bead', solid('bone', 0.6), rig='Head', lo_step=0.0013),
    'net': Piece(lambda: mantle(body, bottom=1.16, out=0.024, thick=0.006, back_drop=0.34, seed=3), 800, 'linen', weave('net', 'net_gap', cell=0.016, amount=0.85),
                 lo_step=0.0030),
    'coral': Piece(lambda: coral(body), 600, 'bead', corals, lo_step=0.0018, rig='transfer'),
    'shells': Piece(lambda: U(*[arm_ring(body.arm_sdf(s), body.L('shoulder', s), body.L('elbow', s), 0.62, 0.0085) for s in (1, -1)]), 200, 'bead',
                    solid('pearl', 0.4), lo_step=0.0020),
}
CHARACTER = islander_tribe('islander_tide', BASE, pieces, PAL, MARKS, OPTIONAL, outline={'visor': 0.5})
