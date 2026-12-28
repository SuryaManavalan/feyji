"""Stage bake: paint + bake hi -> lo (AO, normal, colour, rough/metal), composite -> out/<name>/tex/*.png."""
import os
import bpy
import numpy as np
import kit, shade, matlib
from .common import CH, NAME, SDF, TEX, OUT, npz, subdivide, mesh_from
from .primitives import make_primitive


# ================================================================== bake
def set_paint(ob, pc, v, tags, faces=None, nm=None):
    """Run the piece's paint rule; rules that accept `faces` get the mesh topology (for curvature masks)."""
    import inspect
    wants_faces = 'faces' in inspect.signature(pc.paint).parameters
    col, rough, metal, aux = (pc.paint(v.astype(np.float64), tags, faces=faces) if wants_faces
                              else pc.paint(v.astype(np.float64), tags))
    col = np.asarray(col)
    tone = dict(CH.style.get('tone') or {})
    if tone and faces is not None and len(v) > 0 and nm not in tone.pop('skip', ()):     # skin: soft ramp at runtime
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
    set_paint(out[0], pc, v, tags, f, nm)
    for i in range(len(pc.hi_regions)):
        hv, hf, htags = npz(os.path.join(SDF, f"{nm}.hi{i}.npz"))
        if pc.hi_subdiv:
            hv, hf, htags = subdivide(hv, hf, htags, pc.hi_subdiv)
        o = mesh_from(f"hi_{nm}_{i}", hv, hf)
        set_paint(o, pc, hv, htags, hf, nm)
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
