"""What the islanders make of their camp: a roasting pit the length of a person, bone chimes, stick watchers with borrowed
faces, a cage, a smoke rack, bone heaps. Everything is found, snapped, tied or stretched; nothing is carved or built to
last (the temple is another, older people's work). Suggestive rather than gory: bones, stains, empty ties."""
import copy, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit.env import *
from charkit.anatomy import near_box
from charkit.bones import *
from charkit.face import Face
PALETTE = dict(ENV_PALETTE, bone=(0.74, 0.67, 0.53), bone_dk=(0.42, 0.33, 0.23), ember=(0.80, 0.27, 0.08), stain=(0.20, 0.07, 0.05), gut=(0.40, 0.26, 0.18),
               face=(0.80, 0.76, 0.67), face_dk=(0.50, 0.42, 0.33), lip=(0.55, 0.32, 0.28), skinhide=(0.67, 0.50, 0.37), skinhide_dk=(0.40, 0.25, 0.17), thread=(0.12, 0.09, 0.07), meat=(0.33, 0.14, 0.10))
use_palette(PALETTE)
RNG = np.random.default_rng
rz, rx, ry = (lambda a: rot((0, 0, 1), a)), (lambda a: rot((1, 0, 0), a)), (lambda a: rot((0, 1, 0), a))


def bones(sdf, budget, step=0.006, dirt=0.35, after=None, seed=0):
    return EnvPiece(sdf=sdf, budget=budget, lo_step=step, mat='env_clay', cage=0.015, density=1.3,
                    paint=plain('bone', 'bone_dk', 0.8, scale=9, seed=seed, tagged={'socket': ('char', 0.95), 'tooth': ('bone', 0.5)}, after=after))


def cords(lines, r=0.0045, budget=None):
    """Straight gut strings: [(a, b)]."""
    C = Members(3)
    for a, b in lines:
        C.pole(a, b, r)
    return EnvPiece(sdf=lambda: C.sdf(0), low=lambda: C.low(3), lo_step=0.005, mat='env_rope', paint=plain('gut', 'thread'), cage=0.010)


