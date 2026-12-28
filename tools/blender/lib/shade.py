"""Procedural bake materials + Cycles bake helpers.
Each bake material exposes colour / roughness / metallic / bump; set_mode() relinks the output for
EMIT-based colour and roughness-metal passes, or a full BSDF for the normal pass."""
import bpy, math
import numpy as np


def srgb_to_lin(c):
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c)


class NB:
    """Small node-building helper."""

    def __init__(self, mat):
        self.nt = mat.node_tree
        self.n = self.nt.nodes
        self.l = self.nt.links
        self.x = -1600

    def node(self, kind, **inputs):
        nd = self.n.new(kind)
        nd.location = (self.x, 0)
        self.x += 160
        for k, v in inputs.items():
            self.set(nd.inputs[k], v)
        return nd

    def set(self, sock, v):
        if isinstance(v, bpy.types.NodeSocket):
            self.l.new(v, sock)
        else:
            sock.default_value = v

    def math(self, op, a, b=0.0, clamp=False):
        nd = self.n.new('ShaderNodeMath')
        nd.operation = op
        nd.use_clamp = clamp
        nd.location = (self.x, -300)
        self.x += 120
        self.set(nd.inputs[0], a)
        self.set(nd.inputs[1], b)
        return nd.outputs[0]

    def mix(self, a, b, fac, blend='MIX'):
        nd = self.n.new('ShaderNodeMix')
        nd.data_type = 'RGBA'
        nd.blend_type = blend
        nd.location = (self.x, -500)
        self.x += 140
        self.set(nd.inputs['Factor'], fac)
        self.set(nd.inputs['A'], a)
        self.set(nd.inputs['B'], b)
        return nd.outputs['Result']

    def mixf(self, a, b, fac):
        nd = self.n.new('ShaderNodeMix')
        nd.data_type = 'FLOAT'
        nd.location = (self.x, -650)
        self.x += 140
        self.set(nd.inputs['Factor'], fac)
        self.set(nd.inputs['A'], a)
        self.set(nd.inputs['B'], b)
        return nd.outputs['Result']

    def attr(self, name, kind='Color'):
        nd = self.n.new('ShaderNodeAttribute')
        nd.attribute_name = name
        nd.location = (self.x, 200)
        return nd.outputs[kind]

    def sep(self, vec):
        nd = self.n.new('ShaderNodeSeparateXYZ')
        self.set(nd.inputs[0], vec)
        return nd.outputs

    def noise(self, vec, scale, detail=4.0, rough=0.55, dim='3D'):
        nd = self.n.new('ShaderNodeTexNoise')
        nd.noise_dimensions = dim
        self.set(nd.inputs['Vector'], vec)
        nd.inputs['Scale'].default_value = scale
        nd.inputs['Detail'].default_value = detail
        nd.inputs['Roughness'].default_value = rough
        return nd.outputs['Fac']

    def voronoi(self, vec, scale, feature='F1'):
        nd = self.n.new('ShaderNodeTexVoronoi')
        nd.feature = feature
        self.set(nd.inputs['Vector'], vec)
        nd.inputs['Scale'].default_value = scale
        return nd.outputs['Distance']

    def wave(self, vec, scale, kind='BANDS', direction='X', distortion=0.0, profile='SIN'):
        nd = self.n.new('ShaderNodeTexWave')
        nd.wave_type = kind
        if kind == 'BANDS':
            nd.bands_direction = direction
        else:
            nd.rings_direction = direction
        nd.wave_profile = profile
        self.set(nd.inputs['Vector'], vec)
        nd.inputs['Scale'].default_value = scale
        nd.inputs['Distortion'].default_value = distortion
        return nd.outputs['Fac']

    def mapping(self, vec, scale=(1, 1, 1), loc=(0, 0, 0)):
        nd = self.n.new('ShaderNodeMapping')
        self.set(nd.inputs['Vector'], vec)
        nd.inputs['Scale'].default_value = scale
        nd.inputs['Location'].default_value = loc
        return nd.outputs[0]

    def combine(self, x, y, z):
        nd = self.n.new('ShaderNodeCombineXYZ')
        self.set(nd.inputs[0], x)
        self.set(nd.inputs[1], y)
        self.set(nd.inputs[2], z)
        return nd.outputs[0]


