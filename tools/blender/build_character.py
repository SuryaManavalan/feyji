"""Generic character pipeline (Blender, headless). Reads assets/characters/<name>/spec.py.
usage: tools/blender/run.sh tools/blender/build_character.py <name> <stage>
stages:
  low     decimate SDF meshes to budgets, UV-unwrap into one atlas         -> out/<name>/low.blend
  bake    paint + bake hi -> lo (AO, normal, colour, rough/metal), composite -> out/<name>/tex/*.png
  rig     join, final material, armature + weights, procedural animations  -> out/<name>/rigged.blend
  export  GLB + sidecar json                                                -> public/models/<name>.glb
  review  render turnaround of the rigged character (+ animation frames)    -> out/<name>/review/
  all     low, bake, rig, export, review
"""
import os, sys, json, math, importlib.util
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path[:0] = [os.path.join(HERE, "lib"), os.path.join(ROOT, "tools")]
import bpy, bmesh
import numpy as np
import kit, shade, matlib, rig, anim, pixel
from mathutils import Vector

NAME, STAGE = (kit.args() + ["chola_warrior", "low"])[:2]
from charkit.spec import load as _load_spec
CH = _load_spec(NAME, ROOT)
BODY = CH.body
IS_PROP = CH.kind == 'prop'
OUT = os.path.join(ROOT, "assets", "out", NAME)
SDF = os.path.join(OUT, "sdf")
TEX = os.path.join(OUT, "tex")


def inside(c, box):
    lo, hi = box
    return all(lo[i] <= c[i] <= hi[i] for i in range(3))


def npz(path):
    d = np.load(path)
    tags = d['tagnames'][d['tag']] if 'tag' in d.files else None
    return d['verts'], d['faces'], tags


def subdivide(v, f, tags=None, n=1):
    """Midpoint-subdivide triangles n times (shape unchanged; more vertices to carry painted detail)."""
    for _ in range(n):
        e = np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), axis=1)
        uniq, inv = np.unique(e, axis=0, return_inverse=True)
        inv = inv.ravel()
        mid = len(v) + np.arange(len(uniq))
        v = np.concatenate([v, (v[uniq[:, 0]] + v[uniq[:, 1]]) * 0.5])
        if tags is not None:
            tags = np.concatenate([tags, tags[uniq[:, 0]]])
        m01, m12, m20 = (mid[inv[i * len(f):(i + 1) * len(f)]] for i in range(3))
        a, b, c = f[:, 0], f[:, 1], f[:, 2]
        f = np.concatenate([np.stack([a, m01, m20], 1), np.stack([m01, b, m12], 1),
                            np.stack([m20, m12, c], 1), np.stack([m01, m12, m20], 1)]).astype(np.int32)
    return v, f, tags


def mesh_from(name, v, f):
    tmp = os.path.join(OUT, "_tmp.npz")
    np.savez(tmp, verts=v, faces=f)
    return kit.load_npz(tmp, name)


def eyeball(name, centre, radius, segments, rings, cap=None):
    """UV sphere with its pole on the gaze axis (-Y), so rings are concentric with the iris.
    cap: keep only the front part (vertices with y < centre.y + cap*radius); the back is hidden in the head."""
    from mathutils import Matrix
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=rings, radius=radius)
    bmesh.ops.transform(bm, matrix=Matrix.Rotation(math.radians(90), 4, 'X'), verts=bm.verts)
    if cap is not None:
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.y > cap * radius], context='VERTS')
    bmesh.ops.translate(bm, vec=centre, verts=bm.verts)
    bm.to_mesh(me)
    bm.free()
    o = kit.link(bpy.data.objects.new(name, me))
    kit.smooth(o)
    return o


PRIMITIVES = {}


def primitive_eyes(hi, inset=0.0016, shrink=0.96):
    """Eyeballs. The game mesh sits `inset` (metres, reference scale) deeper and slightly smaller than the
    bake source, so the reduced lid rim still overlaps it the way the sculpt's lids do."""
    k, r = BODY.k, BODY.face.EYE_R * BODY.k
    parts = []
    for s, nm in ((1, "L"), (-1, "R")):
        c = Vector(tuple(BODY.face.eye_centre(s)))
        if not hi:
            c.y += inset * k
        parts.append(eyeball("eye" + nm, c, r if hi else r * shrink, 128 if hi else 16, 64 if hi else 12,
                             None if hi else 0.35))
    return kit.join(parts, "eyes")


PRIMITIVES['eyes'] = primitive_eyes


def make_primitive(kind, hi=False):
    """Non-SDF pieces built directly in Blender; register new kinds in PRIMITIVES."""
    return PRIMITIVES[kind](hi)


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


