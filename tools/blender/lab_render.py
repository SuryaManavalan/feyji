"""Render a lab part with its paint rule shown directly as vertex colour (no bake), plus a clay view.
usage: tools/blender/run.sh tools/blender/lab_render.py <character> <target> [--bare] [--views front,q34,side]
Target 'all' shows every piece from the last mesh run together (use tools/lab.sh <name> all --no-mesh).
For target 'face' the body paint rule is used, the eyes primitive is added and, unless --bare,
every piece rigged to the Head bone (hair, headband, brows, ...) is loaded from the last full mesh run."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path[:0] = [os.path.join(HERE, "lib"), os.path.join(ROOT, "tools"), HERE]
import bpy, math
import numpy as np
import kit
from mathutils import Vector

argv = kit.args()
NAME, TARGET = argv[0], argv[1]
BARE = "--bare" in argv
VIEWSEL = argv[argv.index("--views") + 1].split(",") if "--views" in argv else ["front", "q34", "side"]
sys.argv = [sys.argv[0], "--", NAME, "none"]
import build_character as bc     # reuses spec loading, paint and primitives (stage 'none' runs nothing)

CH, BODY = bc.CH, bc.BODY
LAB = os.path.join(bc.OUT, "lab")


def paint_mat():
    m = bpy.data.materials.new("lab_paint")
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = "pc"
    nt.links.new(a.outputs['Color'], bsdf.inputs['Base Color'])
    r = nt.nodes.new('ShaderNodeAttribute'); r.attribute_name = "prm"
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(r.outputs['Vector'], sep.inputs[0])
    nt.links.new(sep.outputs[0], bsdf.inputs['Roughness'])
    nt.links.new(sep.outputs[1], bsdf.inputs['Metallic'])
    bsdf.inputs['Specular IOR Level'].default_value = 0.4
    return m


def add(path, piece_name):
    v, f, tags = bc.npz(path)
    if CH.pieces[piece_name].hi_subdiv:
        v, f, tags = bc.subdivide(v, f, tags, CH.pieces[piece_name].hi_subdiv)
    o = bc.mesh_from(os.path.basename(path), v, f)
    bc.set_paint(o, CH.pieces[piece_name], v, tags, f)
    return o


kit.reset()
objs = []
if TARGET == 'face':
    objs.append(add(os.path.join(LAB, "face.npz"), 'head' if 'head' in CH.pieces else 'body'))
    for nm, pc in CH.pieces.items():
        if pc.primitive == 'eyes':
            o = bc.make_primitive('eyes', hi=True)
            bc.set_paint(o, pc, np.array([vv.co[:] for vv in o.data.vertices]), None)
            objs.append(o)
    if not BARE:
        for nm in [n for n, pc in CH.pieces.items() if pc.rig == 'Head' and not pc.primitive]:
            p = os.path.join(LAB, f"{nm}.npz")
            p = p if os.path.exists(p) else os.path.join(bc.SDF, f"{nm}.npz")
            if nm in CH.pieces and os.path.exists(p):
                objs.append(add(p, nm))
    cz, ortho = BODY.P['head'][2] - 0.02 * BODY.k, 0.30 * BODY.k
elif TARGET == 'all':
    # the whole painted sculpt from the last full mesh run (coarse bake sources, rest pose)
    for nm, pc in CH.pieces.items():
        if pc.primitive:
            o = bc.make_primitive(pc.primitive, hi=True)
            bc.set_paint(o, pc, np.array([vv.co[:] for vv in o.data.vertices]), None)
            objs.append(o)
        else:
            objs.append(add(os.path.join(bc.SDF, f"{nm}.npz"), nm))
    cz, ortho = BODY.height * 0.52, BODY.height * 1.12
else:
    o = add(os.path.join(LAB, f"{TARGET}.npz"), TARGET)
    objs.append(o)
    co = np.array([vv.co[:] for vv in o.data.vertices])
    cz, ortho = float(co[:, 2].mean()), float(np.ptp(co, axis=0).max() * 1.2)

m = paint_mat()
for o in objs:
    kit.assign_material(o, m)
sc = bpy.context.scene
sc.eevee.taa_render_samples = 32
paths = kit.render_views(LAB, f"{TARGET}_paint", views=VIEWSEL, center_z=cz, ortho=ortho, res=(640, 640), engine='EEVEE')
clay = bpy.data.materials.new("clay")
clay.diffuse_color = (0.75, 0.72, 0.68, 1)
for o in objs:
    o.data.materials.clear()
    o.data.materials.append(clay)
paths += kit.render_views(LAB, f"{TARGET}_clay", views=VIEWSEL, center_z=cz, ortho=ortho, res=(640, 640))
print("LAB paths", " ".join(paths))
