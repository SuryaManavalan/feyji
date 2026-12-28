"""Stage rig: join, final material, armature + weights, sockets, dangles, animations -> out/<name>/rigged.blend."""
import os, json
import bpy
import numpy as np
from mathutils import Vector
import kit, rig, anim
from .common import CH, NAME, OUT, BODY
from .material import final_material


# ================================================================== rig
def socket_matrix(origin, y_axis, z_axis):
    from mathutils import Matrix
    y = Vector(y_axis).normalized()
    z = (Vector(z_axis) - y * Vector(z_axis).dot(y)).normalized()
    x = y.cross(z)
    m = Matrix((x, y, z)).transposed().to_4x4()
    m.translation = Vector(origin)
    return m


def make_sockets(arm):
    """One empty per Character.socket, parented to its bone (exported as a child node of the joint)."""
    bpy.context.view_layer.update()
    for sk in CH.sockets:
        e = bpy.data.objects.new(f"socket_{sk.name}", None)
        e.empty_display_size = 0.06
        bpy.context.scene.collection.objects.link(e)
        e.parent = arm
        e.parent_type = 'BONE'
        e.parent_bone = sk.bone
        bpy.context.view_layer.update()
        e.matrix_world = socket_matrix(sk.origin, sk.y_axis, sk.z_axis)
        print(f"RIG socket {sk.name} on {sk.bone}")


def resolve_dangles():
    """Dangle specs -> dicts with world pivot/tip (from the pieces' low meshes when not given)."""
    out = []
    for dg in CH.dangles:
        pivot, tip = dg.pivot, dg.tip
        if pivot is None or tip is None:     # auto from the pieces' extent (top = pivot, bottom = tip)
            co = np.concatenate([np.array([v.co[:] for v in bpy.data.objects[nm].data.vertices]) for nm in dg.pieces])
            z0, z1 = co[:, 2].min(), co[:, 2].max()
            h = z1 - z0
            pivot = pivot if pivot is not None else co[co[:, 2] > z1 - 0.08 * h].mean(0)
            tip = tip if tip is not None else co[co[:, 2] < z0 + 0.08 * h].mean(0)
        out.append(dict(name=dg.name, parent=dg.parent, pivot=[float(x) for x in pivot], tip=[float(x) for x in tip],
                        freq=dg.freq, damping=dg.damping, limit=dg.limit,
                        colliders=[list(c) for c in dg.colliders]))
    return out


