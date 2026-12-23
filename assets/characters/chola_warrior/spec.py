"""Chola naval warrior / common soldier, 10th century.
Stocky, muscular, barefoot; indigo dhoti with gold hems, studded leather cuirass with X straps,
linen shawl, rope sling with conch, curved sword, brass round shield on the back."""
import os, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit import *

body = Humanoid(height=1.72, shoulder_width=1.0, muscle=1.0,
                face=Face(jaw_width=1.0, jaw_strength=1.0, nose_width=1.0))
P, T, k = body.P, body.T, body.k
H = body.face.H
torso = body.torso_sdf
HEM_Z = T(0, 0, 0.565)[2]

PALETTE = {
    'skin': (0.42, 0.245, 0.155), 'skin_dark': (0.28, 0.15, 0.10), 'lips': (0.32, 0.15, 0.12),
    'ash': (0.86, 0.83, 0.77), 'stubble': (0.23, 0.15, 0.11), 'dust': (0.45, 0.33, 0.24), 'grime': (0.10, 0.07, 0.05),
    'hair': (0.055, 0.045, 0.04), 'indigo': (0.17, 0.21, 0.36), 'indigo_dk': (0.12, 0.15, 0.27),
    'gold': (0.72, 0.53, 0.24), 'leather': (0.27, 0.18, 0.12), 'leather_dk': (0.17, 0.11, 0.075),
    'brass': (0.80, 0.62, 0.30), 'brass_dk': (0.62, 0.46, 0.21), 'stud': (0.50, 0.37, 0.18), 'wood': (0.42, 0.29, 0.16), 'iron': (0.40, 0.39, 0.37), 'linen': (0.66, 0.60, 0.47),
    'rope': (0.60, 0.50, 0.34), 'bead': (0.38, 0.14, 0.07), 'conch': (0.92, 0.86, 0.76),
    'conch_lip': (0.93, 0.70, 0.58), 'grip': (0.36, 0.10, 0.07), 'sclera': (0.80, 0.74, 0.67),
    'iris': (0.16, 0.08, 0.04), 'pupil': (0.02, 0.02, 0.02),
    # face painting
    'skin_red': (0.50, 0.23, 0.16), 'skin_gold': (0.45, 0.29, 0.18), 'skin_cool': (0.27, 0.20, 0.17),
    'skin_crease': (0.20, 0.09, 0.06), 'skin_light': (0.56, 0.37, 0.25), 'lash': (0.03, 0.025, 0.02),
    'duct': (0.58, 0.30, 0.26), 'iris_light': (0.40, 0.22, 0.08), 'sclera_red': (0.78, 0.55, 0.48),
}
use_palette(PALETTE)


# ------------------------------------------------------------------ paint rules
def paint_skin(v, tags, faces=None):
    pt = Paint(v, tags, faces).fill('skin', rough=0.6)
    pt.face(body.face, stubble=0.35)
    q = (pt.v - body.face.c) / k
    for s in (1, -1):
        # vibhuti: three ash bands on each upper arm
        m = pt.limb_stripes(body.L('shoulder', s), body.arm_dir(s), [t * k for t in (0.085, 0.110, 0.135)],
                            0.0055 * k, (s, -0.35, 0))
        pt.where(m, 'ash', rough=0.9, aux=1)
    # three forehead ash lines, finger-drawn (broken up by noise)
    for i, zz in enumerate((0.031, 0.038, 0.045)):
        bow = zz - 0.0035 * (q[:, 0] / 0.03) ** 2
        width = 0.0019 * (0.75 + 0.25 * np.sin(q[:, 0] * 610 + i * 2.1) + 0.15 * np.sin(q[:, 0] * 1730 + i))
        reach = 0.031 - 0.003 * i * np.sign(q[:, 0])
        pt.where((abs(q[:, 2] - bow) < width) & (abs(q[:, 0]) < reach) & (q[:, 1] < -0.07), 'ash', rough=0.9, aux=1)
    # muscle definition below the neck: creases darkened, crests lit (reads as painted anatomy)
    torso_m = (pt.z < T(0, 0, 1.47)[2])[:, None]
    cav, rid = pt.cavity(0.010), pt.ridge(0.030)
    pt.col = np.where(torso_m, pt.col * (1 - 0.40 * cav[:, None]) + PALETTE['skin_crease'] * (0.40 * cav[:, None]), pt.col)
    pt.col = np.where(torso_m, pt.col * (1 - 0.22 * rid[:, None]) + PALETTE['skin_light'] * (0.22 * rid[:, None]), pt.col)
    pt.blend(((0.12 - pt.z) / 0.12) * 0.3, 'dust')
    return pt.out()


