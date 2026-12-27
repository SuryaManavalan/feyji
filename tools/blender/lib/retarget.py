"""Retarget pre-made clips (glTF, any humanoid skeleton) onto the charkit rig.

Rotations transfer as world-space deltas from each skeleton's own rest pose, with a per-bone rest
alignment (the source bone's rest direction is mapped onto ours), so T-pose sources drive our A-pose rig.
The pelvis translation is scaled by leg length. Results come back as Poser-ready (rot, loc) dicts per frame,
so the procedural layers (channel tweaks, IK / aim holds, grounding, spring bones) apply on top unchanged.

Bone maps are data. Everything here speaks the UE mannequin's bone names; another skeleton family only needs an entry in
ALIASES (its bone -> the UE name), recognized by itself from the bones a file has. Files: .glb / .gltf / .fbx."""
import os
import bpy
import numpy as np
from mathutils import Quaternion, Vector, Matrix

# source bone -> (our bone, source child used for the rest direction)
UE_MANNEQUIN = {
    'pelvis': ('Hips', 'spine_01'), 'spine_01': ('Spine', 'spine_02'), 'spine_02': ('Spine1', 'spine_03'),
    'spine_03': ('Spine2', 'neck_01'), 'neck_01': ('Neck', 'Head'), 'Head': ('Head', 'head_leaf'),
    'clavicle_l': ('LeftShoulder', 'upperarm_l'), 'upperarm_l': ('LeftArm', 'lowerarm_l'),
    'lowerarm_l': ('LeftForeArm', 'hand_l'), 'hand_l': ('LeftHand', 'middle_01_l'),
    'middle_01_l': ('LeftHandFingers', 'middle_02_l'), 'thumb_01_l': ('LeftHandThumb', 'thumb_02_l'),
    'middle_01_r': ('RightHandFingers', 'middle_02_r'), 'thumb_01_r': ('RightHandThumb', 'thumb_02_r'),
    'clavicle_r': ('RightShoulder', 'upperarm_r'), 'upperarm_r': ('RightArm', 'lowerarm_r'),
    'lowerarm_r': ('RightForeArm', 'hand_r'), 'hand_r': ('RightHand', 'middle_01_r'),
    'thigh_l': ('LeftUpLeg', 'calf_l'), 'calf_l': ('LeftLeg', 'foot_l'), 'foot_l': ('LeftFoot', 'ball_l'),
    'ball_l': ('LeftToeBase', 'ball_leaf_l'),
    'thigh_r': ('RightUpLeg', 'calf_r'), 'calf_r': ('RightLeg', 'foot_r'), 'foot_r': ('RightFoot', 'ball_r'),
    'ball_r': ('RightToeBase', 'ball_leaf_r'),
}
MAPS = {'ue_mannequin': UE_MANNEQUIN}


def _mixamo():
    out = {'Hips': 'pelvis', 'Spine': 'spine_01', 'Spine1': 'spine_02', 'Spine2': 'spine_03', 'Neck': 'neck_01', 'Head': 'Head', 'HeadTop_End': 'head_leaf'}
    for side, s in (('Left', 'l'), ('Right', 'r')):
        for a, b in {'Shoulder': 'clavicle', 'Arm': 'upperarm', 'ForeArm': 'lowerarm', 'Hand': 'hand', 'HandMiddle1': 'middle_01', 'HandMiddle2': 'middle_02',
                     'HandThumb1': 'thumb_01', 'HandThumb2': 'thumb_02', 'UpLeg': 'thigh', 'Leg': 'calf', 'Foot': 'foot', 'ToeBase': 'ball', 'Toe_End': 'ball_leaf'}.items():
            out[side + a] = f'{b}_{s}'
    return out


ALIASES = {'mixamo': _mixamo()}            # family -> {its bone (without a 'mixamorig:' style prefix): UE name}


def bone_names(names):
    """Bone name in the file -> the name used here (UE mannequin's), whichever family the skeleton is."""
    bare = {n: n.split(':')[-1] for n in names}
    for family in ALIASES.values():
        if {b for b, ue in family.items() if ue in ('pelvis', 'thigh_l', 'hand_r')} <= set(bare.values()):
            return {n: family.get(b, b) for n, b in bare.items()}
    return {n: n for n in names}


def load(path):
    if path.lower().endswith('.fbx'):
        r = bpy.context.scene.render
        bpy.ops.import_scene.fbx(filepath=path, use_anim=True, automatic_bone_orientation=False)
        return r.fps / r.fps_base          # the importer sets the scene to the file's rate and keys whole frames at it
    bpy.ops.import_scene.gltf(filepath=path)
    return bpy.context.scene.render.fps / bpy.context.scene.render.fps_base


def _q(m):
    return m.to_3x3().normalized().to_quaternion()


