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
import os, sys, json, importlib.util
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path[:0] = [os.path.join(HERE, "lib"), os.path.join(ROOT, "tools")]
import bpy, bmesh
import numpy as np
import kit, shade, matlib, rig, anim
from mathutils import Vector

NAME, STAGE = (kit.args() + ["chola_warrior", "low"])[:2]
spec_path = os.path.join(ROOT, "assets", "characters", NAME, "spec.py")
_sp = importlib.util.spec_from_file_location("charspec", spec_path)
_mod = importlib.util.module_from_spec(_sp)
_sp.loader.exec_module(_mod)
CH = _mod.CHARACTER
BODY = CH.body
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


def mesh_from(name, v, f):
    tmp = os.path.join(OUT, "_tmp.npz")
    np.savez(tmp, verts=v, faces=f)
    return kit.load_npz(tmp, name)


def make_primitive(kind, hi=False):
    if kind == 'eyes':
        parts = []
        for s, nm in ((1, "L"), (-1, "R")):
            c = Vector(tuple(BODY.face.eye_centre(s)))
            parts.append(kit.primitive('sphere', "eye" + nm, loc=c, scale=(BODY.face.EYE_R * BODY.k,) * 3,
                                       segments=32 if hi else 12, ring_count=20 if hi else 8))
        o = kit.join(parts, "eyes")
        kit.smooth(o)
        return o
    raise KeyError(kind)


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
    # protect each region while reducing the rest, then reduce each region to its own budget
    reg_tris = 0
    for i, (lo, hi, tris) in enumerate(pc.keep_regions):
        kit.weight_group(o, f"keep{i}", lambda co, b=(lo, hi): 1.0 if inside(co, b) else 0.0)
        reg_tris += tris
    count = lambda b: sum(1 for p in o.data.polygons if inside(p.center, b))
    allg = kit.weight_group(o, "keep_all", lambda co: 1.0 if any(inside(co, (r[0], r[1])) for r in pc.keep_regions) else 0.0)
    cur = sum(count((r[0], r[1])) for r in pc.keep_regions)
    decimate_to(o, pc.budget - reg_tris + cur, vgroup="keep_all", invert=True)
    for i, (lo, hi, tris) in enumerate(pc.keep_regions):
        decimate_to(o, kit.tri_count(o) - count((lo, hi)) + tris, vgroup=f"keep{i}", invert=False)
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
def set_paint(ob, pc, v, tags):
    col, rough, metal, aux = pc.paint(v.astype(np.float64), tags)
    col = np.asarray(col)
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
    v, f, tags = npz(os.path.join(SDF, f"{nm}.npz"))
    if pc.hi_regions:     # drop coarse faces where a finer region mesh takes over
        cen = v[f].mean(1)
        keep = np.ones(len(f), bool)
        for lo, hi, _ in pc.hi_regions:
            keep &= ~np.all((cen >= np.asarray(lo) + 0.002) & (cen <= np.asarray(hi) - 0.002), axis=1)
        f = f[keep]
    out = [mesh_from("hi_" + nm, v, f)]
    set_paint(out[0], pc, v, tags)
    for i in range(len(pc.hi_regions)):
        hv, hf, htags = npz(os.path.join(SDF, f"{nm}.hi{i}.npz"))
        o = mesh_from(f"hi_{nm}_{i}", hv, hf)
        set_paint(o, pc, hv, htags)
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
        shade.bake('AO', lo, samples=48)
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
            shade.bake(kind, lo, his, extrusion=0.010, ray=0.03, samples=1 if kind == 'EMIT' else 4)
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


# ================================================================== rig
def final_material():
    m = bpy.data.materials.new(f"M_{NAME}")
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    def tex(nm, non_color, loc):
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(os.path.join(TEX, f"{nm}.png"), check_existing=True)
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


def stage_rig():
    bpy.ops.wm.open_mainfile(filepath=os.path.join(OUT, "low.blend"))
    for o in list(bpy.data.objects):
        if o.type != 'MESH':
            bpy.data.objects.remove(o)
    mat = final_material()
    arm = rig.build_armature(BODY, f"{NAME}_rig")
    body = bpy.data.objects['body']
    cover = rig.skin_auto(body, arm)
    print(f"RIG heat weights cover {cover:.1%} of body verts")
    if cover < 0.98:
        body.vertex_groups.clear()
        rig.skin_distance(body, arm, BODY)
        print("RIG fell back to distance weights")
    for nm, pc in CH.pieces.items():
        if nm == 'body':
            continue
        o = bpy.data.objects[nm]
        if pc.rig == 'transfer':
            rig.transfer_weights(o, body)
        else:
            rig.rigid(o, pc.rig)
    objs = [bpy.data.objects[nm] for nm in CH.pieces]
    for o in objs:
        o.modifiers.clear()
        kit.assign_material(o, mat)
    char = kit.join(objs, NAME)
    rig.bind(char, arm)
    for a in CH.anims:
        anim.bake_cycle(arm, a, CH.motion)
        print("ANIM", a)
    kit.save(os.path.join(OUT, "rigged.blend"))


def stage_export():
    bpy.ops.wm.open_mainfile(filepath=os.path.join(OUT, "rigged.blend"))
    dest = os.path.join(ROOT, "public", "models")
    os.makedirs(dest, exist_ok=True)
    path = os.path.join(dest, f"{NAME}.glb")
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_animations=True,
                              export_animation_mode='ACTIONS', export_image_format='WEBP',
                              export_skins=True, export_yup=True, export_apply=False)
    meta = {'name': NAME, 'height': BODY.height, 'speeds': anim.speeds(BODY, CH.motion),
            'anims': list(CH.anims), 'tris': kit.tri_count(bpy.data.objects[NAME])}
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
        n = int(act.frame_range[1])
        for i, fr in enumerate((1, n // 4 + 1, n // 2 + 1, 3 * n // 4 + 1)):
            sc.frame_set(fr)
            kit.render_views(R, f"anim_{a}{i}", views=('q34',), center_z=h * 0.52, ortho=h * 1.15,
                             res=(380, 560), engine='EEVEE')


STAGES = {'low': stage_low, 'bake': stage_bake, 'rig': stage_rig, 'export': stage_export, 'review': stage_review}
for st in (['low', 'bake', 'rig', 'export', 'review'] if STAGE == 'all' else [STAGE]):
    print("=== STAGE", st, flush=True)
    STAGES[st]()
