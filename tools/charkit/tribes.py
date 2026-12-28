"""The island peoples: what every islander shares (rig, sockets, clips, look), plus the marks, headgear and armour the
tribes tell themselves apart by. A tribe's spec then only says its build, its skin, and what it wears:

    body = Humanoid(...)
    PALETTE = palette(SKIN['umber'], HAIR['black'], ochre=(...), ...)
    pieces = {**figure(body, skin_paint(body, marks=[wash('ochre', 0.7), face_band('soot', 'eyes')])),
              'topknot': Piece(lambda: topknot(body), ...), ...}
    CHARACTER = fighter('islander_ochre', body, pieces, PALETTE, gait='warrior')

Every islander model has the same clip names, sockets (hand_R, face) and one-handed grip as cannibal_islander, so
archetypes can swap models per island (content/characters.js `looks`) and combat timing stays as it is."""
import numpy as np
from .sdf import *
from .humanoid import A, nrm, side, align_z
from .garments import tag, hair_bun, _sdf_folds, shell_garment
from .paint import Paint, finish
from .spec import Character, Socket
from .people import FACE_STYLE, FACE_INK, INK, hand_socket

X_, Y_, Z_ = 0, 1, 2
ANIMS = ('idle', 'walk', 'run', 'attack', 'attack2', 'jump_up', 'jump_land',
         'walk_b', 'walk_l', 'walk_r', 'run_b', 'run_l', 'run_r',
         'crouch_idle', 'crouch', 'crouch_b', 'crouch_l', 'crouch_r', 'crouch_enter', 'crouch_exit',
         'slide_start', 'slide', 'slide_end', 'mantle_1m', 'mantle_2m', 'vault', 'climb_ledge', 'wall_drop', 'climb_idle', 'fall',
         'turn_l', 'turn_r', 'hit_chest', 'hit_knockback')
CARRY = ('idle', 'walk', 'run', 'jump_up', 'jump_land', 'crouch_idle', 'crouch')
SHAMBLE = {'idle': 'zombie_idle', 'walk': 'zombie_walk', 'walk_l': 'zombie_walk_l', 'walk_r': 'zombie_walk_r', 'run': 'zombie_run',
           'run_l': 'zombie_run_l', 'run_r': 'zombie_run_r', 'attack': 'zombie_scratch', 'attack2': 'zombie_bite'}
UPRIGHT = {'walk': 0.75, 'walk_b': 0.75, 'walk_l': 0.75, 'walk_r': 0.75, 'run': 0.6, 'run_b': 0.7, 'run_l': 0.7, 'run_r': 0.7,
           'attack': 0.6, 'attack2': 0.6, 'jump_up': 0.6, 'jump_land': 0.6, 'fall': 0.6, 'turn_l': 1.0, 'turn_r': 1.0, 'hit_chest': 0.8,
           'hit_knockback': 0.6, 'idle': 0.45}


def _ch(bone, deg, axis=X_):
    return (bone, 'rot', axis, [(0, deg)], None, False)


def stoop(a, neck=12, head=-30):
    """Rounded back, neck craned forward, face kept level, scaled by a (0 = upright)."""
    return [_ch('Spine', 9 * a), _ch('Spine1', 9 * a), _ch('Spine2', 8 * a), _ch('Neck', neck * a), _ch('Head', head * a)]


def islander_motion(gait='warrior', hunch=0.0, prowl=0.0):
    """Clips and posture. gait 'shamble': the starved clip set (zombie_*) with the bend spread down the back;
    'warrior': the soldier's clips, hunch bends them forward (0..1), prowl lowers the hips into a crouching run (0..1)."""
    motion = {a: {'extra': stoop(w * hunch)} for a, w in UPRIGHT.items()} if hunch else {}
    if gait == 'shamble':
        for a, c in SHAMBLE.items():
            motion[a] = {'cycle': c}
        for a, w, chin in (('idle', 1.0, -12), ('walk', 0.7, -10), ('walk_l', 0.7, -10), ('walk_r', 0.7, -10),
                           ('run', 0.0, -6), ('run_l', 0.0, -6), ('run_r', 0.0, -6)):
            motion[a]['extra'] = [_ch('Spine', 14 * w), _ch('Spine1', -10 * w), _ch('Spine2', -20 * w), _ch('Head', chin)]
    if prowl:
        for a in ('run', 'run_l', 'run_r'):
            m = motion.setdefault(a, {})
            m['extra'] = [*m.get('extra', []), _ch('Spine', 10 * prowl), _ch('Head', -12 * prowl),
                          _ch('LeftUpLeg', -10 * prowl), _ch('RightUpLeg', -10 * prowl), _ch('LeftLeg', 14 * prowl), _ch('RightLeg', 14 * prowl)]
    return motion


