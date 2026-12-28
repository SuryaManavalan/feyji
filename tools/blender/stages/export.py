"""Stage export: GLB + sidecar json (characters -> public/models/, props -> public/models/props/)."""
import os, json
import numpy as np
import bpy
import kit, anim
from .common import CH, NAME, OUT, ROOT, BODY
from .material import final_material


def style_meta():
    return {'pixel': bool(CH.style.get('pixel')),
            'outline': {k: v for k, v in (CH.style.get('outline') or {}).items() if k != 'pieces'} or None,
            'shading': CH.style.get('shading', 'toon'), 'toon_steps': CH.style.get('toon_steps', 3), **{k: CH.style[k] for k in ('glint', 'glow', 'material', 'rim') if CH.style.get(k)}}


def add_drives(ob, drives):
    """One shape key per drive: vertex offset = direction * weight (the 'drive' attribute, consumed here)."""
    at = ob.data.attributes['drive']
    w = np.zeros(len(ob.data.vertices), np.float32)
    at.data.foreach_get('value', w)
    ob.data.attributes.remove(at)
    ob.shape_key_add(name='Basis')
    co = np.array([v.co for v in ob.data.vertices])
    for name, d in drives.items():
        kb = ob.shape_key_add(name=name, from_mix=False)
        kb.data.foreach_set('co', (co + np.outer(w, d)).astype(np.float32).ravel())
        kb.value = 0.0


def rest_skeleton(armob):
    """The rest pose for the simulation (ragdolls: RagdollSystem): {bone: {p: head [x, y, z] (y up, game frame), parent}}.
    Same as tools/skeleton/extract.mjs reads from a GLB already built."""
    out = {}
    for b in armob.data.bones:
        p = armob.matrix_world @ b.head_local
        out[b.name] = {'p': [round(p.x, 4), round(p.z, 4), round(-p.y, 4)], 'parent': b.parent.name if b.parent else None}
    return out


