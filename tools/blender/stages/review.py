"""Stage review: turnaround (+ animation frame) renders -> out/<name>/review/."""
import os, math
import bpy
import kit
import anim
from .common import CH, NAME, OUT, BODY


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
    for a in [a for a in CH.anims if anim.available(a)]:
        act = bpy.data.actions[a]
        for tr in arm.animation_data.nla_tracks:
            tr.mute = tr.name != a
        n = int(act.frame_range[1]) - 1
        for i in range(8):
            sc.frame_set(1 + round(i * n / 8))
            kit.render_views(R, f"anim_{a}{i}", views=('side',) if a != 'idle' else ('q34',),
                             center_z=h * 0.52, ortho=h * 1.15, res=(300, 520), engine='EEVEE')
