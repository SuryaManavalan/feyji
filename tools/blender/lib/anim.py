"""Procedural animation library for the charkit humanoid rig (in-place loops, Mixamo bone names).
Rotations are given as (armature-space axis, degrees) relative to the rest pose:
  X axis: negative = swing forward for down-pointing limbs; positive = lean forward for upward bones.
  Y axis (0, s, 0) positive = bring an A-posed arm down toward the body.
  Z axis = twist about vertical.
Every cycle is a function of phase so speed/stride/amplitudes are just parameters."""
import math
import bpy
from mathutils import Quaternion, Vector

DEFAULTS = {
    'fps': 30,
    'arms_down': 22.0,           # degrees to bring A-pose arms toward the body
    'idle': dict(seconds=3.0, breath=1.4, sway=0.008, arm_sway=2.0, head_look=4.0),
    'walk': dict(seconds=1.05, hip=24.0, knee_swing=58.0, knee_load=12.0, foot=20.0, bounce=0.022,
                 sway=0.014, twist=5.0, arm=18.0, elbow=14.0, elbow_swing=18.0, lean=3.0),
    'run': dict(seconds=0.68, hip=38.0, knee_swing=100.0, knee_load=22.0, foot=30.0, bounce=0.045,
                sway=0.010, twist=8.0, arm=34.0, elbow=70.0, elbow_swing=25.0, lean=11.0),
}

X, Y, Z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))


def merge(params):
    out = {k: (dict(v) if isinstance(v, dict) else v) for k, v in DEFAULTS.items()}
    for k, v in (params or {}).items():
        if isinstance(v, dict):
            out[k].update(v)
        else:
            out[k] = v
    return out


class Poser:
    def __init__(self, arm_ob):
        self.ob = arm_ob
        self.rest = {b.name: b.matrix_local.to_quaternion() for b in arm_ob.data.bones}
        for pb in arm_ob.pose.bones:
            pb.rotation_mode = 'QUATERNION'

    def clear(self):
        self.rot = {}
        self.loc = {}

    def r(self, bone, axis, deg):
        q = Quaternion(axis, math.radians(deg))
        self.rot[bone] = q @ self.rot.get(bone, Quaternion())

    def t(self, bone, vec):
        self.loc[bone] = self.loc.get(bone, Vector()) + Vector(vec)

    def key(self, frame):
        for pb in self.ob.pose.bones:
            R = self.rest[pb.name]
            q = self.rot.get(pb.name, Quaternion())
            pb.rotation_quaternion = R.inverted() @ q @ R
            pb.location = R.inverted() @ self.loc.get(pb.name, Vector())
            pb.keyframe_insert("rotation_quaternion", frame=frame)
            pb.keyframe_insert("location", frame=frame)


def base_pose(p, prm):
    for s, sd in ((1, 'Left'), (-1, 'Right')):
        p.r(f'{sd}Arm', Vector((0, s, 0)), prm['arms_down'])
        p.r(f'{sd}ForeArm', X, -8)
        p.r(f'{sd}HandFingers', X, 0)


def idle(p, prm, ph):
    q = prm['idle']
    br = math.sin(ph)
    base_pose(p, prm)
    p.r('Spine1', X, -q['breath'] * br * 0.5)
    p.r('Spine2', X, -q['breath'] * br)
    p.t('Hips', (q['sway'] * math.sin(ph * 0.5), 0, -0.002 * br))
    p.r('Hips', Y, 1.0 * math.sin(ph * 0.5))
    p.r('Spine', Y, -1.0 * math.sin(ph * 0.5))
    for s, sd in ((1, 'Left'), (-1, 'Right')):
        p.r(f'{sd}Arm', X, q['arm_sway'] * math.sin(ph + s))
        p.r(f'{sd}Shoulder', X, -0.6 * br)
    p.r('Head', Z, q['head_look'] * math.sin(ph * 0.5 + 1.0))
    p.r('Neck', X, 0.8 * br)


def _gait(p, prm, ph, q):
    base_pose(p, prm)
    c = math.cos(ph)
    p.t('Hips', (q['sway'] * math.sin(ph), 0, -q['bounce'] * math.cos(2 * ph) - q['bounce'] * 0.6))
    p.r('Hips', Z, q['twist'] * c)
    p.r('Spine', Z, -q['twist'] * c * 0.8)
    p.r('Spine1', X, q['lean'])
    p.r('Spine2', Z, -q['twist'] * c * 0.6)
    p.r('Head', X, -q['lean'] * 0.6)
    for s, sd, off in ((1, 'Left', 0.0), (-1, 'Right', math.pi)):
        f = ph + off
        p.r(f'{sd}UpLeg', X, -q['hip'] * math.cos(f) - q['lean'] * 0.5)
        swing = max(0.0, math.sin(f - math.pi * 0.95)) ** 1.4
        load = max(0.0, math.sin(f * 2)) * (1 if math.cos(f) > 0 else 0)
        p.r(f'{sd}Leg', X, 4 + q['knee_swing'] * swing + q['knee_load'] * load)
        toe_off = math.exp(-((math.atan2(math.sin(f - 0.85 * math.pi), math.cos(f - 0.85 * math.pi))) ** 2) / 0.12)
        p.r(f'{sd}Foot', X, -q['foot'] * 0.6 * max(0.0, math.cos(f)) ** 3 + q['foot'] * toe_off - q['foot'] * 0.3 * swing)
        # arms counter-swing (left arm back when left leg forward)
        p.r(f'{sd}Arm', X, q['arm'] * math.cos(f))
        p.r(f'{sd}ForeArm', X, -(q['elbow'] + q['elbow_swing'] * max(0.0, -math.cos(f))))


def walk(p, prm, ph):
    _gait(p, prm, ph, prm['walk'])


def run(p, prm, ph):
    _gait(p, prm, ph, prm['run'])


CYCLES = {'idle': idle, 'walk': walk, 'run': run}


def bake_cycle(arm_ob, name, params=None):
    prm = merge(params)
    q = prm[name] if name in prm else {}
    frames = max(2, int(round(q.get('seconds', 1.0) * prm['fps'])))
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    arm_ob.animation_data_create()
    arm_ob.animation_data.action = act
    p = Poser(arm_ob)
    for i in range(frames + 1):
        p.clear()
        CYCLES[name](p, prm, 2 * math.pi * i / frames)
        p.key(i + 1)
    for fc in _fcurves(act):
        for kp in fc.keyframe_points:
            kp.interpolation = 'LINEAR'
    act.frame_range = (1, frames + 1)
    arm_ob.animation_data.action = None
    track = arm_ob.animation_data.nla_tracks.new()
    track.name = name
    track.strips.new(name, 1, act)
    return act


def _fcurves(act):
    if hasattr(act, "fcurves") and len(getattr(act, "fcurves", [])):
        return act.fcurves
    out = []
    for layer in getattr(act, "layers", []):
        for strip in layer.strips:
            for cb in strip.channelbags:
                out.extend(cb.fcurves)
    return out


def speeds(body, params=None):
    """Approximate ground speed (m/s) for in-place gait loops, for the game to match."""
    prm = merge(params)
    leg = (body.P['hip'][2] - body.P['ankle'][2])
    out = {}
    for g in ('walk', 'run'):
        q = prm[g]
        stride = 2 * 2 * leg * math.sin(math.radians(q['hip'])) * 0.95
        out[g] = stride / q['seconds']
    return out
