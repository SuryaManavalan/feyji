"""Cannibal islander: gaunt, albino, wrong. A starved man's frame with a few bones too many (extra ribs up to the
collar, doubled shoulder horns, spare knobs at elbow and knee, a fourth joint in every finger), arms too long, a
head slightly too large, milk-white eyes without pupils, blotched and scabbed skin. Torn fibre wrap, rope, a rock."""
import os, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit import *

body = Humanoid(
    height=1.74, shoulder_width=1.03, chest=0.89, waist=0.86, pecs=0.30, upper_chest=0.75, belly=0.95, seat=0.62, hip_width=0.96,
    muscle=0.86, limb_girth=0.85, neck_girth=0.84, arm_length=1.17, hand_size=1.14, finger_length=1.12, foot_size=1.02,
    head_size=1.17, phalanges=(0.33, 0.27, 0.22, 0.18), knuckles=0.35,
    details=(hollows(belly=0.45, flank=0.7), ribs(count=13), sternum(), scapulae(height=0.018), spine_beads(count=19), collarbones(horn=0.0185),
             joint_knobs(elbow=1.25, wrist=1.15, knee=1.12, extra=1.2), tendons()),
    face=Face(face_width=0.95, jaw_width=0.84, jaw_strength=0.85, chin_size=0.92, chin_square=0.4, cheekbones=1.25,
              cheek_hollow=0.75, temple_hollow=1.0, brow_ridge=1.05, eye_open=1.14, eye_width=0.93, canthal_tilt=3.0,
              hooded=0.1, nose_width=0.98, nose_bridge=0.7, lip_size=1.0, mouth_width=0.95, nasolabial=1.4,
              brow_furrow=0.9, squint=0.0, mouth_corners=-0.6, age=0.9, ear_size=1.12))
P, T, k = body.P, body.T, body.k
H = body.face.H
torso = body.torso_sdf

PALETTE = {
    'skin': (0.80, 0.64, 0.56), 'skin_dark': (0.52, 0.30, 0.27), 'lips': (0.60, 0.35, 0.33),
    'skin_red': (0.74, 0.40, 0.35), 'skin_gold': (0.84, 0.72, 0.62), 'skin_cool': (0.66, 0.56, 0.54),
    'skin_crease': (0.42, 0.21, 0.19), 'skin_light': (0.93, 0.83, 0.75), 'lash': (0.40, 0.18, 0.17), 'duct': (0.72, 0.32, 0.30),
    'chalk': (0.91, 0.84, 0.78), 'rose': (0.70, 0.38, 0.33), 'bruise': (0.50, 0.38, 0.43), 'brown': (0.50, 0.32, 0.23),
    'scab': (0.11, 0.075, 0.075), 'sore': (0.50, 0.19, 0.15),
    'grime': (0.20, 0.13, 0.10), 'dust': (0.45, 0.36, 0.28),
    'hair': (0.80, 0.73, 0.56), 'hair_dk': (0.55, 0.46, 0.31),
    'sclera': (0.86, 0.84, 0.81), 'sclera_red': (0.76, 0.46, 0.43), 'milk': (0.80, 0.83, 0.83), 'milk_lt': (0.90, 0.92, 0.91),
    'limbus': (0.62, 0.66, 0.67),
    'rag': (0.27, 0.215, 0.135), 'rag_dk': (0.13, 0.10, 0.065), 'rag_lt': (0.42, 0.34, 0.21), 'rope': (0.45, 0.33, 0.17),
    'ash': (0.86, 0.85, 0.80), 'soot': (0.10, 0.085, 0.08), 'ochre': (0.42, 0.12, 0.075),
    'bone': (0.79, 0.71, 0.55), 'bone_dk': (0.42, 0.31, 0.20), 'gut': (0.33, 0.20, 0.14),
}
use_palette(PALETTE)