# ================================================================== bake
def set_paint(ob, pc, v, tags, faces=None):
    """Run the piece's paint rule; rules that accept `faces` get the mesh topology (for curvature masks)."""
    import inspect
    wants_faces = 'faces' in inspect.signature(pc.paint).parameters
    col, rough, metal, aux = (pc.paint(v.astype(np.float64), tags, faces=faces) if wants_faces
                              else pc.paint(v.astype(np.float64), tags))
    col = np.asarray(col)
    tone = CH.style.get('tone')
    if tone and faces is not None and len(v) > 0:
        from charkit.paint import tone_colors
        col = tone_colors(col, v, faces, **tone)
    lin = np.where(col <= 0.04045, col / 12.92, ((col + 0.055) / 1.055) ** 2.4)
    me = ob.data
    ca = me.color_attributes.new("pc", 'FLOAT_COLOR', 'POINT')
    ca.data.foreach_set("color", np.concatenate([lin, np.ones((len(v), 1))], 1).astype(np.float32).ravel())
    at = me.attributes.new("prm", 'FLOAT_VECTOR', 'POINT')
    at.data.foreach_set("vector", np.stack([rough, metal, aux], 1).astype(np.float32).ravel())


def load_hi(nm, pc):
    if pc.primitive:
        o = make_primitive(pc.primitive, hi=True)
        o.name = "hi_" + nm
        set_paint(o, pc, np.array([vv.co[:] for vv in o.data.vertices]), None)
        return [o]
    v, f, tags = npz(os.path.join(SDF, f"{nm}.hi.npz" if pc.hi_step else f"{nm}.npz"))
    if pc.hi_regions:     # drop coarse faces where a finer region mesh takes over
        cen = v[f].mean(1)
        keep = np.ones(len(f), bool)
        for lo, hi, _ in pc.hi_regions:
            keep &= ~np.all((cen >= np.asarray(lo) + 0.002) & (cen <= np.asarray(hi) - 0.002), axis=1)
        f = f[keep]
    if pc.hi_subdiv and not pc.hi_regions:
        v, f, tags = subdivide(v, f, tags, pc.hi_subdiv)
    out = [mesh_from("hi_" + nm, v, f)]
    set_paint(out[0], pc, v, tags, f)
    for i in range(len(pc.hi_regions)):
        hv, hf, htags = npz(os.path.join(SDF, f"{nm}.hi{i}.npz"))
        if pc.hi_subdiv:
            hv, hf, htags = subdivide(hv, hf, htags, pc.hi_subdiv)
        o = mesh_from(f"hi_{nm}_{i}", hv, hf)
        set_paint(o, pc, hv, htags, hf)
        out.append(o)
    return out


def stage_bake():
    bpy.ops.wm.open_mainfile(filepath=os.path.join(OUT, "low.blend"))
    shade.setup_cycles()
    os.makedirs(TEX, exist_ok=True)
    R = CH.texture_res
    imgs = {k: shade.new_image("atlas_" + k, R, non_color=(k != 'color'),
                               fill=(0.5, 0.5, 1, 1) if k == 'normal' else (0, 0, 0, 1))
            for k in ('color', 'rm', 'normal', 'ao')}
    los = {nm: bpy.data.objects[nm] for nm in CH.pieces}
    tgts = []
    for nm, lo in los.items():
        m = shade.target_material("tgt_" + nm, imgs['color'])
        kit.assign_material(lo, m)
        tgts.append(m)
    shade.set_target_image(tgts, imgs['ao'])
    for nm, lo in los.items():
        shade.bake('AO', lo, samples=48, margin=16)
    print("BAKE ao")
    for nm, lo in los.items():
        pc = CH.pieces[nm]
        his = load_hi(nm, pc)
        bm = matlib.get(pc.mat)
        for h in his:
            kit.assign_material(h, bm)
        for mode, key, kind in (('bsdf', 'normal', 'NORMAL'), ('color', 'color', 'EMIT'), ('rm', 'rm', 'EMIT')):
            shade.set_mode([bm], mode)
            shade.set_target_image(tgts, imgs[key])
            shade.bake(kind, lo, his, extrusion=0.010, ray=0.03, samples=1 if kind == 'EMIT' else 4, margin=16)
        for h in his:
            me = h.data
            bpy.data.objects.remove(h)
            bpy.data.meshes.remove(me)
        print("BAKE", nm, flush=True)
    col, ao = shade.image_np(imgs['color']), shade.image_np(imgs['ao'])[..., :1]
    lit = col.copy()
    lit[..., :3] = col[..., :3] * (0.30 + 0.70 * ao ** 0.8)       # painted-in occlusion (era look)
    final = shade.new_image(f"{NAME}_color", R)
    shade.np_image(final, lit)
    for img, nm in ((final, "color"), (imgs['rm'], "rm"), (imgs['normal'], "normal"), (imgs['ao'], "ao"),
                    (imgs['color'], "albedo")):
        img.filepath_raw = os.path.join(TEX, f"{nm}.png")
        img.file_format = 'PNG'
        img.save()
    print("BAKE saved textures")


