"""Stage export: GLB + sidecar json (characters -> public/models/, props -> public/models/props/)."""
import os, json
import bpy
import kit, anim
from .common import CH, NAME, OUT, ROOT, BODY
from .material import final_material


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