# sores: (world centre, radius); placed on the skin once, shared by every skin piece
_L = lambda n: body.L(n, 1)
SORES = [(_L('shoulder') + A(0.050, -0.020, -0.035) * k, 0.038 * k, 11),
         (T(0.108, -0.055, 1.060), 0.020 * k, 5),
         (_L('knee') * 0.55 + _L('ankle') * 0.45 + A(0.042, -0.010, 0) * k, 0.026 * k, 8),
         (body.L('elbow', -1) + body.arm_dir(-1) * 0.06 * k + A(-0.030, 0.012, 0) * k, 0.018 * k, 14),
         (T(-0.112, 0.045, 1.045), 0.016 * k, 21)]
FLUSHED = [('elbow', 0.085, 0.75), ('wrist', 0.060, 0.45), ('knuckle', 0.080, 0.75), ('fingertip', 0.070, 0.70),
           ('knee', 0.105, 0.75), ('ankle', 0.070, 0.5), ('ball', 0.085, 0.65), ('toe', 0.05, 0.6), ('shoulder', 0.085, 0.45)]


# ------------------------------------------------------------------ paint rules
def paint_skin(v, tags, faces=None):
    pt = Paint(v, tags, faces).fill('skin', rough=0.58)
    # pigment that never settled: chalk-white patches, rosy clouds, bruised shadows, brown stains low down
    pt.patches('chalk', scale=7.5, cover=0.42, amount=0.75, soft=0.12, seed=3)
    pt.patches('rose', scale=11, cover=0.34, amount=0.45, seed=12)
    pt.patches('bruise', scale=9, cover=0.24, amount=0.45, seed=27)
    pt.patches('brown', scale=26, cover=0.30, amount=0.40, seed=33, mask=np.clip((0.55 - pt.z) / 0.3, 0.12, 1))
    for nm, r, a in FLUSHED:                                     # blood close to the surface at every bare joint
        for s in (1, -1):
            pt.blend(pt.falloff(body.L(nm, s), r * k) ** 0.7 * a, 'rose')
    pt.face(body.face, stubble=0.0, brow='hair_dk', brows=False, zones=0.9, creases=1.1)
    q = (pt.v - body.face.c) / body.face.k
    for s in (1, -1):                                            # raw, sleepless eye sockets and sunken cheeks
        e = np.hypot((q[:, 0] - 0.032 * s) / 0.027, (q[:, 2] + 0.004) / 0.021)
        pt.blend(np.clip(1.25 - e, 0, 1) * (q[:, 1] < -0.055) * 0.60, 'skin_dark')
        c = np.hypot((q[:, 0] - 0.044 * s) / 0.016, (q[:, 2] + 0.052) / 0.026)
        pt.blend(np.clip(1.2 - c, 0, 1) * (q[:, 1] < -0.02) * 0.45, 'bruise')
    neck = (pt.z < T(0, 0, 1.47)[2]).astype(float)               # bones: lit crests, dark hollows between
    pt.blend(pt.cavity(0.022) * 0.85 * neck, 'skin_crease')
    pt.blend(pt.ridge(0.016) * 0.50 * neck, 'skin_light')
    for i, s in enumerate((1, -1)):
        pt.blend(pt.falloff(project(torso(), [side(T(0.078, -0.13, 1.285), s)])[0], 0.011 * k) ** 0.5 * 0.6, 'lips')
    body_paint(pt)
    for c, r, seed in SORES:
        pt.lesion(c, r, seed=seed)
    pt.blend(np.clip((0.10 - pt.z) / 0.10, 0, 1) * 0.45, 'dust')
    return pt.out()