def _fist(motion, a):
    m = motion.get(a, {})
    return {**m, 'damp': {'RightHandFingers': 1.0, 'RightHandThumb': 1.0},
            'extra': [*m.get('extra', []), _ch('RightHandFingers', -52, Y_), _ch('RightHandThumb', -22, Y_)]}


def fighter(name, body, pieces, palette, gait='warrior', hunch=0.0, prowl=0.0, outline=None, dangles=(), tone=None, ink=INK,
            loadout=None, pixel=None, rim=None):
    """An islander who fights: every clip the archetypes play, a right-hand socket and a face socket (masks), the one-handed
    grip (rock, club, pipe: forehand and backhand bash), and the face look of people.py. rim: (r, g, b, strength), sRGB: a light
    on the silhouette, so dark people stay readable on dark ground (render/look.js)."""
    _, grip, palm = body.hand_frame(-1)
    fwd = (0.0, -1.0, 0.0)
    sockets = [Socket('hand_R', 'RightHand', tuple(grip), fwd, tuple(palm)),
               Socket('face', 'Head', tuple(body.face.H(0, 0, 0)), (0.0, 0.0, 1.0), fwd)]
    motion = islander_motion(gait, hunch, prowl)
    track = {'track': 'RightHand', 'rest': (fwd, tuple(palm))}
    swing = {'extra': stoop(0.5 * max(hunch, 0.3 if gait == 'shamble' else 0.0))}
    grips = {'one_hand': {'ik': {'attack': [track], 'attack2': [track]},
                          'motion': {**{a: _fist(motion, a) for a in CARRY},
                                     'attack': {**swing, 'cycle': 'attack_slash'}, 'attack2': {**swing, 'cycle': 'attack_backslash'}}}}
    style = {**FACE_STYLE, 'tone': {**FACE_STYLE['tone'], **(tone or {})},
             'pixel': {**dict(res=512, colors=64, contrast=1.08, saturation=1.0), **(pixel or {})},
             'outline': dict(width=0.0065, color=ink, space='srgb', pieces={**FACE_INK, **(outline or {})}),
             **({'rim': list(rim)} if rim else {})}
    return Character(name=name, body=body, pieces=pieces, palette=palette, dangles=list(dangles), motion=motion, sockets=sockets,
                     grips=grips, anims=ANIMS, loadout=loadout if loadout is not None else {'hand_R': 'rock'}, style=style)


# ================================================================== skin marks (skin_paint(..., marks=[...]))
# Each mark is m(pt, body): painted onto the skin after its colours, before the painted creases and crests.

def _worn(pt, seed, k=34, base=0.72, amp=1.1):
    return np.clip(base + amp * fbm(pt.v * k, 3, seed=seed), 0, 1)


def wash(col, amount=0.75, below=None, above=None, face=0.0, scale=9.0, seed=1):
    """A coat rubbed over the whole skin (earth, ash, soot): patchy, thinner on the face (face 0..1)."""
    def m(pt, body):
        z = pt.z / body.T(0, 0, 1)[2]
        w = np.clip(0.55 + 0.9 * fbm(pt.v * scale, 3, seed=seed), 0, 1) * amount
        if below is not None:
            w *= np.clip((below - z) / 0.06, 0, 1)
        if above is not None:
            w *= np.clip((z - above) / 0.06, 0, 1)
        head = np.linalg.norm(pt.v - body.face.c, axis=1) < 0.13 * body.face.k
        pt.blend(np.where(head, w * face, w), col)
    return m


