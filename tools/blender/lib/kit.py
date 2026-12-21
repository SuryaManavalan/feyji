"""Shared helpers for scripted asset building in Blender (bpy). Z-up, metres, character faces -Y."""
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix, Quaternion

SC = lambda: bpy.context.scene


def args():
    return sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    SC().unit_settings.system = 'METRIC'


def link(ob):
    SC().collection.objects.link(ob)
    return ob


def activate(ob):
    for o in SC().objects:
        if o is not None:
            o.select_set(False)
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob


def mesh_obj(name, verts, faces=(), edges=()):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], list(edges), [list(f) for f in faces])
    me.validate()
    me.update()
    return link(bpy.data.objects.new(name, me))


def bake_mods(ob):
    """Apply all modifiers by evaluating the object (works headless)."""
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    old = ob.data
    ob.modifiers.clear()
    ob.data = me
    me.name = ob.name
    if old.users == 0:
        bpy.data.meshes.remove(old)
    return ob


def apply_transform(ob):
    ob.data.transform(ob.matrix_basis if ob.parent is None else ob.matrix_world)
    ob.matrix_world = Matrix.Identity(4)


def smooth(ob, on=True):
    for p in ob.data.polygons:
        p.use_smooth = on


def subsurf(ob, levels=1, apply=True):
    m = ob.modifiers.new("sub", 'SUBSURF')
    m.levels = m.render_levels = levels
    if apply:
        bake_mods(ob)
    return ob


def skin_mesh(name, nodes, edges, root=0, subdiv=1, branch_smooth=0.0):
    """nodes: list of (co, rx, ry). Builds a skin-modifier mesh and applies it."""
    ob = mesh_obj(name, [n[0] for n in nodes], edges=edges)
    m = ob.modifiers.new("skin", 'SKIN')
    m.branch_smoothing = branch_smooth
    m.use_smooth_shade = True
    sv = ob.data.skin_vertices[0].data
    for i, n in enumerate(nodes):
        sv[i].radius = (n[1], n[2])
        sv[i].use_root = (i == root)
    if subdiv:
        s = ob.modifiers.new("sub", 'SUBSURF')
        s.levels = s.render_levels = subdiv
    bake_mods(ob)
    smooth(ob)
    return ob


def ring_loft(name, rings, segs=16, cap_bottom=False, cap_top=False):
    """rings: list of (center Vector, rx, ry, [fn(angle)->radial scale]). Rings are horizontal ellipses.
    angle 0 = +X, pi/2 = +Y (back), -pi/2 = -Y (front)."""
    verts, faces = [], []
    for r in rings:
        c, rx, ry = Vector(r[0]), r[1], r[2]
        fn = r[3] if len(r) > 3 and r[3] else (lambda a: 1.0)
        for i in range(segs):
            a = 2 * math.pi * i / segs
            k = fn(a)
            verts.append(c + Vector((math.cos(a) * rx * k, math.sin(a) * ry * k, 0)))
    n = len(rings)
    for j in range(n - 1):
        for i in range(segs):
            a, b = j * segs + i, j * segs + (i + 1) % segs
            faces.append((a, b, b + segs, a + segs))
    if cap_bottom:
        faces.append(tuple(reversed(range(segs))))
    if cap_top:
        faces.append(tuple(range((n - 1) * segs, n * segs)))
    ob = mesh_obj(name, verts, faces)
    smooth(ob)
    return ob