def body_paint(pt):
    """Smeared on by hand, not drawn: soot dragged across the eyes, a second mouth of ash and soot over the real one, finger
    drags of ochre down the chest and arms, forearms black to the elbow. Worn thin wherever the skin moves."""
    q = (pt.v - body.face.c) / body.face.k
    front = np.clip((-0.02 - q[:, 1]) / 0.03, 0, 1)
    worn = np.clip(0.72 + 1.1 * fbm(pt.v * 34, 3, seed=41), 0, 1)
    drag = np.clip(0.80 + 0.9 * fbm(pt.v * A(150, 150, 16), 2, seed=42), 0, 1)          # hair-thin gaps along the stroke
    rag = 0.006 * fbm(pt.v * 60, 2, seed=43)
    band = np.clip((0.0165 - np.abs(q[:, 2] - 0.001 + rag)) / 0.005, 0, 1) * np.clip((0.074 - np.abs(q[:, 0])) / 0.008, 0, 1)
    runs = sum(np.clip(1 - np.abs(q[:, 0] - x + 0.004 * np.sin(q[:, 2] * 90 + x * 99)) / 0.0032, 0, 1) * (q[:, 2] < 0) * (q[:, 2] > -L) for x, L in
               ((0.030, 0.070), (0.041, 0.045), (-0.027, 0.052), (-0.038, 0.084)))
    pt.blend(np.maximum(band, runs * 0.8) * front * worn * 0.86, 'soot')
    z = q[:, 2] + 0.066 - 9.0 * q[:, 0] ** 2                                             # the painted mouth, ear to ear
    wide = np.abs(q[:, 0]) < 0.054
    pt.blend(np.clip((0.0105 - np.abs(z)) / 0.003, 0, 1) * wide * front * worn * 0.9, 'ash')
    gaps = (np.abs(((q[:, 0] / 0.0085) % 1.0) - 0.5) > 0.40) | (np.abs(z) < 0.0012)
    pt.blend(gaps * (np.abs(z) < 0.0095) * wide * front * worn * 0.9, 'soot')
    x, y, zz = pt.x / k, pt.y / k, pt.z / T(0, 0, 1)[2]
    trunk = (np.abs(x) < 0.17) & (y < 0.0) & (zz < 1.44) & (zz > 1.02)
    for s, z0 in ((1, 1.40), (-1, 1.36)):                                                # four fingers dragged down each side
        for i in range(4):
            c = s * (0.052 + 0.0195 * i) - s * 0.035 * (z0 - zz)
            m = np.clip(1 - np.abs(x - c) / 0.0085, 0, 1) ** 0.5 * trunk * (zz < z0 - 0.012 * abs(i - 1.5)) * (zz > z0 - 0.24 - 0.03 * ((i * 7) % 3))
            pt.blend(m * drag * 0.80, 'ochre')
    for s in (1, -1):                                                                    # arms dipped past the wrist
        E, W = body.L('elbow', s), body.L('wrist', s)
        t = ((pt.v - E) @ (W - E)) / ((W - E) @ (W - E))
        near = np.linalg.norm(pt.v - E - np.clip(t, 0, 2.2)[:, None] * (W - E), axis=1) < 0.12 * k
        pt.blend(near * np.clip((t - 0.42 + 0.30 * fbm(pt.v * A(60, 60, 14), 2, seed=44)) / 0.12, 0, 1) * worn * 0.72, 'soot')
        for tb in (0.10, 0.22):
            pt.blend(near * (np.abs(t - tb + rag * 2) < 0.022) * worn * 0.8, 'ash')


def paint_eyes(v, tags):
    """Blind and milky: a clouded disc where the iris should be, no pupil at all."""
    return Paint(v, tags).eyes(body.face, iris='milk', iris_light='milk_lt', limbus='limbus', pupil='milk_lt',
                               iris_r=0.0056, pupil_r=0.0016).out()


def paint_hair(v, tags, faces=None):
    pt = Paint(v, tags, faces).fill('hair', rough=0.55)
    pt.patches('hair_dk', scale=16, cover=0.40, amount=0.5, seed=6)
    pt.blend(pt.cavity(0.006) * 0.7, 'hair_dk')
    return finish(pt, dict(cavity=0.35, edge=0.25, dust_amt=0.0, mottle=0.06))


def paint_bones(v, tags, faces=None):
    pt = Paint(v, tags, faces).fill('bone', rough=0.6)
    pt.patches('bone_dk', scale=40, cover=0.42, amount=0.6, seed=23)
    pt.blend(pt.cavity(0.004) * 0.7, 'bone_dk')
    pt.where(pt.tag('socket'), 'soot', rough=0.9)
    pt.where(pt.tag('cord'), 'gut', rough=0.7)
    return pt.out()