# ------------------------------------------------------------------ the pit
def cook_pit(X=1.30, Y=0.72):
    """A long fire trench with a rack of green poles over it. The rack is empty; the ties on it are not where you would tie a pig."""
    rng, M, F, J, T_ = RNG(1), Members(1), Members(2), [], []
    stones = []
    for i in range(22):
        a = 2 * np.pi * i / 22
        stones.append(boulder((0.17 * rng.uniform(0.8, 1.2), 0.13, 0.12 * rng.uniform(0.8, 1.2)), (np.cos(a) * (X + 0.14), np.sin(a) * (Y + 0.12), 0.05), 12, seed=30 + i, grain=0.007))
    bed = displace(ellipsoid((0, 0, -0.05), (X + 0.06, Y + 0.04, 0.13)), lambda p: 0.022 * fbm(p * 9, 3, seed=4))
    for s in (-1, 1):                                                       # forked end frames
        for y in (-0.52, 0.52):
            M.pole((s * (X + 0.38), y * 1.15, -0.2), (s * (X + 0.32), y, 0.98), 0.050, 0.040)
            M.pole((s * (X + 0.33), y, 0.80), (s * (X + 0.33), y + 0.13 * np.sign(y), 1.02), 0.026, 0.020)
        M.pole((s * (X + 0.34), -0.80, 0.86), (s * (X + 0.34), 0.80, 0.87), 0.042)
        J += [((s * (X + 0.34), y, 0.86), (0, 0, 1), 0.056) for y in (-0.52, 0.52)]
    for i in range(7):                                                      # the rack
        y = -0.36 + 0.12 * i
        M.pole((-X - 0.52, y + rng.normal(0, 0.012), 0.925), (X + 0.50, y + rng.normal(0, 0.012), 0.925 + rng.normal(0, 0.008)), 0.024, 0.019, bow=0.015)
    for x, y in ((-0.98, 0.36), (-0.98, -0.36), (0.86, 0.17), (0.86, -0.17), (-0.62, 0.0)):   # wrists, ankles, neck
        T_.append(((x, y, 0.93), (1, 0, 0), 0.036))
    for a, z in ((8, 0.10), (-14, 0.12), (24, 0.13), (172, 0.10)):
        d = np.array([np.cos(np.radians(a)), np.sin(np.radians(a)), 0])
        F.pole(-d * 0.95 + [0, 0, z - 0.02], d * 0.95 + np.array([0, 0, z + 0.05]), 0.060, 0.046)
    left = lambda: U(long_bone((-0.62, 0.30, 0.12), (-0.24, 0.42, 0.10), 0.017), long_bone((0.42, -0.34, 0.10), (0.80, -0.22, 0.13), 0.015),
                     *[rib((0.12 + 0.07 * i, 0.30, 0.08), 0.02, 0.15, 0.008, 160, R=rz(80 + 7 * i), start=10) for i in range(5)],
                     human_skull((0.78, 0.22, 0.16), 1.0, R=rz(-60) @ rx(-24)))
    glow = lambda pt: pt.blend((fbm(pt.v * 13, 3, seed=2) > 0.16) * np.clip(1.05 - np.hypot(pt.x / X, pt.y / Y), 0, 1) * 1.6, 'ember')
    soot = lambda pt: pt.blend(np.clip((pt.z - 0.0) / 0.2, 0, 1) * 0.35 + np.clip(0.4 + fbm(pt.v * 6, 2), 0, 1) * 0.5, 'char')
    return Model({'stones': EnvPiece(sdf=lambda: U(*stones), budget=900, lo_step=0.012, cage=0.025, paint=stone('basalt', mossy=0, lichen=0.05, streaks=0, extra=soot)),
                  'bed': EnvPiece(sdf=lambda: bed, budget=170, lo_step=0.016, cage=0.03, paint=plain('ash', 'char', 1.0, scale=5, after=glow)),
                  'logs': built(F, seed=2, char=lambda pt: 1.3 - np.hypot(pt.x / X, pt.y / Y)),
                  'rack': built(M, seed=1, char=lambda pt: 0.75 * np.clip(1 - np.abs(pt.x) / 1.5, 0, 1) * (pt.z > 0.7)),
                  'rope': ropes(J, 220), 'ties': EnvPiece(sdf=lambda: U(*[lashing(c, a, r, 5, 0.011) for c, a, r in T_]), lo_step=0.006, mat='env_rope', budget=330, paint=plain('gut', 'stain', 0.9, scale=14), cage=0.015),
                  'bones': bones(left, 620, 0.007, after=lambda pt: pt.blend(np.clip((0.19 - pt.z) / 0.08, 0, 1) * 0.7, 'char'))},
                 colliders=[cyl_col((x, 0, 0.08), Y + 0.22, 0.13) for x in (-0.72, 0, 0.72)] + [box_col((0, 0, 0.92), (X + 0.5, 0.44, 0.05))]
                 + [box_col((s * (X + 0.34), 0, 0.45), (0.06, 0.62, 0.5)) for s in (-1, 1)])