def limb_bands(col, ts=((0.30, 0.012), (0.36, 0.006)), limbs=('arm', 'forearm', 'shin'), amount=0.9, seed=3):
    """Rings around arms and legs at fractions of the limb (t, half width in metres at reference height)."""
    seg = {'arm': ('shoulder', 'elbow'), 'forearm': ('elbow', 'wrist'), 'thigh': ('hip', 'knee'), 'shin': ('knee', 'ankle')}
    def m(pt, body):
        worn = _worn(pt, seed)
        for s in (1, -1):
            for lb in limbs:
                a, b = body.L(seg[lb][0], s), body.L(seg[lb][1], s)
                d = b - a
                t = ((pt.v - a) @ d) / (d @ d)
                near = np.linalg.norm(pt.v - a - np.clip(t, 0, 1)[:, None] * d, axis=1) < 0.09 * body.k
                for tc, hw in ts:
                    pt.blend(near * np.clip(1 - np.abs(t - tc) * np.linalg.norm(d) / (hw * body.k), 0, 1) * worn * amount, col)
    return m


def face_band(col, kind='eyes', amount=0.9, seed=5):
    """Face paint: 'eyes' a band across the eyes, temple to temple; 'jaw' the mouth and chin; 'tears' lines down from
    the eyes; 'brow' the forehead above the brows; 'half' the left half of the face."""
    def m(pt, body):
        q = (pt.v - body.face.c) / body.face.k
        front = np.clip((-0.02 - q[:, 1]) / 0.03, 0, 1)
        worn = _worn(pt, seed, 40, 0.8)
        rag = 0.005 * fbm(pt.v * 60, 2, seed=seed + 1)
        x, z = q[:, 0], q[:, 2]
        if kind == 'eyes':
            w = np.clip((0.017 - np.abs(z - 0.001 + rag)) / 0.004, 0, 1) * np.clip((0.080 - np.abs(x)) / 0.01, 0, 1)
        elif kind == 'jaw':
            w = np.clip((-0.050 - z + rag) / 0.006, 0, 1) * np.clip((0.062 - np.abs(x)) / 0.01, 0, 1)
        elif kind == 'brow':
            w = np.clip((z - 0.026 + rag) / 0.005, 0, 1) * np.clip((0.070 - z) / 0.01, 0, 1) * np.clip((0.07 - np.abs(x)) / 0.01, 0, 1)
        elif kind == 'half':
            w = np.clip((x - 0.002 + rag) / 0.004, 0, 1) * (z < 0.07)
        else:                                                                       # tears
            w = sum(np.clip(1 - np.abs(x - c + 0.003 * np.sin(z * 120)) / 0.0035, 0, 1) for c in (0.030, -0.030, 0.040, -0.040)) \
                * (z < -0.010) * (z > -0.085)
        pt.blend(np.clip(w, 0, 1) * front * worn * amount, col)
    return m


def trunk_lines(col, n=3, spread=0.020, top=1.40, length=0.26, chevron=0.0, amount=0.85, seed=7):
    """Finger-drawn lines down the chest and belly, n each side; chevron bends them into a V (metres per metre down)."""
    def m(pt, body):
        k = body.k
        x, y, zz = pt.x / k, pt.y / k, pt.z / body.T(0, 0, 1)[2]
        trunk = (np.abs(x) < 0.18) & (y < 0.0) & (zz < 1.46) & (zz > 0.98)
        drag = np.clip(0.8 + 0.9 * fbm(pt.v * A(150, 150, 16), 2, seed=seed), 0, 1)
        for s in (1, -1):
            for i in range(n):
                c = s * (0.040 + spread * i) - s * chevron * (top - zz)
                w = np.clip(1 - np.abs(x - c) / 0.008, 0, 1) ** 0.5 * trunk * (zz < top - 0.01 * i) * (zz > top - length)
                pt.blend(w * drag * amount, col)
    return m


def dots(col, where='shoulders', size=0.009, amount=0.9, seed=9):
    """Rows of dots pressed on with a fingertip: over the 'shoulders' and down the arms, or across the 'chest'."""
    def m(pt, body):
        k = body.k
        rng = np.random.default_rng(seed)
        pts = []
        if where == 'shoulders':
            for s in (1, -1):
                a, b = body.L('shoulder', s) + A(0, 0, 0.03) * k, body.L('elbow', s)
                pts += [a + (b - a) * t + A(0, -0.04, 0) * k for t in np.linspace(0, 0.9, 6)]
        else:
            pts += [body.T(x, -0.15, z) for z in (1.30, 1.26) for x in np.linspace(-0.12, 0.12, 7)]
        for c in pts:
            c = c + rng.normal(0, 0.003, 3) * k
            pt.blend(np.clip(1.4 - np.linalg.norm(pt.v - c, axis=1) / (size * k), 0, 1) * amount, col)
    return m


