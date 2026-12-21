"""Procedural animation library for the charkit humanoid rig (in-place loops, Mixamo bone names).

Cycles are data: per-bone channels of key poses at gait phases, interpolated with periodic splines
(hand-keyed timing instead of sine waves). Side channels are written for the LEFT side; the right side
plays half a cycle later with lateral axes mirrored. Then three passes add weight and life:
  ground  - pins the lowest heel/ball/toe to the floor on stance frames (bounce comes from the legs)
  ik      - 2-bone IK targets (e.g. a hand resting on a sword hilt)
  dangles - spring-simulated secondary bones (scabbards, panels, tassels) driven by the animated parent

Rotation conventions (armature-space axes at the bone's rest frame; character faces -Y, left = +X):
  X  down-pointing limb: - forward / + back; up-pointing bones: + lean forward; knee (Leg): + flex;
     foot: + toe down, - toe up; ForeArm: - flex elbow
  Y  pelvis/spine roll: + drops the character's left (+X) side; left arm (pointing out): + brings it down
  Z  twist: + turns the left side backward
Motion parameters (Character.motion) scale channel groups, e.g. {'walk': {'stride': 0.9, 'arm': 1.3}}."""
import math
import os
import json
import bpy
import numpy as np
from mathutils import Quaternion, Vector, Matrix

X, Y, Z = 0, 1, 2
AXES = (Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1)))


# ------------------------------------------------------------------ periodic spline
def cyc(keys, t, period=1.0):
    """Periodic Catmull-Rom (non-uniform) through (phase, value) keys; phase in [0, period)."""
    ks = sorted(keys)
    if len(ks) == 1:
        return ks[0][1]
    t = t % period
    ts = [k[0] for k in ks]
    n = len(ks)
    i = max(j for j in range(n) if ts[j] <= t) if t >= ts[0] else n - 1
    def key(j):
        q, r = divmod(j, n)
        return ks[r][0] + q * period, ks[r][1]
    j0 = i if t >= ts[0] else i - n
    (t0, v0), (t1, v1) = key(j0), key(j0 + 1)
    (tm, vm), (t2, v2) = key(j0 - 1), key(j0 + 2)
    tt = t if t >= t0 else t + period
    h = t1 - t0
    u = (tt - t0) / h
    m0 = (v1 - vm) / (t1 - tm) * h
    m1 = (v2 - v0) / (t2 - t0) * h
    u2, u3 = u * u, u * u * u
    return (2 * u3 - 3 * u2 + 1) * v0 + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * v1 + (u3 - u2) * m1


# ------------------------------------------------------------------ cycle data
# (bone, kind, axis, keys, group, side[, period])   kind: 'rot' degrees | 'loc' metres
WALK = dict(seconds=1.1, ground='always', channels=[
    ('UpLeg', 'rot', X, [(0, -24), (0.10, -20), (0.30, -3), (0.50, 14), (0.58, 10), (0.70, -10), (0.85, -27), (0.95, -26)], 'stride', True),
    ('UpLeg', 'rot', Y, [(0, 1.0), (0.25, 2.5), (0.55, 0.5), (0.8, -0.5)], 'sway', True),
    ('Leg', 'rot', X, [(0, 4), (0.08, 15), (0.20, 9), (0.40, 6), (0.52, 22), (0.62, 50), (0.72, 63), (0.84, 30), (0.94, 5)], 'knee', True),
    ('Foot', 'rot', X, [(0, -16), (0.07, 0), (0.20, 4), (0.42, 10), (0.55, 26), (0.63, 14), (0.75, -6), (0.90, -12)], 'foot', True),
    ('ToeBase', 'rot', X, [(0, 0), (0.35, 0), (0.48, -24), (0.56, -34), (0.62, -6), (0.70, 0)], 'foot', True),
    ('Shoulder', 'rot', Z, [(0.04, 4), (0.54, -4)], 'arm', True),
    ('Arm', 'rot', X, [(0.04, 17), (0.30, 2), (0.54, -19), (0.80, -2)], 'arm', True),
    ('Arm', 'rot', Y, [(0.0, 2.0), (0.5, 0.0)], 'arm', True),
    ('ForeArm', 'rot', X, [(0.06, -10), (0.40, -22), (0.60, -32), (0.82, -15)], 'elbow', True),
    ('Hand', 'rot', X, [(0.14, 7), (0.64, -9)], 'arm', True),
    ('Hips', 'loc', X, [(0.0, 0.0), (0.25, 0.017), (0.5, 0.0), (0.75, -0.017)], 'sway', False),
    ('Hips', 'rot', Y, [(0.06, 0.0), (0.25, -3.5), (0.44, 0.0), (0.56, 0.0), (0.75, 3.5), (0.94, 0.0)], 'sway', False),
    ('Hips', 'rot', Z, [(0, -5), (0.5, 5)], 'twist', False),
    ('Spine', 'rot', X, [(0, 2.5)], 'lean', False),
    ('Spine1', 'rot', X, [(0.05, 2.5), (0.30, 0.5)], 'lean', False, 0.5),
    ('Spine', 'rot', Y, [(0.25, 1.8), (0.75, -1.8)], 'sway', False),
    ('Spine', 'rot', Z, [(0, 2), (0.5, -2)], 'twist', False),
    ('Spine1', 'rot', Z, [(0.01, 3), (0.51, -3)], 'twist', False),
    ('Spine2', 'rot', Z, [(0.03, 4), (0.53, -4)], 'twist', False),
    ('Neck', 'rot', Z, [(0.03, -2.5), (0.53, 2.5)], 'twist', False),
    ('Head', 'rot', Z, [(0.04, -3.5), (0.54, 3.5)], 'twist', False),
    ('Head', 'rot', Y, [(0.25, -1.2), (0.75, 1.2)], 'sway', False),
    ('Head', 'rot', X, [(0.07, 1.8), (0.32, -0.6)], 'bounce', False, 0.5),
])

