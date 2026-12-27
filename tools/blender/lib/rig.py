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


def build_armature(body, name="Armature", dangles=()):
    """Humanoid armature from the body's landmarks, plus one bone per resolved dangle
    (dict with name, parent, pivot, tip)."""
    arm = bpy.data.armatures.new(name)
    ob = kit.link(bpy.data.objects.new(name, arm))
    kit.activate(ob)
    bpy.ops.object.mode_set(mode='EDIT')
    lay = bone_layout(body)
    for n, (h, t, par) in lay.items():
        eb = arm.edit_bones.new(n)
        eb.head, eb.tail = Vector(tuple(h)), Vector(tuple(t))
        eb.align_roll(Vector((0, -1, 0)) if abs((eb.tail - eb.head).normalized().y) < 0.9 else Vector((0, 0, 1)))
    for dg in dangles:
        eb = arm.edit_bones.new(dg['name'])
        eb.head, eb.tail = Vector(dg['pivot']), Vector(dg['tip'])
        eb.align_roll(Vector((0, -1, 0)))
        lay[dg['name']] = (dg['pivot'], dg['tip'], dg['parent'])
    for n, (h, t, par) in lay.items():
        if par:
            eb = arm.edit_bones[n]
            eb.parent = arm.edit_bones[par]
            eb.use_connect = (eb.head - arm.edit_bones[par].tail).length < 1e-4
    bpy.ops.object.mode_set(mode='OBJECT')
    return ob


def skin_auto(mesh, arm, pad=0.02, exclude=()):
    """Heat-diffusion weights; returns fraction of vertices that received weights.
    Bones lying entirely outside the mesh's bounds (e.g. the Head bone for a body without a head) make
    Blender's solver fail for the whole mesh, so they are excluded from deforming while it runs.
    exclude: further bones that must not pull on this mesh (spring bones: hair, flaps, scabbards)."""
    co = np.array([v.co[:] for v in mesh.data.vertices])
    lo, hi = co.min(0) - pad, co.max(0) + pad
    inb = lambda p: bool(np.all(np.asarray(p) >= lo) and np.all(np.asarray(p) <= hi))
    off = [b for b in arm.data.bones if b.use_deform and (b.name in exclude or not (inb(b.head_local) or inb(b.tail_local)))]
    for b in off:
        b.use_deform = False
    kit.activate(mesh)
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    for b in off:
        b.use_deform = True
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


def clean_degenerate(mesh, dist):
    """Dissolve sliver faces/edges shorter than dist (they make the heat solver fail), re-triangulate."""
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(mesh.data)
    bmesh.ops.dissolve_degenerate(bm, dist=dist, edges=bm.edges)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.to_mesh(mesh.data)
    bm.free()


def skin_robust(mesh, arm, body, log=print):
    """Heat weights, retrying after progressively stronger sliver cleanup; distance weights as last resort."""
    springs = {b.name for b in arm.data.bones} - set(bone_layout(body))      # dangles only move the pieces given to them
    for dist in (None, 0.0004, 0.0008, 0.0015):
        if dist:
            mesh.vertex_groups.clear()
            mesh.modifiers.clear()
            clean_degenerate(mesh, dist)
        cover = skin_auto(mesh, arm, exclude=springs)
        log(f"RIG {mesh.name}: heat weights cover {cover:.1%}" + (f" (after sliver cleanup {dist * 1000:.1f} mm)" if dist else ""))
        if cover >= 0.98:
            return True
    mesh.vertex_groups.clear()
    skin_distance(mesh, arm, body)
    log(f"RIG {mesh.name}: fell back to distance weights")
    return False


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


def anchor_weights(mesh, bone, w0, w1, z0, z1):
    """Blend existing weights toward `bone`: share w0 at height z0 (and below), easing to w1 at z1 (and above)."""
    g = mesh.vertex_groups.get(bone) or mesh.vertex_groups.new(name=bone)
    for v in mesh.data.vertices:
        u = max(0.0, min(1.0, (v.co.z - z0) / (z1 - z0)))
        w = w0 + (w1 - w0) * u * u * (3 - 2 * u)
        if w <= 0:
            continue
        tot = sum(ge.weight for ge in v.groups) or 1.0
        old = {ge.group: ge.weight / tot for ge in v.groups}
        for gi, x in old.items():
            mesh.vertex_groups[gi].add([v.index], x * (1 - w), 'REPLACE')
        g.add([v.index], old.get(g.index, 0.0) * (1 - w) + w, 'REPLACE')


def rigid(target, bone):
    g = target.vertex_groups.new(name=bone)
    g.add(list(range(len(target.data.vertices))), 1.0, 'REPLACE')


def _arm_mod(mesh, arm):
    m = mesh.modifiers.get("Armature") or mesh.modifiers.new("Armature", 'ARMATURE')
    m.object = arm
    mesh.parent = arm


def dangle_weights(mesh, dg, blend=None, radius=None):
    """Hand a piece (or its far part) to a dangle bone. blend=(d0, d1): weight ramps from 0 to 1 between
    those distances along pivot->tip, scaling down the piece's existing weights; None = fully rigid."""
    P, Tp = Vector(dg['pivot']), Vector(dg['tip'])
    ax = (Tp - P).normalized()
    g = mesh.vertex_groups.get(dg['name']) or mesh.vertex_groups.new(name=dg['name'])
    for v in mesh.data.vertices:
        rel = v.co - P
        along = rel.dot(ax)
        if blend is None:
            w = 1.0
        else:
            u = max(0.0, min(1.0, (along - blend[0]) / (blend[1] - blend[0])))
            w = u * u * (3 - 2 * u)
        if radius is not None and (rel - ax * along).length > radius:
            w = 0.0
        if w <= 0:
            continue
        for ge in v.groups:
            if ge.group != g.index:
                mesh.vertex_groups[ge.group].add([v.index], ge.weight * (1 - w), 'REPLACE')
        g.add([v.index], w, 'REPLACE')


def bind(mesh, arm):
    mesh.modifiers.clear()
    _arm_mod(mesh, arm)
