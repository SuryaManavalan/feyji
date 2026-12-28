"""An oarsman and rigger: tall, very dark, young, not a scrap of fat on him: wide shoulders, cut back and arms from the
oar. Tight curls under a red sweat cloth, a short beard, a hitched-up loincloth, a coil of rope across his chest."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit import *

body = Humanoid(height=1.85, shoulder_width=1.13, hip_width=0.92, chest=1.03, waist=0.88, pecs=1.12, belly=0.72, seat=1.0, muscle=1.12,
                limb_girth=0.90, neck_girth=1.04, leg_length=1.05, arm_length=1.05, hand_size=1.08, foot_size=1.06, head_size=0.95,
                details=(definition(abs=1.05, chest=1.1, back=1.25, arms=1.0), tendons(neck=0.6, forearm=0.7, shin=0.4, hand=0.6)),
                face=Face(face_width=0.95, jaw_width=0.96, jaw_strength=1.05, cheekbones=1.25, cheek_hollow=0.35, chin_size=0.95, brow_ridge=0.95,
                          nose_width=1.22, nose_bridge=0.85, nose_length=0.95, lip_size=1.22, lip_lower=1.12, eye_open=1.14, eye_width=1.04, hooded=0.25,
                          brow_furrow=0.15, mouth_corners=0.35, squint=0.15, nasolabial=0.5, age=0.0, ear_size=0.95))
PALETTE = palette(SKIN['deep'], HAIR['black'], wrap=(0.50, 0.44, 0.33), border=(0.52, 0.14, 0.09), red=(0.56, 0.15, 0.09), tar=(0.16, 0.12, 0.09), cord=(0.10, 0.08, 0.07),
                  shell=(0.80, 0.72, 0.60))
use_palette(PALETTE)
T, k = body.T, body.k
HEM = 0.655
torso = body.torso_sdf

pieces = {
    **figure(body, skin_paint(body, stubble=0.25, sun=0.15, shade=0.55, light=0.34, seed=4)),
    'hair': Piece(lambda: curls(hair_cap(body, thick=0.015, front=0.026, back_volume=None), 0.0045, 105), 460, 'hair', solid('hair', 0.62), rig='Head', lo_step=0.0026),
    'headcloth': Piece(lambda: turban(body, wraps=3, r=0.0105, z=0.040, rise=0.009, cap=False, tail=0.12), 420, 'cloth', solid('red', 0.85), rig='Head', lo_step=0.0026),
    'beard': Piece(lambda: U(beard(body, length=0.004, thick=0.0062), moustache(body, 'thin', 1.2)), 300, 'hair', solid('hair', 0.72), rig='Head', lo_step=0.0013, density=1.3),
    'loincloth': Piece(lambda: baggy_shorts(body, T(0, 0, HEM)[2], waist_z=T(0, 0, 0.985)[2], flare=0.72, folds=1.15, hem_wave=0.012), 850, 'linen',
                       cloth_paint(body, 'wrap', 'border', HEM, 0.018, stains=0.7, dirt='tar', seed=3), hi_step=0.0018, density=0.85),
    'flap': Piece(lambda: hanging_panel(baggy_volume(body, T(0, 0, 0.985)[2], 0.72), -0.01, T(0, 0, 0.955)[2], 0.34 * k, 0.045 * k, 0.070 * k, -1),
                  240, 'linen', cloth_paint(body, 'wrap', 'border', 0.955 - 0.34, 0.022, stains=0.6, dirt='tar', seed=6), rig='Hips', lo_step=0.0022),
    'waist': Piece(lambda: waist_roll(body, 0.962, r=0.013, volume=baggy_volume(body, T(0, 0, 0.985)[2], 0.72), knot=(0.05, 0.020)), 280, 'linen', solid('wrap', 0.85), lo_step=0.0028),
    'rope': Piece(lambda: rope_coil(body, T(0.115, 0, 1.47), T(-0.150, 0, 1.00), turns=3, r=0.0135), 620, 'rope', solid('rope', 0.9), lo_step=0.0024, hi_step=0.0016),
    'amulet': Piece(lambda: U(bead_ring(torso(), T(0, 0.010, 1.452), 0.086 * k, count=30, bead_r=0.0036, drop=0.050), tag('shell', pendant(torso(), T(0, 0, 1.385)[2], 0.011, 0.004))),
                    260, 'bead', solid('cord', 0.6, shell=('shell', 0.4, 0.0), brass=('shell', 0.4, 0.0)), lo_step=0.0018),
}

CHARACTER = person('oarsman', body, pieces, PALETTE, anims=COMPANION, outline={'rope': 0.0}, posture=lean(Spine=-2, Spine2=-3, Head=3),
                   idle=stand(body, left=((0.075, -0.195, 1.235), (0.9, 0.0, -0.6)), right='hip'), talk=stand(body, left=((0.075, -0.195, 1.235), (0.9, 0.0, -0.6))), motion={'talk': {'cycle': 'talk_one_hand'}},
                   dangles=[Dangle('Flap', 'Hips', ['flap'], blend=(0.03 * k, 0.22 * k), freq=1.7, damping=0.30, limit=40,
                                   colliders=[('LeftUpLeg', 0.10 * k), ('RightUpLeg', 0.10 * k)])])