RUN = dict(seconds=0.70, ground='stance', stance=(0.0, 0.32), channels=[
    ('UpLeg', 'rot', X, [(0, -28), (0.12, -8), (0.30, 20), (0.40, 12), (0.55, -20), (0.72, -50), (0.85, -45), (0.95, -34)], 'stride', True),
    ('UpLeg', 'rot', Y, [(0, 1.5), (0.3, 3.0), (0.7, -1.0)], 'sway', True),
    ('Leg', 'rot', X, [(0, 22), (0.10, 40), (0.30, 20), (0.42, 70), (0.58, 118), (0.72, 95), (0.85, 40), (0.95, 22)], 'knee', True),
    ('Foot', 'rot', X, [(0, -6), (0.10, 10), (0.28, 32), (0.40, 30), (0.55, 8), (0.72, -10), (0.90, -12)], 'foot', True),
    ('ToeBase', 'rot', X, [(0, 0), (0.20, 0), (0.29, -30), (0.36, -10), (0.45, 0)], 'foot', True),
    ('Shoulder', 'rot', Z, [(0.03, 7), (0.53, -7)], 'arm', True),
    ('Arm', 'rot', X, [(0.03, 38), (0.53, -36)], 'arm', True),
    ('Arm', 'rot', Y, [(0.0, -4.0), (0.5, -2.0)], 'arm', True),
    ('ForeArm', 'rot', X, [(0.0, -72), (0.30, -88), (0.55, -100), (0.80, -80)], 'elbow', True),
    ('Hand', 'rot', X, [(0.10, 9), (0.60, -11)], 'arm', True),
    ('Hips', 'loc', X, [(0.0, 0.0), (0.16, 0.012), (0.5, 0.0), (0.66, -0.012)], 'sway', False),
    ('Hips', 'loc', Z, [(0.0, -0.012), (0.15, -0.035), (0.33, 0.0), (0.42, 0.028)], 'bounce', False, 0.5),
    ('Hips', 'rot', Y, [(0.16, -3.0), (0.66, 3.0)], 'sway', False),
    ('Hips', 'rot', Z, [(0, -8), (0.5, 8)], 'twist', False),
    ('Spine', 'rot', X, [(0, 6)], 'lean', False),
    ('Spine1', 'rot', X, [(0.10, 5.5), (0.35, 2.5)], 'lean', False, 0.5),
    ('Spine2', 'rot', X, [(0, 2)], 'lean', False),
    ('Spine', 'rot', Z, [(0, 3), (0.5, -3)], 'twist', False),
    ('Spine2', 'rot', Z, [(0.02, 8), (0.52, -8)], 'twist', False),
    ('Neck', 'rot', Z, [(0.03, -4), (0.53, 4)], 'twist', False),
    ('Head', 'rot', Z, [(0.04, -4), (0.54, 4)], 'twist', False),
    ('Head', 'rot', X, [(0, -7)], 'lean', False),
])

# Idle: a soldier at ease. Weight on the right leg (contrapposto), breathing, a slow weight sway and a
# look to the left and back; left hand resting on the sword hilt when an IK target is given.
IDLE = dict(seconds=7.0, ground='always', channels=[
    ('Hips', 'loc', X, [(0.0, -0.022), (0.5, -0.016)], 'sway', False),
    ('Hips', 'rot', Y, [(0.0, 3.5), (0.5, 2.6)], 'sway', False),
    ('Hips', 'rot', Z, [(0.0, 4.0), (0.5, 3.0)], 'twist', False),
    ('LeftUpLeg', 'rot', X, [(0, -5)], 'stance', False),
    ('LeftUpLeg', 'rot', Y, [(0, -1.5)], 'stance', False),
    ('LeftLeg', 'rot', X, [(0, 11), (0.5, 9)], 'stance', False),
    ('LeftFoot', 'rot', X, [(0, -3)], 'stance', False),
    ('RightUpLeg', 'rot', X, [(0, 1.5)], 'stance', False),
    ('RightUpLeg', 'rot', Y, [(0, 2.5)], 'stance', False),
    ('RightLeg', 'rot', X, [(0, 1.5)], 'stance', False),
    ('Spine', 'rot', Y, [(0, -2.4), (0.5, -1.8)], 'sway', False),
    ('Spine1', 'rot', Y, [(0, -1.6)], 'sway', False),
    ('Spine2', 'rot', Y, [(0, -1.0)], 'sway', False),
    ('Spine', 'rot', Z, [(0, -2.5)], 'twist', False),
    ('Spine1', 'rot', Z, [(0, -1.5)], 'twist', False),
    ('Spine1', 'rot', X, [(0.0, 0.0), (0.12, -0.9), (0.25, 0.0)], 'breath', False, 0.25),
    ('Spine2', 'rot', X, [(0.0, 0.0), (0.12, -1.4), (0.25, 0.0)], 'breath', False, 0.25),
    ('LeftShoulder', 'rot', Y, [(0.0, 0.0), (0.12, -1.3), (0.25, 0.0)], 'breath', False, 0.25),
    ('RightShoulder', 'rot', Y, [(0.0, 0.0), (0.12, 1.3), (0.25, 0.0)], 'breath', False, 0.25),
    ('Neck', 'rot', X, [(0.0, 0.0), (0.12, 0.6), (0.25, 0.0)], 'breath', False, 0.25),
    ('Head', 'rot', Y, [(0, 1.5)], 'sway', False),
    ('Neck', 'rot', Z, [(0.0, 0), (0.30, 0), (0.36, 8), (0.52, 8), (0.58, -3), (0.68, -3), (0.76, 0)], 'look', False),
    ('Head', 'rot', Z, [(0.0, 0), (0.29, 0), (0.34, 12), (0.52, 12), (0.57, -4), (0.68, -4), (0.75, 0)], 'look', False),
    ('Head', 'rot', X, [(0.0, 0), (0.34, -2), (0.52, -2), (0.57, 1), (0.75, 0)], 'look', False),
    ('RightArm', 'rot', X, [(0, -2), (0.5, 1)], 'arm', False),
    ('RightForeArm', 'rot', X, [(0, -14)], 'arm', False),
    ('RightHand', 'rot', X, [(0, -6)], 'arm', False),
    ('LeftArm', 'rot', X, [(0, -2)], 'arm', False),
    ('LeftForeArm', 'rot', X, [(0, -12)], 'arm', False),
])

