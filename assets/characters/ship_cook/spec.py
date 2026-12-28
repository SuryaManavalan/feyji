"""The ship's cook: short, very fat, warm brown skin shining from the fire. Shaven forehead and a side knot, a walrus
moustache, a stained veshti doubled up to the knee, a cloth on his shoulder, a coconut-shell ladle in his fist."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit import *

body = Humanoid(height=1.60, shoulder_width=1.02, hip_width=1.14, chest=1.13, waist=1.24, pecs=0.8, belly=1.2, seat=1.15, upper_chest=0.7,
                muscle=1.22, limb_girth=1.36, neck_girth=1.22, leg_length=0.96, hand_size=1.0, head_size=1.05,
                soft=(paunch(1.75, sag=0.85, flanks=1.3), soft_chest(1.3, sag=0.9)), details=(jowls(1.6, 1.6),),
                face=Face(face_width=1.17, jaw_width=1.26, jaw_strength=0.75, chin_size=0.85, chin_square=0.2, cheekbones=0.7, brow_ridge=0.8,
                          nose_width=1.24, nose_tip=1.18, nose_length=0.92, lip_size=1.10, mouth_width=1.05, hooded=0.7, eye_open=1.08,
                          brow_furrow=0.1, mouth_corners=0.6, squint=0.3, nasolabial=1.4, age=0.35, ear_size=1.08))
PALETTE = palette(SKIN['copper'], HAIR['black'], veshti=(0.74, 0.68, 0.55), border=(0.45, 0.13, 0.09), soot=(0.27, 0.19, 0.13), turmeric=(0.72, 0.50, 0.15),
                  towel=(0.50, 0.24, 0.15), shell=(0.30, 0.19, 0.11), handle=(0.50, 0.35, 0.21))
use_palette(PALETTE)
T, k = body.T, body.k
HEM, FOLD, WAIST = 0.44, 0.66, 0.985
_, GRIP, PALM = body.hand_frame(-1)
cloth = lambda: veshti_volume(body, HEM, WAIST, width=1.03)

pieces = {
    **figure(body, skin_paint(body, stubble=0.55, sun=0.25, shade=0.30, light=0.18, ash=('forehead', 'arms'), chest_hair=0.8, seed=2)),
    'hair': Piece(lambda: U(hair_cap(body, thick=0.007, front=0.098, slope=0.62, back_volume=None),
                            hair_bun(body, pos=(0.040, 0.076, 0.052), size=(0.026, 0.024, 0.025), tie=False), k=0.008),
                  380, 'hair', solid('hair', 0.42), rig='Head', lo_step=0.0028),
    'moustache': Piece(lambda: moustache(body, 'walrus', 1.25), 200, 'hair', solid('hair', 0.70), rig='Head', lo_step=0.0009, density=1.4),
    'earrings': Piece(lambda: earrings(body, 'stud', 1.1), 60, 'bead', solid('gold', 0.35, metal=1.0), rig='Head', lo_step=0.0012),
    'veshti': Piece(lambda: veshti(body, HEM, WAIST, fold=FOLD, folds=0.9, volume=cloth(), seed=11), 1150, 'linen',
                    cloth_paint(body, 'veshti', 'border', HEM, 0.022, stains=0.75, dirt='soot', fold=FOLD, seed=5), lo_step=0.0034, hi_step=0.0018, density=0.85),
    'waist': Piece(lambda: waist_roll(body, WAIST, r=0.014, volume=cloth(), knot=(-0.045, 0.024)), 300, 'linen', solid('veshti', 0.85), lo_step=0.0028),
    'towel': Piece(lambda: shoulder_cloth(body, s=1, width=0.050, front=1.17, back=1.22), 340, 'cloth',
                   cloth_paint(body, 'towel', 'turmeric', 1.17, 0.016, stains=0.5, dirt='soot', seed=8), lo_step=0.0026, hi_step=0.0016),
    'armlet': Piece(lambda: arm_ring(body.arm_sdf(1), body.L('shoulder', 1), body.L('elbow', 1), 0.60), 80, 'rope', solid('border', 0.8), lo_step=0.002),
    'ladle': Piece(lambda: ladle(GRIP, (0, -1, 0), PALM * -1, length=0.27, back=0.12), 240, 'wood', solid('handle', 0.7, bowl=('shell', 0.5, 0.0)),
                   rig='RightHand', lo_step=0.0022, box=(tuple(GRIP - 0.45), tuple(GRIP + 0.45))),
}

HELD = grip_hand(-1)
hold = {'extra': HELD, 'damp': {'RightHandFingers': 1.0, 'RightHandThumb': 1.0}}
CHARACTER = person('ship_cook', body, pieces, PALETTE, anims=COMPANION,
                   posture=lean(Spine=-5, Spine1=-3, Neck=3, Head=3),                      # leans back against his own weight
                   idle=stand(body, left='belly', right=((0.250, -0.270, 1.080), (0.6, 0.7, -0.6))),
                   talk=[], motion={**{a: hold for a in COMPANION}, 'talk': {**hold, 'cycle': 'talk_amused'}})