def paint_eyes(v, tags):
    return Paint(v, tags).eyes(body.face).out()


BRASS = ('brass', 0.32, 1.0)


def paint_dhoti(v, tags, faces=None):
    pt = Paint(v, tags, faces).fill('indigo', rough=0.8)
    pt.where(pt.zbelow(HEM_Z + 0.026), 'gold', rough=0.55, aux=1)
    pt.where(pt.zband(HEM_Z + 0.026, HEM_Z + 0.031), 'indigo_dk')
    return finish(pt, dict(cavity=0.7))


def paint_panel(cx, width_top, width_bottom, top_z, length, border=0.011):
    def f(v, tags, faces=None):
        pt = Paint(v, tags, faces).fill('indigo', rough=0.8)
        w = width_top + (width_bottom - width_top) * ((top_z - pt.z) / length).clip(0, 1)
        pt.where((abs(pt.x - cx) > w - border) | (pt.z < top_z - length + 0.022), 'gold', rough=0.55, aux=1)
        return finish(pt, dict(cavity=0.7))
    return f


# ------------------------------------------------------------------ outfit
SWORD_PATH = [T(0.185, -0.100, 1.000), T(0.245, -0.050, 0.860), T(0.278, 0.025, 0.720), T(0.288, 0.105, 0.610),
              T(0.288, 0.150, 0.565)]
HEAD_BOX = body.head_box()
SHIELD_C = T(0.02, 0.168, 1.22)
SHIELD_N = np.array([0.12, 1.0, 0.0]) / np.linalg.norm([0.12, 1.0, 0.0])
SHIELD_UP = np.array([0.0, 0.0, 1.0])
BODY_LOWER, HEAD = body.split_at_neck(1.50)
HANDS = [(body.L('wrist', s) + body.hand_dir(s) * 0.08 - 0.12, body.L('wrist', s) + body.hand_dir(s) * 0.08 + 0.12)
         for s in (1, -1)]