# ------------------------------------------------------------------ chimes
def _strand(rng, top, length, kind):
    """One hanging string: returns (cord segments, bone SDFs)."""
    x, y, z = top
    parts, segs = [], []
    end = z - length
    if kind == 'long':
        parts.append(long_bone((x, y, end + 0.27), (x + rng.normal(0, 0.012), y + rng.normal(0, 0.012), end), 0.011))
        segs.append((top, (x, y, end + 0.26)))
    elif kind == 'ribs':
        for i in range(4):
            zz = end + 0.10 * i
            parts.append(rib((x, y, zz), 0.085, 0.06, 0.0065, 130, R=rz(rng.uniform(0, 360)), start=25))
        segs.append((top, (x, y, end + 0.04)))
    elif kind == 'spine':
        for i in range(8):
            zz = end + 0.036 * i
            parts += [ellipsoid((x, y, zz), (0.019, 0.017, 0.013)), capsule((x - 0.032, y, zz + 0.003), (x + 0.032, y, zz + 0.003), 0.0050), capsule((x, y, zz), (x, y - 0.030, zz - 0.010), 0.0048)]
        segs.append((top, (x, y, end + 0.25)))
    elif kind == 'jaw':
        for s in (1, -1):
            parts.append(chain([(x + 0.050 * s, y + 0.05, end + 0.055), (x + 0.045 * s, y + 0.035, end + 0.010), (x + 0.018 * s, y - 0.032, end), (x, y - 0.040, end)], [0.008, 0.010, 0.011, 0.012]))
            parts += [ellipsoid((x + 0.0065 * s * (2 * i + 1), y - 0.038 + 0.45 * abs(0.0065 * (2 * i + 1)), end + 0.014), (0.0036, 0.0040, 0.0070)) for i in range(4)]
            segs.append((top, (x + 0.048 * s, y + 0.045, end + 0.05)))
    return segs, parts


def bone_chimes():
    """A bent sapling at the edge of camp, hung with bones that knock together; a skull hangs lowest, turned to whoever comes in."""
    M, rng, segs, parts = Members(5), RNG(8), [], []
    M.pole((0, 0, -0.3), (0.04, 0, 1.45), 0.052, 0.042).pole((0.04, 0, 1.43), (0.30, 0, 2.20), 0.042, 0.033).pole((0.30, 0, 2.18), (0.86, 0, 2.52), 0.033, 0.025).pole((0.85, 0, 2.515), (1.50, 0, 2.44), 0.025, 0.014)
    M.pole((0.50, -0.34, 2.33), (0.98, 0.36, 2.47), 0.016).pole((0.94, -0.36, 2.44), (1.24, 0.30, 2.47), 0.014)
    J = [((0.72, 0, 2.43), (0, 0, 1), 0.040), ((1.08, 0, 2.48), (0, 0, 1), 0.034)]
    for x, y, z, L, kind in ((0.54, -0.30, 2.33, 0.62, 'long'), (0.60, -0.18, 2.36, 0.80, 'long'), (0.72, 0.0, 2.38, 0.55, 'ribs'), (0.88, 0.22, 2.43, 0.72, 'spine'), (0.95, 0.33, 2.45, 0.54, 'long'),
                              (0.97, -0.31, 2.43, 0.86, 'spine'), (1.02, -0.18, 2.44, 0.50, 'long'), (1.14, 0.08, 2.45, 0.66, 'long'), (1.21, 0.25, 2.45, 0.48, 'jaw'), (1.32, 0.0, 2.44, 0.58, 'ribs'), (1.46, 0.0, 2.43, 0.40, 'jaw')):
        s, p = _strand(rng, (x, y, z), L, kind)
        segs += s; parts += p
    segs.append(((0.86, 0, 2.49), (0.86, 0, 1.52)))
    return Model({'wood': built(M, base='grey_wood', seed=5), 'rope': ropes(J, 80), 'cord': cords(segs),
                  'bones': bones(lambda: U(*parts, human_skull((0.86, 0, 1.43), 1.0, R=rz(-38) @ rx(8), jaw=True)), 1900, 0.0055)},
                 colliders=[cyl_col((0.02, 0, 0.9), 0.07, 1.1)])


