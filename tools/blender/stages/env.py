"""Environment kit stages: many static models, one shared atlas, one GLB with a node per model.
Reuses the character pipeline's decimation, unwrap, paint, bake and pixel helpers. What differs: models are laid out
apart for the occlusion bake, bake rays scale with the piece, and leaf cards bypass the bake (shared sprite atlas)."""
import os, json, math
import bpy
import numpy as np
from mathutils import Matrix, Vector
import kit, rig, shade, matlib, matlib_env
from .common import CH, NAME, SDF, TEX, OUT, ROOT, npz, mesh_from
from .low import decimate_to, uv_unwrap
from .bake import set_paint
from .material import final_material
from .export import style_meta

LEAF_ATLAS = os.path.join(ROOT, "assets", "out", "_foliage", f"{getattr(CH, 'leaf_atlas', 'foliage')}.png")
SPACING = 30.0


def slot(i):
    """Where model i stands during the bake and in the review scene."""
    return Vector(((i % 6) * SPACING, (i // 6) * SPACING, 0))


# ------------------------------------------------------------------ low
def stage_env_low():
    kit.reset()
    objs = []
    for nm, pc in CH.pieces.items():
        lo = os.path.join(SDF, f"{nm}.lo.npz")
        built = bool(pc.low or pc.surf)
        v, f, _ = npz(lo if built else os.path.join(SDF, f"{nm}.npz"))
        o = mesh_from(nm, v, f)
        if built and kit.outward(v, f) is not f:
            o.data.flip_normals()        # built low meshes are wound right but may be open, which fools the loader's volume test
        if not built:
            decimate_to(o, pc.budget)
            rig.clean_degenerate(o, 0.0004)
        elif pc.crisp:
            sharp_edges(o)
        objs.append(o)
        print(f"LOW {nm:28s} {kit.tri_count(o):6d}" + ("" if built else f" / {pc.budget}"))
    if objs:
        uv_unwrap(objs)
    kit.save(os.path.join(OUT, "low.blend"))


def sharp_edges(o, angle=50):
    """Hand-built low meshes: poles shade smooth round, planks and cut ends stay crisp."""
    kit.activate(o)
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle))


# ------------------------------------------------------------------ bake
def stage_env_bake():
    if not CH.pieces:
        return
    bpy.ops.wm.open_mainfile(filepath=os.path.join(OUT, "low.blend"))
    shade.setup_cycles()
    os.makedirs(TEX, exist_ok=True)
    R = CH.texture_res
    imgs = {k: shade.new_image("atlas_" + k, R, non_color=(k != 'color'), fill=(0.5, 0.5, 1, 1) if k == 'normal' else (0, 0, 0, 1))
            for k in ('color', 'rm', 'normal', 'ao')}
    los = {nm: bpy.data.objects[nm] for nm in CH.pieces}
    order = list(CH.models)
    tgt = shade.target_material("tgt", imgs['ao'])
    for nm, lo in los.items():
        kit.assign_material(lo, tgt)
        lo.location = slot(order.index(nm.split('__')[0]))
    # one joined copy bakes the occlusion of the whole kit at once (the UVs never overlap)
    copies = []
    for lo in los.values():
        c = lo.copy(); c.data = lo.data.copy(); kit.link(c); copies.append(c)
        lo.hide_render = True
    ao = kit.join(copies, "ao_all")
    shade.bake('AO', ao, samples=48, margin=8)
    bpy.data.objects.remove(ao)
    print("BAKE ao", flush=True)
    # pieces with the same ray lengths bake together: each low / sculpt pair stands in its own spot, far from the rest
    groups = {}
    for nm, pc in CH.pieces.items():
        cage = pc.cage or pc.lo_step * 2.2
        groups.setdefault((round(cage, 4), round(pc.ray or cage * 3, 4)), []).append(nm)
    for (cage, ray), names in groups.items():
        gl, gh, mats = [], [], []
        for i, nm in enumerate(names):
            pc, at = CH.pieces[nm], slot(i)
            v, f, tags = npz(os.path.join(SDF, f"{nm}.npz"))
            hi = mesh_from("hi_" + nm, v, f)
            set_paint(hi, pc, v, tags, f)
            bm = matlib.get(pc.mat)
            kit.assign_material(hi, bm)
            if bm not in mats:
                mats.append(bm)
            los[nm].hide_render = False
            los[nm].location = hi.location = at
            gl.append(los[nm]); gh.append(hi)
        lo, hi = kit.join(gl, "lo_group"), kit.join(gh, "hi_group")
        for mode, key, kind in (('bsdf', 'normal', 'NORMAL'), ('color', 'color', 'EMIT'), ('rm', 'rm', 'EMIT')):
            shade.set_mode(mats, mode)
            shade.set_target_image([tgt], imgs[key])
            shade.bake(kind, lo, [hi], extrusion=cage, ray=ray, samples=1 if kind == 'EMIT' else 4, margin=8)
        for o in (lo, hi):
            me = o.data
            bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
        print("BAKE", cage, *names, flush=True)
    col, occ = shade.image_np(imgs['color']), shade.image_np(imgs['ao'])[..., :1]
    lit = col.copy()
    lit[..., :3] = col[..., :3] * (0.38 + 0.62 * occ ** 0.8)
    final = shade.new_image(f"{NAME}_color", R)
    shade.np_image(final, lit)
    for img, nm in ((final, "color"), (imgs['rm'], "rm"), (imgs['normal'], "normal"), (imgs['ao'], "ao")):
        img.filepath_raw = os.path.join(TEX, f"{nm}.png")
        img.file_format = 'PNG'
        img.save()
    print("BAKE saved textures")


# ------------------------------------------------------------------ foliage
def leaf_material():
    """Alpha-cut sprite atlas x vertex tint, double sided. The runtime makes one material per atlas and tells them
    apart by this name (M_foliage, M_flora)."""
    m = bpy.data.materials.new("M_" + getattr(CH, 'leaf_atlas', 'foliage'))
    m.use_nodes = True
    m.use_backface_culling = False
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = bpy.data.images.load(LEAF_ATLAS, check_existing=True)
    t.interpolation = 'Closest'
    a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = "tint"
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'
    mx.inputs['Factor'].default_value = 1.0
    nt.links.new(t.outputs['Color'], mx.inputs['A'])
    nt.links.new(a.outputs['Color'], mx.inputs['B'])
    nt.links.new(mx.outputs['Result'], bsdf.inputs['Base Color'])
    r = nt.nodes.new('ShaderNodeMath'); r.operation = 'ROUND'               # exported as alphaMode MASK, cutoff 0.5
    nt.links.new(t.outputs['Alpha'], r.inputs[0])
    nt.links.new(r.outputs[0], bsdf.inputs['Alpha'])
    bsdf.inputs['Roughness'].default_value = 0.85
    return m


def leaf_object(name, mat):
    p = os.path.join(SDF, f"{name}.leaf.npz")
    d = np.load(p)
    v, f = d['verts'], d['faces']
    me = bpy.data.meshes.new(name + "__leaf")
    me.vertices.add(len(v)); me.vertices.foreach_set("co", v.ravel())
    me.loops.add(f.size); me.loops.foreach_set("vertex_index", f.ravel())
    me.polygons.add(len(f)); me.polygons.foreach_set("loop_start", (np.arange(len(f)) * 3).astype(np.int32))
    me.update(calc_edges=True)
    me.uv_layers.new(name="UVMap").data.foreach_set("uv", d['uv'][f.ravel()].astype(np.float32).ravel())
    ca = me.color_attributes.new("tint", 'FLOAT_COLOR', 'POINT')
    ca.data.foreach_set("color", np.concatenate([d['tint'], np.ones((len(v), 1))], 1).astype(np.float32).ravel())
    me.attributes.new("_sway", 'FLOAT', 'POINT').data.foreach_set("value", d['sway'])
    for p_ in me.polygons:
        p_.use_smooth = True
    me.normals_split_custom_set_from_vertices(d['normals'].tolist())
    o = kit.link(bpy.data.objects.new(name + "__leaf", me))
    kit.assign_material(o, mat)
    return o


# ------------------------------------------------------------------ export
HULL_DIRS = np.array([(x, y, z) for x in (-1, 0, 1) for y in (-1, 0, 1) for z in (-1, 0, 1) if (x, y, z) != (0, 0, 0)], float)
HULL_DIRS /= np.linalg.norm(HULL_DIRS, axis=1, keepdims=True)


def game_collider(c, co):
    """Model space (Z-up) -> three.js (Y-up) with a quaternion for boxes. co: the solid mesh's vertices (hulls)."""
    if c['type'] == 'hull':
        P = co[np.all((co >= c['lo']) & (co <= c['hi']), axis=1)]
        P = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1)
        mid = (P.min(0) + P.max(0)) / 2
        h = ((P - mid) @ HULL_DIRS.T).max(0)
        return {'type': 'hull', 'c': [round(float(x), 4) for x in mid],
                'planes': [[round(float(x), 4) for x in (*n, d)] for n, d in zip(HULL_DIRS, h)], **({'climb': False} if c.get('climb') is False else {})}
    x, y, z = c['c']
    out = {'type': c['type'], 'c': [round(x, 4), round(z, 4), round(-y, 4)]}
    if c.get('climb') is False:
        out['climb'] = False
    if c['type'] == 'box':
        hx, hy, hz = c['half']
        q = (Matrix.Rotation(math.radians(c.get('yaw', 0)), 4, 'Z') @ Matrix.Rotation(math.radians(c.get('pitch', 0)), 4, 'X')
             @ Matrix.Rotation(math.radians(c.get('roll', 0)), 4, 'Y')).to_quaternion()
        out['half'] = [round(hx, 4), round(hz, 4), round(hy, 4)]
        out['q'] = [round(q.x, 5), round(q.z, 5), round(-q.y, 5), round(q.w, 5)]
    else:
        out['r'] = c['r']
        if 'half' in c:
            out['half'] = c['half']
    return out


