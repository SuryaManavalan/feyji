"""Non-SDF pieces built directly in Blender (eyes, ...); register new kinds in PRIMITIVES."""
import math
import bpy, bmesh
from mathutils import Vector
import kit
from .common import BODY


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
    k, r = BODY.face.k, BODY.face.EYE_R * BODY.face.k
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