# ------------------------------------------------------------------ faces, shared by the watcher and the drying frame
def watcher(H=1.80):
    """A person's height of tied sticks in a skin, arms a little too long, wearing a careful clay face. It faces the path."""
    M, J = Members(6), []
    rng = RNG(6)
    M.pole((0, 0.02, -0.3), (0, 0, H + 0.02), 0.040, 0.030).pole((-0.30, 0, 1.40), (0.30, 0, 1.43), 0.026)
    for s in (-1, 1):
        for i in range(3):
            q = rng.normal(0, 0.014, 3)
            M.pole(A(s * 0.29, 0, 1.42) + q, A(s * 0.36, -0.03, 0.98) - q, 0.013, 0.010)
            M.pole(A(s * 0.36, -0.03, 1.00) + q, A(s * 0.33, -0.10, 0.52) - q, 0.012, 0.007)
            M.pole(A(s * 0.09, 0, 0.92) + q, A(s * 0.15, 0.01, -0.05) - q, 0.018, 0.013)
        for i in range(5):                                                  # twig fingers, too many joints' worth
            M.pole((s * 0.33, -0.10, 0.55), (s * (0.27 + 0.030 * i), -0.13 - 0.012 * (i % 2), 0.27 - 0.03 * (i % 3)), 0.0125, 0.0085)
        J += [((s * 0.29, 0, 1.40), (0, 0, 1), 0.038), ((s * 0.36, -0.03, 0.99), (0, 0, 1), 0.030), ((s * 0.33, -0.10, 0.55), (0, 0, 1), 0.024)]
    J.append(((0, 0, 1.42), (0, 0, 1), 0.044))

    def cloak(u, v):
        a = np.radians(-250 + 320 * u)
        w = 0.33 - 0.19 * v ** 4 + 0.03 * np.sin(a * 5) * (1 - v)
        return np.stack([np.cos(a) * w, np.sin(a) * (0.17 + 0.05 * (1 - v) - 0.06 * v ** 4), 0.62 + 0.90 * v - 0.10 * (1 - v) * np.abs(np.sin(u * 9))], 1)
    S = sheet(cloak, (12, 5), (170, 90), 0.020, 0.05, 6, lambda u, v: 0.016 * (1 - 2 * np.abs(fbm(np.stack([u * 12, v * 3, 0 * u], 1), 3, seed=6))))
    face = Face(face_width=1.12, jaw_width=0.86, jaw_strength=0.7, chin_size=0.75, chin_square=0.0, cheekbones=0.6, brow_ridge=0.3, eye_spacing=1.14, eye_open=2.0, eye_width=1.2,
                hooded=0.0, nose_length=0.75, nose_width=0.8, nose_bridge=0.2, lip_size=0.8, mouth_width=0.62, nasolabial=0.0, brow_furrow=0.0, squint=0.0, mouth_corners=0.9, age=0.0, lines=False)
    c = A(0.012, -0.035, H - 0.10)                                            # head pushed forward, a size too large
    face.attach(c, 1.42)

    def head():
        base = face.sdf()
        front = lambda p: np.maximum.reduce([base(p), p[:, 1] - c[1] + 0.012, -(base(p) + 0.016)])
        eyes = [np.asarray(face.eye_centre(s)) for s in (1, -1)]
        f = SUB(front, U(*[(lambda p, s=s: np.maximum(face.aperture(p, s), p[:, 1] - c[1] + 0.03)) for s in (1, -1)]))
        tag('hole', U(*[ellipsoid(e, (0.026, 0.030, 0.020)) for e in eyes]))
        return f

    def features(pt):
        q = (pt.v - c) / face.k
        for s in (1, -1):
            pt.blend(np.clip(1.15 - np.hypot(q[:, 0] - 0.044 * s, q[:, 2] + 0.040) / 0.020, 0, 1) * (q[:, 1] < -0.02) * 0.5, 'lip')
        pt.blend(np.clip((1.15 - np.hypot(q[:, 0] / 0.0155, (q[:, 2] + 0.0665) / 0.0080)) / 0.3, 0, 1) * (q[:, 1] < -0.07) * 0.8, 'lip')
        d = np.abs(q[:, 2] + 0.0660 - 0.0032 * (np.abs(q[:, 0]) / 0.0146) ** 3)
        pt.blend((d < 0.0016) * (np.abs(q[:, 0]) < 0.0150) * (q[:, 1] < -0.07) * 0.9, 'char')
    straw = lambda: displace(U(ellipsoid(c + A(0, 0.040, 0.016), (0.102, 0.088, 0.132)), cone(c + A(0, 0.045, -0.08), A(0, 0.02, 1.38), 0.050, 0.075), k=0.04), folds(40, 0.008, across=(1, 0, 0), stretch=6))
    return Model({'wood': built(M, base='grey_wood', seed=6, sides=5), 'rope': ropes(J, 260), 'hide': EnvPiece(surf=S, mat='env_hide', paint=hide([], seed=9, spots=0.3), cage=0.03),
                  'straw': EnvPiece(sdf=straw, budget=120, lo_step=0.007, mat='env_rope', paint=plain('char', 'wood_dk', 1.0, scale=18), cage=0.02),
                  'face': EnvPiece(sdf=head, budget=620, lo_step=0.0030, mat='env_clay', density=3.0, cage=0.006, paint=plain('face', 'face_dk', 0.8, scale=9, tagged={'hole': ('char', 1.0)}, after=features))},
                 colliders=[cyl_col((0, 0, 0.9), 0.24, 0.95)])


