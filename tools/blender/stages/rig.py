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
