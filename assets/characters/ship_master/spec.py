"""The master of the ship: about fifty, broad and heavy but hard under it, wheat-coloured skin of a man who lives under
an awning. Turban, big greying handlebar moustache, armlets and gold in his ears, a red sash over a fine bordered veshti."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit import *

body = Humanoid(height=1.75, shoulder_width=1.09, hip_width=1.04, chest=1.13, waist=1.09, pecs=1.05, belly=1.0, seat=1.0, muscle=1.12, limb_girth=1.08, neck_girth=1.16,
                soft=(paunch(0.80, sag=0.15, flanks=0.6), soft_chest(0.1, sag=0.1)), details=(jowls(0.55, 0.3),),
                face=Face(face_width=1.04, jaw_width=1.10, jaw_strength=1.15, chin_size=1.10, brow_ridge=1.15, cheekbones=0.95, nose_length=1.12, nose_bridge=1.15,
                          nose_width=1.08, nose_tip=1.08, lip_size=0.95, hooded=0.8, eye_open=1.1, brow_furrow=0.3, squint=0.12, mouth_corners=-0.05, nasolabial=1.3, age=0.7))
PALETTE = palette(SKIN['wheat'], HAIR['greying'], veshti=(0.83, 0.79, 0.68), border=(0.60, 0.42, 0.16), sash=(0.50, 0.11, 0.09), turban=(0.56, 0.13, 0.10))
use_palette(PALETTE)
T, k = body.T, body.k
HEM, WAIST = 0.150, 1.000
torso = body.torso_sdf
cloth = lambda: veshti_volume(body, HEM, WAIST, width=1.04)
GOLD = solid('gold', 0.32, metal=1.0)

pieces = {
    **figure(body, skin_paint(body, stubble=0.40, sun=0.18, shade=0.38, light=0.20, ash=('forehead',), chest_hair=0.6, seed=9), brow=1.2),
    'hair': Piece(lambda: hair_cap(body, thick=0.008, front=0.022, back_volume=(0.056, 0.032, 0.036)), 320, 'hair', solid('hair', 0.5), rig='Head', lo_step=0.0028),
    'turban': Piece(lambda: turban(body, wraps=6, r=0.0175, z=0.046, rise=0.0125, tail=0.0), 720, 'cloth', solid('turban', 0.8), rig='Head', lo_step=0.0026),
    'moustache': Piece(lambda: moustache(body, 'handlebar', 1.2), 220, 'hair', solid('hair', 0.70), rig='Head', lo_step=0.0009, density=1.4),
    'earrings': Piece(lambda: earrings(body, 'ring', 1.25), 160, 'bead', GOLD, rig='Head', lo_step=0.0011),
    'chain': Piece(lambda: U(bead_ring(torso(), T(0, 0.010, 1.452), 0.092 * k, count=40, bead_r=0.0048, drop=0.075), pendant(torso(), T(0, 0, 1.355)[2], 0.013, 0.004)),
                   420, 'bead', solid('gold', 0.32, metal=1.0, brass=('gold', 0.3, 1.0)), lo_step=0.0018),
    'veshti': Piece(lambda: veshti(body, HEM, WAIST, width=1.04, folds=1.1, seed=31), 1250, 'linen',
                    cloth_paint(body, 'veshti', 'border', HEM, 0.050, lines=2, stains=0.08, seed=2), lo_step=0.0034, hi_step=0.0018, density=0.85),
    'sash': Piece(lambda: U(wrap_band(U(torso(), cloth()), T(0, 0, 0.935)[2], T(0, 0, 1.020)[2], out=0.003, thick=0.013),
                            hanging_panel(cloth(), 0.075, T(0, 0, 0.955)[2], 0.36 * k, 0.032 * k, 0.046 * k, -1, gap=0.026), k=0.006),
                  620, 'cloth', cloth_paint(body, 'sash', 'gold', 0.955 - 0.36, 0.030, seed=1), lo_step=0.0026, hi_step=0.0016),
    'armlets': Piece(lambda: U(*[arm_ring(body.arm_sdf(s), body.L('shoulder', s), body.L('elbow', s), 0.58, 0.0075) for s in (1, -1)],
                               arm_ring(body.forearm_sdf(-1), body.L('elbow', -1), body.L('wrist', -1), 0.93, 0.0055)), 260, 'bead', GOLD, lo_step=0.0020),
}

CHARACTER = person('ship_master', body, pieces, PALETTE, anims=COMPANION + ('point_forward',), posture=lean(Spine=-3, Spine1=-2, Spine2=-2, Head=5),
                   idle=stand(body, left='behind', right=((0.045, 0.205, 1.000), (1.0, 0.25, -0.2))), talk=[], motion={'talk': {'cycle': 'talk_general'}})
