"""Pre-made clip cycle definitions and the source-clip sampler (retarget onto the Poser)."""
import os, math
import numpy as np
from mathutils import Vector, Quaternion


SOURCES = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', '..', 'assets', 'anims', 'src')

PRIVATE = os.path.join(SOURCES, '..', 'private')       # git-ignored: clips we may use but not pass on as files (Mixamo)


def source_file(name):
    """The file of a source clip, whichever folder and format it is in; None if it isn't on this machine."""
    for d in (SOURCES, PRIVATE):
        for ext in ('.glb', '.fbx'):
            p = os.path.join(d, name + ext)
            if os.path.exists(p):
                return p
    return None


# ---- pre-made clips (source_file(<source>), retargeted). Procedural layers still apply on top.
CLIP_IDLE = dict(source='Idle_-_with_a_sword', ground='offset', track=True)
CLIP_WALK = dict(source='Walk_-_forwards', ground='offset', set='walk')
CLIP_RUN = dict(source='Run_-_jog_forwards', ground='offset', set='run')
CLIP_JUMP_UP = dict(source='Jump_-_take-off', ground='offset', oneshot=True, detect='takeoff')
CLIP_JUMP_LAND = dict(source='Jump_-_landing', ground='offset', oneshot=True, events={'recovered': 0.55})
CLIP_SLASH = dict(source='Sword_-_slash', ground='offset', oneshot=True, track=True, root_motion=True)
CLIP_PUNCH = dict(source='Punch_-_cross_right_2', ground='offset', oneshot=True, root_motion=True, reach='hand_r')
# combo follow-ups: the other hand's punch; the backhand: the rising cut from the slash combo - the blade starts
# low on the left where the forehand finishes and sweeps up across the front to the right, in a lunge. Its hit is
# where the blade is furthest in front (the hand peaks while the blade still trails).
CLIP_JAB_L = dict(source='Punch_-_jab_left_2', ground='offset', oneshot=True, root_motion=True, reach='hand_l')
CLIP_BACKSLASH = dict(source='Sword_-_slash_combo', trim=(0.54, 1.0), ground='offset', oneshot=True, track=True, root_motion=True,
                      hit='front')
CLIP_DRAW = dict(source='Sword_Enter', ground='offset', oneshot=True, track=True)
# ranged (slingshot; the bow clips have the same pose: front arm out, back hand drawn to the cheek). Draw = the nock
# clip from where the front arm rises (before 0.45 s the right hand reaches for a quiver); release = the shoot clip's
# snap back, before the bow lowers. The overhand throw is for thrown items (rocks); its hit = the release.
CLIP_BOW_DRAW = dict(source='Bow_-_nock_an_arrow', trim=(0.45, 1.05), ground='offset', oneshot=True)
CLIP_BOW_AIM = dict(source='Bow_-_aim', ground='offset')
CLIP_BOW_AIM_UP = dict(source='Bow_-_aim_up', ground='offset')
CLIP_BOW_AIM_DOWN = dict(source='Bow_-_aim_down', ground='offset')
CLIP_BOW_SHOOT = dict(source='Bow_-_shoot', trim=(0.0, 0.35), ground='offset', oneshot=True)
CLIP_THROW = dict(source='Action_-_overhand_throw', ground='offset', oneshot=True, root_motion=True, reach='hand_r')

# directional gait sets (8-way where the library has it); the runtime picks the two nearest by measured angle
def _gait(source, set_):
    return dict(source=source, ground='offset', set=set_)
DIRECTIONAL = {
    'walk_b': _gait('Walk_-_backwards_2', 'walk'), 'walk_l': _gait('Walk_-_sideways_left', 'walk'),
    'walk_r': _gait('Walk_-_sideways_right', 'walk'),
    # (Walk_-_forwards_left / backwards_left / backwards_right are lead-foot variants too: measured -2 / -179 deg)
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
    'climb_ledge': dict(source='ClimbLedge', ground='offset', oneshot=True, root_motion='xyz'),
    'wall_drop': dict(source='Move_-_get_off_a_wall_2_m', ground='offset', oneshot=True, root_motion='xyz'),
    'climb_idle': dict(source='Climb_Idle_Loop', gait=False),
    'fall': dict(source='Move_-_falling_in_the_air', gait=False),
    'turn_l': dict(source='Turn90_L', ground='offset', oneshot=True, root_yaw=True),
    'turn_r': dict(source='Turn90_R', ground='offset', oneshot=True, root_yaw=True),
    'hit_chest': dict(source='Hit_-_to_the_chest', ground='offset', oneshot=True),
    'hit_knockback': dict(source='Hit_-_knockback', ground='offset', oneshot=True, root_motion=True),
}