def scars(col='skin_light', n=7, length=0.07, amount=0.75, seed=11):
    """Old cuts healed pale and raised: short strokes over chest, shoulders and arms."""
    def m(pt, body):
        rng = np.random.default_rng(seed)
        k = body.k
        for _ in range(n):
            s = rng.choice((1, -1))
            c = [body.T(rng.uniform(-0.14, 0.14), -0.14, rng.uniform(1.10, 1.40)),
                 body.L('shoulder', s) * 0.6 + body.L('elbow', s) * 0.4 + A(0, -0.03, 0) * k][rng.integers(2)]
            d = nrm(A(rng.normal(), 0, rng.normal()))
            t = np.clip((pt.v - c) @ d, -length * k / 2, length * k / 2)
            dist = np.linalg.norm(pt.v - c - t[:, None] * d, axis=1)
            pt.blend(np.clip(1 - dist / (0.0028 * k), 0, 1) * (1 - (2 * t / (length * k)) ** 2) * amount, col)
    return m


# ================================================================== headgear
def tall_box(body, up=0.40):
    """Meshing box for headgear that rises above the body's own box (Piece(box=tall_box(body)))"""
    lo, hi = body.bbox()
    return lo, A(*hi) + A(0, 0, up * body.k)


def topknot(body, pos=(0.0, 0.010, 0.128), size=(0.030, 0.030, 0.040), tie=True):
    """Hair drawn up into a tall knot on the crown, bound at its foot."""
    return hair_bun(body, pos=pos, size=size, tie=tie, tie_pos=(pos[0], pos[1], pos[2] - size[2] * 0.55), tie_tilt=0)


def feather(a, b, width=0.012, thick=0.0040, curl=0.0):
    """A long flight feather from quill a to tip b: a thin blade with a spine."""
    a, b = A(*a), A(*b)
    L = np.linalg.norm(b - a)
    R = align_z(b - a)
    blade = ellipsoid((a + b) / 2, A(width, thick, L / 2), R)
    if curl:
        blade = warp(blade, lambda p: p + R[:, 0] * (curl * ((p - a) @ R[:, 2] / L) ** 2)[:, None])
    return U(blade, tag('quill', capsule(a, a + (b - a) * 0.85, thick * 0.9)), k=0.001)


def plume(body, at=(0.0, 0.020, 0.150), fan=((-35, 0.16), (-15, 0.20), (0, 0.22), (15, 0.19), (35, 0.15)), lean=-15, width=0.012):
    """Feathers fanning up from a point on the head (head coordinates): (angle from upright sideways, length)."""
    H, k = body.face.H, body.k
    c = H(*at)
    fs = []
    for ang, ln in fan:
        a, l = np.radians(ang), np.radians(lean)
        d = A(np.sin(a), np.sin(l) * np.cos(a), np.cos(a) * np.cos(l))
        fs.append(feather(c, c + d * ln * k, width * k, 0.0040 * k))
    return U(*fs, k=0.002)


def crest(body, height=0.17, depth=0.20, thick=0.009, cap=0.006, ribs=7):
    """A helmet: a fitted cap and a tall fan-shaped blade from brow to nape (the guard's), ribbed."""
    head, H, k = body.face.sdf(), body.face.H, body.k
    capshell = INT(shell(head, 0.002 * k, cap * k), plane((0, 0, -1), -H(0, 0, 0.022)[2]), k=0.004)
    c = H(0, 0.02, 0.06)
    fan = INT(ellipsoid(c, A(thick, depth / 2, height) * k), plane((0, 0, -1), -H(0, 0, 0.07)[2]), k=0.004)
    rib = lambda p: 0.0012 * k * np.sin(np.arctan2(p[:, 1] - c[1], p[:, 2] - c[2]) * ribs * 2)
    return U(capshell, tag('blade', displace(fan, rib)), k=0.006)


