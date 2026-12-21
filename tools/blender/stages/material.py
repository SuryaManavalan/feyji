"""The final in-game material (baked or pixel maps), shared by the character rig and prop export."""
import os
import bpy
from .common import CH, NAME, TEX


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