class Source:
    """An imported clip: its armature, action and (optionally) a prop object carried by a hand bone."""

    def __init__(self, path, bone_map='ue_mannequin'):
        self.map = MAPS[bone_map] if isinstance(bone_map, str) else bone_map
        before = set(bpy.data.objects)
        r = bpy.context.scene.render
        rate = (r.fps, r.fps_base)
        self.fps = load(path)
        r.fps, r.fps_base = rate
        self.objects = [o for o in bpy.data.objects if o not in before]
        self.arm = next(o for o in self.objects if o.type == 'ARMATURE')
        ad = self.arm.animation_data
        self.action = ad.action if ad and ad.action else (ad.nla_tracks[0].strips[0].action if ad and ad.nla_tracks else None)
        if ad and ad.nla_tracks:
            for tr in list(ad.nla_tracks):
                ad.nla_tracks.remove(tr)
        self.arm.animation_data_create().action = self.action
        f0, f1 = self.action.frame_range
        self.f0, self.f1 = float(f0), float(f1)
        self.duration = (self.f1 - self.f0) / self.fps
        # props parented under a bone (e.g. the sword under hand_r): meshes whose parent chain hits the armature
        self.props = [o for o in self.objects if o.type == 'MESH' and o.parent is not None and o.parent_type == 'BONE'
                      or (o.type == 'MESH' and o.parent is not None and o.parent.type == 'EMPTY' and o.parent.parent_type == 'BONE')]
        mw = self.arm.matrix_world
        bones = self.arm.data.bones
        self.names = bone_names([b.name for b in bones])
        self.rest = {self.names[b.name]: mw @ b.matrix_local for b in bones}
        # rotations are measured from the rest pose; an FBX without a body has none and rests in some frame of the clip
        if path.lower().endswith('.fbx') and {'hand_l', 'upperarm_l'} <= self.rest.keys():
            arm = (self.rest['hand_l'].translation - self.rest['upperarm_l'].translation).normalized()
            if arm.x < 0.6:
                raise ValueError(f"{os.path.basename(path)}: no neutral pose in the file. Download it again with 'With Skin'.")

    def evaluate(self, t):
        """Pose at time t (seconds from the clip start): world matrices of every source bone."""
        sc = bpy.context.scene
        f = self.f0 + t * self.fps
        sc.frame_set(int(np.floor(f)), subframe=float(f - np.floor(f)))
        mw = self.arm.matrix_world
        return {self.names[pb.name]: mw @ pb.matrix for pb in self.arm.pose.bones}

    def prop_axes(self):
        """Principal axes of the carried prop at the current frame: (grip point, long axis toward the far end,
        thinnest axis). None if the clip carries no prop."""
        if not self.props:
            return None
        pts = []
        for o in self.props:
            m = o.matrix_world
            pts += [m @ v.co for v in o.data.vertices]
        P = np.array([p[:] for p in pts])
        c = P.mean(0)
        _, _, vt = np.linalg.svd(P - c, full_matrices=False)
        long, thin = vt[0], vt[2]
        hand = self.arm.matrix_world @ self.arm.pose.bones[self.hand_bone()].head
        if (c - np.array(hand[:])) @ long < 0:              # long axis points from the hand to the far end
            long = -long
        return Vector(np.array(hand[:])), Vector(long), Vector(thin)

    def hand_bone(self):
        par = self.props[0].parent
        return self.props[0].parent_bone if self.props[0].parent_type == 'BONE' else par.parent_bone

    def remove(self):
        for o in self.objects:
            if o.name in bpy.data.objects:
                bpy.data.objects.remove(o, do_unlink=True)


def rest_alignment(src, poser):
    """Per mapped bone: rotation taking our rest direction onto the source rest direction (world space)."""
    C = {}
    for s, (t, child) in src.map.items():
        if t not in poser.rest or s not in src.rest:
            continue
        sd = (src.rest[child].translation - src.rest[s].translation) if child in src.rest else \
            (_q(src.rest[s]) @ Vector((0, 1, 0)))
        td = poser.tail[t] - poser.head[t]
        C[t] = td.normalized().rotation_difference(sd.normalized())
    return C


def leg_scale(src, poser):
    """Our hip height over the source's (for pelvis translation and stride)."""
    s_h = src.rest['pelvis'].translation.z - min(src.rest[b].translation.z for b in ('foot_l', 'foot_r'))
    t_h = poser.head['Hips'].z - min(poser.head[b].z for b in ('LeftFoot', 'RightFoot'))
    return t_h / s_h


def sample(src, poser, t, C, scale):
    """(rot, loc) for our Poser at time t, plus raw source pelvis displacement (world, unscaled)."""
    M = src.evaluate(t)
    Wt = {}
    for s, (tb, _) in src.map.items():
        if tb in C:
            d = _q(M[s]) @ _q(src.rest[s]).inverted()          # source world-space delta from its rest
            Wt[tb] = d @ C[tb]
    rot = {}
    W = {}
    for b in poser.bones:                                       # parents first
        n, p = b.name, poser.parent[b.name]
        Wp = W[p] if p else Quaternion()
        if n in Wt:
            W[n] = Wt[n]
            rot[n] = Wp.inverted() @ Wt[n]                     # Poser: W[n] = W[parent] @ rot[n]
        else:
            W[n] = Wp
    disp = M['pelvis'].translation - src.rest['pelvis'].translation
    return rot, disp, W


def mirror_pose(rot, disp):
    """Swap left and right: a sideways-right clip becomes sideways-left (our rig is symmetric about x = 0)."""
    swap = lambda n: 'Right' + n[4:] if n.startswith('Left') else 'Left' + n[5:] if n.startswith('Right') else n
    return ({swap(n): Quaternion((q.w, q.x, -q.y, -q.z)) for n, q in rot.items()}, Vector((-disp.x, disp.y, disp.z)))


def foot_heights(src, t):
    M = src.evaluate(t)
    return min(M[b].translation.z for b in ('foot_l', 'foot_r', 'ball_l', 'ball_r'))