def crown(body, tiers=4, base_r=0.090, top=0.20, tilt=0.0):
    """A tall tiered crown, ring on ring narrowing to a point, each ring bossed with jewels (the king's)."""
    H, k = body.face.H, body.k
    head = body.face.sdf()
    band = INT(shell(head, 0.004 * k, 0.010 * k), slab(H(0, 0, 0.050), (0, 0.18, 0.98), 0.020 * k), k=0.003)
    parts = [band]
    z0 = 0.075
    for i in range(tiers):
        t = i / tiers
        z = z0 + (top - z0) * t
        r = base_r * (1 - 0.78 * t) * k
        h = (top - z0) / tiers * k
        parts.append(cone(H(0, 0.01, z), H(0, 0.01, z + (top - z0) / tiers * 1.05), r, r * 0.80))
        parts.append(torus(H(0, 0.01, z + 0.004), r * 0.98, 0.0042 * k))
        for j in range(6 - i):
            a = 2 * np.pi * (j + 0.5 * i) / (6 - i)
            parts.append(tag('jewel', sphere(H(np.sin(a) * r / k, 0.01 - np.cos(a) * r / k, z + 0.012), 0.0050 * k)))
    parts.append(tag('jewel', ellipsoid(H(0, 0.01, top + 0.014), A(0.009, 0.009, 0.016) * k)))
    return U(*parts, k=0.003)


# ================================================================== armour and wear
def shoulder_guard(body, s, size=(0.075, 0.075, 0.050), out=0.008, thick=0.010, tiers=2):
    """A layered plate over one shoulder (lames), sitting on the deltoid."""
    k = body.k
    sh = body.L('shoulder', s) + A(0.01 * s, 0, 0.02) * k
    parts = []
    for i in range(tiers):
        c = sh + A(0.012 * s * i, 0, -0.030 * i) * k
        e = ellipsoid(c, A(*size) * k * (1 - 0.08 * i))
        parts.append(INT(shell(e, 0, thick * k), plane((0, 0, -1), -(c[2] - size[2] * 0.25 * k)), k=0.003))
    return U(*parts, k=0.002)


def scale_plates(body, rows=((1.30, 7), (1.25, 8), (1.20, 8), (1.15, 7)), size=(0.020, 0.024), out=0.010, front=True, seed=4):
    """Overlapping plates (shell, bone, coral) in rows on the chest, each a flattened lens sitting on the skin."""
    torso, k, T = body.torso_sdf(), body.k, body.T
    rng = np.random.default_rng(seed)
    ps = []
    for z, n in rows:
        for x in np.linspace(-0.12, 0.12, n):
            x += rng.normal(0, 0.004)
            y = -1 if front else 1
            p = project(torso, [T(x, y * 0.25, z)], (0, -y, 0), tmax=0.4)[0]
            nn = nrm(p - T(x * 0.4, 0, z + 0.02))
            R = align_z(nn)
            ps.append(ellipsoid(p + nn * out * k, A(size[0], size[1], 0.0035) * k * rng.uniform(0.9, 1.1), R))
    return U(*ps, k=0.001)


def mantle(body, bottom=1.22, out=0.016, thick=0.007, back_drop=0.10, seed=5):
    """A short cape over shoulders and upper back, longer behind (net, skin, matting)."""
    torso, T, k = body.torso_sdf(), body.T, body.k
    fold = _sdf_folds(40.0 / k, 0.0035 * k, across=(0, 0, 1), stretch=5.0, seed=seed)
    cut = lambda p: (T(0, 0, bottom)[2] - (back_drop * k) * np.clip(p[:, 1] / (0.15 * k), 0, 1)) - p[:, 2]
    neck = cylinder(T(0, 0.015, 1.56), 0.068 * k * body.neck_girth, 0.10 * k)
    return shell_garment(torso, out * k, thick * k, region=cut, cuts=[neck], folds=fold, hem=(0.006 * k, 0.003 * k))


# ================================================================== paints for gear
def weave(col, gap, cell=0.012, amount=0.8, seed=2):
    """Paint rule: a plaited pattern (bark, rattan, net) of `col` threads over `gap`."""
    def f(v, tags, faces=None):
        pt = Paint(v, tags, faces).fill(col, rough=0.85)
        u = (pt.x + pt.z) / cell
        w = (pt.x - pt.z + pt.y * 0.5) / cell
        cross = (np.abs((u % 1.0) - 0.5) < 0.12) | (np.abs((w % 1.0) - 0.5) < 0.12)
        pt.blend(cross * amount, gap)
        pt.patches(gap, scale=14, cover=0.25, amount=0.35, seed=seed)
        return finish(pt, dict(cavity=0.5, edge=0.35, dust_amt=0.2))
    return f