pieces = {
    # head is its own piece: meshed finely enough to hold eyelids, budgeted separately, joined at mid-neck
    'body': Piece(lambda: BODY_LOWER, 3600, 'skin', paint_skin, rig='skin', lo_step=0.004,
                  density_regions=[(a, b, 1.3) for a, b in HANDS]),
    'head': Piece(lambda: HEAD, 1800, 'skin', paint_skin, rig='skin', lo_step=0.0013, density=2.0,
                  density_regions=[(*body.face.face_box(), 3.0)],
                  keep_regions=[(*body.face.eye_box(), 600)], hi_subdiv=1),
    'eyes': Piece(None, 460, 'eye', paint_eyes, rig='Head', density=2.5, primitive='eyes'),
    'hair': Piece(lambda: U(hair_cap(body), hair_bun(body), k=0.006), 650, 'hair',
                  solid('hair', 0.45, tie=('leather_dk', 0.6, 0.0)), rig='Head', lo_step=0.003),
    'headband': Piece(lambda: headband(body), 380, 'cloth', solid('indigo', 0.8), rig='Head', lo_step=0.0025),
    'moustache': Piece(lambda: moustache(body, 'handlebar'), 200, 'hair', solid('hair', 0.72), rig='Head',
                       lo_step=0.0009, density=1.4),
    'brows': Piece(lambda: brows(body), 60, 'hair', solid('hair', 0.75), rig='Head', lo_step=0.0008, density=1.4),
    'necklace': Piece(lambda: U(bead_ring(torso(), T(0, 0.010, 1.452), 0.088 * k), pendant(torso(), T(0, 0, 1.392)[2])),
                      420, 'bead', solid('bead', 0.5, brass=BRASS), lo_step=0.0018, density=1.2),
    'cuirass': Piece(lambda: cuirass(body), 1100, 'leather', solid('leather', 0.6, brass=('stud', 0.4, 1.0)), density=0.95,
                     hi_step=0.0011),
    'straps': Piece(lambda: U(INT(U(strap(torso(), T(0.13, 0, 1.47), T(-0.13, 0, 1.02), 0.026),
                                    strap(torso(), T(-0.13, 0, 1.47), T(0.13, 0, 1.02), 0.026)),
                                  SUB(zband(T(0, 0, 1.01)[2], T(0, 0, 1.47)[2]),
                                      U(*[ellipsoid(side(T(0.215, 0.010, 1.330), s), (0.074 * k, 0.12 * k, 0.13 * k))
                                          for s in (1, -1)]), k=0.004)),
                              side_buckles(torso(), [T(0, 0, z)[2] for z in (1.10, 1.20)]),
                              plate_on(torso(), T(0, 0, 1.27)[2])),
                    380, 'leather', solid('leather_dk', 0.55, brass=BRASS)),
    'shawl': Piece(lambda: U(tapered_drape(torso(), T(0.12, 0, 1.50), T(-0.15, 0, 1.00), [0.020, 0.032, 0.050],
                                           [T(0, 0, z)[2] for z in (1.0, 1.25, 1.5)], zmin=T(0, 0, 0.99)[2]),
                             SUB(U(ellipsoid(T(0.125, 0.005, 1.475), (0.055, 0.075, 0.030), R=rot((0, 1, 0), -25)),
                                   ellipsoid(T(0.10, -0.06, 1.45), (0.045, 0.030, 0.035)), k=0.015),
                                 offset(torso(), 0.012), k=0.005), k=0.012),
                   520, 'linen', solid('linen', 0.85), lo_step=0.0024),
    'rope_sling': Piece(lambda: rope_twist(strap(torso(), T(0.085, 0, 1.49), T(-0.175, 0, 0.98), 0.009, out=0.020,
                                                 thick=0.0085, region=plane((0, 0, -1), -T(0, 0, 0.95)[2]))),
                        160, 'rope', solid('rope', 0.9), lo_step=0.0024),
    'sash': Piece(lambda: wrap_band(torso(), T(0, 0, 0.965)[2], T(0, 0, 1.07)[2]), 340, 'cloth', solid('indigo_dk', 0.8),
                  hi_step=0.0014),
    'belt': Piece(lambda: belt(torso(), T(0, 0, 1.012)[2], T(0, 0, 1.050)[2]), 380, 'leather',
                  solid('leather_dk', 0.55, brass=BRASS), lo_step=0.0025),
    'rope_belt': Piece(lambda: U(rope_loop(baggy_volume(body), T(0, 0, 0.945)[2]),
                                 hanging_cords(T(-0.075, -0.150, 0.925),
                                               [([(0, 0, 0), (0.006, -0.012, -0.08), (0.012, -0.010, -0.16)], [0.006, 0.0055, 0.005]),
                                                ([(0, 0, 0), (-0.008, -0.006, -0.07), (-0.010, -0.004, -0.13)], [0.0055, 0.005, 0.0045])])),
                       320, 'rope', solid('rope', 0.9), rig='Hips', lo_step=0.0022),
    'dhoti': Piece(lambda: baggy_shorts(body, HEM_Z, hem_wave=0.004), 1300, 'cloth', paint_dhoti, density=0.85, hi_step=0.0016),
    'front_panel': Piece(lambda: hanging_panel(baggy_volume(body), 0.015, T(0, 0, 0.97)[2], 0.34, 0.050, 0.080, -1),
                         260, 'cloth', paint_panel(0.015, 0.050, 0.080, T(0, 0, 0.97)[2], 0.34), rig='Hips', lo_step=0.002),
    'bracers': Piece(lambda: U(*[limb_cuff(body.forearm_sdf(s), body.L('elbow', s), body.L('wrist', s), 0.32, 0.92,
                                           rings=(0.40, 0.84)) for s in (1, -1)]),
                     520, 'leather', solid('leather', 0.55), hi_step=0.0012),
    'anklets': Piece(lambda: U(*[INT(shell(body.shin_sdf(s), 0.002, 0.008),
                                     slab(body.L('ankle', s) + A(0, 0, 0.040 * k), (0, 0, 1), 0.013), k=0.002)
                                 for s in (1, -1)]),
                     180, 'leather', solid('leather_dk', 0.55)),
    'conch': Piece(lambda: conch(T(-0.170, -0.112, 0.965)), 220, 'conch',
                   solid('conch', 0.3, lip=('conch_lip', 0.25, 0.0)), rig='Hips', lo_step=0.002, density=1.2),
}

# ------------------------------------------------------------------ right-hand socket (swappable props)
# The grip sits inside the curled fingers; a gripped shaft runs along the hand's thumb-side axis (FWD).
# Props (assets/props/*) are built in socket space and attached here at runtime.
FWD = np.array([0.0, -1.0, 0.0])
_kh = k * body.hand_size


def hand_frame(s):
    """(wrist, grip centre, palm normal) of a hand in the rest pose; s = +1 left, -1 right."""
    wr, down = body.L('wrist', s), body.hand_dir(s)
    out = np.cross(down, FWD); out /= np.linalg.norm(out)
    if out @ np.array([-s, 0, 0]) < 0:
        out = -out
    return wr, wr + down * 0.068 * _kh + out * 0.026 * _kh, out