# ---- one-shots (first pose = neutral, so they blend in and out of any loop). Bones named explicitly.
A_ = 'attack'
ATTACK_PUNCH = dict(seconds=0.75, ground='always', oneshot=True, events={'hit': 0.42}, channels=[
    ('Hips', 'rot', Z, [(0, 0), (0.25, -7), (0.42, 10), (0.7, 3)], A_, False),
    ('Spine', 'rot', Z, [(0, 0), (0.25, -10), (0.42, 14), (0.7, 4)], A_, False),
    ('Spine1', 'rot', Z, [(0, 0), (0.25, -6), (0.42, 8), (0.7, 2)], A_, False),
    ('Spine', 'rot', X, [(0, 0), (0.25, -2), (0.42, 8), (0.7, 2)], A_, False),
    ('Neck', 'rot', Z, [(0, 0), (0.42, -6)], A_, False),
    ('Head', 'rot', Z, [(0, 0), (0.42, -8)], A_, False),
    ('RightArm', 'rot', X, [(0, 0), (0.25, 25), (0.42, -80), (0.7, -15)], A_, False),
    ('RightArm', 'rot', Y, [(0, 0), (0.42, 14)], A_, False),
    ('RightForeArm', 'rot', X, [(0, 0), (0.25, -110), (0.42, -8), (0.7, -40)], A_, False),
    ('LeftArm', 'rot', X, [(0, 0), (0.25, -30), (0.42, -10), (0.7, -15)], A_, False),
    ('LeftForeArm', 'rot', X, [(0, 0), (0.25, -100), (0.42, -110), (0.7, -60)], A_, False),
    ('LeftUpLeg', 'rot', X, [(0, 0), (0.42, -14), (0.7, -6)], A_, False),
    ('LeftLeg', 'rot', X, [(0, 0), (0.42, 18), (0.7, 8)], A_, False),
    ('RightLeg', 'rot', X, [(0, 0), (0.42, 10), (0.7, 4)], A_, False),
])

# one-handed weapon: overhead diagonal chop (weapon aim is keyed by the grip's hold)
ATTACK_SWING = dict(seconds=0.9, ground='always', oneshot=True, events={'hit': 0.48}, channels=[
    ('Hips', 'rot', Z, [(0, 0), (0.3, -10), (0.48, 12), (0.75, 4)], A_, False),
    ('Spine', 'rot', Z, [(0, 0), (0.3, -14), (0.48, 18), (0.75, 5)], A_, False),
    ('Spine1', 'rot', Z, [(0, 0), (0.3, -8), (0.48, 10)], A_, False),
    ('Spine', 'rot', X, [(0, 0), (0.3, -6), (0.48, 14), (0.75, 4)], A_, False),
    ('Neck', 'rot', Z, [(0, 0), (0.3, 5), (0.48, -8)], A_, False),
    ('Head', 'rot', X, [(0, 0), (0.3, -6), (0.48, -10)], A_, False),
    ('RightArm', 'rot', X, [(0, 0), (0.3, -160), (0.48, -55), (0.75, -20)], A_, False),
    ('RightArm', 'rot', Y, [(0, 0), (0.3, 25), (0.48, 5)], A_, False),
    ('RightForeArm', 'rot', X, [(0, 0), (0.3, -95), (0.48, -15), (0.75, -25)], A_, False),
    ('LeftArm', 'rot', X, [(0, 0), (0.3, -35), (0.48, 10)], A_, False),
    ('LeftForeArm', 'rot', X, [(0, 0), (0.3, -70), (0.48, -40)], A_, False),
    ('LeftUpLeg', 'rot', X, [(0, 0), (0.48, -18), (0.75, -6)], A_, False),
    ('LeftLeg', 'rot', X, [(0, 0), (0.48, 22), (0.75, 8)], A_, False),
    ('RightLeg', 'rot', X, [(0, 0), (0.48, 10)], A_, False),
])

# polearm: one-handed lunge thrust from the hip, off arm raised in guard
ATTACK_THRUST = dict(seconds=0.85, ground='always', oneshot=True, events={'hit': 0.45}, channels=[
    ('Hips', 'rot', Z, [(0, 0), (0.3, -12), (0.45, 10), (0.72, 3)], A_, False),
    ('Spine', 'rot', Z, [(0, 0), (0.3, -10), (0.45, 14), (0.72, 3)], A_, False),
    ('Spine', 'rot', X, [(0, 0), (0.3, 2), (0.45, 12), (0.72, 4)], A_, False),
    ('Neck', 'rot', Z, [(0, 0), (0.45, -8)], A_, False),
    ('Head', 'rot', Z, [(0, 0), (0.45, -8)], A_, False),
    ('RightArm', 'rot', X, [(0, 0), (0.3, 40), (0.45, -55), (0.72, -10)], A_, False),
    ('RightArm', 'rot', Y, [(0, 0), (0.3, 10), (0.45, 12)], A_, False),
    ('RightForeArm', 'rot', X, [(0, 0), (0.3, -95), (0.45, -25), (0.72, -60)], A_, False),
    ('LeftArm', 'rot', X, [(0, 0), (0.3, -40), (0.45, -30), (0.72, -15)], A_, False),
    ('LeftArm', 'rot', Y, [(0, 0), (0.3, -12), (0.45, -15)], A_, False),
    ('LeftForeArm', 'rot', X, [(0, 0), (0.3, -100), (0.45, -95), (0.72, -50)], A_, False),
    ('LeftUpLeg', 'rot', X, [(0, 0), (0.45, -28), (0.72, -10)], A_, False),
    ('LeftLeg', 'rot', X, [(0, 0), (0.45, 32), (0.72, 12)], A_, False),
    ('RightUpLeg', 'rot', X, [(0, 0), (0.45, 12)], A_, False),
    ('RightLeg', 'rot', X, [(0, 0), (0.45, 8)], A_, False),
])

