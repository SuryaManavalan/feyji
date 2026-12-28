"""The old helmsman: small, thin and sinewy, dark skin burnt darker by fifty years of sun: collarbones, ribs and cords
showing. Short white curls gone from the brow, white beard, long ears with heavy rings, a clean long veshti and a shawl."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit import *

body = Humanoid(height=1.64, shoulder_width=0.93, hip_width=0.94, chest=0.90, waist=0.84, pecs=0.62, belly=0.80, seat=0.8, upper_chest=0.45, muscle=0.80,
                limb_girth=0.80, neck_girth=0.88, hand_size=1.06, foot_size=1.03, head_size=1.02,
                details=(collarbones(0.0058, 0.0045, knob=0.0080, horn=0.0035), spine_beads(height=0.0034), hollows(belly=0.5, flank=0.6),
                         joint_knobs(elbow=0.8, wrist=0.8, knee=0.8, extra=0), tendons(neck=1.1, forearm=0.9, shin=0.6, hand=1.0)),
                face=Face(face_width=0.95, jaw_width=0.92, jaw_strength=0.9, chin_size=0.95, cheekbones=1.25, cheek_hollow=0.7, temple_hollow=0.7, brow_ridge=1.1,
                          nose_length=1.16, nose_bridge=1.2, nose_width=1.02, lip_size=0.80, hooded=0.95, eye_open=1.06, brow_furrow=0.25, squint=0.25,
                          mouth_corners=0.1, nasolabial=1.7, age=1.5, ear_size=1.18))
PALETTE = palette(SKIN['dark'], (0.66, 0.64, 0.60), veshti=(0.80, 0.76, 0.66), border=(0.16, 0.24, 0.22), shawl=(0.44, 0.24, 0.14), shawl_edge=(0.70, 0.52, 0.22), seed_bead=(0.30, 0.13, 0.07))
use_palette(PALETTE)
T, k = body.T, body.k
HEM, WAIST = 0.115, 1.005
torso = body.torso_sdf

pieces = {
    **figure(body, skin_paint(body, stubble=0.1, sun=0.55, shade=0.60, light=0.30, ash=('forehead', 'chest', 'arms'), blotch=0.6, seed=7), brow=1.25),
    'hair': Piece(lambda: curls(hair_cap(body, thick=0.010, front=0.060, slope=0.95, nape=0.55, back_volume=None), 0.0048, 95), 460, 'hair_pale', solid('hair', 0.70), rig='Head', lo_step=0.0026),
    'beard': Piece(lambda: U(beard(body, length=0.034, thick=0.010, cheeks=-0.4), moustache(body, 'walrus', 1.05), k=0.003), 420, 'hair_pale', solid('hair', 0.70), rig='Head', lo_step=0.0014, density=1.3),
    'earrings': Piece(lambda: earrings(body, 'drop', 1.15), 160, 'bead', solid('gold', 0.32, metal=1.0), rig='Head', lo_step=0.0012),
    'veshti': Piece(lambda: veshti(body, HEM, WAIST, width=0.90, seed=21), 1250, 'linen',
                    cloth_paint(body, 'veshti', 'border', HEM, 0.034, lines=2, stains=0.25, seed=9), lo_step=0.0034, hi_step=0.0018, density=0.85),
    'waist': Piece(lambda: waist_roll(body, WAIST, r=0.012, volume=veshti_volume(body, HEM, WAIST, 0.90)), 260, 'linen', solid('veshti', 0.85), lo_step=0.0028),
    'shawl': Piece(lambda: shoulder_cloth(body, s=1, x=0.120, width=0.060, front=1.02, back=1.06, out=0.007), 420, 'cloth',
                   cloth_paint(body, 'shawl', 'shawl_edge', 1.02, 0.030, stains=0.2, seed=4), lo_step=0.0026, hi_step=0.0016),
    'beads': Piece(lambda: bead_ring(torso(), T(0, 0.010, 1.452), 0.082 * k, count=32, bead_r=0.0062, drop=0.085), 460, 'bead', solid('seed_bead', 0.6), lo_step=0.0020),
}

CHARACTER = person('helmsman', body, pieces, PALETTE, anims=COMPANION + ('look_nervous', 'pray_stand'), posture=lean(Spine=5, Spine1=5, Spine2=4, Neck=5, Head=-13),
                   idle=stand(body, right='rail'), talk=[], motion={'idle': {'cycle': 'idle_old', 'extra': grip_hand(-1, 40)}, 'talk': {'cycle': 'talk_hands', 'extra': lean(Neck=-8, Head=-14)}})