def stage_pixel():
    """Pixel-art versions of the baked maps (tex/px_*.png), per Character.style['pixel']."""
    px = CH.style.get('pixel')
    if not px:
        return
    def load(nm, non_color):
        im = bpy.data.images.load(os.path.join(TEX, f"{nm}.png"), check_existing=False)
        im.colorspace_settings.name = 'Non-Color' if non_color else 'sRGB'
        return im, shade.image_np(im)
    res = px.get('res', 512)
    for nm, fn in (('color', lambda a: pixel.pixelate_color(a, **px)),
                   ('rm', lambda a: pixel.pixelate_data(a, res)),
                   ('normal', lambda a: pixel.pixelate_data(a, res, normal=True))):
        im, a = load(nm, nm != 'color')
        out = shade.new_image(f"px_{nm}", res, non_color=(nm != 'color'))
        shade.np_image(out, fn(a))
        out.filepath_raw = os.path.join(TEX, f"px_{nm}.png")
        out.file_format = 'PNG'
        out.save()
    print(f"PIXEL {res}px, {px.get('colors')} colours")


# ================================================================== rig
def final_material():
    m = bpy.data.materials.new(f"M_{NAME}")
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    pre = "px_" if CH.style.get('pixel') else ""
    def tex(nm, non_color, loc):
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(os.path.join(TEX, f"{pre}{nm}.png"), check_existing=True)
        if pre:
            t.interpolation = 'Closest'         # exported as a NEAREST glTF sampler
        t.image.colorspace_settings.name = 'Non-Color' if non_color else 'sRGB'
        t.location = loc
        return t
    c = tex("color", False, (-600, 300))
    nt.links.new(c.outputs[0], bsdf.inputs['Base Color'])
    rm = tex("rm", True, (-600, 0))
    sep = nt.nodes.new('ShaderNodeSeparateColor')
    nt.links.new(rm.outputs[0], sep.inputs[0])
    nt.links.new(sep.outputs[1], bsdf.inputs['Roughness'])
    nt.links.new(sep.outputs[2], bsdf.inputs['Metallic'])
    n = tex("normal", True, (-600, -300))
    nm = nt.nodes.new('ShaderNodeNormalMap')
    nt.links.new(n.outputs[0], nm.inputs['Color'])
    nt.links.new(nm.outputs[0], bsdf.inputs['Normal'])
    bsdf.inputs['Specular IOR Level'].default_value = 0.4
    return m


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


def style_meta():
    return {'pixel': bool(CH.style.get('pixel')),
            'outline': {k: v for k, v in (CH.style.get('outline') or {}).items() if k != 'pieces'} or None,
            'shading': CH.style.get('shading', 'toon'), 'toon_steps': CH.style.get('toon_steps', 3)}