J_ = 'jump'
JUMP = dict(seconds=1.0, ground='windows', windows=[(0.0, 0.28), (0.74, 1.0)], oneshot=True,
            events={'takeoff': 0.30, 'land': 0.72}, channels=[
    ('UpLeg', 'rot', X, [(0, 0), (0.18, -45), (0.30, -5), (0.50, -55), (0.72, -25), (0.84, -48)], J_, 'both'),
    ('Leg', 'rot', X, [(0, 0), (0.18, 75), (0.30, 8), (0.50, 85), (0.72, 30), (0.84, 80)], J_, 'both'),
    ('Foot', 'rot', X, [(0, 0), (0.18, -28), (0.30, 30), (0.50, 22), (0.72, -5), (0.84, -30)], J_, 'both'),
    ('ToeBase', 'rot', X, [(0, 0), (0.24, 0), (0.29, -28), (0.34, 0)], J_, 'both'),
    ('Hips', 'loc', Z, [(0, 0), (0.30, 0.04), (0.50, 0.40), (0.72, 0.02), (0.84, 0.0)], J_, False),
    ('Spine', 'rot', X, [(0, 0), (0.18, 22), (0.30, -4), (0.50, 10), (0.72, 8), (0.84, 22)], J_, False),
    ('Head', 'rot', X, [(0, 0), (0.18, -12), (0.50, -4), (0.84, -14)], J_, False),
    ('Arm', 'rot', X, [(0, 0), (0.18, 40), (0.30, -80), (0.50, -50), (0.72, -20), (0.84, 10)], J_, 'both'),
    ('ForeArm', 'rot', X, [(0, 0), (0.18, -20), (0.30, -30), (0.50, -60), (0.84, -30)], J_, 'both'),
])

# ---- pre-made clips (assets/anims/src/<source>.glb, retargeted). Procedural layers still apply on top.
CLIP_IDLE = dict(source='Idle_-_with_a_sword', ground='offset', track=True)
CLIP_WALK = dict(source='Walk_-_forwards', ground='offset', set='walk')
CLIP_RUN = dict(source='Run_-_jog_forwards', ground='offset', set='run')
CLIP_JUMP_UP = dict(source='Jump_-_take-off', ground='offset', oneshot=True, detect='takeoff')
CLIP_JUMP_LAND = dict(source='Jump_-_landing', ground='offset', oneshot=True, events={'recovered': 0.55})
CLIP_SLASH = dict(source='Sword_-_slash', ground='offset', oneshot=True, track=True, root_motion=True)
CLIP_PUNCH = dict(source='Punch_-_cross_right_2', ground='offset', oneshot=True, root_motion=True, reach='hand_r')
CLIP_DRAW = dict(source='Sword_Enter', ground='offset', oneshot=True, track=True)

# directional gait sets (8-way where the library has it); the runtime picks the two nearest by measured angle
def _gait(source, set_):
    return dict(source=source, ground='offset', set=set_)
DIRECTIONAL = {
    'walk_b': _gait('Walk_-_backwards_2', 'walk'), 'walk_l': _gait('Walk_-_sideways_left', 'walk'),
    'walk_r': _gait('Walk_-_sideways_right', 'walk'), 'walk_fl': _gait('Walk_-_forwards_left', 'walk'),
    'walk_fr': _gait('Walk_-_forwards_right', 'walk'), 'walk_bl': _gait('Walk_-_backwards_left', 'walk'),
    'walk_br': _gait('Walk_-_backwards_right', 'walk'),
    'run_b': _gait('Jog_Bwd_Loop', 'run'), 'run_l': _gait('Jog_Left_Loop', 'run'), 'run_r': _gait('Jog_Right_Loop', 'run'),
    # (Jog_*_L/_R_Loop are lead-foot variants, not diagonals: measured 7 deg / -178 deg; the blend covers diagonals)
    'crouch': _gait('Walk_-_crouched_forwards', 'crouch'), 'crouch_b': _gait('Crouch_Bwd_Loop', 'crouch'),
    'crouch_l': _gait('Crouch_Left_Loop', 'crouch'), 'crouch_r': _gait('Crouch_Right_Loop', 'crouch'),
}
MOVES = {
    'crouch_idle': dict(source='Idle_-_crouching', ground='offset'),
    'crouch_enter': dict(source='Crouch_Enter', ground='offset', oneshot=True),
    'crouch_exit': dict(source='Crouch_Exit', ground='offset', oneshot=True),
    'slide_start': dict(source='Move_-_slide_start', ground='offset', oneshot=True, root_motion=True),
    'slide': dict(source='Move_-_slide', ground='offset', gait=False),
    'slide_end': dict(source='Move_-_slide_end', ground='offset', oneshot=True, root_motion=True),
    'mantle_1m': dict(source='Move_-_climb_up_1_m', ground='offset', oneshot=True, root_motion='xyz'),
    'mantle_2m': dict(source='Move_-_climb_up_2_m', ground='offset', oneshot=True, root_motion='xyz'),
    'vault': dict(source='Move_-_vault', ground='offset', oneshot=True, root_motion='xyz'),
    'fall': dict(source='Move_-_falling_in_the_air', gait=False),
    'turn_l': dict(source='Turn90_L', ground='offset', oneshot=True),
    'turn_r': dict(source='Turn90_R', ground='offset', oneshot=True),
    'hit_chest': dict(source='Hit_-_to_the_chest', ground='offset', oneshot=True),
    'hit_knockback': dict(source='Hit_-_knockback', ground='offset', oneshot=True, root_motion=True),
}


def available(name):
    """A cycle can be baked: procedural, or its source clip is on disk."""
    c = CYCLES.get(name)
    return c is not None and ('source' not in c or os.path.exists(os.path.join(SOURCES, c['source'] + '.glb')))