# shambling set (gaunt / undead characters): pick per character with motion={'walk': {'cycle': 'zombie_walk'}, ...}
ZOMBIE = {
    'zombie_idle': dict(source='Idle_-_zombie', ground='offset'),
    'zombie_walk': _gait('Walk_-_zombie_forwards_left', 'walk'),
    'zombie_walk_r': _gait('Walk_-_zombie_sideways_right', 'walk'),
    'zombie_walk_l': dict(_gait('Walk_-_zombie_sideways_right', 'walk'), mirror=True),
    'zombie_run': _gait('Run_-_zombie_forwards_right', 'run'),
    'zombie_run_l': _gait('Run_-_zombie_sideways_left', 'run'),
    'zombie_run_r': dict(_gait('Run_-_zombie_sideways_left', 'run'), mirror=True),
    'zombie_scratch': dict(source='Strike_-_zombie_scratch', ground='offset', oneshot=True, root_motion=True, reach='hand_r'),
    'zombie_bite': dict(source='Strike_-_zombie_bite', ground='offset', oneshot=True, root_motion=True, reach='Head'),
}


# acting (Mixamo; files in PRIVATE): loops for people who stand and talk
def _act(source, **kw):
    return dict(source=source, ground='offset', gait=False, **kw)
ACTING = {
    'talk_general': _act('Mx_talking'), 'talk_hands': _act('Mx_asking_two_hands'), 'talk_amused': _act('Mx_talking_amused'), 'talk_one_hand': _act('Mx_asking_one_hand'),
    'idle_old': _act('Mx_old_man_idle'),
    'look_nervous': _act('Mx_look_around_nervous'), 'pray_stand': _act('Mx_praying_standing'), 'point_forward': _act('Mx_pointing_forward', oneshot=True),
}


def sample_source(src, p, spec, n, loop, damp):
    """Retarget a source clip onto the Poser at n (+1 for one-shots) evenly spaced times.
    Loops are made in place (linear drift removed; speed measured from it). One-shots with root_motion
    have their horizontal pelvis travel removed and returned as a track (character-local three.js x/z).
    root_yaw: the pelvis' turn about the vertical (relative to the first frame) is removed from the Hips and
    returned as a 'yaw' track (radians, three.js convention: + = turning left), so the runtime turns the
    character with it instead of the clip turning the body on top of the character's facing."""
    import retarget
    C = retarget.rest_alignment(src, p)
    k = retarget.leg_scale(src, p)
    t0, t1 = spec.get('trim', (0.0, src.duration))
    cnt = n if loop else n + 1
    ts = [t0 + (t1 - t0) * i / n for i in range(cnt)]
    if spec.get('reverse'):            # play the source backwards (e.g. a backhand from a forehand's cut)
        ts = ts[::-1]
    raw, disps, axes, feet = [], [], [], []
    for t in ts:
        rot, disp, _ = retarget.sample(src, p, t, C, k)
        if spec.get('mirror'):
            rot, disp = retarget.mirror_pose(rot, disp)
        raw.append(rot)
        disps.append(disp * k)
        a = src.prop_axes() if spec.get('track') else None
        axes.append((a[1], a[2]) if a else None)
        feet.append(retarget.foot_heights(src, t))
    yaws = None
    if spec.get('root_yaw'):
        # twist of the Hips' world rotation about +Z (Blender up) relative to frame 0, unwrapped
        q0 = raw[0]['Hips'].copy()
        yaws, prev = [], 0.0
        for r in raw:
            d = r['Hips'] @ q0.inverted()
            a = 2.0 * math.atan2(d.z, d.w)
            a = prev + math.atan2(math.sin(a - prev), math.cos(a - prev))      # unwrap
            yaws.append(a); prev = a
            r['Hips'] = Quaternion((0.0, 0.0, 1.0), -a) @ r['Hips']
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
        end = retarget.sample(src, p, t1, C, k)[1]
        if spec.get('mirror'):
            end = Vector((-end.x, end.y, end.z))
        drift = end * k - disps[0]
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
        if yaws is not None:
            rm = rm or {'t': [round(i / n, 4) for i in range(cnt)]}
            rm['yaw'] = [round(float(a), 4) for a in yaws]
    # automatic events
    if loop and spec.get('gait', True) and float(np.hypot(*drift[:2])) > 0.1:
        # left mid-stance = left foot down while the right foot is highest: works for any travel direction,
        # so all gaits (and directions) can be phase-aligned at the runtime
        fw = []
        for t in ts:
            M = src.evaluate(t)
            fw.append(M['foot_r'].translation.z - M['foot_l'].translation.z)
        info['events']['lstep'] = round(float((np.argmin(fw) if spec.get('mirror') else np.argmax(fw)) / n), 3)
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
        if spec.get('hit') == 'front':
            # strike = the blade's point furthest in front of the pelvis (cuts whose hand peaks while the blade
            # still trails); 'reach' along the blade ~ a sword's length
            fw = []
            for t, (o, y) in zip(ts, axes):
                pel = src.evaluate(t)['pelvis'].translation
                fw.append(-((o[1] + y[1] * spec.get('blade', 0.6)) - pel.y))
            info['events']['hit'] = round(float(np.argmax(fw) / n), 3)
        else:                          # strike = the hand's fastest moment
            sp = np.linalg.norm(np.diff(L, axis=0), axis=1)
            info['events']['hit'] = round(float((np.argmax(sp) + 0.5) / n), 3)
    frames = [(raw[i], {'Hips': Vector(D[i])}, axes[i]) for i in range(cnt)]
    return frames, rm, info
