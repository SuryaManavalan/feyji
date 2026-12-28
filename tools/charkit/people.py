"""Everyday people: the parts every townsman, sailor or villager shares, so a spec only says what makes this one
different. A person = Humanoid parameters + a skin tone + hair + clothes.

    PALETTE = {**palette(skin=SKIN['deep'], hair=HAIR['black']), 'cloth': ...}
    pieces = {**figure(body, skin_paint(body, PALETTE, sun=0.4, ash=('arms',))), 'veshti': cloth_piece(...), ...}
    CHARACTER = person('name', body, pieces, PALETTE, ik={'idle': pose.hands_behind(body)})"""
import numpy as np
from .sdf import *
from .humanoid import A, nrm, side
from .garments import brows
from .paint import Paint, finish
from .spec import Piece, Character, Socket

# South Indian skin, from life: sRGB bases, dark to light. Each has its own undertone (red, neutral, golden, olive).
SKIN = {
    'deep': (0.268, 0.162, 0.116), 'dark': (0.300, 0.175, 0.118), 'umber': (0.355, 0.205, 0.130),
    'brown': (0.430, 0.255, 0.160), 'copper': (0.490, 0.312, 0.210), 'wheat': (0.600, 0.420, 0.295),
}
HAIR = {'black': (0.055, 0.045, 0.040), 'sunburnt': (0.105, 0.070, 0.045), 'greying': (0.23, 0.215, 0.20), 'grey': (0.44, 0.42, 0.40),
        'white': (0.74, 0.72, 0.68)}


def skin_tones(base):
    """All the colours the face and body paint need, derived from one skin colour. Dark skin keeps its highlights
    warm and low, and palms, soles and lips move less than the rest."""
    b = np.array(base)
    lum = b @ (0.3, 0.6, 0.1)
    m = lambda *f: tuple(np.clip(b * f, 0, 1))
    lift = 1.42 + 0.25 * (0.30 - lum)
    return {'skin': tuple(b), 'skin_dark': m(0.67, 0.62, 0.64), 'skin_crease': m(0.50, 0.40, 0.42), 'skin_light': m(lift, lift * 1.06, lift * 1.08),
            'skin_red': m(1.20, 0.95, 1.02), 'skin_gold': m(1.08, 1.17, 1.14), 'skin_cool': m(0.68, 0.80, 1.02),
            'skin_sun': m(0.74, 0.70, 0.68), 'palm': tuple(b * 0.45 + np.array((0.62, 0.42, 0.33)) * 0.55),
            'lips': tuple(b * 0.62 + np.array((0.30, 0.12, 0.11)) * 0.38), 'stubble': m(0.55, 0.60, 0.70)}


def palette(skin, hair, **extra):
    return {**skin_tones(skin), 'hair': hair, 'ash': (0.86, 0.83, 0.77), 'dust': (0.45, 0.33, 0.24), 'grime': (0.10, 0.07, 0.05),
            'sclera': (0.80, 0.74, 0.67), 'sclera_red': (0.78, 0.55, 0.48), 'iris': (0.15, 0.075, 0.04), 'iris_light': (0.36, 0.20, 0.08),
            'pupil': (0.02, 0.02, 0.02), 'lash': (0.03, 0.025, 0.02), 'duct': (0.52, 0.27, 0.24), 'gold': (0.83, 0.62, 0.27), 'gold_dk': (0.55, 0.38, 0.15),
            'rope': (0.55, 0.45, 0.30), **extra}


# ------------------------------------------------------------------ the face's look (docs/wiki/concepts/faces.md)
# No ink on the face: an inverted hull closes the eyes and mouth and outlines beards like stickers. No painted value
# steps on skin either: the runtime gives skin its own soft ramp (render/look.js), which they would fight.
# 'parts' tags vertices by piece for the runtime: 1 head, 2/3 left/right eye (split by side), 4 body skin.
INK = (0.16, 0.11, 0.085)                                # sRGB: a dark warm brown
FACE_INK = {'eyes': 0.0, 'brows': 0.0, 'head': 0.0}
FACE_STYLE = {'tone': dict(steps=3, strength=0.16, warm=0.03, skip=('head', 'body')),
              'parts': {'head': 1, 'eyes': 2, 'body': 4}, 'jaw': ('head', 'beard', 'beard_chin', 'goatee')}      # what the jaw carries


