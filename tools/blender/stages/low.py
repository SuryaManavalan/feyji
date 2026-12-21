"""Stage low: decimate SDF meshes to budgets, UV-unwrap into one atlas -> out/<name>/low.blend."""
import os
import bpy, bmesh
import numpy as np
import kit, rig
from .common import CH, OUT, SDF, inside, npz, mesh_from
from .primitives import make_primitive


# ================================================================== low
def decimate_to(o, target, vgroup=None, invert=False):
    for it in range(8):
        n = kit.tri_count(o)
        if n <= target * 1.04:
            return
        if it == 2:   # thin shells can stall: weld near-coincident verts, then retry
            w = o.modifiers.new("weld", 'WELD')
            w.merge_threshold = 0.0012
            kit.bake_mods(o)
        if vgroup:
            kit.decimate(o, target / n, vgroup=vgroup, vg_factor=1.0, invert=invert)
        else:
            kit.decimate(o, target / n)


def decimate_piece(o, pc):
    if not pc.keep_regions:
        return decimate_to(o, pc.budget)
    # Regions are listed general -> specific (e.g. head, then eyes); a region's budget includes the regions
    # nested inside it. Protect all regions while reducing the rest, then reduce each region's own area
    # (its box minus later boxes) to its own share.
    R = pc.keep_regions
    boxes = [(np.asarray(lo), np.asarray(hi)) for lo, hi, _ in R]
    nested = lambda j, i: j > i and inside((boxes[j][0] + boxes[j][1]) / 2, boxes[i])
    own_box = lambda co, i: inside(co, boxes[i]) and not any(inside(co, boxes[j]) for j in range(i + 1, len(R)))
    own_tris = [t - sum(R[j][2] for j in range(len(R)) if nested(j, i)) for i, (_, _, t) in enumerate(R)]
    top_tris = sum(t for i, (_, _, t) in enumerate(R) if not any(nested(i, j) for j in range(i)))
    for i in range(len(R)):
        kit.weight_group(o, f"keep{i}", lambda co, i=i: 1.0 if own_box(co, i) else 0.0)
    kit.weight_group(o, "keep_all", lambda co: 1.0 if any(inside(co, b) for b in boxes) else 0.0)
    count_all = lambda: sum(1 for p in o.data.polygons if any(inside(p.center, b) for b in boxes))
    decimate_to(o, pc.budget - top_tris + count_all(), vgroup="keep_all", invert=True)
    for i in range(len(R)):
        own = sum(1 for p in o.data.polygons if own_box(p.center, i))
        decimate_to(o, kit.tri_count(o) - own + own_tris[i], vgroup=f"keep{i}", invert=False)
        print(f"  region {i}: {own} -> {sum(1 for p in o.data.polygons if own_box(p.center, i))} (target {own_tris[i]})")
    o.vertex_groups.clear()


def stage_low():
    kit.reset()
    objs = []
    for nm, pc in CH.pieces.items():
        if pc.primitive:
            o = make_primitive(pc.primitive)
            o.name = nm
        else:
            v, f, _ = npz(os.path.join(SDF, f"{nm}.npz"))
            o = mesh_from(nm, v, f)
            decimate_piece(o, pc)
        rig.clean_degenerate(o, 0.0002)     # slivers from decimation: bad for shading and skinning
        objs.append(o)
        print(f"LOW {nm:12s} {kit.tri_count(o):6d} / {pc.budget}")
    print("LOW total", sum(kit.tri_count(o) for o in objs))
    uv_unwrap(objs)
    kit.save(os.path.join(OUT, "low.blend"))


def uv_islands(bm, uvl):
    parent = list(range(len(bm.faces)))
    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i
    bm.faces.ensure_lookup_table()
    for e in bm.edges:
        lf = e.link_faces
        if len(lf) != 2:
            continue
        a, b = lf
        la = [l for l in a.loops if l.edge == e][0]
        lb = [l for l in b.loops if l.edge == e][0]
        if (la[uvl].uv - lb.link_loop_next[uvl].uv).length < 1e-5 and (la.link_loop_next[uvl].uv - lb[uvl].uv).length < 1e-5:
            ra, rb = find(a.index), find(b.index)
            if ra != rb:
                parent[ra] = rb
    groups = {}
    for f in bm.faces:
        groups.setdefault(find(f.index), []).append(f)
    return list(groups.values())


def uv_unwrap(objs):
    kit.activate(objs[0])
    for o in objs:
        o.select_set(True)
        o.data.uv_layers.new(name="UVMap")
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.0, area_weight=0.0, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    for o in objs:
        pc = CH.pieces[o.name]
        bm = bmesh.new()
        bm.from_mesh(o.data)
        uvl = bm.loops.layers.uv.active
        for isl in uv_islands(bm, uvl):
            ctr = np.mean([np.array(f.calc_center_median()) for f in isl], axis=0)
            w = pc.density
            for lo, hi, dw in pc.density_regions:
                if inside(ctr, (lo, hi)):
                    w = dw
            if w != 1.0:
                for f in isl:
                    for l in f.loops:
                        l[uvl].uv *= w
        bm.to_mesh(o.data)
        bm.free()
    kit.activate(objs[0])
    for o in objs:
        o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=0.004, shape_method='CONCAVE')
    bpy.ops.object.mode_set(mode='OBJECT')