def stage_env_export():
    if CH.pieces:
        bpy.ops.wm.open_mainfile(filepath=os.path.join(OUT, "low.blend"))
    else:
        kit.reset()
    mat = final_material() if CH.pieces else None
    leaf = leaf_material() if any(m.foliage for m in CH.models.values()) else None
    meta = {'name': NAME, 'style': style_meta(), 'models': {}}
    for nm, md in CH.models.items():
        parts = []
        if md.pieces:
            objs = [bpy.data.objects[f"{nm}__{p}"] for p in md.pieces]
            for o in objs:
                o.modifiers.clear()
                kit.assign_material(o, mat)
            parts.append(kit.join(objs, nm))
        if md.foliage:
            parts.append(leaf_object(nm, leaf))
        co = np.concatenate([np.array([v.co[:] for v in o.data.vertices]) for o in parts])
        solid = np.array([v.co[:] for v in parts[0].data.vertices])
        lo, hi = co.min(0), co.max(0)
        meta['models'][nm] = {
            'min': [round(float(x), 3) for x in (lo[0], lo[2], -hi[1])], 'max': [round(float(x), 3) for x in (hi[0], hi[2], -lo[1])],
            'tris': sum(kit.tri_count(o) for o in parts), 'colliders': [game_collider(c, solid) for c in md.colliders]}
        if md.sockets:
            y_up = lambda p: [round(float(p[0]), 3), round(float(p[2]), 3), round(-float(p[1]), 3)]
            meta['models'][nm]['sockets'] = {k: {'p': y_up(p), 'dir': y_up(d)} for k, (p, d) in md.sockets.items()}
    kit.save(os.path.join(OUT, "kit.blend"))
    dest = os.path.join(ROOT, "public", "models", "env")
    os.makedirs(dest, exist_ok=True)
    path = os.path.join(dest, f"{NAME}.glb")
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_animations=False, export_image_format='WEBP', export_yup=True,
                              export_apply=False, export_attributes=True, export_vertex_color='MATERIAL')
    with open(os.path.join(dest, f"{NAME}.json"), "w") as fh:
        json.dump(meta, fh, indent=1)
    print("EXPORT", path, os.path.getsize(path) // 1024, "KB", {k: v['tris'] for k, v in meta['models'].items()})


# ------------------------------------------------------------------ review
def stage_env_review():
    """One three-quarter render per model -> out/<kit>/review/<model>.png (stitch with sheet_grid.py)."""
    bpy.ops.wm.open_mainfile(filepath=os.path.join(OUT, "kit.blend"))
    R = os.path.join(OUT, "review")
    os.makedirs(R, exist_ok=True)
    sc = bpy.context.scene
    kit.setup_lookdev('EEVEE', bg=(0.42, 0.45, 0.48))
    sc.eevee.taa_render_samples = 16
    sc.render.resolution_x = sc.render.resolution_y = 420
    cd = bpy.data.cameras.new("cam"); cd.type = 'ORTHO'; cd.clip_end = 400
    cam = kit.link(bpy.data.objects.new("cam", cd)); sc.camera = cam
    cam.rotation_euler = (math.radians(72), 0, math.radians(32))
    kit.primitive('plane', 'ground', size=300)
    gm = bpy.data.materials.new("ground"); gm.use_nodes = True
    gm.node_tree.nodes["Principled BSDF"].inputs['Base Color'].default_value = (0.20, 0.17, 0.12, 1)
    kit.assign_material(bpy.data.objects['ground'], gm)
    fwd = cam.rotation_euler.to_matrix() @ Vector((0, 0, -1))
    inv = cam.rotation_euler.to_matrix().transposed()
    models = [m for m in CH.models]
    groups = {m: [o for o in bpy.data.objects if o.name in (m, m + "__leaf")] for m in models}
    for m in models:
        for k, g in groups.items():
            for o in g:
                o.hide_render = k != m
        P = np.array([inv @ v.co for o in groups[m] for v in o.data.vertices])
        c, s = (P.min(0) + P.max(0)) / 2, np.ptp(P, axis=0)
        bpy.data.objects['ground'].location.z = min(0.0, min(v.co.z for o in groups[m] for v in o.data.vertices)) if m == 'vines' else 0.0
        cd.ortho_scale = max(s[0], s[1]) * 1.10
        cam.location = cam.rotation_euler.to_matrix() @ Vector(c) - fwd * 60
        sc.render.filepath = os.path.join(R, f"{m}.png")
        bpy.ops.render.render(write_still=True)
    print("REVIEW", len(models), "models")