def bake_material(name, build):
    """build(nb, pos) -> dict(color=sock, rough=sock|float, metal=sock|float, height=sock|None, bump=float)."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for nd in list(nt.nodes):
        nt.nodes.remove(nd)
    nb = NB(m)
    tc = nb.node('ShaderNodeTexCoord')
    pos = tc.outputs['Object']
    ch = build(nb, pos)
    bsdf = nb.node('ShaderNodeBsdfPrincipled')
    nb.set(bsdf.inputs['Base Color'], ch['color'])
    nb.set(bsdf.inputs['Roughness'], ch.get('rough', 0.6))
    nb.set(bsdf.inputs['Metallic'], ch.get('metal', 0.0))
    if ch.get('height') is not None:
        bp = nb.node('ShaderNodeBump', Strength=ch.get('bump', 0.5), Distance=ch.get('bump_dist', 0.002))
        nb.set(bp.inputs['Height'], ch['height'])
        nb.set(bsdf.inputs['Normal'], bp.outputs['Normal'])
    e_col = nb.node('ShaderNodeEmission', Strength=1.0)
    nb.set(e_col.inputs['Color'], ch['color'])
    rm = nb.combine(0.0, ch.get('rough', 0.6), ch.get('metal', 0.0))
    e_rm = nb.node('ShaderNodeEmission', Strength=1.0)
    nb.set(e_rm.inputs['Color'], rm)
    out = nb.node('ShaderNodeOutputMaterial')
    m["_bsdf"], m["_ecol"], m["_erm"], m["_out"] = bsdf.name, e_col.name, e_rm.name, out.name
    nt.links.new(bsdf.outputs[0], out.inputs['Surface'])
    return m


def set_mode(mats, mode):
    for m in mats:
        nt = m.node_tree
        out = nt.nodes[m["_out"]]
        src = {'bsdf': m["_bsdf"], 'color': m["_ecol"], 'rm': m["_erm"]}[mode]
        nt.links.new(nt.nodes[src].outputs[0], out.inputs['Surface'])


def setup_cycles(samples=1):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for t in ('OPTIX', 'CUDA'):
        try:
            prefs.compute_device_type = t
            prefs.get_devices()
            for d in prefs.devices:
                d.use = d.type != 'CPU'
            sc.cycles.device = 'GPU'
            break
        except Exception:
            continue
    sc.cycles.samples = samples
    sc.cycles.use_denoising = False
    sc.cycles.use_auto_tile = False                      # else a bake over 2048 keeps its tiles in the temp folder, and whoever empties that meanwhile leaves half an atlas black
    sc.render.bake.margin = 8


def new_image(name, res, non_color=False, fill=(0, 0, 0, 1)):
    img = bpy.data.images.new(name, res, res, alpha=False, float_buffer=False)
    img.colorspace_settings.name = 'Non-Color' if non_color else 'sRGB'
    img.generated_color = fill
    return img


def target_material(name, img):
    """Material for a low-poly bake target whose active node is the image."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = img
    nt.nodes.active = tex
    m["_tex"] = tex.name
    return m


def set_target_image(mats, img):
    for m in mats:
        tex = m.node_tree.nodes[m["_tex"]]
        tex.image = img
        m.node_tree.nodes.active = tex


def bake(kind, lo, his=(), extrusion=0.012, ray=0.03, samples=1, margin=8):
    from kit import activate
    sc = bpy.context.scene
    sc.cycles.samples = samples
    activate(lo)
    for h in his:
        h.select_set(True)
    bpy.context.view_layer.objects.active = lo
    kw = dict(type=kind, margin=margin, use_clear=False, target='IMAGE_TEXTURES')
    if his:
        kw.update(use_selected_to_active=True, cage_extrusion=extrusion, max_ray_distance=ray)
    if kind == 'NORMAL':
        kw.update(normal_space='TANGENT')
    bpy.ops.object.bake(**kw)


def image_np(img):
    a = np.empty(img.size[0] * img.size[1] * 4, dtype=np.float32)
    img.pixels.foreach_get(a)
    return a.reshape(img.size[1], img.size[0], 4)


def np_image(img, arr):
    img.pixels.foreach_set(arr.astype(np.float32).ravel())
    img.update()