_wr, GRIP, PALM = hand_frame(-1)                      # right hand (palm toward the body when hanging)
_wrL, GRIP_L, PALM_L = hand_frame(1)
# hip_L (sheathed sword / empty scabbard) rides the sword's spring bone; back (shield) the shield's.
# Prop frames: hip_L = scabbard throat, +Y hilt direction, +Z ~ outward; back = rim-plane centre, +Y up, +Z face.
SWORD_HILT_DIR = np.array([-0.02, -0.55, 0.83]) / np.linalg.norm([-0.02, -0.55, 0.83])
sockets = [Socket('hand_R', 'RightHand', tuple(GRIP), tuple(FWD), tuple(PALM)),
           Socket('hand_L', 'LeftHand', tuple(GRIP_L), tuple(FWD), tuple(PALM_L)),      # off-hand items (slingshot)
           Socket('hip_L', 'SwordSwing', tuple(SWORD_PATH[0]), tuple(SWORD_HILT_DIR), (1.0, 0.0, 0.0)),
           Socket('back', 'ShieldBounce', tuple(SHIELD_C), tuple(SHIELD_UP), tuple(SHIELD_N))]
SPEAR_BUTT = 1.0 * k               # grip-to-butt of assets/props/spear (= grip height when planted)

def _hold(tip_dir, palm_dir=(1.0, 0.0, 0.0)):
    """Hand orientation hold: the spear points along tip_dir, palm toward palm_dir."""
    return {'orient': 'RightHand', 'rest': (tuple(FWD), tuple(PALM)), 'world': (tuple(tip_dir), palm_dir)}


def _hold_keys(keys, palm_dir=(1.0, 0.0, 0.0)):
    """Keyed hand aim over a cycle: keys = [(phase, tip_dir)] (periodic: the cycle wraps to the first key)."""
    return {'orient': 'RightHand', 'rest': (tuple(FWD), tuple(PALM)), 'keys': keys, 'palm': palm_dir}


def _wrist_for(grip_target, tip_dir, palm_dir=(1.0, 0.0, 0.0)):
    """Wrist IK target that puts the grip (fist centre) at grip_target with the hand held as _hold."""
    def frame(a, b):
        a = np.asarray(a, float); a /= np.linalg.norm(a)
        b = np.asarray(b, float) - a * (np.asarray(b, float) @ a); b /= np.linalg.norm(b)
        return np.stack([a, b, np.cross(a, b)], 1)
    Q = frame(tip_dir, palm_dir) @ frame(FWD, PALM).T
    return tuple(np.asarray(grip_target) - Q @ (GRIP - _wr))


# ------------------------------------------------------------------ motion
THIGHS = [('LeftUpLeg', 0.115 * k), ('RightUpLeg', 0.115 * k)]
_hd = np.array([-0.02, -0.55, 0.83]); _hd /= np.linalg.norm(_hd)
HILT = np.array(SWORD_PATH[0]) + _hd * 0.062 * k
KNOT = H(0, 0.110, 0.012)
TASSEL_KNOT = T(-0.075, -0.150, 0.925)

dangles = [
    Dangle('SwordSwing', 'Hips', [], pivot=tuple(SWORD_PATH[0]), tip=tuple(SWORD_PATH[-1]),
           freq=2.0, damping=0.30, limit=22, colliders=[THIGHS[0]]),
    Dangle('ConchSwing', 'Hips', ['conch'], freq=1.6, damping=0.16, limit=40, colliders=[THIGHS[1]]),
    Dangle('FrontPanel', 'Hips', ['front_panel'], blend=(0.03 * k, 0.22 * k), freq=1.7, damping=0.30, limit=40,
           colliders=THIGHS),
    Dangle('Tassels', 'Hips', ['rope_belt'], pivot=tuple(TASSEL_KNOT), tip=tuple(TASSEL_KNOT + np.array([0.01, -0.01, -0.20]) * k),
           blend=(0.0, 0.08 * k), radius=0.07 * k, freq=1.5, damping=0.15, limit=45, colliders=[THIGHS[1]]),
    Dangle('BandTails', 'Head', ['headband'], pivot=tuple(KNOT), tip=tuple(KNOT + np.array([0, 0.02, -0.09]) * k),
           blend=(0.012 * k, 0.06 * k), radius=0.06 * k, freq=1.6, damping=0.20, limit=45),
    Dangle('ShieldBounce', 'Spine2', [], pivot=tuple(SHIELD_C + SHIELD_UP * 0.20 * k), tip=tuple(SHIELD_C - SHIELD_UP * 0.20 * k),
           freq=3.2, damping=0.40, limit=6),
]