def face_tags(o):
    """Per-vertex tags for the runtime face look (render/look.js), from Character.style['parts']: _part (1 head,
    2/3 left/right eye, 4 body skin, 0 other) and, on the head, _snormal: the normal blended toward an ellipsoid
    round the face, so a stepped light ramp draws one clean shadow shape instead of a blotch per facet (the
    normal-editing trick of cel-shaded fighting games). glTF y-up, as the exporter writes positions."""
    parts = CH.style.get('parts') or {}
    n = len(o.data.vertices)
    code = float(parts.get(o.name, 0))
    v = np.empty(n * 3, np.float32); o.data.vertices.foreach_get('co', v); v = v.reshape(-1, 3).astype(np.float64)
    tag = np.full(n, code)
    if code == 2:
        tag = np.where(v[:, 0] > 0, 2.0, 3.0)                  # +X = the character's left
    o.data.attributes.new("_part", 'FLOAT', 'POINT').data.foreach_set('value', tag.astype(np.float32))
    nr = np.empty(n * 3, np.float32); o.data.vertices.foreach_get('normal', nr); nr = nr.reshape(-1, 3).astype(np.float64)
    if code == 1 and getattr(CH.body, 'face', None) is not None:
        F = CH.body.face
        q = (v - F.c) / F.k
        sm = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1)
        g = (q - np.array([0.0, -0.005, -0.025])) / np.array([0.074, 0.105, 0.098]) ** 2
        g /= np.linalg.norm(g, axis=1)[:, None]
        w = 0.45 * sm(0.020, -0.030, q[:, 1]) * sm(-0.150, -0.110, q[:, 2])      # the front of the face: a soft ramp needs little
        w *= sm(0.0, 0.035, np.hypot(q[:, 0], q[:, 2] + 0.030))                     # the nose keeps its own planes
        nr = nr * (1 - w[:, None]) + g * w[:, None]
        nr /= np.maximum(np.linalg.norm(nr, axis=1), 1e-9)[:, None]
    yup = np.stack([nr[:, 0], nr[:, 2], -nr[:, 1]], 1)
    o.data.attributes.new("_snormal", 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', yup.astype(np.float32).ravel())
    # what moves on the face (the lids blink, the jaw talks): weights in _face = (upper lid, jaw); not the eyeballs
    F = getattr(CH.body, 'face', None)
    lid = jaw = np.zeros(n)
    if F is not None and code != 2:
        if o.name in CH.style.get('jaw', ('head',)):
            jaw = F.jaw_weight(v)
        if code == 1:
            lid = F.lid_weight(v)
    o.data.attributes.new("_face", 'FLOAT2', 'POINT').data.foreach_set('vector', np.stack([lid, jaw], 1).astype(np.float32).ravel())
    # pieces a spawn may leave off (Character.style['optional']): _piece = 1 + index in that list, 0 = always worn (render/look.js hides by index)
    opt = list(CH.style.get('optional') or ())
    if opt:
        o.data.attributes.new("_piece", 'FLOAT', 'POINT').data.foreach_set('value', np.full(n, opt.index(o.name) + 1.0 if o.name in opt else 0.0, np.float32))


def stage_rig():
    bpy.ops.wm.open_mainfile(filepath=os.path.join(OUT, "low.blend"))
    for o in list(bpy.data.objects):
        if o.type != 'MESH':
            bpy.data.objects.remove(o)
    mat = final_material()
    dangles = resolve_dangles()
    arm = rig.build_armature(BODY, f"{NAME}_rig", dangles)
    arm["dangles"] = json.dumps(dangles)
    # 'skin' pieces (body, head, ...) get their own heat weights; 'transfer' pieces copy from CH.transfer_from
    for nm, pc in CH.pieces.items():
        if pc.rig != 'skin':
            continue
        rig.skin_robust(bpy.data.objects[nm], arm, BODY)
    src = bpy.data.objects[getattr(CH, 'transfer_from', 'body')]
    for nm, pc in CH.pieces.items():
        if pc.rig == 'skin':
            continue
        o = bpy.data.objects[nm]
        if pc.rig == 'transfer':
            rig.transfer_weights(o, src)
        else:
            rig.rigid(o, pc.rig)
    for nm, pc in CH.pieces.items():
        if pc.anchor:
            rig.anchor_weights(bpy.data.objects[nm], *pc.anchor)
    for dg, spec_dg in zip(dangles, CH.dangles):
        for nm in spec_dg.pieces:
            o = bpy.data.objects[nm]
            if spec_dg.blend is None:
                o.vertex_groups.clear()
            rig.dangle_weights(o, dg, spec_dg.blend, spec_dg.radius)
        print(f"RIG dangle {dg['name']} <- {spec_dg.pieces}")
    objs = [bpy.data.objects[nm] for nm in CH.pieces]
    ow = (CH.style.get('outline') or {}).get('pieces', {})
    for o in objs:
        o.modifiers.clear()
        kit.assign_material(o, mat)
        # per-piece ink-outline weight (exported as _OUTLINE; 0 = no outline, e.g. eyes inside lids)
        at = o.data.attributes.new("_outline", 'FLOAT', 'POINT')
        at.data.foreach_set("value", np.full(len(o.data.vertices), float(ow.get(o.name, 1.0)), np.float32))
        face_tags(o)
    char = kit.join(objs, NAME)
    rig.bind(char, arm)
    make_sockets(arm)
    missing = [a for a in CH.anims if not anim.available(a)]
    if missing:
        print("ANIM skipped (source clip not in assets/anims/src):", missing)
    for a in [a for a in CH.anims if anim.available(a)]:
        sp = anim.bake_cycle(arm, a, BODY, CH.motion, dangles, CH.ik)
        print(f"ANIM {a}" + (f"  ground speed {sp:.2f} m/s" if sp else ""))
    for g, gd in CH.grips.items():
        for a in [a for a in CH.anims if anim.available(a)]:
            if a not in gd.get('ik', {}) and a not in gd.get('motion', {}):
                continue                  # nothing grip-specific: the runtime falls back to the base clip
            ik = {a: list(CH.ik.get(a, [])) + list(gd.get('ik', {}).get(a, []))}
            motion = {**CH.motion, a: {**CH.motion.get(a, {}), **gd.get('motion', {}).get(a, {})}}
            anim.bake_cycle(arm, a, BODY, motion, dangles, ik, clip=f"{a}@{g}")
        print(f"ANIM grip variants @{g}")
    kit.save(os.path.join(OUT, "rigged.blend"))