CYCLES = {'walk': CLIP_WALK, 'run': CLIP_RUN, 'idle': CLIP_IDLE, 'jump_up': CLIP_JUMP_UP, 'jump_land': CLIP_JUMP_LAND,
          'attack': CLIP_PUNCH, 'attack_slash': CLIP_SLASH, 'attack_punch_proc': ATTACK_PUNCH, 'draw': CLIP_DRAW,
          # procedural library (still available, e.g. for characters without clips)
          'walk_proc': WALK, 'run_proc': RUN, 'idle_proc': IDLE, 'jump_proc': JUMP,
          'attack_swing': ATTACK_SWING, 'attack_thrust': ATTACK_THRUST,
          **DIRECTIONAL, **MOVES}
DEFAULTS = {'fps': 30, 'arms_down': 22.0}


def merge(params):
    out = dict(DEFAULTS)
    for k, v in (params or {}).items():
        out[k] = dict(v) if isinstance(v, dict) else v
    return out


# ------------------------------------------------------------------ pose builder + FK/IK
class Poser:
    """Collects armature-space rotations / root translation for one frame, does FK, and keys the pose."""
    def __init__(self, arm_ob):
        self.ob = arm_ob
        self.bones = arm_ob.data.bones
        self.rest = {b.name: b.matrix_local.to_quaternion() for b in self.bones}
        self.head = {b.name: b.head_local.copy() for b in self.bones}
        self.tail = {b.name: b.tail_local.copy() for b in self.bones}
        self.parent = {b.name: (b.parent.name if b.parent else None) for b in self.bones}
        for pb in arm_ob.pose.bones:
            pb.rotation_mode = 'QUATERNION'
        self.clear()

    def clear(self):
        self.rot, self.loc = {}, {}

    def r(self, bone, axis, deg):
        if bone not in self.rest or abs(deg) < 1e-9:
            return
        q = Quaternion(AXES[axis] if isinstance(axis, int) else axis, math.radians(deg))
        self.rot[bone] = q @ self.rot.get(bone, Quaternion())

    def t(self, bone, vec):
        self.loc[bone] = self.loc.get(bone, Vector()) + Vector(vec)

    def fk(self):
        """World delta rotation and posed head/tail for every bone (rot composes down the chain)."""
        W, Hd, Tl = {}, {}, {}
        for b in self.bones:      # bones are ordered parents-first
            n, p = b.name, self.parent[b.name]
            q = self.rot.get(n, Quaternion())
            if p is None:
                W[n] = q
                Hd[n] = self.head[n] + self.loc.get(n, Vector())
            else:
                W[n] = W[p] @ q
                Hd[n] = Hd[p] + W[p] @ (self.head[n] - self.head[p])
            Tl[n] = Hd[n] + W[n] @ (self.tail[n] - self.head[n])
        return W, Hd, Tl

    def ik2(self, upper, lower, target, pole):
        """Aim a 2-bone chain (e.g. LeftArm, LeftForeArm) so the lower bone's tail reaches `target`;
        the elbow/knee bends toward `pole` (world direction)."""
        W, Hd, Tl = self.fk()
        par = self.parent[upper]
        Qp = W[par] if par else Quaternion()
        S = Hd[upper]
        a = (self.tail[upper] - self.head[upper]).length
        b = (self.tail[lower] - self.head[lower]).length
        T = Vector(target)
        d = T - S
        L = min(d.length, (a + b) * 0.999)
        dn = d.normalized()
        pol = (Vector(pole) - dn * Vector(pole).dot(dn)).normalized()
        cos_a = (a * a + L * L - b * b) / (2 * a * L)
        ang = math.acos(max(-1.0, min(1.0, cos_a)))
        E = S + (dn * math.cos(ang) + pol * math.sin(ang)) * a
        u_rest = Qp @ (self.tail[upper] - self.head[upper])
        q1 = Qp.inverted() @ u_rest.rotation_difference(E - S) @ Qp
        self.rot[upper] = q1 @ Quaternion()
        Q1 = Qp @ q1
        l_rest = Q1 @ (self.tail[lower] - self.head[lower])
        q2 = Q1.inverted() @ l_rest.rotation_difference(T - E) @ Q1
        self.rot[lower] = q2

    def orient(self, bone, rest_axes, world_axes):
        """Rotate `bone` so two of its rest-pose directions (e.g. a gripped prop's axis and the palm normal)
        point along the given armature-space directions; the rest of the chain is unchanged."""
        def frame(a, b):
            a = Vector(a).normalized()
            b = (Vector(b) - a * Vector(b).dot(a)).normalized()
            return Matrix((a, b, a.cross(b))).transposed()
        Q = (frame(*world_axes) @ frame(*rest_axes).transposed()).to_quaternion()
        W, _, _ = self.fk()
        par = self.parent[bone]
        Wp = W[par] if par else Quaternion()
        self.rot[bone] = Wp.inverted() @ Q

    def key(self, frame):
        for pb in self.ob.pose.bones:
            R = self.rest[pb.name]
            pb.rotation_quaternion = R.inverted() @ self.rot.get(pb.name, Quaternion()) @ R
            pb.location = R.inverted() @ self.loc.get(pb.name, Vector())
            pb.keyframe_insert("rotation_quaternion", frame=frame)
            pb.keyframe_insert("location", frame=frame)


def base_pose(p, prm):
    for s, sd in ((1, 'Left'), (-1, 'Right')):
        p.r(f'{sd}Arm', Vector((0, s, 0)), prm['arms_down'])
        p.r(f'{sd}ForeArm', X, -8)


def apply_channels(p, spec, t, scale):
    for ch in spec['channels']:
        bone, kind, axis, keys, group, side = ch[:6]
        period = ch[6] if len(ch) > 6 else 1.0
        # side: False = one named bone; True = L/R pair, right half a cycle later; 'both' = L/R in phase
        for s, sd, off in (((1, 'Left', 0.0), (-1, 'Right', 0.5 if side is True else 0.0)) if side else ((1, '', 0.0),)):
            g = scale.get(f"{group}_{sd[:1]}", scale.get(group, 1.0)) if (group and side) else scale.get(group, 1.0) if group else 1.0
            v = cyc(keys, (t + off) % 1.0 if side else t, period) * g
            mirror = -1 if (side and s < 0 and axis != X) else 1
            name = sd + bone
            if kind == 'rot':
                p.r(name, axis, v * mirror)
            else:
                vec = [0.0, 0.0, 0.0]
                vec[axis] = v * (mirror if axis == X else 1)
                p.t(name, vec)


