"""Chola naval warrior / common soldier, 10th century.
Stocky, muscular, barefoot; indigo dhoti with gold hems, studded leather cuirass with X straps,
linen shawl, rope sling with conch, curved sword, brass round shield on the back."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit import *

body = Humanoid(height=1.72, shoulder_width=1.0, muscle=1.0,
                face=Face(jaw_width=1.0, jaw_strength=1.0, nose_width=1.0))
P, T, k = body.P, body.T, body.k
H = body.face.H
torso = body.torso_sdf
HEM_Z = T(0, 0, 0.565)[2]

PALETTE = {
    'skin': (0.40, 0.235, 0.15), 'skin_dark': (0.30, 0.16, 0.10), 'lips': (0.30, 0.15, 0.11),
    'ash': (0.86, 0.83, 0.77), 'stubble': (0.23, 0.15, 0.11), 'dust': (0.45, 0.33, 0.24),
    'hair': (0.055, 0.045, 0.04), 'indigo': (0.17, 0.21, 0.36), 'indigo_dk': (0.12, 0.15, 0.27),
    'gold': (0.72, 0.53, 0.24), 'leather': (0.36, 0.20, 0.10), 'leather_dk': (0.25, 0.13, 0.07),
    'brass': (0.80, 0.62, 0.30), 'brass_dk': (0.62, 0.46, 0.21), 'linen': (0.66, 0.60, 0.47),
    'rope': (0.60, 0.50, 0.34), 'bead': (0.38, 0.14, 0.07), 'conch': (0.92, 0.86, 0.76),
    'conch_lip': (0.93, 0.70, 0.58), 'grip': (0.36, 0.10, 0.07), 'sclera': (0.86, 0.83, 0.79),
    'iris': (0.16, 0.08, 0.04), 'pupil': (0.02, 0.02, 0.02),
}
use_palette(PALETTE)


# ------------------------------------------------------------------ paint rules
def paint_skin(v, tags):
    pt = Paint(v, tags).fill('skin', rough=0.55)
    q = pt.v - body.face.c
    lips = pt.ellipsoid(H(0, -0.097, -0.068), (0.023 * k, 1.0, 0.012 * k)) & (q[:, 1] < -0.086 * k)
    pt.where(lips, 'lips', rough=0.4)
    jaw = (q[:, 2] < -0.072 * k) & (q[:, 2] > -0.125 * k) & (q[:, 1] < -0.02 * k) & (abs(q[:, 0]) < 0.06 * k) & ~lips
    pt.blend(jaw * 0.25, 'stubble')
    for s in (1, -1):
        pt.blend(pt.falloff(body.face.eye_centre(s), 0.026 * k) * 0.35, 'skin_dark')
        # vibhuti: three ash bands on each upper arm
        m = pt.limb_stripes(body.L('shoulder', s), body.arm_dir(s), [t * k for t in (0.085, 0.110, 0.135)],
                            0.0055 * k, (s, -0.35, 0))
        pt.where(m, 'ash', rough=0.9, aux=1)
    for zz in (0.032, 0.040):   # forehead ash lines
        pt.where((abs(q[:, 2] - zz * k) < 0.0016) & (abs(q[:, 0]) < 0.03) & (q[:, 1] < -0.07 * k), 'ash', rough=0.9, aux=1)
    pt.blend(((0.12 - pt.z) / 0.12) * 0.3, 'dust')
    return pt.out()


def paint_eyes(v, tags):
    pt = Paint(v, tags).fill('sclera', rough=0.15)
    for s in (1, -1):
        q = pt.v - body.face.eye_centre(s)
        r = (q[:, 0] ** 2 + q[:, 2] ** 2) ** 0.5
        mine = (pt.x * s > 0) & (q[:, 1] < 0)
        pt.where(mine & (r < 0.0058 * k), 'iris', rough=0.1)
        pt.where(mine & (r < 0.0026 * k), 'pupil')
    return pt.out()


def solid(col, rough, metal=0.0, **tagged):
    """Paint rule: one colour, plus tag -> (colour, rough, metal) overrides."""
    def f(v, tags):
        pt = Paint(v, tags).fill(col, rough=rough, metal=metal)
        for t, (c, r, m) in tagged.items():
            pt.where(pt.tag(t), c, rough=r, metal=m)
        return pt.out()
    return f


BRASS = ('brass', 0.32, 1.0)


def paint_dhoti(v, tags):
    pt = Paint(v, tags).fill('indigo', rough=0.8)
    pt.where(pt.zbelow(HEM_Z + 0.026), 'gold', rough=0.55, aux=1)
    pt.where(pt.zband(HEM_Z + 0.026, HEM_Z + 0.031), 'indigo_dk')
    return pt.out()


def paint_panel(cx, width_top, width_bottom, top_z, length, border=0.011):
    def f(v, tags):
        pt = Paint(v, tags).fill('indigo', rough=0.8)
        w = width_top + (width_bottom - width_top) * ((top_z - pt.z) / length).clip(0, 1)
        pt.where((abs(pt.x - cx) > w - border) | (pt.z < top_z - length + 0.022), 'gold', rough=0.55, aux=1)
        return pt.out()
    return f


# ------------------------------------------------------------------ outfit
SWORD_PATH = [T(0.185, -0.100, 1.000), T(0.245, -0.050, 0.860), T(0.278, 0.025, 0.720), T(0.288, 0.105, 0.610),
              T(0.288, 0.150, 0.565)]
HEAD_BOX = body.head_box()
HANDS = [(body.L('wrist', s) + body.hand_dir(s) * 0.08 - 0.12, body.L('wrist', s) + body.hand_dir(s) * 0.08 + 0.12)
         for s in (1, -1)]

pieces = {
    'body': Piece(body.sdf, 5200, 'skin', paint_skin, rig='skin', lo_step=0.004,
                  hi_regions=[(*HEAD_BOX, 0.0013)],
                  density_regions=[(HEAD_BOX[0], HEAD_BOX[1], 2.0)] + [(a, b, 1.3) for a, b in HANDS],
                  keep_regions=[(HEAD_BOX[0], HEAD_BOX[1], 1300)]),
    'eyes': Piece(None, 340, 'eye', paint_eyes, rig='Head', density=1.6, primitive='eyes'),
    'hair': Piece(lambda: U(hair_cap(body), hair_bun(body), k=0.006), 650, 'hair',
                  solid('hair', 0.45, tie=('leather_dk', 0.6, 0.0)), rig='Head', lo_step=0.003),
    'headband': Piece(lambda: headband(body), 380, 'cloth', solid('indigo', 0.8), rig='Head', lo_step=0.0025),
    'moustache': Piece(lambda: moustache(body, 'handlebar'), 150, 'hair', solid('hair', 0.45), rig='Head',
                       lo_step=0.0016, density=1.4),
    'brows': Piece(lambda: brows(body), 60, 'hair', solid('hair', 0.5), rig='Head', lo_step=0.0016, density=1.4),
    'necklace': Piece(lambda: U(bead_ring(torso(), T(0, 0.010, 1.452), 0.088 * k), pendant(torso(), T(0, 0, 1.392)[2])),
                      420, 'bead', solid('bead', 0.5, brass=BRASS), lo_step=0.0018, density=1.2),
    'cuirass': Piece(lambda: cuirass(body), 1100, 'leather_grid', solid('leather', 0.6), density=0.95),
    'straps': Piece(lambda: U(INT(U(strap(torso(), T(0.13, 0, 1.47), T(-0.13, 0, 1.02), 0.026),
                                    strap(torso(), T(-0.13, 0, 1.47), T(0.13, 0, 1.02), 0.026)),
                                  SUB(zband(T(0, 0, 1.01)[2], T(0, 0, 1.47)[2]),
                                      U(*[ellipsoid(side(T(0.215, 0.010, 1.330), s), (0.074 * k, 0.12 * k, 0.13 * k))
                                          for s in (1, -1)]), k=0.004)),
                              side_buckles(torso(), [T(0, 0, z)[2] for z in (1.10, 1.20)]),
                              plate_on(torso(), T(0, 0, 1.27)[2])),
                    380, 'leather', solid('leather_dk', 0.55, brass=BRASS)),
    'shawl': Piece(lambda: U(tapered_drape(torso(), T(0.12, 0, 1.50), T(-0.15, 0, 1.00), [0.020, 0.032, 0.050],
                                           [T(0, 0, z)[2] for z in (1.0, 1.25, 1.5)], zmin=T(0, 0, 0.99)[2]),
                             SUB(U(ellipsoid(T(0.125, 0.005, 1.475), (0.055, 0.075, 0.030), R=rot((0, 1, 0), -25)),
                                   ellipsoid(T(0.10, -0.06, 1.45), (0.045, 0.030, 0.035)), k=0.015),
                                 offset(torso(), 0.012), k=0.005), k=0.012),
                   520, 'linen', solid('linen', 0.85), lo_step=0.0024),
    'rope_sling': Piece(lambda: rope_twist(strap(torso(), T(0.085, 0, 1.49), T(-0.175, 0, 0.98), 0.009, out=0.020,
                                                 thick=0.0085, region=plane((0, 0, -1), -T(0, 0, 0.95)[2]))),
                        160, 'rope', solid('rope', 0.9), lo_step=0.0024),
    'sash': Piece(lambda: wrap_band(torso(), T(0, 0, 0.965)[2], T(0, 0, 1.07)[2]), 340, 'cloth', solid('indigo_dk', 0.8)),
    'belt': Piece(lambda: belt(torso(), T(0, 0, 1.012)[2], T(0, 0, 1.050)[2]), 380, 'leather',
                  solid('leather_dk', 0.55, brass=BRASS), lo_step=0.0025),
    'rope_belt': Piece(lambda: U(rope_loop(baggy_volume(body), T(0, 0, 0.945)[2]),
                                 hanging_cords(T(-0.075, -0.150, 0.925),
                                               [([(0, 0, 0), (0.006, -0.012, -0.08), (0.012, -0.010, -0.16)], [0.006, 0.0055, 0.005]),
                                                ([(0, 0, 0), (-0.008, -0.006, -0.07), (-0.010, -0.004, -0.13)], [0.0055, 0.005, 0.0045])])),
                       320, 'rope', solid('rope', 0.9), rig='Hips', lo_step=0.0022),
    'dhoti': Piece(lambda: baggy_shorts(body, HEM_Z), 1300, 'cloth', paint_dhoti, density=0.85),
    'front_panel': Piece(lambda: hanging_panel(baggy_volume(body), 0.015, T(0, 0, 0.97)[2], 0.34, 0.050, 0.080, -1),
                         260, 'cloth', paint_panel(0.015, 0.050, 0.080, T(0, 0, 0.97)[2], 0.34), rig='Hips', lo_step=0.002),
    'back_tuck': Piece(lambda: hanging_panel(baggy_volume(body), 0.0, T(0, 0, 0.99)[2], 0.26, 0.034, 0.034, +1,
                                             gap=0.008, pleats=0.0, curve=0.0, thick=0.004),
                       80, 'cloth', paint_panel(0.0, 0.034, 0.034, T(0, 0, 0.99)[2], 0.26), rig='Hips', lo_step=0.002),
    'bracers': Piece(lambda: U(*[limb_cuff(body.forearm_sdf(s), body.L('elbow', s), body.L('wrist', s), 0.32, 0.92,
                                           rings=(0.40, 0.84)) for s in (1, -1)]),
                     520, 'leather', solid('leather', 0.55)),
    'anklets': Piece(lambda: U(*[INT(shell(body.shin_sdf(s), 0.002, 0.008),
                                     slab(body.L('ankle', s) + A(0, 0, 0.040 * k), (0, 0, 1), 0.013), k=0.002)
                                 for s in (1, -1)]),
                     180, 'leather', solid('leather_dk', 0.55)),
    'conch': Piece(lambda: conch(T(-0.170, -0.112, 0.965)), 220, 'conch',
                   solid('conch', 0.3, lip=('conch_lip', 0.25, 0.0)), rig='Hips', lo_step=0.002, density=1.2),
    'sword': Piece(lambda: sheathed_sword(SWORD_PATH, [r * k for r in (0.022, 0.024, 0.022, 0.018, 0.011)]),
                   460, 'leather', solid('leather_dk', 0.5, brass=BRASS, grip=('grip', 0.6, 0.0)), rig='Hips',
                   lo_step=0.0022, density=1.2),
    'shield': Piece(lambda: round_shield(T(0.02, 0.168, 1.22), (0.12, 1.0, 0.0), radius=0.238 * k),
                    650, 'brass', solid('brass_dk', 0.4, 1.0, brass_hi=('brass', 0.28, 1.0)), rig='Spine2', density=0.65),
}

CHARACTER = Character(name='chola_warrior', body=body, pieces=pieces, palette=PALETTE)