def lacquer(col, trim, jewel=None, wear=0.35, seed=3):
    """Paint rule: lacquered plate with gilt edges and studs ('brass' / 'blade' tags take the trim), rubbed thin on the crests."""
    def f(v, tags, faces=None):
        pt = Paint(v, tags, faces).fill(col, rough=0.35)
        pt.blend(pt.ridge(0.010) * wear, trim)
        for t in ('brass', 'blade', 'quill'):
            pt.where(pt.tag(t), trim, rough=0.3, metal=1.0)
        if jewel:
            pt.where(pt.tag('jewel'), jewel, rough=0.2)
        pt.blend(pt.cavity(0.006) * 0.6, 'grime')
        return finish(pt, dict(cavity=0.5, edge=0.30, dust_amt=0.15))
    return f


# ================================================================== the islanders' own (pale skin, paint over it)
def handprints(col, where=(('chest', 1), ('chest', -1), ('back', 1), ('thigh', -1), ('face', 1)), amount=0.9, seed=13):
    """Hands pressed on in wet paint: a palm and four fingers, slightly smeared. where: (place, side)."""
    def m(pt, body):
        k, T = body.k, body.T
        rng = np.random.default_rng(seed)
        spots = {'chest': lambda s: (T(0.075 * s, -0.17, 1.30), (0, -1, 0)), 'back': lambda s: (T(0.07 * s, 0.17, 1.28), (0, 1, 0)),
                 'thigh': lambda s: (body.L('hip', s) * 0.5 + body.L('knee', s) * 0.5 + A(0, -0.07, 0) * k, (0, -1, 0)),
                 'belly': lambda s: (T(0.04 * s, -0.16, 1.08), (0, -1, 0)), 'face': lambda s: (body.face.H(0.03 * s, -0.10, -0.03), (0, -1, 0))}
        for place, s in where:
            c, n = spots[place](s)
            c = project(body.torso_sdf() if place in ('chest', 'back', 'belly') else (lambda p: np.linalg.norm(p - c, axis=1) - 0.001),
                        [c - A(*n) * 0.2], A(*n) * -1, tmax=0.4)[0] if place in ('chest', 'back', 'belly') else c
            ang = rng.uniform(-0.6, 0.6)
            up = A(np.sin(ang), 0, np.cos(ang)); side_ = A(np.cos(ang), 0, -np.sin(ang))
            sc = (0.75 if place == 'face' else 1.0) * k
            d = pt.v - c
            u, w = d @ side_, d @ up
            near = np.abs(d @ A(*n)) < 0.06 * k
            palm = np.hypot(u / (0.040 * sc), (w + 0.01 * sc) / (0.045 * sc)) < 1
            fingers = np.zeros(len(pt.v), bool)
            for i, x in enumerate((-0.027, -0.009, 0.009, 0.027)):
                L = (0.050, 0.060, 0.058, 0.046)[i] * sc
                fingers |= (np.abs(u - x * sc) < 0.0075 * sc) & (w > 0.02 * sc) & (w < 0.02 * sc + L)
            thumb = np.hypot((u + 0.050 * sc * s) / (0.010 * sc), (w + 0.005 * sc) / (0.025 * sc)) < 1
            smear = np.clip(0.75 + 0.8 * fbm(pt.v * 120, 2, seed=seed + 1), 0, 1)
            pt.blend((palm | fingers | thumb) * near * smear * amount, col)
    return m


