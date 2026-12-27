"""Procedural cycle tables (hand-keyed channels): walk, run, idle, attacks, jump."""
from .poser import X, Y, Z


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

# talking: weight settled, the right hand making the points (four beats, none alike), the left joining in twice, the head
# nodding on the beats and tilting side to side between them. A loop, played over the idle while someone speaks.
G_ = 'gesture'
TALK = dict(seconds=6.4, ground='always', channels=[
    *[c for c in IDLE['channels'] if c[4] in ('sway', 'twist', 'stance', 'breath')],
    ('RightArm', 'rot', X, [(0.0, -16), (0.10, -34), (0.22, -28), (0.34, -42), (0.46, -20), (0.60, -38), (0.72, -30), (0.86, -14)], G_, False),
    ('RightArm', 'rot', Y, [(0.0, -4), (0.10, -9), (0.34, -16), (0.46, -6), (0.60, -12), (0.86, -4)], G_, False),
    ('RightForeArm', 'rot', X, [(0.0, -48), (0.10, -82), (0.17, -66), (0.24, -84), (0.34, -58), (0.46, -72), (0.60, -92), (0.67, -72), (0.74, -88), (0.86, -50)], G_, False),
    ('RightForeArm', 'rot', Z, [(0.0, 8), (0.10, 24), (0.34, -14), (0.46, 12), (0.60, 26), (0.86, 8)], G_, False),
    ('RightHand', 'rot', X, [(0.0, -8), (0.10, 12), (0.17, -16), (0.24, 10), (0.34, -20), (0.60, 14), (0.67, -14), (0.74, 8), (0.86, -8)], G_, False),
    ('LeftArm', 'rot', X, [(0.0, -4), (0.28, -6), (0.36, -26), (0.46, -10), (0.66, -5), (0.74, -20), (0.86, -5)], G_, False),
    ('LeftForeArm', 'rot', X, [(0.0, -22), (0.28, -26), (0.36, -66), (0.46, -34), (0.66, -26), (0.74, -58), (0.86, -24)], G_, False),
    ('Spine1', 'rot', Z, [(0.0, 0), (0.12, 3), (0.34, -4), (0.60, 4), (0.86, 0)], G_, False),
    ('Spine2', 'rot', X, [(0.0, 0), (0.12, 2.5), (0.24, 0.5), (0.36, 3), (0.60, 2.5), (0.86, 0)], G_, False),
    ('Head', 'rot', X, [(0.0, 0), (0.05, 4), (0.11, -2), (0.17, 5), (0.26, 0), (0.36, 6), (0.44, -1), (0.62, 5), (0.68, -2), (0.75, 4), (0.88, 0)], G_, False),
    ('Head', 'rot', Y, [(0.0, 0), (0.20, 5), (0.28, -5), (0.40, 3), (0.50, 7), (0.56, -7), (0.62, 6), (0.68, 0), (0.88, -3)], G_, False),
    ('Neck', 'rot', Z, [(0.0, 0), (0.34, 4), (0.60, -4), (0.86, 0)], G_, False),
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