# idle: left hand resting on the sword hilt, right hand holding the spear upright, butt on the ground
SPEAR_IDLE = (-0.33 * k, -0.05 * k, SPEAR_BUTT + 0.005)
WALK_TIP, RUN_TIP = (0.0, -0.88, 0.47), (0.0, -0.93, 0.36)   # trail carry: tip forward, butt clear of the legs
ik = {'idle': [('LeftArm', 'LeftForeArm', tuple(HILT + np.array([0.045, 0.035, 0.055]) * k), (0.55, 0.8, -0.1))]}
motion = {}

# grip classes (clip variants '<cycle>@<grip>'): how the right hand carries what the hand_R socket holds
def _track():
    """Hand follows the weapon the source clip carries (sword clips): our prop takes its blade's aim."""
    return {'track': 'RightHand', 'rest': (tuple(FWD), tuple(PALM))}


# Base motion comes from the retargeted clips (anim.CYCLES: idle/walk/run/jump_*/attack_slash/draw); grips layer
# hand holds and damping on top, and may swap a cycle (unarmed attack = procedural punch, armed = clip slash).
SLASH = {'cycle': 'attack_slash'}
BACKSLASH = {'cycle': 'attack_backslash'}
grips = {
    # spear: planted upright in idle, trail-carried on the move; the spear arm swings less
    'polearm': {
        'ik': {'idle': [('RightArm', 'RightForeArm', _wrist_for(SPEAR_IDLE, (0, 0, 1)), (-0.5, 0.85, -0.2)),
                        _hold((0, 0, 1))],
               'walk': [_hold(WALK_TIP)], 'run': [_hold(RUN_TIP)],
               'jump_up': [_hold(WALK_TIP)], 'jump_land': [_hold(WALK_TIP)],
               # thrust = the cross-punch clip (a straight drive of the right fist) with the spear levelled along it
               'attack': [_hold_keys([(0.0, WALK_TIP), (0.12, (0, -1, 0.08)), (0.25, (0, -1, 0.0)), (0.55, (0, -1, 0.05)),
                                      (0.9, WALK_TIP)])]},
        'motion': {'walk': {'damp': {'RightArm': 0.6, 'RightForeArm': 0.5}},
                   'run': {'damp': {'RightArm': 0.5, 'RightForeArm': 0.4}}},
    },
    # one-handed weapon (sword, mace): the clips' own sword work where they have it, a hang / raised carry otherwise
    'one_hand': {
        'ik': {'idle': [_track()], 'attack': [_track()], 'attack2': [_track()], 'draw': [_track()],
               'walk': [_hold((0.0, -0.45, -0.89))], 'run': [_hold((0.0, -0.55, 0.83))],
               'jump_up': [_hold((0.0, -0.55, 0.83))], 'jump_land': [_hold((0.0, -0.45, -0.89))]},
        'motion': {'attack': SLASH, 'attack2': BACKSLASH},      # combo: forehand, backhand
    },
}

STYLE = {
    'tone': dict(steps=3, strength=0.16, warm=0.03),
    'pixel': dict(res=512, colors=64, contrast=1.08, saturation=1.0),
    'outline': dict(width=0.011, color=(0.05, 0.035, 0.03),
                    pieces={'eyes': 0.0, 'moustache': 0.0, 'brows': 0.0, 'head': 0.45, 'necklace': 0.5}),
}

ANIMS = ('idle', 'walk', 'run', 'attack', 'attack2', 'jump_up', 'jump_land', 'draw',
         'walk_b', 'walk_l', 'walk_r',
         'run_b', 'run_l', 'run_r',
         'crouch_idle', 'crouch', 'crouch_b', 'crouch_l', 'crouch_r', 'crouch_enter', 'crouch_exit',
         'slide_start', 'slide', 'slide_end', 'mantle_1m', 'mantle_2m', 'vault', 'climb_ledge', 'wall_drop', 'climb_idle', 'fall',
         'turn_l', 'turn_r', 'hit_chest', 'hit_knockback',
         'ranged_draw', 'ranged_aim', 'ranged_aim_up', 'ranged_aim_down', 'ranged_shoot', 'throw')

CHARACTER = Character(name='chola_warrior', body=body, pieces=pieces, palette=PALETTE, dangles=dangles, ik=ik, motion=motion,
                      sockets=sockets, grips=grips, anims=ANIMS, loadout={'hand_R': 'spear', 'hip_L': 'sword_sheathed', 'back': 'shield'},
                      style=STYLE)