def spirals(col, at=(('chest', 0.0), ('shoulder', 1), ('shoulder', -1), ('forehead', 0.0)), turns=2.5, size=0.050, width=0.0045, amount=0.9, seed=17):
    """Chalk spirals drawn with a finger: on the chest, the shoulders, the forehead."""
    def m(pt, body):
        k, T = body.k, body.T
        for place, s in at:
            if place == 'chest':
                c, n, r = T(0, -0.17, 1.27), A(0, -1, 0), size * k
            elif place == 'shoulder':
                c, n, r = body.L('shoulder', s) + A(0.02 * s, -0.01, 0.0) * k, nrm(A(s, -0.5, 0.3)), size * 0.7 * k
            else:
                c, n, r = body.face.H(0, -0.10, 0.045), A(0, -1, 0), size * 0.45 * k
            e1 = nrm(np.cross(n, A(0, 0, 1))) if abs(n[2]) < 0.9 else A(1, 0, 0)
            e2 = np.cross(n, e1)
            d = pt.v - c
            u, w = d @ e1, d @ e2
            rad, th = np.hypot(u, w), np.arctan2(w, u)
            near = (np.abs(d @ n) < 0.07 * k) & (rad < r)
            # distance to the nearest arm of an Archimedean spiral rad = r * (th + 2 pi j) / (2 pi turns)
            pitch = r / turns
            ph = (rad - pitch * (th / (2 * np.pi))) % pitch
            line = np.minimum(ph, pitch - ph) < width * k
            pt.blend(line * near * np.clip(0.8 + 0.6 * fbm(pt.v * 90, 2, seed=seed), 0, 1) * amount, col)
    return m


def flakes(col, cover=0.45, scale=26.0, amount=0.95, seed=19, low=None):
    """Paint (lacquer, gold leaf, salt) gone hard and cracking off: sharp-edged patches with bare skin in the cracks."""
    def m(pt, body):
        n = fbm(pt.v * scale, 3, seed=seed)
        crack = np.abs(fbm(pt.v * scale * 3.1, 2, seed=seed + 1)) < 0.05
        w = (n > (0.5 - cover) * 0.6) & ~crack
        if low is not None:
            w &= pt.z / body.T(0, 0, 1)[2] > low
        pt.blend(w * amount, col)
    return m


def nose_bone(body, length=0.075, r=0.0042):
    """A bone pushed through the septum, sticking out both sides."""
    H, k = body.face.H, body.k
    c = H(0, -0.112, -0.030)
    return U(capsule(c - A(length / 2, 0, 0) * k, c + A(length / 2, 0, 0) * k, r * k),
             sphere(c - A(length / 2, 0, 0) * k, r * 1.5 * k), sphere(c + A(length / 2, 0, 0) * k, r * 1.5 * k), k=0.002)


def collar(body, z=1.45, width=0.045, out=0.010, thick=0.012):
    """A broad woven collar lying on the shoulders round the base of the neck."""
    torso, T, k = body.torso_sdf(), body.T, body.k
    band = INT(shell(torso, out * k, thick * k), slab(T(0, 0.01, z), (0, 0.15, 0.99), width * k), k=0.004)
    return displace(band, _sdf_folds(90.0 / k, 0.0012 * k, across=(0, 0, 1), stretch=3.0, seed=7))


def coral(body, sides=(1, -1), branches=7, height=0.11, seed=5):
    """Coral grown out of the shoulders: knobbly branching fingers, as if the sea had kept him."""
    rng = np.random.default_rng(seed)
    k = body.k
    parts = []
    for s in sides:
        base = body.L('shoulder', s) + A(0.015 * s, 0.01, 0.025) * k
        for i in range(branches):
            d = nrm(A(s * rng.uniform(0.1, 0.9), rng.uniform(-0.5, 0.6), rng.uniform(0.6, 1.2)))
            L = height * rng.uniform(0.5, 1.0) * k
            a = base + A(*rng.normal(0, 0.012, 3)) * k
            b = a + d * L
            parts.append(cone(a, b, 0.010 * k, 0.004 * k))
            if i % 2 == 0:                                    # a fork
                d2 = nrm(d + A(*rng.normal(0, 0.6, 3)))
                m = a + (b - a) * 0.55
                parts.append(cone(m, m + d2 * L * 0.5, 0.006 * k, 0.003 * k))
    return displace(U(*parts, k=0.006 * k), lambda p: 0.0015 * k * vnoise(p * (160.0 / k), seed + 1))