def stage_prop_export():
    """Props: the low pieces with the final material, joined into one static mesh in socket space."""
    bpy.ops.wm.open_mainfile(filepath=os.path.join(OUT, "low.blend"))
    mat = final_material()
    objs = [bpy.data.objects[nm] for nm in CH.pieces]
    for o in objs:
        o.modifiers.clear()
        kit.assign_material(o, mat)
    if CH.drives:                                  # weights travel through the join as a vertex attribute
        for o, pc in zip(objs, CH.pieces.values()):
            co = np.array([o.matrix_world @ v.co for v in o.data.vertices])
            w = pc.drive(co) if pc.drive else np.zeros(len(co))
            o.data.attributes.new('drive', 'FLOAT', 'POINT').data.foreach_set('value', np.asarray(w, np.float32))
    ob = kit.join(objs, NAME)
    if CH.drives:
        add_drives(ob, CH.drives)
    for o in list(bpy.data.objects):
        if o is not ob:
            bpy.data.objects.remove(o)
    kit.save(os.path.join(OUT, "prop.blend"))
    dest = os.path.join(ROOT, "public", "models", "props")
    os.makedirs(dest, exist_ok=True)
    path = os.path.join(dest, f"{NAME}.glb")
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_animations=False,
                              export_image_format='WEBP', export_yup=True, export_apply=False)
    # length: how far the business end reaches along socket +Y from the grip (runtime contact points)
    length = max((ob.matrix_world @ v.co).y for v in ob.data.vertices)
    meta = {'name': NAME, 'grip': CH.grip, 'socket': CH.socket, 'holster': CH.holster, 'length': round(float(length), 4),
            'style': style_meta(), 'tris': kit.tri_count(ob)}
    if CH.drives:
        meta['drives'] = list(CH.drives)
    meta.update(CH.meta)
    if CH.style.get('optional'):
        meta['optional'] = list(CH.style['optional'])          # names by _piece index - 1: what a spawn's look may leave off
    with open(os.path.join(dest, f"{NAME}.json"), "w") as fh:
        json.dump(meta, fh, indent=2)
    print("EXPORT", path, os.path.getsize(path) // 1024, "KB", meta)


# source reach bone (clip spec) -> our hand bone; unarmed strikes make contact with the fist
REACH_BONE = {'hand_r': 'RightHand', 'hand_l': 'LeftHand', 'Head': 'Head'}


def _three(v):
    """Blender (Z up, character facing -Y) -> three.js character space (Y up, +Z forward, +X the character's left)."""
    return [round(float(v[0]), 4), round(float(v[2]), 4), round(float(-v[1]), 4)]


def contact_points(armob, events):
    """Where each attack connects, at its 'hit' event, in character space (root motion excluded, like the clip):
    armed variants (`clip@grip`): the hand_R socket and the weapon's business-end direction (socket +Y), so the
    runtime adds the held item's contact distance; unarmed clips: the striking fist (the clip's reach bone)."""
    out = {}
    ad = armob.animation_data
    sock = bpy.data.objects.get('socket_hand_R')
    fps = anim.DEFAULTS['fps']
    saved = ad.action
    def hips_at(act, f):
        ad.action = act
        bpy.context.scene.frame_set(int(f), subframe=f - int(f))
        bpy.context.view_layer.update()
        return armob.matrix_world @ armob.pose.bones['Hips'].head
    for t2 in ad.nla_tracks:
        t2.mute = True
    for tr in ad.nla_tracks:
        clip = tr.name
        hit = (events.get(clip) or {}).get('hit')
        base = clip.split('@')[0]
        if hit is None or not base.startswith('attack'):
            continue
        act = tr.strips[0].action
        ad.action = act
        for t2 in ad.nla_tracks:
            t2.mute = True
        f = 1 + hit * (act.frame_range[1] - 1)
        bpy.context.scene.frame_set(int(f), subframe=f - int(f))
        bpy.context.view_layer.update()
        reach = REACH_BONE.get(armob.get(f"reach_{clip}") or anim.CYCLES.get(base, {}).get('reach', ''))
        c = None
        if '@' in clip and sock is not None:
            m = sock.matrix_world
            c = {'pos': m.translation.copy(), 'dir': _three(m.col[1].xyz.normalized()), 'kind': 'weapon'}
        elif reach:
            pb = armob.pose.bones[reach]
            head, tail = armob.matrix_world @ pb.head, armob.matrix_world @ pb.tail
            if reach == 'Head':                    # a bite connects at the mouth, not the crown
                tail = head.lerp(tail, 0.35)
            c = {'pos': tail.copy(), 'dir': _three((tail - head).normalized()), 'kind': 'fist'}
        if c is None:
            continue
        # the spine joints the runtime bends to pitch a strike onto the crosshair (its aim solve rotates through them)
        spine = [armob.matrix_world @ armob.pose.bones[b].head for b in ('Spine', 'Spine1', 'Spine2')]
        # the same strike on moving legs (or an upper-body-only clip): the upper body rides the stance's hips
        # instead of the clip's, so the contact shifts by their offset (rotation is restored at runtime)
        hips_clip = hips_at(act, f)
        idle = ad.nla_tracks.get('idle@' + clip.split('@')[1]) if '@' in clip else None
        idle = idle or ad.nla_tracks.get('idle')
        shift = hips_at(idle.strips[0].action, 1.0) - hips_clip
        upper = c['pos'] + shift
        c['upper'] = _three(upper)
        c['spine'] = [_three(v) for v in spine]
        c['spine_upper'] = [_three(v + shift) for v in spine]
        if armob.get(f"upper_{clip}"):
            c['pos'], c['spine'] = upper, c['spine_upper']
        c['pos'] = _three(c['pos'])
        out[clip] = c
    for t2 in ad.nla_tracks:
        t2.mute = False
    ad.action = saved
    return out


def stage_export():
    bpy.ops.wm.open_mainfile(filepath=os.path.join(OUT, "rigged.blend"))
    # the glTF exporter turns frames into seconds at the scene rate: it must be the rate the clips were keyed at
    # (a 24 fps scene made every clip play 25% slow against the meta durations the simulation uses)
    sc = bpy.context.scene
    sc.render.fps, sc.render.fps_base = anim.DEFAULTS['fps'], 1.0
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
            'upper_only': [k[6:] for k in armob.keys() if k.startswith('upper_')],
            # looping gaits: travel direction (deg, 0 fwd, +left), ground speed and set (walk/run/crouch) per clip
            'locomotion': {tr.name: {'angle': float(armob[f"angle_{tr.name}"]), 'speed': round(float(armob.get(f"speed_{tr.name}", 0)), 3),
                                     'set': anim.CYCLES.get(tr.name.split('@')[0], {}).get('set')}
                           for tr in armob.animation_data.nla_tracks if f"angle_{tr.name}" in armob},
            'events': {k[7:]: json.loads(armob[k]) for k in armob.keys() if k.startswith('events_')}, 'sockets': [s.name for s in CH.sockets],
            'loadout': dict(CH.loadout), 'tris': kit.tri_count(bpy.data.objects[NAME])}
    meta['contacts'] = contact_points(armob, meta['events'])
    meta['skeleton'] = rest_skeleton(armob)
    F = getattr(CH.body, 'face', None)
    if F is not None and (CH.style.get('parts') or {}):
        yup = lambda p: [round(p[0], 5), round(p[2], 5), round(-p[1], 5)]
        fm = F.rig_meta()
        meta['face'] = {'eyes': [yup(e) for e in fm['eyes']], 'hinge': yup(fm['hinge']), 'blink': round(fm['blink'], 4), 'k': round(fm['k'], 4)}
    if CH.style.get('optional'):
        meta['optional'] = list(CH.style['optional'])          # names by _piece index - 1: what a spawn's look may leave off
    with open(os.path.join(dest, f"{NAME}.json"), "w") as fh:
        json.dump(meta, fh, indent=2)
    print("EXPORT", path, os.path.getsize(path) // 1024, "KB", meta)
