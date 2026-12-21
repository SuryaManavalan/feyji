"""Bake one cycle into an action: channels/clip + holds, ground pass, dangles, events, root motion, speed."""
import os
import json
import bpy
import numpy as np
from mathutils import Vector
from .poser import Poser, base_pose
from .channels import apply_channels
from .holds import apply_hold
from .ground import contact_points, lowest_contact
from .dangles import simulate_dangles
from .clips import SOURCES, sample_source
from .library import CYCLES, merge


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
    if spec.get('reach'):                  # striking bone of the cycle really played (a character may swap cycles)
        arm_ob[f"reach_{clip}"] = spec['reach']
    if spec.get('upper'):                  # played on the upper body only (the legs keep their own stance)
        arm_ob[f"upper_{clip}"] = 1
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