def horned_mask(body, horn=0.11, spread=0.65):
    """A lacquered half mask over brow and eyes, with two horns sweeping up and back from the temples."""
    head, H, k = body.face.sdf(), body.face.H, body.k
    m = INT(shell(head, 0.004 * k, 0.008 * k), slab(H(0, 0, 0.015), (0, 0.10, 0.99), 0.032 * k), k=0.003)
    m = INT(m, plane((0, 1, 0), -H(0, -0.02, 0)[1]), k=0.003)                         # the front half only
    holes = [ellipsoid(H(0.033 * s, -0.10, -0.004), A(0.014, 0.05, 0.009) * k) for s in (1, -1)]
    m = SUB(m, U(*holes), k=0.002)
    hs = []
    for s in (1, -1):
        a = H(0.062 * s, -0.050, 0.040)
        pts = [a + A(np.sin(spread) * s * t * 0.6, 0.35 * t * t, t) * horn * k for t in np.linspace(0, 1, 6)]
        hs.append(chain(pts, [0.012 * k * (1 - 0.8 * t) for t in np.linspace(0, 1, 6)]))
    return U(m, tag('horn', U(*hs, k=0.002)), k=0.004)


def fish_visor(body):
    """Ribs of a big fish's skull over the brow, its spine running back over the crown, the fish's eye sockets at the temples."""
    head, H, kk = body.face.sdf(), body.face.H, body.k
    spine = [H(0, -0.096 + 0.11 * (1 - np.cos(a)), 0.035 + 0.09 * np.sin(a)) for a in np.linspace(0, 1.45, 9)]
    spine = [p + (p - H(0, 0, 0)) / np.linalg.norm(p - H(0, 0, 0)) * 0.012 * kk for p in spine]
    parts = [chain(spine, [0.0060 * kk] * len(spine))]
    for i, z in enumerate((0.040, 0.052, 0.064, 0.077)):
        w = 0.062 - 0.004 * i
        arc = [H(x, -0.10, z - 0.9 * x * x) for x in np.linspace(-w, w, 9)]
        arc = project(head, arc, (0, 1, 0), tmax=0.2)
        parts.append(chain([p + A(0, -0.006, 0) * kk for p in arc], [0.0030 * kk] * len(arc)))
    for s in (1, -1):
        parts.append(torus(H(0.060 * s, -0.070, 0.050), 0.011 * kk, 0.0030 * kk, R=rot((0, 0, 1), 30 * s) @ rot((1, 0, 0), 70)))
    for x in np.linspace(-0.04, 0.04, 5):                      # teeth hanging over the cheeks
        parts.append(cone(H(x, -0.108, -0.012 + 30 * x * x), H(x, -0.112, -0.042 + 30 * x * x), 0.003 * kk, 0.0008 * kk))
    return U(*parts, k=0.002)


def islander_tribe(name, base, pieces, palette, marks, optional, outline=None, rim=None, eyes=None, keep_dangles=None):
    """A tribe built on the first tribe's sculpt (`base` = runpy globals of assets/characters/cannibal_islander/spec.py):
    its body, head, clips, sockets and grips; the skin repainted with this tribe's marks over the pale skin (in place of the
    hide people's own paint); `pieces` added; `optional` = what a spawn may leave off (content/characters.js outfits)."""
    import dataclasses
    from .paint import use_palette
    body = base['body']
    pal = {**base['PALETTE'], **palette}
    use_palette(pal)
    skin = base['paint_skin']
    def tribe_paint(pt):
        for m in marks:
            m(pt, body)
    def paint(v, tags, faces=None):
        g = skin.__globals__
        old = g['body_paint']
        g['body_paint'] = tribe_paint
        try:
            return skin(v, tags, faces)
        finally:
            g['body_paint'] = old
    P = {**{n: dataclasses.replace(base['pieces'][n], paint=paint) for n in ('body', 'head')},
         'eyes': base['pieces']['eyes'] if eyes is None else dataclasses.replace(base['pieces']['eyes'], paint=eyes),
         **pieces}
    dangles = [d for d in base['dangles'] if all(p in P for p in d.pieces)] if keep_dangles is None else keep_dangles
    st = base['STYLE']
    style = {**st, 'optional': list(optional), 'outline': {**st['outline'], 'pieces': {**st['outline']['pieces'], **(outline or {})}},
             **({'rim': list(rim)} if rim else {})}
    return Character(name=name, body=body, pieces=P, palette=pal, dangles=dangles, motion=base['motion'], sockets=base['sockets'],
                     grips=base['grips'], anims=base['ANIMS'], loadout={'hand_R': 'rock'}, style=style)
