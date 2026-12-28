"""The king's war band (proposed): the palest and biggest of the islanders, blood lacquer and gold leaf laid on their skin and
cracking off it. Tall lacquered crests, horned masks, torn red cloth; and Kadamban himself, in the same model, crowned and
caped (his outfit in content/characters.js)."""
import os, sys, runpy
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit import *
BASE = runpy.run_path(os.path.join(os.path.dirname(__file__), "..", "cannibal_islander", "spec.py"))
body, k, T, H = BASE["body"], BASE["k"], BASE["T"], BASE["H"]
B = BASE["pieces"]
MARKS = [flakes('lacquer', cover=0.40, scale=9, amount=0.9, seed=21, low=0.55), flakes('gold', cover=0.18, scale=16, amount=0.85, seed=22),
         face_band('lacquer', 'jaw', 0.8), scars('skin_light', n=10, seed=4)]
PAL = dict(lacquer=(0.50, 0.06, 0.05), lacquer_dk=(0.24, 0.03, 0.03), gold=(0.84, 0.60, 0.20), gold_dk=(0.50, 0.33, 0.12), ruby=(0.60, 0.06, 0.10),
           red=(0.55, 0.10, 0.07), red_dk=(0.30, 0.05, 0.04))


def cloth(v, tags, faces=None):
    pt = Paint(v, tags, faces).fill('red', rough=0.85)
    pt.patches('red_dk', scale=10, cover=0.45, amount=0.7, seed=17)
    pt.blend(pt.cavity(0.006) * 0.6, 'red_dk')
    return finish(pt, dict(cavity=0.6, edge=0.45, dust_amt=0.25))


OPTIONAL = ['crest', 'mask', 'sash', 'crown', 'cape', 'gold', 'locks_L', 'locks_R', 'locks_back', 'scalp', 'necklace', 'flap_front', 'flap_back']
pieces = {
    'brows': B['brows'], 'scalp': B['scalp'], 'locks_L': B['locks_L'], 'locks_R': B['locks_R'], 'locks_back': B['locks_back'],
    'wrap': B['wrap'], 'flap_front': B['flap_front'], 'flap_back': B['flap_back'], 'necklace': B['necklace'], 'rope': B['rope'],
    'crest': Piece(lambda: crest(body, height=0.20, depth=0.25, thick=0.010), 800, 'leather', lacquer('lacquer', 'gold', wear=0.45),
                   rig='Head', lo_step=0.0018, box=tall_box(body)),
    'mask': Piece(lambda: horned_mask(body), 600, 'leather', lacquer('lacquer', 'gold', wear=0.5), rig='Head', lo_step=0.0015, box=tall_box(body)),
    'sash': Piece(lambda: ragged_cloth(body, 1.40, [(0, 1.02), (90, 1.10), (180, 1.00)], centre=-35, half=(0.09, 0.12), out=0.03, thick=0.006,
                                       depth=0.05, teeth=5.0, holes=0.3, seed=31), 500, 'rag', cloth, lo_step=0.0026, hi_step=0.0016),
    'crown': Piece(lambda: crown(body, tiers=4, base_r=0.090, top=0.24), 700, 'bead', lacquer('gold', 'gold_dk', jewel='ruby', wear=0.6),
                   rig='Head', lo_step=0.0018, box=tall_box(body)),
    'cape': Piece(lambda: mantle(body, bottom=1.15, out=0.030, thick=0.008, back_drop=0.55, seed=8), 700, 'rag', cloth, lo_step=0.0030),
    'gold': Piece(lambda: U(*[arm_ring(body.arm_sdf(s), body.L('shoulder', s), body.L('elbow', s), t, 0.0075) for s in (1, -1) for t in (0.55, 0.65)]),
                  260, 'bead', solid('gold', 0.3, metal=1.0), lo_step=0.0020),
}
CHARACTER = islander_tribe('islander_king', BASE, pieces, PAL, MARKS, OPTIONAL, outline={'crown': 0.7, 'crest': 0.8})