# ------------------------------------------------------------------ skin
def skin_paint(body, stubble=0.35, sun=0.0, shade=0.40, light=0.22, ash=(), blotch=0.0, chest_hair=0.0, seed=0, marks=()):
    """Skin of a whole body. sun: how much darker the shoulders, back, forearms and face are than what cloth covers.
    shade / light: painted anatomy in the creases and on the crests (more on a lean, cut body). ash: vibhuti bands
    on 'forehead', 'arms', 'chest'. blotch: age spots. chest_hair 0..1. marks: paint rules m(pt, body) (charkit.tribes)."""
    T, k, face = body.T, body.k, body.face

    def f(v, tags, faces=None):
        pt = Paint(v, tags, faces).fill('skin', rough=0.6)
        q = (pt.v - face.c) / face.k
        neck = T(0, 0, 1.47)[2]
        if sun:
            up = np.clip((pt.z - T(0, 0, 1.28)[2]) / (0.16 * k), 0, 1)
            fore = np.zeros(len(pt.v))
            for s in (1, -1):
                sh, wr = body.L('shoulder', s), body.L('wrist', s)
                t = (pt.v - sh) @ body.arm_dir(s) / np.linalg.norm(wr - sh)
                fore = np.maximum(fore, np.clip((t - 0.15) / 0.5, 0, 1) * (pt.x * s > 0.16 * k))
            pt.blend(np.maximum(up * 0.8, fore) * sun, 'skin_sun')
        if chest_hair:
            w = np.clip(1 - np.hypot(pt.x / (0.085 * k), (pt.z - T(0, 0, 1.30)[2]) / (0.075 * k)), 0, 1) + \
                0.8 * np.clip(1 - np.abs(pt.x) / (0.016 * k), 0, 1) * (pt.z < T(0, 0, 1.28)[2]) * (pt.z > T(0, 0, 1.0)[2])
            pt.blend((pt.y < 0) * np.clip(w * 1.4, 0, 1) * (pt.noise(700.0) > 0.35) * 0.55 * chest_hair, 'hair')
        # nipples: a man's chest is a doll's without them
        for s in (1, -1):
            c = T(0.088 * body.chest * s, 0, 1.292)
            pt.blend((pt.y < 0) * np.clip(1.6 - np.hypot(pt.x - c[0], pt.z - c[2]) / (0.0105 * k), 0, 1) * 0.65, 'skin_crease')
        for s in (1, -1):                                                              # palms and soles are lighter
            wr, _, out = body.hand_frame(s)
            r = (pt.v - wr) @ body.hand_dir(s)
            n = (pt.v - (wr + r[:, None] * body.hand_dir(s))) @ out
            pt.blend((r > 0.015 * k) * (np.linalg.norm(pt.v - wr, axis=1) < 0.24 * k) * np.clip(n / (0.010 * k), 0, 1) * 0.75, 'palm')
        pt.blend(np.clip((0.012 * k - pt.z) / (0.008 * k), 0, 1) * 0.7, 'palm')
        if blotch:
            pt.patches('skin_dark', scale=34.0, cover=0.22, amount=0.45 * blotch, seed=seed)
        pt.face(face, stubble=stubble)
        for s in (1, -1):
            if 'arms' in ash:
                m = pt.limb_stripes(body.L('shoulder', s), body.arm_dir(s), [t * k for t in (0.085, 0.110, 0.135)], 0.0055 * k, (s, -0.35, 0))
                pt.where(m, 'ash', rough=0.9, aux=1)
        if 'chest' in ash:
            for i, z in enumerate((1.335, 1.355, 1.375)):
                m = (np.abs(pt.z - T(0, 0, z)[2] - 0.10 * pt.x ** 2) < 0.0055 * k) & (np.abs(pt.x) < (0.085 - 0.006 * i) * k) & (pt.y < 0)
                pt.where(m, 'ash', rough=0.9, aux=1)
        if 'forehead' in ash:
            for i, zz in enumerate((0.031, 0.038, 0.045)):
                bow = zz - 0.0035 * (q[:, 0] / 0.03) ** 2
                width = 0.0019 * (0.8 + 0.3 * np.sin(q[:, 0] * 610 + i * 2.1 + seed))
                pt.where((abs(q[:, 2] - bow) < width) & (abs(q[:, 0]) < 0.031 - 0.002 * i) & (q[:, 1] < -0.07), 'ash', rough=0.9, aux=1)
        for m in marks:
            m(pt, body)
        below = (pt.z < neck)[:, None]
        cav, rid = pt.cavity(0.010)[:, None], pt.ridge(0.030)[:, None]
        pt.col = np.where(below, pt.col * (1 - shade * cav) + np.array(_c('skin_crease')) * (shade * cav), pt.col)
        pt.col = np.where(below, pt.col * (1 - light * rid) + np.array(_c('skin_light')) * (light * rid), pt.col)
        pt.blend(((0.12 - pt.z) / 0.12) * 0.25, 'dust')
        return pt.out()
    return f