# ------------------------------------------------------------------ grounding
def _keyed_dir(keys, t):
    v = Vector([cyc([(k, d[i]) for k, d in keys], t) for i in range(3)])
    return v.normalized()


def apply_hold(p, h, t):
    """Holds layered after the channels:
      (upper, lower, target, pole)                          2-bone IK to a fixed armature-space target
      {'orient': bone, 'rest': (a, b), 'world': (a, b)}     aim a bone (and what it grips)
      {'orient': bone, 'rest': (a, b), 'keys': [(t, a)], 'palm': b}   same, aim direction keyed over the cycle
      {'follow': (upper, lower), 'bone': B, 'point': P, 'offset': o, 'pole': d}
          IK a second hand onto a point carried by bone B (rest-pose P), e.g. the off hand on a spear shaft"""
    if not isinstance(h, dict):
        p.ik2(*h)
    elif 'track' in h:
        # aim along the prop the source clip carries (its blade axis + flat normal), keeping our hand's twist
        ax = getattr(p, 'prop_axes', None)
        if ax is not None:
            long, thin = ax
            W, _, _ = p.fk()
            palm = W[h['track']] @ Vector(h['rest'][1])
            if thin.dot(palm) < 0:
                thin = -thin
            p.orient(h['track'], h['rest'], (long, thin))
    elif 'orient' in h:
        world = h.get('world') or (_keyed_dir(h['keys'], t), h['palm'])
        p.orient(h['orient'], h['rest'], world)
    elif 'follow' in h:
        W, Hd, _ = p.fk()
        b = h['bone']
        pt = Hd[b] + W[b] @ (Vector(h['point']) - p.head[b]) + Vector(h.get('offset', (0, 0, 0)))
        g = h.get('grip')
        if g is None:
            p.ik2(h['follow'][0], h['follow'][1], pt, h['pole'])
        else:
            # real grip: aim the hand along the carried prop axis, then place the wrist so the fist lands on it
            axis = (W[b] @ Vector(g['axis'])).normalized()
            hb = g['hand']
            def frame(a, c):
                a = Vector(a).normalized(); c = (Vector(c) - a * Vector(c).dot(a)).normalized()
                return Matrix((a, c, a.cross(c))).transposed()
            Q = frame(axis, g['palm']) @ frame(*g['rest']).transposed()
            wrist = pt - Q @ (Vector(g['point']) - p.head[hb])
            p.ik2(h['follow'][0], h['follow'][1], wrist, h['pole'])
            p.orient(hb, g['rest'], (axis, g['palm']))


def contact_points(body):
    """Sole contact points per foot bone (rest, armature space): heel+ball on Foot, toe on ToeBase."""
    pts = []
    for s, sd in ((1, 'Left'), (-1, 'Right')):
        pts += [(f'{sd}Foot', Vector(tuple(body.L('heel', s)))), (f'{sd}Foot', Vector(tuple(body.L('ball', s)))),
                (f'{sd}ToeBase', Vector(tuple(body.L('toe', s))))]
    return pts


def lowest_contact(p, pts):
    W, Hd, _ = p.fk()
    return min((Hd[b] + W[b] @ (pt - p.head[b])).z for b, pt in pts)


# ------------------------------------------------------------------ dangles
def simulate_dangles(arm_ob, dangles, frames, fps, poser_frames, loops=4, substeps=8, periodic=True):
    """Spring-simulate each dangle bone over the cycle and key its rotation.
    poser_frames: list of (W, Hd, Tl) FK results per frame (parents already animated)."""
    n = len(poser_frames)            # frames has one extra (the closing frame)
    dt = 1.0 / fps / substeps
    bones = arm_ob.data.bones
    for dg in dangles:
        name, parent = dg['name'], dg['parent']
        pivot_r, tip_r = Vector(dg['pivot']), Vector(dg['tip'])
        Lr = (tip_r - pivot_r).length
        w = 2 * math.pi * dg.get('freq', 1.8)
        c = 2 * dg.get('damping', 0.25) * w
        limit = math.radians(dg.get('limit', 35.0))
        par_head_r = bones[parent].head_local
        if not periodic:
            loops = 1
        def targets(i):
            W, Hd, Tl = poser_frames[i % n if periodic else min(i, n - 1)]
            P = Hd[parent] + W[parent] @ (pivot_r - par_head_r)
            T = Hd[parent] + W[parent] @ (tip_r - par_head_r)
            caps = [(Hd[b], Tl[b], r) for b, r in dg.get('colliders', [])]
            return P, T, caps
        P0, T0, _ = targets(0)
        x, v = T0.copy(), Vector()
        out = []
        for it in range(n * loops):
            Pa, Ta, caps = targets(it)
            Pb, Tb, _ = targets(it + 1)
            for sstep in range(substeps):
                f = (sstep + 1) / substeps
                P, T = Pa.lerp(Pb, f), Ta.lerp(Tb, f)
                acc = (T - x) * (w * w) - v * c
                v += acc * dt
                x += v * dt
                r = x - P
                x = P + r.normalized() * Lr                      # rigid length
                rn = (x - P).normalized()
                v -= rn * v.dot(rn)
                tgt = (T - P).normalized()
                ang = rn.angle(tgt) if rn.length > 0 else 0.0
                if ang > limit:                                   # swing limit
                    x = P + tgt.slerp(rn, limit / ang) * Lr if hasattr(tgt, 'slerp') else P + tgt * Lr
                    v *= 0.5
                for a, b, rad in caps:                             # capsule colliders
                    ab = b - a
                    tt = max(0.0, min(1.0, (x - a).dot(ab) / ab.length_squared))
                    q = a + ab * tt
                    d = x - q
                    if d.length < rad:
                        nrm = d.normalized() if d.length > 1e-6 else Vector((0, -1, 0))
                        x = q + nrm * rad
                        x = P + (x - P).normalized() * Lr
                        v -= nrm * min(0.0, v.dot(nrm))
            if it >= n * (loops - 1):
                out.append((x.copy(), Pb, Tb))
        # key: rotation taking the parent-carried rest direction to the simulated direction.
        # out[i] is the state after stepping into frame index (i + 1) % n of the final loop.
        pb = arm_ob.pose.bones[name]
        pb.rotation_mode = 'QUATERNION'
        B_rest = bones[name].matrix_local.to_quaternion()
        for j in range(n + 1 if periodic else n):
            if periodic:
                x, P, T = out[(j - 1) % n]
                W = poser_frames[j % n][0]
            else:                      # out[i] = state entering frame i+1; frame 0 starts at rest
                x, P, T = out[j - 1] if j > 0 else (targets(0)[1], targets(0)[0], targets(0)[1])
                W = poser_frames[min(j, n - 1)][0]
            M0 = W[parent] @ B_rest
            delta = (T - P).normalized().rotation_difference((x - P).normalized())
            pb.rotation_quaternion = M0.inverted() @ delta @ M0
            pb.keyframe_insert("rotation_quaternion", frame=frames[j])