def face_frame():
    """A small hoop on two sticks with a face laced into it to dry: a tanned skin, no bones behind it, everything pulled a little wide."""
    M, J, segs = Members(7), [], []
    zc, W, H = 1.18, 0.30, 0.38
    ring = [A(np.cos(a) * W, 0, zc + np.sin(a) * H) for a in np.linspace(0, 2 * np.pi, 13)]
    for a, b in zip(ring[:-1], ring[1:]):
        M.pole(a, b, 0.017)
    for s in (-1, 1):
        M.pole((s * 0.30, 0.02, -0.2), (s * 0.27, 0.03, 1.58), 0.030, 0.022)
        J.append(((s * 0.29, 0.01, zc), (0, 0, 1), 0.044))
    base = Face(face_width=1.05, chin_size=0.9, chin_square=0.2, cheekbones=0.7, cheek_hollow=0.4, brow_ridge=0.6, eye_open=1.5, eye_width=1.1, canthal_tilt=-7, hooded=0.2,
                nose_length=0.7, nose_width=1.15, nose_bridge=0.2, lip_size=1.1, mouth_width=1.1, brow_furrow=0.0, squint=0.0, mouth_corners=-1.4, age=0.6)
    base.attach((0, 0, 0), 1.0)
    sx, sy, sz = 1.55, 0.42, 1.62                                            # stretched on the hoop, relief flattened

    def to_face(p):
        q = p - A(0, 0, zc + 0.035)
        return np.stack([q[:, 0] / sx + 0.05 * q[:, 2] / sz, (q[:, 1] + 0.012) / sy - 0.045, q[:, 2] / sz], 1)

    def skin():
        g = base.sdf()
        def surface(p):
            q = to_face(p)
            q[:, 1] = np.minimum(q[:, 1], 0.05)
            return g(q) * sy
        flat = lambda p: p[:, 1] * -1 - 0.004                                 # skin plane at the hoop
        def f(p):
            r = np.hypot(p[:, 0] / (W - 0.055), (p[:, 2] - zc) / (H - 0.06))
            a = np.arctan2(p[:, 2] - zc, p[:, 0])
            edge = (r - 1 - 0.055 * np.cos(a * 12)) * 0.22
            top = np.minimum(surface(p), np.abs(p[:, 1]) - 0.004)
            return np.maximum.reduce([top, edge, p[:, 1] - 0.004])
        out = displace(f, folds(20, 0.0015, seed=3))
        cut = []
        for s in (1, -1):
            cut.append(lambda p, s=s: np.maximum(base.aperture(to_face(p), s), p[:, 1] - 0.02) * 1.0)
        cut.append(lambda p: np.maximum(np.hypot(to_face(p)[:, 0] / 0.024, (to_face(p)[:, 2] + 0.067) / 0.0075) - 1, -9) * 0.012)
        h = U(*cut)
        tag('raw', offset(h, 0.006))
        return SUB(out, h)
    for i in range(12):
        a = 2 * np.pi * i / 12
        segs.append(((np.cos(a) * (W - 0.05), -0.002, zc + np.sin(a) * (H - 0.055)), (np.cos(a) * W, 0, zc + np.sin(a) * H)))

    def features(pt):
        q = to_face(pt.v)
        pt.patches('skinhide_dk', scale=11, cover=0.36, amount=0.6, seed=5)
        pt.blend(np.clip(1.2 - np.hypot(q[:, 0] / 0.030, (q[:, 2] + 0.067) / 0.016), 0, 1) * 0.6, 'stain')
        pt.blend(pt.tag('raw') * 0.7, 'stain')
        for s in (1, -1):
            pt.blend(np.clip(1.3 - np.hypot((q[:, 0] - 0.032 * s) / 0.022, q[:, 2] / 0.014), 0, 1) * 0.5, 'skinhide_dk')
    hair = lambda: U(*[chain([A(x, 0.0, zc + 0.27 - 0.9 * x * x), A(x * 1.12, -0.022, zc + 0.20), A(x * 1.25 + 0.01 * (-1) ** i, -0.014, zc + 0.06 - 0.05 * (i % 3))], [0.010, 0.008, 0.002]) for i, x in enumerate(np.r_[np.linspace(-0.19, -0.10, 5), np.linspace(0.10, 0.19, 5)])])
    return Model({'wood': built(M, seed=7, sides=5), 'rope': ropes(J, 70), 'cord': cords(segs, 0.0035),
                  'skin': EnvPiece(sdf=skin, budget=800, lo_step=0.0036, mat='env_hide', density=2.4, cage=0.007, paint=plain('skinhide', 'skinhide_dk', 0.75, scale=8, after=features)),
                  'hair': EnvPiece(sdf=hair, budget=150, lo_step=0.0045, mat='env_rope', paint=plain('wood_dk', 'char', 0.9, scale=20), cage=0.01)},
                 colliders=[box_col((0, 0.01, 0.85), (0.32, 0.05, 0.85))])