def _c(name):
    from .paint import PALETTE
    return PALETTE[name]


def cloth_paint(body, col, border=None, hem=None, width=0.030, lines=1, stains=0.0, dirt=None, fold=None, seed=0):
    """Wrapped cloth: base colour, a woven border along the hem (reference height; and along a turned-up `fold` edge),
    a thin line above it, and work stains (`dirt`: a palette colour) that gather low and at the front."""
    T, k = body.T, body.k

    def f(v, tags, faces=None):
        pt = Paint(v, tags, faces).fill(col, rough=0.85)
        if stains:
            low = np.clip((T(0, 0, 0.95)[2] - pt.z) / (0.7 * k), 0, 1)
            pt.patches(dirt or 'dust', scale=9.0, cover=0.45, amount=0.75 * stains, seed=seed, mask=0.35 + 0.65 * low)
            pt.patches(dirt or 'dust', scale=26.0, cover=0.25, amount=0.6 * stains, seed=seed + 1, mask=(pt.y < 0) * 1.0)
        for z, on in ((hem, ~pt.tag('fold')), (fold, pt.tag('fold'))):
            if z is None or not border:
                continue
            z0 = T(0, 0, z)[2]
            pt.where(on & (pt.z < z0 + width * k), border, rough=0.7)
            for i in range(lines):
                a = z0 + (width + 0.010 + 0.012 * i) * k
                pt.where(on & (pt.z > a) & (pt.z < a + 0.005 * k), border, rough=0.7)
        return finish(pt, dict(cavity=0.75))
    return f


# ------------------------------------------------------------------ the figure
def figure(body, paint, body_tris=2700, head_tris=2400, eye_tris=460, brow=1.0, seam=1.50):
    """Body, head, eyes and brows: the same split every character uses (the head is its own, finer piece)."""
    lower, head = body.split_at_neck(seam, shrink=0.0032)      # deeper than decimation moves a wide neck, or the stub's dark edge shows
    hands = [(body.L('wrist', s) + body.hand_dir(s) * 0.08 - 0.12, body.L('wrist', s) + body.hand_dir(s) * 0.08 + 0.12) for s in (1, -1)]
    return {
        'body': Piece(lambda: lower, body_tris, 'skin', paint, rig='skin', lo_step=0.004, density_regions=[(a, b, 1.2) for a, b in hands]),
        'head': Piece(lambda: head, head_tris, 'skin', paint, rig='skin', lo_step=0.0014, density=2.0,
                      density_regions=[(*body.face.face_box(), 3.0)], keep_regions=[(*body.face.eye_box(), 520)], hi_subdiv=1),
        'eyes': Piece(None, eye_tris, 'eye', lambda v, tags, faces=None: Paint(v, tags).eyes(body.face).out(), rig='Head', density=2.5, primitive='eyes'),
        'brows': Piece(lambda: brows(body, brow, brow), 60, 'hair', lambda v, tags, faces=None: finish(Paint(v, tags, faces).fill('hair', rough=0.75)),
                       rig='Head', lo_step=0.0008, density=1.4),
    }


def hand_socket(body, s=-1):
    """The swappable-prop socket of a hand (s = -1 right), as the player's: props built in socket space fit it."""
    _, grip, palm = body.hand_frame(s)
    return Socket('hand_R' if s < 0 else 'hand_L', 'RightHand' if s < 0 else 'LeftHand', tuple(grip), (0.0, -1.0, 0.0), tuple(palm))