# ------------------------------------------------------------------ pre-made clips
SOURCES = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'assets', 'anims', 'src')


def sample_source(src, p, spec, n, loop, damp):
    """Retarget a source clip onto the Poser at n (+1 for one-shots) evenly spaced times.
    Loops are made in place (linear drift removed; speed measured from it). One-shots with root_motion
    have their horizontal pelvis travel removed and returned as a track (character-local three.js x/z)."""
    import retarget
    C = retarget.rest_alignment(src, p)
    k = retarget.leg_scale(src, p)
    t0, t1 = spec.get('trim', (0.0, src.duration))
    cnt = n if loop else n + 1
    ts = [t0 + (t1 - t0) * i / n for i in range(cnt)]
    raw, disps, axes, feet = [], [], [], []
    for t in ts:
        rot, disp, _ = retarget.sample(src, p, t, C, k)
        raw.append(rot)
        disps.append(disp * k)
        a = src.prop_axes() if spec.get('track') else None
        axes.append((a[1], a[2]) if a else None)
        feet.append(retarget.foot_heights(src, t))
    # damp: pull a bone's rotation toward its clip average (e.g. a calmer weapon arm)
    for b, f in damp.items():
        qs = [r[b] for r in raw if b in r]
        if not qs:
            continue
        mean = qs[0].copy()
        for q in qs[1:]:
            mean = mean.slerp(q if mean.dot(q) >= 0 else -q, 1.0 / len(qs))
        for r in raw:
            if b in r:
                r[b] = r[b].slerp(mean, f)
    D = np.array([d[:] for d in disps])
    info, rm = {'events': {}}, None
    dur = (t1 - t0)
    if loop:
        drift = (retarget.sample(src, p, t1, C, k)[1] * k - disps[0])
        drift = np.array([drift.x, drift.y, 0.0])
        D = D - np.outer(np.arange(cnt) / n, drift)
        info['speed'] = float(np.hypot(drift[0], drift[1]) / dur * spec.get('speed', 1.0))
    else:
        info['speed'] = 0.0
        if spec.get('root_motion'):
            # 'xyz' also strips vertical travel (mantles: the capsule follows the warped path instead)
            axes3 = 3 if spec['root_motion'] == 'xyz' else 2
            travel = D[:, :3] - D[0, :3]
            rm = {'t': [round(i / n, 4) for i in range(cnt)],
                  'x': [round(float(v), 4) for v in travel[:, 0]],          # three.js local +X = character's left
                  'z': [round(float(-v), 4) for v in travel[:, 1]]}         # three.js local +Z = forward
            if axes3 == 3:
                rm['y'] = [round(float(v), 4) for v in travel[:, 2]]
            D[:, :axes3] = D[0, :axes3]
    # automatic events
    if loop and spec.get('gait', True) and float(np.hypot(*drift[:2])) > 0.1:
        # left mid-stance = left foot down while the right foot is highest: works for any travel direction,
        # so all gaits (and directions) can be phase-aligned at the runtime
        fw = []
        for t in ts:
            M = src.evaluate(t)
            fw.append(M['foot_r'].translation.z - M['foot_l'].translation.z)
        info['events']['lstep'] = round(float(np.argmax(fw) / n), 3)
        # travel direction in character space (three.js local: 0 = forward, +90 = toward the character's left)
        info['angle'] = round(float(np.degrees(np.arctan2(drift[0], -drift[1]))), 1)
    fh = np.array(feet)
    if spec.get('detect') == 'takeoff':
        up = np.nonzero(fh > fh.min() + 0.04)[0]
        if len(up):
            info['events']['takeoff'] = round(float(up[0] / n), 3)
    if spec.get('reach'):              # strike = the named source bone furthest forward of the pelvis (punches, kicks)
        fw = []
        for t in ts:
            M = src.evaluate(t)
            fw.append(M[spec['reach']].translation.y - M['pelvis'].translation.y)
        info['events']['hit'] = round(float(np.argmin(fw) / n), 3)
    elif not loop and spec.get('track') and all(a is not None for a in axes):
        L = np.array([a[0][:] for a in axes])
        sp = np.linalg.norm(np.diff(L, axis=0), axis=1)
        info['events']['hit'] = round(float((np.argmax(sp) + 0.5) / n), 3)
    frames = [(raw[i], {'Hips': Vector(D[i])}, axes[i]) for i in range(cnt)]
    return frames, rm, info


# ------------------------------------------------------------------ baking
def _fcurves(act):
    if hasattr(act, "fcurves") and len(getattr(act, "fcurves", [])):
        return act.fcurves
    out = []
    for layer in getattr(act, "layers", []):
        for strip in layer.strips:
            for cb in strip.channelbags:
                out.extend(cb.fcurves)
    return out