# ------------------------------------------------------------------ cage, smoke rack, heaps
def cage(X=0.62, Y=0.62, H=1.15):
    """Too low to stand in. The bars are lashed from the outside; scratches on the inside."""
    M, J, rng = Members(8), [], RNG(8)
    xs = np.linspace(-X, X, 7)
    for x in xs:
        for y in (-Y, Y):
            M.pole((x + rng.normal(0, 0.01), y, -0.15), (x + rng.normal(0, 0.015), y, H + rng.uniform(0.04, 0.14)), 0.030 if abs(x) < X else 0.042, 0.026)
    for y in np.linspace(-Y, Y, 7)[1:-1]:
        for x in (-X, X):
            M.pole((x, y, -0.15), (x, y + rng.normal(0, 0.015), H + rng.uniform(0.04, 0.12)), 0.029, 0.025)
    for z in (0.14, 0.62, H - 0.04):
        for s in (-1, 1):
            M.pole((-X - 0.12, s * (Y + 0.055), z), (X + 0.12, s * (Y + 0.055), z + 0.01), 0.028)
            M.pole((s * (X + 0.060), -Y - 0.12, z + 0.05), (s * (X + 0.060), Y + 0.12, z + 0.05), 0.028)
        J += [((a * X, b * Y, z + 0.02), (0, 0, 1), 0.075) for a in (-1, 1) for b in (-1, 1)]
    for i, y in enumerate(np.linspace(-Y + 0.05, Y - 0.05, 8)):
        M.pole((-X - 0.14, y, H + 0.06), (X + 0.14, y + rng.normal(0, 0.02), H + 0.065), 0.027, 0.023)
    bits = lambda: U(long_bone((-0.30, 0.22, 0.03), (0.06, 0.34, 0.03), 0.014), long_bone((0.18, -0.20, 0.03), (0.36, 0.02, 0.03), 0.010), *[ellipsoid((0.10 + 0.05 * i, -0.34 + 0.03 * (i % 2), 0.015), (0.016, 0.010, 0.010)) for i in range(5)])
    return Model({'wood': built(M, base='grey_wood', seed=8, sides=5), 'rope': ropes(J, 420), 'bones': bones(bits, 190)}, colliders=[box_col((0, 0, H / 2), (X + 0.08, Y + 0.08, H / 2 + 0.08))])