# ------------------------------------------------------------------ standing about: arm poses for the idle (2-bone holds)
def reach_to(body, s, at, pole):
    """One arm: wrist at `at` (reference coordinates for the left side, mirrored for s = -1), elbow toward `pole`."""
    n = 'Left' if s > 0 else 'Right'
    return (n + 'Arm', n + 'ForeArm', tuple(side(body.T(*at), s)), tuple(side(pole, s)))


ARMS = {                                   # name -> (wrist, elbow direction), for the left arm
    'hip': ((0.205, 0.020, 1.055), (1.0, 0.55, 0.0)),
    'behind': ((0.045, 0.190, 0.985), (1.0, 0.25, -0.2)),
    'belly': ((0.105, -0.235, 1.105), (0.9, 0.35, -0.5)),
    'chest': ((0.030, -0.205, 1.265), (0.8, -0.1, -0.7)),
    'offer': ((0.215, -0.300, 1.120), (0.6, 0.7, -0.6)),
    'rail': ((0.420, -0.170, 1.200), (0.5, 0.6, -0.8)),
}


def stand(body, left=None, right=None):
    """Idle holds from names in ARMS (or (wrist, pole) pairs); None = the arm hangs."""
    out = []
    for s, a in ((1, left), (-1, right)):
        if a is not None:
            at, pole = ARMS[a] if isinstance(a, str) else a
            out.append(reach_to(body, s, at, pole))
    return out


def lean(**deg):
    """Constant posture over a cycle, degrees about X (+ = forward): lean(Spine=6, Neck=10, Head=-12)."""
    return [(b, 'rot', 0, [(0, d)], None, False) for b, d in deg.items()]


def grip_hand(s=-1, close=52):
    """A hand closed on something it holds, for `motion[...]['extra']` (with its fingers damped)."""
    n = 'Right' if s < 0 else 'Left'
    return [(n + 'HandFingers', 'rot', 1, [(0, close * s)], None, False), (n + 'HandThumb', 'rot', 1, [(0, 0.42 * close * s)], None, False)]


CIVILIAN = ('idle', 'talk', 'walk', 'turn_l', 'turn_r', 'hit_chest')          # all that someone who only stands about needs
GAITS = ('walk_b', 'walk_l', 'walk_r', 'run', 'run_b', 'run_l', 'run_r')      # carrying is walked backwards and sideways
# someone who comes along moves with the player's whole moveset (steer.js runs, hops, climbs; they fall, crouch in cover, get shoved): every clip the
# game can ask of them, or it falls back to another one. tests/crew.mjs checks this list against what the systems ask for
COMPANION = CIVILIAN + GAITS + ('crouch_idle', 'crouch', 'crouch_b', 'crouch_l', 'crouch_r', 'crouch_enter', 'crouch_exit', 'jump_up', 'jump_land', 'fall',
                                'slide_start', 'slide', 'slide_end', 'mantle_1m', 'mantle_2m', 'vault', 'climb_ledge', 'wall_drop', 'hit_knockback')


def person(name, body, pieces, colours, posture=(), idle=(), talk=(), motion=None, anims=CIVILIAN, dangles=(), sockets=None, outline=None, **kw):
    """The Character: stands (procedural idle under the arm holds `idle`), talks with its hands, walks and turns.
    posture: lean() channels worn in every cycle. talk: holds for the arm that keeps still while the other gestures."""
    M = {a: {'extra': list(posture) if a in CIVILIAN + GAITS else []} for a in anims}          # acting clips come with a posture of their own
    M['idle']['cycle'] = 'idle_proc'
    for a, o in (motion or {}).items():
        M[a] = {**M.get(a, {}), **o, 'extra': [*(() if 'cycle' in o else posture), *o.get('extra', [])]}      # a clip chosen for them brings its own posture
    style = {**FACE_STYLE, 'pixel': dict(res=512, colors=64, contrast=1.08, saturation=1.0),
             'outline': dict(width=0.0065, color=INK, space='srgb',
                             pieces={**FACE_INK, **{p: 0.0 for p in pieces if p in ('moustache', 'beard', 'earrings')}, **(outline or {})})}
    return Character(name=name, body=body, pieces=pieces, palette=colours, anims=anims, motion=M, ik={'idle': list(idle), 'talk': list(talk)},
                     dangles=list(dangles), sockets=sockets or [hand_socket(body)], style=style, **kw)