def paint_rag(hem):
    def f(v, tags, faces=None):
        pt = Paint(v, tags, faces).fill('rag', rough=0.92)
        pt.patches('rag_dk', scale=10, cover=0.45, amount=0.7, seed=17)
        pt.patches('rag_lt', scale=15, cover=0.28, amount=0.5, seed=18)
        pt.blend(np.clip((T(0, 0, hem)[2] - pt.z) / 0.20, 0, 1) * 0.55, 'rag_dk')      # soaked, rotten hem
        return finish(pt, dict(cavity=0.6, edge=0.45, dust_amt=0.25))
    return f


# ------------------------------------------------------------------ pieces
BODY_LOWER, HEAD = body.split_at_neck(1.50)
HANDS = [(body.L('wrist', s) + body.hand_dir(s) * 0.09 - 0.14, body.L('wrist', s) + body.hand_dir(s) * 0.09 + 0.14)
         for s in (1, -1)]
TRUNK = (T(-0.19, -0.16, 1.02), T(0.19, 0.16, 1.49))
VOLUME = skirt_volume(body)
WAIST = 1.012


def side_locks(s, seed):
    """Lifted far enough off the face to fall over a mask instead of through it."""
    return lambda: long_hair(body, [
        (s, 82, 0.27, dict(radius=0.0150, part=0.060, start=89, lift=0.013)), (s, 64, 0.31, dict(radius=0.0120, part=0.050, lift=0.014)),
        (s, 46, 0.13, dict(radius=0.0050, part=0.056, start=88, lift=0.016)), (s, 76, 0.23, dict(part=0.036, lift=0.014)),
        (s, 88, 0.33, dict(radius=0.0140, part=0.020, lift=0.013)), (s, 106, 0.25, dict(lift=0.012, radius=0.0190)),
        (s, 122, 0.30, dict(lift=0.012, radius=0.0190)), (s, 134, 0.22, dict(lift=0.008))], seed=seed)


def wrap_ropes():
    base = offset(VOLUME, 0.007 * k)
    z = T(0, 0, 0.972)[2]
    knot = surface_along(base, (-0.050 * k, -0.4, z), (0, 1, 0)) + A(0, -0.010, 0) * k
    cords = [([(0, 0, 0), (-0.008, -0.018, -0.07), (-0.004, -0.024, -0.15), (-0.010, -0.022, -0.205)], [0.0062, 0.0058, 0.0055, 0.0045]),
             ([(0, 0, 0), (0.016, -0.018, -0.08), (0.022, -0.026, -0.17), (0.020, -0.024, -0.255)], [0.0062, 0.0058, 0.0055, 0.0045])]
    return U(rope_loop(base, z, tilt=0.008, r=0.0072, gap=0.006, phase=0.4),
             rope_loop(base, z - 0.014 * k, tilt=0.010, r=0.0072, gap=0.006, phase=1.1),
             hanging_cords(knot, cords, tassel=False, knot_r=(0.016, 0.012, 0.015)))