def smoke_rack():
    """Strips drying over a smoulder: long, thin, dark, and hung with care."""
    M, J, rng = Members(9), [], RNG(9)
    for s in (-1, 1):
        M.pole((s * 0.98, -0.34, -0.15), (s * 0.90, 0.07, 1.62), 0.036, 0.028).pole((s * 0.98, 0.34, -0.15), (s * 0.90, -0.07, 1.62), 0.036, 0.028)
        J.append(((s * 0.905, 0, 1.45), (0, 0, 1), 0.056))
    M.pole((-1.12, 0, 1.50), (1.12, 0, 1.51), 0.028)
    M.pole((-1.06, -0.13, 1.17), (1.06, -0.12, 1.18), 0.020).pole((-1.06, 0.13, 1.17), (1.06, 0.12, 1.18), 0.020)
    strips = []
    for y, z, n in ((0, 1.50, 9), (-0.125, 1.18, 8), (0.125, 1.18, 7)):
        for x in np.linspace(-0.78, 0.78, n) + rng.normal(0, 0.025, n):
            L, w = rng.uniform(0.34, 0.62), rng.uniform(0.024, 0.042)
            P = [A(x, y, z + 0.030), A(x + 0.004, y - 0.030, z - 0.05), A(x + rng.normal(0, 0.012), y - 0.026, z - L * 0.6), A(x + rng.normal(0, 0.020), y - 0.022 + rng.normal(0, 0.01), z - L)]
            g = chain([p / A(w / 0.011, 1, 1) for p in P], [0.013, 0.012, 0.011, 0.005])
            strips.append(lambda p, g=g, k=w / 0.011: g(p / A(k, 1, 1)))
    meat = lambda: displace(U(*strips), folds(26, 0.004, seed=2, across=(1, 0, 0), stretch=5))
    ash = lambda: displace(ellipsoid((0, 0, -0.03), (0.62, 0.34, 0.09)), lambda p: 0.018 * fbm(p * 14, 2))
    return Model({'wood': built(M, seed=9, sides=5, char=lambda pt: 0.5 * np.clip(1 - np.abs(pt.x) / 1.2, 0, 1)), 'rope': ropes(J, 80),
                  'strips': EnvPiece(sdf=meat, budget=1100, lo_step=0.0060, mat='env_hide', cage=0.012, paint=plain('meat', 'char', 0.55, scale=11)),
                  'ash': EnvPiece(sdf=ash, budget=70, lo_step=0.012, paint=plain('ash', 'char', 1.0, scale=8, after=lambda pt: pt.blend((fbm(pt.v * 16, 2, seed=5) > 0.34) * 0.8, 'ember')), cage=0.02)},
                 colliders=[box_col((0, 0, 0.80), (1.0, 0.16, 0.85))])