def tube(name, points, radius=0.01, segs=6, radii=None, closed=False, caps=True):
    """Tube along a polyline/curve through points (via a bevelled poly curve, converted to mesh)."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = radius
    cu.bevel_resolution = max(0, (segs - 4) // 2)
    cu.use_fill_caps = caps
    sp = cu.splines.new('BEZIER')
    sp.bezier_points.add(len(points) - 1)
    for i, p in enumerate(points):
        bp = sp.bezier_points[i]
        bp.co = p
        bp.handle_left_type = bp.handle_right_type = 'AUTO'
        if radii:
            bp.radius = radii[i]
    sp.use_cyclic_u = closed
    sp.resolution_u = 4
    ob = link(bpy.data.objects.new(name, cu))
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    bpy.data.objects.remove(ob)
    bpy.data.curves.remove(cu)
    o2 = link(bpy.data.objects.new(name, me))
    smooth(o2)
    return o2


def primitive(kind, name, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), **kw):
    fn = {'sphere': bpy.ops.mesh.primitive_uv_sphere_add, 'ico': bpy.ops.mesh.primitive_ico_sphere_add,
          'cube': bpy.ops.mesh.primitive_cube_add, 'cyl': bpy.ops.mesh.primitive_cylinder_add,
          'cone': bpy.ops.mesh.primitive_cone_add, 'torus': bpy.ops.mesh.primitive_torus_add,
          'plane': bpy.ops.mesh.primitive_plane_add}[kind]
    fn(location=loc, rotation=rot, **kw)
    ob = bpy.context.active_object
    ob.name = name
    ob.scale = scale
    apply_transform(ob)
    return ob


def solidify(ob, thick, offset=1.0, apply=True):
    m = ob.modifiers.new("solid", 'SOLIDIFY')
    m.thickness = thick
    m.offset = offset
    m.use_even_offset = True
    if apply:
        bake_mods(ob)
    return ob


def bevel(ob, width, segs=1, angle=30):
    m = ob.modifiers.new("bev", 'BEVEL')
    m.width = width
    m.segments = segs
    m.limit_method = 'ANGLE'
    m.angle_limit = math.radians(angle)
    bake_mods(ob)
    return ob


def join(objs, name):
    objs = [o for o in objs if o]
    activate(objs[0])
    for o in objs:
        o.select_set(True)
    bpy.ops.object.join()
    ob = bpy.context.active_object
    ob.name = name
    ob.data.name = name
    return ob


def tri_count(ob):
    return sum(len(p.vertices) - 2 for p in ob.data.polygons)


def deform_verts(ob, fn):
    """fn(Vector co) -> Vector new co, in world space (object assumed at identity)."""
    for v in ob.data.vertices:
        v.co = fn(v.co.copy())
    ob.data.update()


def smoothstep(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


def gauss(d, s):
    return math.exp(-(d * d) / (2 * s * s))


def assign_material(ob, mat):
    ob.data.materials.clear()
    ob.data.materials.append(mat)


# ---------------------------------------------------------------- rendering
def _cam(name, loc, rot, ortho_scale):
    cd = bpy.data.cameras.new(name)
    cd.type = 'ORTHO'
    cd.ortho_scale = ortho_scale
    cd.clip_end = 100
    c = link(bpy.data.objects.new(name, cd))
    c.location = loc
    c.rotation_euler = [math.radians(a) for a in rot]
    return c


VIEWS = {
    'front': ((0, -6, 0), (90, 0, 0)),
    'q34': ((4.2, -4.2, 0), (90, 0, 45)),
    'side': ((6, 0, 0), (90, 0, 90)),
    'back': ((0, 6, 0), (90, 0, 180)),
    'q34b': ((-4.2, 4.2, 0), (90, 0, 225)),
}


def setup_lookdev(engine='EEVEE', bg=(0.35, 0.35, 0.37)):
    sc = SC()
    world = bpy.data.worlds.new("W") if not sc.world else sc.world
    sc.world = world
    world.use_nodes = True
    bgn = world.node_tree.nodes.get("Background")
    bgn.inputs[0].default_value = (*bg, 1)
    bgn.inputs[1].default_value = 0.6
    if engine == 'EEVEE':
        sc.render.engine = 'BLENDER_EEVEE'
        if "KeyLight" not in bpy.data.objects:
            for nm, rot, en, col in (("KeyLight", (50, 10, -35), 4.0, (1, 0.93, 0.85)),
                                     ("RimLight", (110, 0, 160), 3.0, (0.85, 0.9, 1.0)),
                                     ("FillLight", (70, 0, 60), 1.0, (1, 1, 1))):
                ld = bpy.data.lights.new(nm, 'SUN')
                ld.energy = en
                ld.color = col
                lo = link(bpy.data.objects.new(nm, ld))
                lo.rotation_euler = [math.radians(a) for a in rot]
    else:
        sc.render.engine = 'BLENDER_WORKBENCH'
        sh = sc.display.shading
        sh.light = 'STUDIO'
        sh.color_type = 'MATERIAL'
        sh.show_cavity = True
        sh.cavity_type = 'BOTH'
        sh.show_shadows = False
    sc.view_settings.view_transform = 'Standard' if engine != 'EEVEE' else 'AgX'


def render_views(outdir, prefix, views=('front', 'q34', 'side', 'back'), center_z=0.9, ortho=2.0,
                 res=(560, 760), engine='WORKBENCH', center_xy=(0, 0)):
    os.makedirs(outdir, exist_ok=True)
    sc = SC()
    setup_lookdev(engine)
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.film_transparent = False
    paths = []
    for v in views:
        loc, rot = VIEWS[v]
        cam = _cam("cam_" + v, (loc[0] + center_xy[0], loc[1] + center_xy[1], center_z), rot, ortho)
        sc.camera = cam
        p = os.path.join(outdir, f"{prefix}_{v}.png")
        sc.render.filepath = p
        bpy.ops.render.render(write_still=True)
        paths.append(p)
        bpy.data.objects.remove(cam)
    print("RENDERED", *paths)
    return paths


def save(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=path)


# ---------------------------------------------------------------- metaball sculpting
def mball(name, res=0.01, thresh=0.6):
    mb = bpy.data.metaballs.new(name)
    mb.resolution = mb.render_resolution = res
    mb.threshold = thresh
    return link(bpy.data.objects.new(name, mb))


def mb_ball(ob, co, r, neg=False, stiff=2.0, ell=None, rot=None):
    """Add a ball (or ellipsoid with ell=(sx,sy,sz) scale) element."""
    e = ob.data.elements.new()
    e.co = co
    e.radius = r
    e.stiffness = stiff
    e.use_negative = neg
    if ell:
        e.type = 'ELLIPSOID'
        e.size_x, e.size_y, e.size_z = ell
    if rot is not None:
        e.rotation = rot
    return e


def mb_limb(ob, pts, radii, step=0.45, ell=None, stiff=2.0):
    """Chain of balls along a polyline with interpolated radii: a smooth tapered limb."""
    pts = [Vector(p) for p in pts]
    for i in range(len(pts) - 1):
        a, b, ra, rb = pts[i], pts[i + 1], radii[i], radii[i + 1]
        n = max(1, int((b - a).length / (min(ra, rb) * step)))
        for k in range(n):
            t = k / n
            mb_ball(ob, a.lerp(b, t), ra + (rb - ra) * t, stiff=stiff, ell=ell)
    mb_ball(ob, pts[-1], radii[-1], stiff=stiff, ell=ell)


def mball_to_mesh(ob, name=None):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    mo = link(bpy.data.objects.new(name or ob.name + "_mesh", me))
    md = ob.data
    bpy.data.objects.remove(ob)
    bpy.data.metaballs.remove(md)
    return mo


def voxel_remesh(ob, size=0.004, smooth_iters=0):
    m = ob.modifiers.new("remesh", 'REMESH')
    m.mode = 'VOXEL'
    m.voxel_size = size
    m.adaptivity = 0.0
    m.use_smooth_shade = True
    if smooth_iters:
        s = ob.modifiers.new("smooth", 'CORRECTIVE_SMOOTH')
        s.iterations = smooth_iters
        s.smooth_type = 'SIMPLE'
        s.use_only_smooth = True
    bake_mods(ob)
    smooth(ob)
    return ob


def decimate(ob, ratio, vgroup=None, vg_factor=1.0, invert=False, apply=True):
    m = ob.modifiers.new("dec", 'DECIMATE')
    m.decimate_type = 'COLLAPSE'
    m.ratio = ratio
    m.use_collapse_triangulate = True
    if vgroup:
        m.vertex_group = vgroup
        m.vertex_group_factor = vg_factor
        m.invert_vertex_group = invert
    if apply:
        bake_mods(ob)
    return ob


def weight_group(ob, name, fn):
    """Create a vertex group with weight fn(co) in [0,1]."""
    vg = ob.vertex_groups.get(name) or ob.vertex_groups.new(name=name)
    for v in ob.data.vertices:
        w = fn(v.co)
        if w > 1e-4:
            vg.add([v.index], min(1.0, w), 'REPLACE')
    return vg


def outward(v, f):
    """Marching cubes on an SDF (negative inside) can wind faces inward; flip if the signed volume is negative."""
    import numpy as np
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    vol = np.einsum('ij,ij->i', a, np.cross(b, c)).sum() / 6
    return f[:, ::-1].copy() if vol < 0 else f


def load_npz(path, name):
    import numpy as np
    d = np.load(path)
    v, f = d['verts'], d['faces']
    f = outward(v, f)
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(v))
    me.vertices.foreach_set("co", v.astype(np.float32).ravel())
    me.loops.add(f.size)
    me.loops.foreach_set("vertex_index", f.astype(np.int32).ravel())
    me.polygons.add(len(f))
    me.polygons.foreach_set("loop_start", (np.arange(len(f)) * 3).astype(np.int32))
    me.update(calc_edges=True)
    me.validate()
    ob = link(bpy.data.objects.new(name, me))
    smooth(ob)
    return ob