def bone_necklace():
    """Finger bones and teeth on gut, one string long and one short; the thing in the middle is a very small skull."""
    chest = offset(torso(), 0.0)
    out, rng = [], np.random.default_rng(12)
    for zb, drop, wide, n in ((1.462, 0.150, 0.086, 13), (1.462, 0.082, 0.080, 10)):
        t = np.linspace(-1, 1, 25)
        P = np.array([T(x * wide, -0.20, zb - drop * (1 - np.abs(x) ** 2.2)) for x in t])
        P = project(chest, P, (0, 1, 0), tmax=0.35) - A(0, 0.0045, 0) * k
        back = np.array([T(np.cos(a) * wide, 0.20, zb + 0.016 * np.sin(-a)) for a in np.linspace(0.02, np.pi - 0.02, 13)])
        back = project(chest, back, (0, -1, 0), tmax=0.35) + A(0, 0.0045, 0) * k
        out.append(tag('cord', chain([*P, *back, P[0]], [0.0030 * k] * 39)))
        for j, u in enumerate(np.linspace(-0.72, 0.72, n)):
            c = np.array([np.interp(u, t, P[:, i]) for i in range(3)])
            if n == 13 and j == 6:
                continue
            L = rng.uniform(0.026, 0.046) * k
            q = c + A(rng.normal(0, 0.003), 0, -L)
            q = project(chest, [q + A(0, -0.08, 0)], (0, 1, 0), tmax=0.3)[0] - A(0, 0.0070, 0) * k
            out.append(long_bone(c - A(0, 0.004, 0) * k, q, 0.0036 * k, knob=1.7, bow=0.0) if j % 3 else cone(c - A(0, 0.003, 0) * k, q, 0.0062 * k, 0.0016 * k))
        if n == 13:
            c = P[12]
            out.append(human_skull(c + A(0, -0.016, -0.022) * k, 0.30 * k, R=rot((1, 0, 0), 14)))
    return U(*out)


ROPE_KNOT = T(-0.050, -0.125, 0.965)
pieces = {
    'body': Piece(lambda: BODY_LOWER, 2650, 'skin_pale', paint_skin, rig='skin', lo_step=0.004, hi_step=0.0028,
                  density_regions=[(*TRUNK, 1.35)] + [(a, b, 1.2) for a, b in HANDS]),
    'head': Piece(lambda: HEAD, 1650, 'skin_pale', paint_skin, rig='skin', lo_step=0.0013,
                  anchor=('Head', 0.0, 1.0, H(0, 0, -0.112)[2], H(0, 0, -0.082)[2]), density=2.0,
                  density_regions=[(*body.face.face_box(), 3.0)], keep_regions=[(*body.face.eye_box(), 800)], hi_subdiv=1),
    'eyes': Piece(None, 460, 'eye', paint_eyes, rig='Head', density=2.5, primitive='eyes'),
    'scalp': Piece(lambda: hair_cap(body, thick=0.006, strand_amp=0.0012, back_volume=None, front=0.058, slope=0.42, nape=0.80),
                   230, 'hair_pale', paint_hair, rig='Head', lo_step=0.0028),
    'brows': Piece(lambda: brows(body, thickness=1.0, height=0.8), 80, 'hair_pale', solid('hair_dk', 0.75), rig='Head',
                   lo_step=0.0008),
    'locks_L': Piece(side_locks(1, 4), 430, 'hair_pale', paint_hair, rig='Head', lo_step=0.0020),
    'locks_R': Piece(side_locks(-1, 9), 430, 'hair_pale', paint_hair, rig='Head', lo_step=0.0020),
    'locks_back': Piece(lambda: long_hair(body, [(s, az, ln, dict(radius=0.0220, lift=0.010)) for s in (1, -1) for az, ln in
                                                 ((136, 0.22), (150, 0.27), (164, 0.23), (176, 0.29))], seed=13),
                        430, 'hair_pale', paint_hair, rig='Head', lo_step=0.0022),
    'wrap': Piece(lambda: ragged_cloth(body, WAIST, [(0, 0.70), (55, 0.76), (90, 0.82), (125, 0.74), (180, 0.68)], depth=0.040,
                                       frill=0.016, volume=VOLUME, seed=2),
                  540, 'rag', paint_rag(0.80), anchor=('Hips', 0.35, 1.0, T(0, 0, 0.74)[2], T(0, 0, 0.97)[2]), lo_step=0.0026, hi_step=0.0016),
    'flap_front': Piece(lambda: ragged_cloth(body, WAIST - 0.03, [(0, 0.50), (30, 0.62), (60, 0.70)], half=(0.105, 0.070), out=0.008,
                                             depth=0.075, teeth=6, holes=0.35, volume=VOLUME, seed=5),
                        260, 'rag', paint_rag(0.68), rig='Hips', lo_step=0.0022, hi_step=0.0016),
    'flap_back': Piece(lambda: ragged_cloth(body, WAIST - 0.03, [(120, 0.70), (150, 0.62), (180, 0.50)], centre=180, half=(0.120, 0.085),
                                            out=0.008, depth=0.075, teeth=6, holes=0.5, volume=VOLUME, seed=8),
                       300, 'rag', paint_rag(0.68), rig='Hips', lo_step=0.0022, hi_step=0.0016),
    'necklace': Piece(bone_necklace, 620, 'bead', paint_bones, rig='transfer', lo_step=0.0014, density=1.6),
    'rope': Piece(wrap_ropes, 420, 'rope', solid('rope', 0.9), rig='Hips', lo_step=0.0022),
}