def bake_cycle(arm_ob, name, body, params=None, dangles=(), ik=None, clip=None):
    """Bake one looping cycle into an action (pushed to an NLA track named after it).
    ik: {cycle: [(upper, lower, target_world, pole_world)]}. Returns measured ground speed (m/s)."""
    prm = merge(params)
    over = prm.get(name, {})
    spec = dict(CYCLES[over.get('cycle', name)])         # a grip variant may swap the cycle (attack -> thrust)
    src = None
    if 'source' in spec:                                  # pre-made clip: retarget it, then layer on top
        import retarget
        src = retarget.Source(os.path.join(SOURCES, spec['source'] + '.glb'), spec.get('bone_map', 'ue_mannequin'))
        t0, t1 = spec.get('trim', (0.0, src.duration))
        spec['seconds'] = (t1 - t0) / spec.get('speed', 1.0)
    seconds = over.get('seconds', spec['seconds'])
    scale = {k: v for k, v in over.items() if k not in ('seconds', 'extra', 'cycle', 'damp')}
    spec['channels'] = list(spec.get('channels', [])) + list(over.get('extra', []))
    fps = prm['fps']
    n = max(2, int(round(seconds * fps)))
    loop = not spec.get('oneshot')
    closed = loop or src is None          # procedural one-shots end on their (neutral) first pose
    clip = clip or name                  # action / NLA track name (e.g. 'walk@polearm' variants)
    act = bpy.data.actions.new(clip)
    act.use_fake_user = True
    arm_ob.animation_data_create()
    arm_ob.animation_data.action = act
    p = Poser(arm_ob)
    pts = contact_points(body)
    p.clear()
    rest_min = lowest_contact(p, pts)
    poses = []
    root_motion = None
    if src is not None:
        frames, root_motion, info = sample_source(src, p, spec, n, closed, {**spec.get('damp', {}), **over.get('damp', {})})
        spec['events'] = {**info.get('events', {}), **spec.get('events', {})}
        speed_src = info['speed']
    for i in range(n if closed else n + 1):
        t = i / n
        p.clear()
        if src is not None:
            rot, loc, axes = frames[i]
            p.rot, p.loc, p.prop_axes = dict(rot), dict(loc), axes
        else:
            base_pose(p, prm)
        apply_channels(p, spec, t, scale)
        for h in (ik or {}).get(name, []):
            apply_hold(p, h, t)
        poses.append((dict(p.rot), dict(p.loc)))
    if src is not None:
        src.remove()
    m = len(poses)
    # ground pass
    mode = spec.get('ground')
    corr = np.zeros(m)
    if mode == 'offset':                  # clips: keep their own bounce, just sit the lowest contact on the floor
        low = np.array([lowest_contact(p, pts) for p.rot, p.loc in poses])
        corr[:] = rest_min - low.min()
        mode = None
    if mode:
        low = np.zeros(m)
        for i, (rot, loc) in enumerate(poses):
            p.rot, p.loc = rot, loc
            low[i] = lowest_contact(p, pts)
        corr = rest_min - low
        if mode in ('stance', 'windows'):
            if mode == 'stance':           # gait: each foot's stance phase, the other foot half a cycle later
                s0, s1 = spec['stance']
                stance = np.array([any(s0 <= (i / n + off) % 1.0 <= s1 for off in (0.0, 0.5)) for i in range(n)])
            else:                          # one-shots: grounded only inside the given phase windows
                stance = np.array([any(a <= i / n <= b for a, b in spec['windows']) for i in range(n)])
            idx = np.nonzero(stance)[0]
            if len(idx):
                ext = np.concatenate([idx - n, idx, idx + n])
                corr = np.interp(np.arange(n), ext, np.tile(corr[idx], 3))
    fk_frames = []
    for i, (rot, loc) in enumerate(poses):
        p.rot, p.loc = rot, dict(loc)
        p.loc['Hips'] = p.loc.get('Hips', Vector()) + Vector((0, 0, float(corr[i])))
        p.key(i + 1)
        fk_frames.append(p.fk())
    if closed:
        p.rot, p.loc = poses[0][0], dict(poses[0][1])
        p.loc['Hips'] = p.loc.get('Hips', Vector()) + Vector((0, 0, float(corr[0])))
        p.key(n + 1)                              # closing key = first pose (seamless loop)
    if dangles:
        simulate_dangles(arm_ob, dangles, list(range(1, n + 2)), fps, fk_frames, periodic=closed)
    for fc in _fcurves(act):
        for kp in fc.keyframe_points:
            kp.interpolation = 'LINEAR'
    act.frame_range = (1, n + 1)
    # measured ground speed: how fast the planted foot travels backward in the in-place loop
    speed = 0.0
    events = spec.get('events')
    if events:
        arm_ob[f"events_{clip}"] = json.dumps(events)
    if root_motion is not None:
        arm_ob[f"root_{clip}"] = json.dumps(root_motion)
    if src is not None and 'angle' in info:
        arm_ob[f"angle_{clip}"] = info['angle']
    if src is not None:
        speed = speed_src
    elif name != 'idle' and not spec.get('oneshot'):
        ys = []
        for side in ('Left', 'Right'):
            sp = [(b, pt) for b, pt in pts if b.startswith(side)]
            def low(i):
                W, Hd, _ = fk_frames[i]
                return min(((Hd[b] + W[b] @ (pt - p.head[b])) for b, pt in sp), key=lambda v: v.z)
            for i in range(n):
                a0, a1 = low(i), low((i + 1) % n)
                if a0.z < rest_min + 0.008 and a1.z < rest_min + 0.008:
                    ys.append((a1.y - a0.y) * fps)
        speed = float(np.median(ys)) if ys else 0.0
    arm_ob.animation_data.action = None
    track = arm_ob.animation_data.nla_tracks.new()
    track.name = clip
    track.strips.new(clip, 1, act)
    arm_ob[f"speed_{clip}"] = speed
    return speed
