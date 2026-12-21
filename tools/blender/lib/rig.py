"""Humanoid armature from charkit.Humanoid landmarks + weighting by piece rig mode.
Bone names follow Mixamo conventions (no prefix) so clips can be retargeted later."""
import bpy
import numpy as np
from mathutils import Vector
import kit


def bone_layout(body):
    """name -> (head, tail, parent)."""
    T, P = body.T, body.P
    B = {
        'Hips': (P['pelvis'], T(0, 0.0, 1.05), None),
        'Spine': (T(0, 0.0, 1.05), T(0, 0.0, 1.18), 'Hips'),
        'Spine1': (T(0, 0.0, 1.18), T(0, 0.0, 1.30), 'Spine'),
        'Spine2': (T(0, 0.0, 1.30), T(0, 0.01, 1.43), 'Spine1'),
        'Neck': (P['neck0'], P['neck1'], 'Spine2'),
        'Head': (P['neck1'], P['headtop'], 'Neck'),
    }
    for s, sd in ((1, 'Left'), (-1, 'Right')):
        L = lambda n: body.L(n, s)
        hd = body.hand_dir(s)
        wr = L('wrist')
        fwd = np.array([0, -1.0, 0])
        tb = wr + (hd * 0.030 + fwd * 0.030) * body.k
        B.update({
            f'{sd}Shoulder': (T(0.03 * s, 0.0, 1.42), L('shoulder'), 'Spine2'),
            f'{sd}Arm': (L('shoulder'), L('elbow'), f'{sd}Shoulder'),
            f'{sd}ForeArm': (L('elbow'), wr, f'{sd}Arm'),
            f'{sd}Hand': (wr, L('knuckle'), f'{sd}ForeArm'),
            f'{sd}HandFingers': (L('knuckle'), L('fingertip'), f'{sd}Hand'),
            f'{sd}HandThumb': (tb, tb + (hd * 0.6 + fwd * 0.5) / np.linalg.norm(hd * 0.6 + fwd * 0.5) * 0.06 * body.k, f'{sd}Hand'),
            f'{sd}UpLeg': (L('hip'), L('knee'), 'Hips'),
            f'{sd}Leg': (L('knee'), L('ankle'), f'{sd}UpLeg'),
            f'{sd}Foot': (L('ankle'), L('ball'), f'{sd}Leg'),
            f'{sd}ToeBase': (L('ball'), L('toe'), f'{sd}Foot'),
        })
    return B


def build_armature(body, name="Armature"):
    arm = bpy.data.armatures.new(name)
    ob = kit.link(bpy.data.objects.new(name, arm))
    kit.activate(ob)
    bpy.ops.object.mode_set(mode='EDIT')
    lay = bone_layout(body)
    for n, (h, t, par) in lay.items():
        eb = arm.edit_bones.new(n)
        eb.head, eb.tail = Vector(tuple(h)), Vector(tuple(t))
        eb.align_roll(Vector((0, -1, 0)) if abs((eb.tail - eb.head).normalized().y) < 0.9 else Vector((0, 0, 1)))
    for n, (h, t, par) in lay.items():
        if par:
            eb = arm.edit_bones[n]
            eb.parent = arm.edit_bones[par]
            eb.use_connect = (eb.head - arm.edit_bones[par].tail).length < 1e-4
    bpy.ops.object.mode_set(mode='OBJECT')
    return ob


def skin_auto(mesh, arm):
    """Heat-diffusion weights; returns fraction of vertices that received weights."""
    kit.activate(mesh)
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    w = np.zeros(len(mesh.data.vertices))
    for v in mesh.data.vertices:
        w[v.index] = sum(g.weight for g in v.groups)
    return float((w > 0.01).mean())


def skin_distance(mesh, arm, body, falloff=4.0):
    """Fallback weights: inverse distance to bone segments (top-4, normalised)."""
    lay = bone_layout(body)
    names = list(lay)
    a = np.array([lay[n][0] for n in names])
    b = np.array([lay[n][1] for n in names])
    co = np.array([v.co[:] for v in mesh.data.vertices])
    ab = b - a
    t = np.clip(np.einsum('vbi,bi->vb', co[:, None, :] - a[None], ab) / np.einsum('bi,bi->b', ab, ab), 0, 1)
    d = np.linalg.norm(co[:, None, :] - (a[None] + t[..., None] * ab[None]), axis=2) + 1e-4
    w = d ** -falloff
    top = np.argsort(-w, axis=1)[:, :4]
    for n in names:
        mesh.vertex_groups.new(name=n)
    for vi in range(len(co)):
        ws = w[vi, top[vi]]
        ws = ws / ws.sum()
        for bi, wi in zip(top[vi], ws):
            mesh.vertex_groups[names[bi]].add([vi], float(wi), 'REPLACE')
    _arm_mod(mesh, arm)


def transfer_weights(target, source):
    """Copy skin weights from the body to a garment (nearest face, interpolated)."""
    for g in source.vertex_groups:
        if g.name not in target.vertex_groups:
            target.vertex_groups.new(name=g.name)
    m = target.modifiers.new("dt", 'DATA_TRANSFER')
    m.object = source
    m.use_vert_data = True
    m.data_types_verts = {'VGROUP_WEIGHTS'}
    m.vert_mapping = 'POLYINTERP_NEAREST'
    m.layers_vgroup_select_src = 'ALL'
    m.layers_vgroup_select_dst = 'NAME'
    kit.bake_mods(target)


def rigid(target, bone):
    g = target.vertex_groups.new(name=bone)
    g.add(list(range(len(target.data.vertices))), 1.0, 'REPLACE')


def _arm_mod(mesh, arm):
    m = mesh.modifiers.get("Armature") or mesh.modifiers.new("Armature", 'ARMATURE')
    m.object = arm
    mesh.parent = arm


def bind(mesh, arm):
    mesh.modifiers.clear()
    _arm_mod(mesh, arm)