# ------------------------------------------------------------------ rig: sockets, dangles
FWD = np.array([0.0, -1.0, 0.0])
_, GRIP, PALM = body.hand_frame(-1)
sockets = [Socket('hand_R', 'RightHand', tuple(GRIP), tuple(FWD), tuple(PALM)),
           Socket('face', 'Head', tuple(H(0, 0, 0)), (0.0, 0.0, 1.0), tuple(FWD))]            # masks: assets/props/mask_*
THIGHS = [('LeftUpLeg', 0.090 * k), ('RightUpLeg', 0.090 * k)]
_p = lambda *v: tuple(T(*v))
dangles = [
    Dangle('HairL', 'Head', ['locks_L'], pivot=tuple(H(0.085, 0.0, 0.0)), tip=tuple(H(0.095, -0.02, -0.26)),
           blend=(0.0, 0.14 * k), freq=1.5, damping=0.22, limit=28),
    Dangle('HairR', 'Head', ['locks_R'], pivot=tuple(H(-0.085, 0.0, 0.0)), tip=tuple(H(-0.095, -0.02, -0.26)),
           blend=(0.0, 0.14 * k), freq=1.5, damping=0.22, limit=28),
    # back hair starts on the head but lies on the upper back, so its loose end follows the neck
    Dangle('HairBack', 'Neck', ['locks_back'], pivot=tuple(H(0, 0.095, -0.05)), tip=tuple(H(0, 0.125, -0.26)),
           blend=(-0.01 * k, 0.12 * k), freq=1.7, damping=0.30, limit=14),
    Dangle('FlapFront', 'Hips', ['flap_front'], pivot=_p(0, -0.125, 0.955), tip=_p(0, -0.150, 0.52),
           blend=(0.03 * k, 0.24 * k), freq=1.5, damping=0.28, limit=45, colliders=THIGHS),
    Dangle('FlapBack', 'Hips', ['flap_back'], pivot=_p(0, 0.125, 0.955), tip=_p(0, 0.150, 0.52),
           blend=(0.03 * k, 0.24 * k), freq=1.5, damping=0.28, limit=45, colliders=THIGHS),
    Dangle('Cords', 'Hips', ['rope'], pivot=tuple(ROPE_KNOT), tip=tuple(ROPE_KNOT + A(0, -0.02, -0.24) * k),
           blend=(0.01 * k, 0.09 * k), radius=0.06 * k, freq=1.7, damping=0.18, limit=45, colliders=[THIGHS[1]]),
]

# ------------------------------------------------------------------ motion: the clips, bent into a hunch
X_, Y_, Z_ = 0, 1, 2


def hunch(a, *more):
    """Extra channels over a clip: rounded back, neck craned forward, face kept level."""
    ch = lambda bone, deg: (bone, 'rot', X_, [(0, deg * a)], None, False)
    return {'extra': [ch('Spine', 9), ch('Spine1', 9), ch('Spine2', 8), ch('Neck', 12), ch('Head', -30), *more]}