def bone_heap(seed=10, n=58, R=0.62, skulls=6):
    """Kitchen midden: long bones cracked for the marrow, skulls set on top, facing out."""
    def f():
        rng = RNG(seed)
        parts = []
        for i in range(n):
            a, r = rng.uniform(0, 2 * np.pi), R * np.sqrt(rng.uniform(0, 1))
            z = 0.04 + 0.22 * (1 - (r / R) ** 1.5) * rng.uniform(0.35, 1)
            d = nrm(A(rng.normal(), rng.normal(), rng.normal(0, 0.22))) * rng.uniform(0.11, 0.20)
            c, rr = A(np.cos(a) * r, np.sin(a) * r, z), rng.uniform(0.011, 0.017)
            b = long_bone(c - d, c + d, rr)
            parts.append(near_box(snapped(b, c + d * 0.55, d, rr, seed=i) if i % 3 == 0 else b, c, 0.27))
        for i in range(10):
            a = rng.uniform(0, 360)
            q = A(np.cos(np.radians(a)) * R * 0.6, np.sin(np.radians(a)) * R * 0.6, 0.09)
            parts.append(near_box(rib(q, 0.13, 0.10, 0.0085, 150, R=rz(a) @ rx(rng.uniform(50, 85))), q, 0.16))
        for i in range(skulls):
            a = 360 * i / max(skulls - 1, 1) + 15
            top = i == skulls - 1
            p = A(0, 0, 0.33) if top else A(np.cos(np.radians(a)) * R * 0.50, np.sin(np.radians(a)) * R * 0.52, 0.17)
            parts.append(near_box(human_skull(p, rng.uniform(0.94, 1.04), R=rz((a if not top else -90) + 90 + rng.normal(0, 14)) @ rx(-10 + rng.normal(0, 8)) @ ry(rng.normal(0, 10))), p, 0.16))
        core = displace(ellipsoid((0, 0, -0.02), (R * 0.88, R * 0.88, 0.13)), lambda p: 0.03 * fbm(p * 9, 3, seed=seed))
        tag('dirt', core)
        return U(*parts, core)
    dirt = lambda pt: (pt.blend(pt.tag('dirt') * 0.85, 'char'), pt.blend(np.clip((0.12 - pt.z) / 0.12, 0, 1) * 0.55, 'bone_dk'))
    return Model({'bones': bones(f, 2400, 0.0075, after=dirt, seed=seed)}, colliders=[cyl_col((0, 0, 0.12), R * 0.8, 0.16)])


def skull_stakes():
    """Three stakes at uneven heights, a skull on each, all looking the same way."""
    M = Members(11)
    P = ((-0.34, 0.05, 1.30, 6), (0.02, -0.08, 1.72, -4), (0.36, 0.06, 1.05, 2))
    for x, y, z, _ in P:
        M.pole((x, y, -0.25), (x + 0.02, y, z), 0.032, 0.022)
    return Model({'wood': built(M, base='grey_wood', seed=11, sides=5),
                  'skulls': bones(lambda: U(*[human_skull((x + 0.02, y, z + 0.055), 1.04, R=rz(a) @ rx(4) @ ry(a * 1.5), jaw=i == 1, seed=i) for i, (x, y, z, a) in enumerate(P)]), 1000, 0.0050,
                                  after=lambda pt: pt.blend(np.clip(0.3 - fbm(pt.v * A(40, 40, 5), 2, seed=3), 0, 1) * 0.25, 'stain'))}, colliders=[cyl_col((x, y, z / 2), 0.05, z / 2 + 0.1) for x, y, z, _ in P])


KIT = Kit('cannibal_camp', palette=PALETTE, texture_res=4096, style={
    'tone': dict(steps=3, strength=0.12, warm=0.03, light=(0, 0, 1), top=0.04),
    'pixel': dict(res=2048, colors=72, contrast=1.08, saturation=1.02), 'outline': dict(width=0.009, color=(0.05, 0.035, 0.03))}, models={
    'cook_pit': cook_pit(), 'bone_chimes': bone_chimes(), 'watcher': watcher(), 'face_frame': face_frame(),
    'cage': cage(), 'smoke_rack': smoke_rack(), 'bone_heap': bone_heap(), 'skull_stakes': skull_stakes()})