def stage_prop_export():
    """Props: the low pieces with the final material, joined into one static mesh in socket space."""
    bpy.ops.wm.open_mainfile(filepath=os.path.join(OUT, "low.blend"))
    mat = final_material()
    objs = [bpy.data.objects[nm] for nm in CH.pieces]
    for o in objs:
        o.modifiers.clear()
        kit.assign_material(o, mat)
    ob = kit.join(objs, NAME)
    for o in list(bpy.data.objects):
        if o is not ob:
            bpy.data.objects.remove(o)
    kit.save(os.path.join(OUT, "prop.blend"))
    dest = os.path.join(ROOT, "public", "models", "props")
    os.makedirs(dest, exist_ok=True)
    path = os.path.join(dest, f"{NAME}.glb")
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_animations=False,
                              export_image_format='WEBP', export_yup=True, export_apply=False)
    meta = {'name': NAME, 'grip': CH.grip, 'socket': CH.socket, 'holster': CH.holster, 'style': style_meta(), 'tris': kit.tri_count(ob)}
    with open(os.path.join(dest, f"{NAME}.json"), "w") as fh:
        json.dump(meta, fh, indent=2)
    print("EXPORT", path, os.path.getsize(path) // 1024, "KB", meta)


def stage_prop_review():
    bpy.ops.wm.open_mainfile(filepath=os.path.join(OUT, "prop.blend"))
    ob = bpy.data.objects[NAME]
    zs = [ (ob.matrix_world @ v.co).y for v in ob.data.vertices]
    ob.rotation_euler = (math.radians(90), 0, 0)           # stand it up: socket +Y -> world +Z
    bpy.context.view_layer.update()
    lo, hi = min(zs), max(zs)
    ob.location.z = -lo
    kit.render_views(os.path.join(OUT, "review"), "prop", views=('front', 'side'), center_z=(hi - lo) / 2,
                     ortho=(hi - lo) * 1.1, res=(360, 900), engine='EEVEE')


def stage_export():
    bpy.ops.wm.open_mainfile(filepath=os.path.join(OUT, "rigged.blend"))
    dest = os.path.join(ROOT, "public", "models")
    os.makedirs(dest, exist_ok=True)
    path = os.path.join(dest, f"{NAME}.glb")
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_animations=True,
                              export_animation_mode='ACTIONS', export_image_format='WEBP',
                              export_skins=True, export_yup=True, export_apply=False,
                              export_attributes=True)
    armob = bpy.data.objects[f"{NAME}_rig"]
    meta = {'name': NAME, 'height': BODY.height,
            'speeds': {a: round(float(armob.get(f"speed_{a}", 0.0)), 3) for a in ('walk', 'run') if a in CH.anims},
            'style': style_meta(),
            'anims': [a for a in CH.anims if anim.available(a)], 'grips': list(CH.grips),
            'oneshots': [a for a in CH.anims if anim.CYCLES.get(a, {}).get('oneshot')],
            'durations': {tr.name: round((tr.strips[0].action.frame_range[1] - 1) / anim.DEFAULTS['fps'], 4)
                          for tr in armob.animation_data.nla_tracks},
            'root_motion': {k[5:]: json.loads(armob[k]) for k in armob.keys() if k.startswith('root_')},
            # looping gaits: travel direction (deg, 0 fwd, +left), ground speed and set (walk/run/crouch) per clip
            'locomotion': {tr.name: {'angle': float(armob[f"angle_{tr.name}"]), 'speed': round(float(armob.get(f"speed_{tr.name}", 0)), 3),
                                     'set': anim.CYCLES.get(tr.name.split('@')[0], {}).get('set')}
                           for tr in armob.animation_data.nla_tracks if f"angle_{tr.name}" in armob},
            'events': {k[7:]: json.loads(armob[k]) for k in armob.keys() if k.startswith('events_')}, 'sockets': [s.name for s in CH.sockets],
            'loadout': dict(CH.loadout), 'tris': kit.tri_count(bpy.data.objects[NAME])}
    with open(os.path.join(dest, f"{NAME}.json"), "w") as fh:
        json.dump(meta, fh, indent=2)
    print("EXPORT", path, os.path.getsize(path) // 1024, "KB", meta)


def stage_review():
    bpy.ops.wm.open_mainfile(filepath=os.path.join(OUT, "rigged.blend"))
    R = os.path.join(OUT, "review")
    h = BODY.height
    arm = bpy.data.objects[f"{NAME}_rig"]
    sc = bpy.context.scene
    for tr in arm.animation_data.nla_tracks:
        tr.mute = tr.name != 'idle'
    sc.frame_set(1)
    kit.render_views(R, "final", center_z=h * 0.52, ortho=h * 1.15, engine='EEVEE')
    kit.render_views(R, "final_head", views=('front', 'q34', 'side'), center_z=BODY.P['head'][2],
                     ortho=0.34 * BODY.k, res=(560, 560), engine='EEVEE')
    for a in CH.anims:
        act = bpy.data.actions[a]
        for tr in arm.animation_data.nla_tracks:
            tr.mute = tr.name != a
        n = int(act.frame_range[1]) - 1
        for i in range(8):
            sc.frame_set(1 + round(i * n / 8))
            kit.render_views(R, f"anim_{a}{i}", views=('side',) if a != 'idle' else ('q34',),
                             center_z=h * 0.52, ortho=h * 1.15, res=(300, 520), engine='EEVEE')


STAGES = {'low': stage_low, 'bake': stage_bake, 'pixel': stage_pixel, 'rig': stage_rig, 'export': stage_export,
          'review': stage_review}
ORDER = ['low', 'bake', 'pixel', 'rig', 'export', 'review']
if IS_PROP:            # props: no rig; static export in socket space
    STAGES.update(rig=lambda: None, export=stage_prop_export, review=stage_prop_review)
    ORDER.remove('rig')
for st in (ORDER if STAGE == 'all' else [STAGE] if STAGE in STAGES else []):
    print("=== STAGE", st, flush=True)
    STAGES[st]()