ANIMS = ('idle', 'walk', 'run', 'attack', 'attack2', 'jump_up', 'jump_land',
         'walk_b', 'walk_l', 'walk_r', 'run_b', 'run_l', 'run_r',
         'crouch_idle', 'crouch', 'crouch_b', 'crouch_l', 'crouch_r', 'crouch_enter', 'crouch_exit',
         'slide_start', 'slide', 'slide_end', 'mantle_1m', 'mantle_2m', 'vault', 'climb_ledge', 'wall_drop', 'climb_idle', 'fall',
         'turn_l', 'turn_r', 'hit_chest', 'hit_knockback')
UPRIGHT = {'walk': 0.75, 'walk_b': 0.75, 'walk_l': 0.75, 'walk_r': 0.75, 'run': 0.6, 'run_b': 0.7, 'run_l': 0.7, 'run_r': 0.7,
           'attack': 0.6, 'attack2': 0.6, 'jump_up': 0.6, 'jump_land': 0.6, 'fall': 0.6, 'turn_l': 1.0, 'turn_r': 1.0, 'hit_chest': 0.8,
           'hit_knockback': 0.6, 'idle': 0.45}
motion = {a: hunch(w) for a, w in UPRIGHT.items()}
# the shambling clip set replaces the soldierly one wherever it has a clip (it is hunched already)
for a, c in {'idle': 'zombie_idle', 'walk': 'zombie_walk', 'walk_l': 'zombie_walk_l', 'walk_r': 'zombie_walk_r', 'run': 'zombie_run',
             'run_l': 'zombie_run_l', 'run_r': 'zombie_run_r', 'attack': 'zombie_scratch', 'attack2': 'zombie_bite'}.items():
    motion[a] = {'cycle': c}
# the slow clips fold almost entirely at the top of the spine: spread the bend down the back, and lift the chin so the
# blank stare shows under the hair
for a, w, chin in (('idle', 1.0, -12), ('walk', 0.7, -10), ('walk_l', 0.7, -10), ('walk_r', 0.7, -10),
                   ('run', 0.0, -6), ('run_l', 0.0, -6), ('run_r', 0.0, -6)):
    motion[a]['extra'] = [(b, 'rot', X_, [(0, d)], None, False) for b, d in
                          (('Spine', 14 * w), ('Spine1', -10 * w), ('Spine2', -20 * w), ('Head', chin))]


def fist(a):
    """The same clip with the right hand closed on what it holds (the shambling clips keep open hands)."""
    m = motion.get(a, {})
    return {**m, 'damp': {'RightHandFingers': 1.0, 'RightHandThumb': 1.0},
            'extra': [*m.get('extra', []), ('RightHandFingers', 'rot', Y_, [(0, -52)], None, False),
                      ('RightHandThumb', 'rot', Y_, [(0, -22)], None, False)]}


def _track():
    return {'track': 'RightHand', 'rest': (tuple(FWD), tuple(PALM))}


# a held rock swings on the slash clips: a forehand bash, then a backhand one
CARRY = ('idle', 'walk', 'run', 'jump_up', 'jump_land', 'crouch_idle', 'crouch')
grips = {'one_hand': {
    'ik': {'attack': [_track()], 'attack2': [_track()]},
    'motion': {**{a: fist(a) for a in CARRY}, 'attack': {**hunch(0.5), 'cycle': 'attack_slash'}, 'attack2': {**hunch(0.5), 'cycle': 'attack_backslash'}}}}

from charkit.people import FACE_STYLE, FACE_INK, INK
STYLE = {
    **FACE_STYLE, 'tone': {**FACE_STYLE['tone'], 'strength': 0.15, 'warm': 0.02},
    'pixel': dict(res=512, colors=64, contrast=1.08, saturation=1.0),
    'outline': dict(width=0.0065, color=(0.20, 0.11, 0.10), space='srgb',
                    pieces={**FACE_INK, 'locks_L': 0.6, 'locks_R': 0.6, 'locks_back': 0.6}),
}

CHARACTER = Character(name='cannibal_islander', body=body, pieces=pieces, palette=PALETTE, dangles=dangles, motion=motion,
                      sockets=sockets, grips=grips, anims=ANIMS, loadout={'hand_R': 'rock'}, style=STYLE)
