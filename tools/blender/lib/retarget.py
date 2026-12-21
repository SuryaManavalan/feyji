"""Retarget pre-made clips (glTF, any humanoid skeleton) onto the charkit rig.

Rotations transfer as world-space deltas from each skeleton's own rest pose, with a per-bone rest
alignment (the source bone's rest direction is mapped onto ours), so T-pose sources drive our A-pose rig.
The pelvis translation is scaled by leg length. Results come back as Poser-ready (rot, loc) dicts per frame,
so the procedural layers (channel tweaks, IK / aim holds, grounding, spring bones) apply on top unchanged.

Bone maps are data: add one per source skeleton family."""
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


def _q(m):
    return m.to_3x3().normalized().to_quaternion()


class Source:
    """An imported clip: its armature, action and (optionally) a prop object carried by a hand bone."""

    def __init__(self, path, bone_map='ue_mannequin'):
        self.map = MAPS[bone_map] if isinstance(bone_map, str) else bone_map
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=path)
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
        self.fps = bpy.context.scene.render.fps / bpy.context.scene.render.fps_base
        self.duration = (self.f1 - self.f0) / self.fps
        # props parented under a bone (e.g. the sword under hand_r): meshes whose parent chain hits the armature
        self.props = [o for o in self.objects if o.type == 'MESH' and o.parent is not None and o.parent_type == 'BONE'
                      or (o.type == 'MESH' and o.parent is not None and o.parent.type == 'EMPTY' and o.parent.parent_type == 'BONE')]
        mw = self.arm.matrix_world
        bones = self.arm.data.bones
        self.rest = {b.name: mw @ b.matrix_local for b in bones}

    def evaluate(self, t):
        """Pose at time t (seconds from the clip start): world matrices of every source bone."""
        sc = bpy.context.scene
        f = self.f0 + t * self.fps
        sc.frame_set(int(np.floor(f)), subframe=float(f - np.floor(f)))
        mw = self.arm.matrix_world
        return {pb.name: mw @ pb.matrix for pb in self.arm.pose.bones}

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


def foot_heights(src, t):
    M = src.evaluate(t)
    return min(M[b].translation.z for b in ('foot_l', 'foot_r', 'ball_l', 'ball_r'))
