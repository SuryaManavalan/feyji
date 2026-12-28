"""The ochre people's camp, over the gorge: huts on tall stilts under swept thatch, rope walks between them, woven screens and skins painted
with red earth, feather standards, painted posts, and a cage like a bird cage. They live above the ground because they do not trust it.
Everything is snapped, split, woven, tied and painted; nothing is carved (docs/lore/peoples/cannibal-islanders.md)."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit.env import *
from charkit.anatomy import near_box
from charkit.bones import *
PALETTE = dict(ENV_PALETTE, wood=(0.56, 0.41, 0.26), wood_lt=(0.76, 0.62, 0.43), wood_dk=(0.33, 0.21, 0.13), grey_wood=(0.60, 0.51, 0.40),
               cane=(0.72, 0.55, 0.32), cane_lt=(0.86, 0.71, 0.45), cane_dk=(0.40, 0.26, 0.14), ochre=(0.64, 0.24, 0.12), ochre_dk=(0.40, 0.13, 0.08), gold_earth=(0.78, 0.55, 0.20),
               kaolin=(0.90, 0.84, 0.70), feather=(0.80, 0.24, 0.10), feather_gold=(0.93, 0.66, 0.18), feather_pale=(0.90, 0.84, 0.70), bone=(0.80, 0.72, 0.56), bone_dk=(0.46, 0.33, 0.22))
use_palette(PALETTE)
RNG = np.random.default_rng
rz, rx, ry = (lambda a: rot((0, 0, 1), a)), (lambda a: rot((1, 0, 0), a)), (lambda a: rot((0, 1, 0), a))
FEATHERS = ['feather', 'feather_gold', 'feather', 'feather_pale']
THATCH = (0.98, 0.86, 0.70)                          # sun-burnt, reddened by the dust


def bones(sdf, budget, step=0.006, seed=0, after=None):
    return EnvPiece(sdf=sdf, budget=budget, lo_step=step, mat='env_clay', cage=0.015, density=1.3, paint=plain('bone', 'bone_dk', 0.8, scale=9, seed=seed, tagged={'socket': ('char', 0.95), 'tooth': ('bone', 0.5)}, after=after))


def fan(B, c, n, L, w, spread=150, tilt=0, face=(0, -1, 0), tones=(0, 1), rng=None, x=(1, 0, 0)):
    """Feathers spread like a hand from c, in the plane of x and up."""
    X = V_(*x)
    for i in range(n):
        a = np.radians(90 + tilt + spread * (i / max(n - 1, 1) - 0.5))
        k = 1 - 0.22 * abs(2 * i / max(n - 1, 1) - 1)
        d = X * np.cos(a) + UP3 * np.sin(a)
        B.add(V_(*c) + d * 0.03, V_(*c) + d * L * k * (rng.uniform(0.92, 1.06) if rng else 1), w, V_(*face), bow=0.05 * (-1) ** i, tone=tones[i % len(tones)])


def eyes(pt, a, b, y=0.0, gap=0.42, r=0.30):
    """Two ringed eyes: what every gable and screen of theirs looks at you with."""
    for s in (-1, 1):
        d = np.hypot(a - s * gap, b - y) / r
        pt.blend((d < 1) * 0.95, 'ochre').blend((d < 0.72) * 0.95, 'kaolin').blend((d < 0.44) * 0.95, 'ochre_dk')


# ------------------------------------------------------------------ huts
DECK = 2.15


def stilts(M, J, X, Y, H, nx=3, r=0.085, splay=0.16, top=0.0):
    for x in np.linspace(-X, X, nx):
        for y in (-Y, Y):
            M.pole((x * (1 + splay / max(X, 1)), y * (1 + splay / Y), -0.3), (x, y, H + top), r, r * 0.8, bow=0.03)
            J.append(((x, y, H - 0.13), (0, 0, 1), r * 0.95))
    for y in (-Y, Y):
        M.pole((-X - 0.35, y + np.sign(y) * 0.10, H - 0.13), (X + 0.35, y + np.sign(y) * 0.10, H - 0.11), 0.055)
    for x in (-X, X):
        M.pole((x, -Y - 0.10, H * 0.30), (x, Y + 0.10, H * 0.78), 0.034)


def deck(M, X, Y, H, n, seed):
    rng = RNG(seed)
    for i in range(n):                                                      # round poles laid side by side
        x = -X + 2 * X * (i + 0.5) / n
        M.pole((x + rng.normal(0, 0.01), -Y - rng.uniform(0, 0.12), H), (x + rng.normal(0, 0.01), Y + rng.uniform(0, 0.12), H), X / n * 0.98, X / n * 0.90)


def roof_hide(fn, s, t, seed, lift=0.13):
    """An old skin over a hole in a thatched roof: fn as for thatch(), s and t its stretch of it."""
    def at(u, v):
        k = 1 - 0.20 * np.sin(np.pi * np.clip(v, 0, 1)) * np.abs(2 * u - 1) ** 2          # drawn in at the sides, like any skin
        P = np.array([fn(s[0] + (s[1] - s[0]) * (0.5 + (a - 0.5) * kk), t[1] + (t[0] - t[1]) * b) for a, b, kk in zip(u, v, k)], float)
        mid = np.array([P[:, 0] * 0, P[:, 1] * 0, P[:, 2] * 0 + 3.0]).T
        out = (P - mid) * np.array([0, 1, 0]); out = out / np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 0.2) + np.array([0, 0, 1.0])
        return P + out / np.linalg.norm(out, axis=1, keepdims=True) * lift
    return EnvPiece(surf=sheet(at, (4, 4), (60, 60), 0.018, 0.05, seed, lambda u, v: 0.014 * fbm(np.stack([u * 5, v * 3, 0 * u], 1), 3, seed=seed)), mat='env_hide',
                    paint=painted_hide(lambda pt: pt.blend(np.full(len(pt.v), 0.35), 'ochre_dk'), seed), cage=0.03)


def hut_a():
    """The long hut: a saddle roof whose ends sweep up and out, with a painted face under each gable."""
    M, J, X, Y, H = Members(1), [], 1.45, 1.10, DECK
    stilts(M, J, X, Y, H, 3)
    deck(M, X + 0.42, Y + 0.42, H, 15, 1)
    ridge = lambda s: V_((2 * s - 1) * 2.65, 0, 4.15 + 1.15 * abs(2 * s - 1) ** 2.2)

    def roof_at(s, t, k):
        e, r = 2 * s - 1, ridge(s)
        eave = V_(e * 1.98, k * 1.74, 2.93 + 0.40 * abs(e) ** 2.4)
        return eave + (r - eave) * t + V_(0, 0, -0.12 * np.sin(np.pi * np.clip(t, 0, 1)))
    M.curve([ridge(s) for s in (-0.06, 0.12, 0.3, 0.5, 0.7, 0.88, 1.06)], 0.055, n=2)
    for x in (-X, X):                                                       # wall posts and rafters
        for y in (-Y, Y):
            M.pole((x, y, H), (x * 1.05, y * 1.10, 3.10), 0.042)
        for k in (-1, 1):                                                   # they lie under the thatch, whatever its curve
            M.curve([roof_at(0.5 + np.sign(x) * 0.31, t, k) - V_(0, k * 0.02, 0.13) for t in (0.06, 0.35, 0.65, 0.95)], 0.034, n=2)
    for s in (-1, 1):                                                       # crossed horns on the ridge ends
        for k in (-1, 1):
            M.curve([(s * 2.42, -k * 0.16, 4.72), (s * 2.72, k * 0.10, 5.36), (s * 2.98, k * 0.42, 5.98)], 0.036, 0.014, n=3)
        J.append(((s * 2.66, 0, 5.22), (1, 0, 0.6), 0.075))
    ladder(M, (0.55, -2.55, -0.1), (0.55, -Y - 0.42, H + 0.35), 0.44, 7)
    wall = lambda y, a, b: (lambda u, v: np.stack([(a + (b - a) * u) * (1 + 0.06 * v), y * (1 + 0.12 * v) * np.ones_like(u), H + 0.06 + 0.96 * v], 1))
    front = lambda pt, a, b: (pt.blend(zigzag(a, b, H + 0.62, 0.34) * 0.9, 'ochre'), pt.blend((np.abs(b - H - 0.52) < 0.03) * 0.8, 'ochre_dk'), pt.blend((np.abs(b - H - 0.92) < 0.03) * 0.8, 'ochre_dk'))
    side = lambda x: (lambda u, v: np.stack([x * (1 + 0.06 * v), (2 * u - 1) * Y * (1 + 0.12 * v), H + 0.06 + 0.98 * v], 1))
    yz = lambda pt: (pt.y, pt.z)
    gable = lambda x: (lambda u, v: np.stack([x * (1.10 + 0.34 * v), (2 * u - 1) * 1.20 * (1 - 0.95 * v), 3.12 + 1.45 * v], 1))
    face = lambda pt, a, b: (pt.blend((b < 3.34) * 0.9, 'ochre'), eyes(pt, a, b, 3.72, 0.36, 0.28), pt.blend((np.abs(a) < 0.035) * (b < 4.3) * 0.8, 'ochre_dk'))
    P = {'wood': None, 'rope': ropes(J, 330)}
    P['wall_f1'] = matting(wall(-Y, -X, 0.15), front, seed=1); P['wall_f2'] = matting(wall(-Y, 0.95, X), front, (3, 4), (50, 90), seed=2); P['wall_b'] = matting(wall(Y, -X, X), front, seed=3)
    for i, s in enumerate((-1, 1)):
        P[f'end_{i}'] = matting(side(s * X), front, seed=4 + i, plane=yz); P[f'gable_{i}'] = matting(gable(s * X), face, (5, 5), seed=6 + i, plane=yz)
    B = Blades()
    for s in (-1, 1):
        fan(B, (s * 2.72, 0, 5.30), 5, 0.62, 0.15, 90, 0, (s, 0, 0), (0, 1, 3), RNG(4), x=(0, 1, 0))
    P['feathers'] = B.piece(plumage(B, FEATHERS))
    P['wood'] = built(M, seed=1, char=marks(lambda pt: (bands(pt, 0.5, 1.5, 0.16, ('ochre', None, 'kaolin', None)), pt.blend((pt.z > 5.4) * 0.8, 'ochre'))))

    def roof():
        C = Cards(1)
        for k in (-1, 1):
            thatch(C, lambda s, t, k=k: roof_at(s, t, k), 7, 9, colour=THATCH, inward=(0, 0, 3.0), aged=1, seed=k + 1)
        return C
    P['patch'] = roof_hide(lambda s, t: roof_at(s, t, -1), (0.30, 0.52), (0.18, 0.62), 11)
    P['patch_b'] = roof_hide(lambda s, t: roof_at(s, t, 1), (0.55, 0.80), (0.10, 0.50), 12)
    cols = [box_col((0, 0, H - 0.02), (X + 0.42, Y + 0.45, 0.08)), box_col((0, 0, H + 0.62), (X, Y, 0.60))] + [cyl_col((x * 1.08, s * Y * 1.08, 1.0), 0.10, 1.2) for x in (-X, 0, X) for s in (-1, 1)]
    for k in (-1, 1):
        cols.append(box_col((0, k * 0.86, 3.55), (2.0, 1.05, 0.06), pitch=-k * 37))
    return Model(P, foliage=roof, colliders=cols)


def hut_b():
    """The store: a woven drum on four legs under one steep cone, a disc on every leg against rats."""
    M, J, H, R = Members(2), [], 2.05, 1.02
    for a in np.radians([45, 135, 225, 315]):
        c, s = np.cos(a), np.sin(a)
        M.pole((c * 1.18, s * 1.18, -0.3), (c * 0.86, s * 0.86, H), 0.085, 0.070, bow=0.02)
        J.append(((c * 0.88, s * 0.88, H - 0.12), (0, 0, 1), 0.075))
    deck(M, 1.16, 0.98, H, 11, 2)
    for y in (-0.72, 0.72):
        M.pole((-1.2, y, H - 0.12), (1.2, y, H - 0.10), 0.05)
    M.pole((0, 0, 3.2), (0.05, 0, 5.35), 0.05, 0.03)
    J.append(((0.03, 0, 4.88), (0, 0, 1), 0.085))
    discs = lambda: U(*[turned([(0.30, 0), (0.33, 0.02), (0.20, 0.09), (0.08, 0.13)], c=(np.cos(a) * 0.95, np.sin(a) * 0.95, H - 0.46)) for a in np.radians([45, 135, 225, 315])])
    dl = lambda: merge(*[lathe([(0.30, 0), (0.33, 0.02), (0.20, 0.09), (0.08, 0.13)], 9, c=(np.cos(a) * 0.95, np.sin(a) * 0.95, H - 0.46)) for a in np.radians([45, 135, 225, 315])])
    drum = lambda u, v: np.stack([np.cos(u * 2 * np.pi) * R * (0.86 + 0.16 * v), np.sin(u * 2 * np.pi) * R * (0.86 + 0.16 * v), H + 0.05 + 1.05 * v], 1)
    around = lambda pt: (np.arctan2(pt.y, pt.x) * R, pt.z)
    deco = lambda pt, a, b: (pt.blend(zigzag(a, b, H + 0.18, 0.30, 0.32) * 0.9, 'ochre'), pt.blend(zigzag(a, b, H + 0.62, 0.30, 0.32) * 0.9, 'kaolin'), pt.blend((np.abs(b - H - 0.55) < 0.045) * 0.9, 'ochre_dk'))
    B = Blades(); fan(B, (0.05, 0, 5.2), 7, 0.70, 0.16, 170, 0, (0, -1, 0), (0, 1), RNG(5))
    S = sheet(drum, (14, 3), (240, 80), 0.024, 0.0, 3, lambda u, v: 0.005 * np.sin(u * 220) * np.sin(v * 80))

    def roof():
        C = Cards(2)
        thatch(C, lambda s, t: V_(np.cos(s * 2 * np.pi) * r_(t), np.sin(s * 2 * np.pi) * r_(t), 2.72 + 2.35 * max(t, -0.2) ** 1.0 if t > 0 else 2.72 + 1.2 * t), 7, 12, colour=THATCH, inward=(0, 0, 3.0), aged=1, seed=4)
        return C
    r_ = lambda t: 0.05 + 1.72 * (1 - np.clip(t, -0.3, 1)) ** 1.25
    return Model({'wood': built(M, seed=2, char=marks(lambda pt: bands(pt, 0.3, 1.45, 0.20, ('ochre', 'gold_earth', None)))), 'rope': ropes(J, 230),
                  'discs': EnvPiece(sdf=discs, low=dl, crisp=False, lo_step=0.01, mat='env_wood', paint=plain('wood', 'wood_dk', 0.9), cage=0.03),
                  'drum': EnvPiece(surf=S, mat='env_rope', paint=woven(deco, plane=around, seed=5), cage=0.03), 'feathers': B.piece(plumage(B, FEATHERS))}, foliage=roof,
                 colliders=[box_col((0, 0, H), (1.16, 1.05, 0.08)), cyl_col((0, 0, H + 0.6), 0.98, 0.58)] + [cyl_col((np.cos(a) * 1.05, np.sin(a) * 1.05, 0.95), 0.11, 1.15) for a in np.radians([45, 135, 225, 315])]
                 + [cyl_col((0, 0, 3.15), 1.35, 0.35), cyl_col((0, 0, 3.9), 0.62, 0.5)])


# ------------------------------------------------------------------ up in the air
def walk(L=4.2, H=DECK):
    """Rope walk between two decks: a sagging way of sticks, two hand ropes, and little bones that rattle under a foot."""
    M, C, rng, B, segs = Members(3), Members(3), RNG(3), [], []
    z = lambda x: H + 0.02 - 0.30 * (1 - (2 * x / L) ** 2)
    n = 25
    for i in range(n):
        x = -L / 2 + L * (i + 0.5) / n
        if i in (8, 17):
            continue                                                       # two are gone
        w = rng.uniform(0.40, 0.50)
        M.pole((x + rng.normal(0, 0.014), -w, z(x) + rng.normal(0, 0.012)), (x + rng.normal(0, 0.014), w, z(x)), 0.042, 0.034)
    for y in (-0.36, 0.36):
        C.curve([(x, y, z(x) - 0.045) for x in np.linspace(-L / 2 - 0.2, L / 2 + 0.2, 9)], 0.020, n=1)
        s = np.sign(y)
        rail = lambda x: V_(x, s * 0.62, z(x) + 0.92 - 0.06 * np.cos(x * 3))
        C.curve([rail(x) for x in np.linspace(-L / 2 - 0.1, L / 2 + 0.1, 11)], 0.018, n=1)
        for i, x in enumerate(np.linspace(-L / 2 + 0.2, L / 2 - 0.2, 8)):
            C.curve([rail(x), (x + rng.normal(0, 0.03), y * 1.15, z(x))], 0.010, n=1)
            if i % 2:
                q = V_(x, s * 0.62, z(x) - 0.10)
                C.curve([(x, y * 1.15, z(x)), q], 0.005, n=1); B.append(long_bone(q, q - UP3 * rng.uniform(0.18, 0.28), 0.011))
    for x in (-L / 2, L / 2):
        for y in (-0.62, 0.62):
            M.pole((x, y, H - 0.35), (x, y, H + 1.12), 0.042, 0.034)
    xs = np.linspace(-L / 2, L / 2, 8)
    return Model({'wood': built(M, base='grey_wood', seed=3), 'cord': cord_piece(C, step=0.008), 'bones': bones(lambda: U(*B), 260)},
                 colliders=[box_col(((a + b) / 2, 0, (z(a) + z(b)) / 2 - 0.05), ((b - a) / 2 + 0.03, 0.46, 0.07)) for a, b in zip(xs[:-1], xs[1:])])


def watch(H=3.3):
    """A look-out on three crossed legs: a deck for one, a palm hat over it, and red feathers to be seen by."""
    M, J = Members(4), []
    for a in np.radians([90, 210, 330]):
        c, s = np.cos(a), np.sin(a)
        M.pole((c * 1.55, s * 1.55, -0.3), (-c * 0.32, -s * 0.32, H + 0.35), 0.082, 0.060, bow=0.02)
        M.pole((c * 1.18, s * 1.18, 0.95), (np.cos(a + 2.094) * 1.18, np.sin(a + 2.094) * 1.18, 0.98), 0.040)
        J += [((c * 1.18, s * 1.18, 0.97), (0, 0, 1), 0.085)]
        M.pole((c * 0.86, s * 0.86, H), (c * 0.74, s * 0.74, H + 1.75), 0.034)
        M.pole((c * 0.86, s * 0.86, H + 0.62), (np.cos(a + 2.094) * 0.86, np.sin(a + 2.094) * 0.86, H + 0.64), 0.026)
    J.append(((0, 0, H - 0.22), (0, 0, 1), 0.24))
    deck(M, 0.95, 0.88, H, 9, 4)
    for y in (-0.5, 0.5):
        M.pole((-1.0, y, H - 0.13), (1.0, y, H - 0.12), 0.05)
    ladder(M, (0, -2.0, -0.1), (0, -0.98, H + 0.3), 0.40, 10)
    M.pole((0, 0, H + 1.7), (0.04, 0, H + 3.2), 0.034, 0.022)
    B = Blades()
    for i in range(3):
        fan(B, (0.03, 0, H + 2.60 + 0.20 * i), 6, 0.55 - 0.1 * i, 0.15, 260, 0, (0, -1, 0), (0, 0, 1) if i != 1 else (3, 1), RNG(6 + i), x=(np.cos(i * 1.05), np.sin(i * 1.05), 0))
    for a in (30, 150, 270):
        q = V_(np.cos(np.radians(a)) * 0.95, np.sin(np.radians(a)) * 0.95, H + 0.1)
        for k in range(3):
            B.add(q + V_(0.05 * k - 0.05, 0, 0), q + V_(0.07 * k - 0.07, 0, -0.62 + 0.07 * k), 0.13, (np.cos(np.radians(a)), np.sin(np.radians(a)), 0), 0.03, tone=k)

    def hat():
        C = Cards(3)
        thatch(C, lambda s, t: V_(np.cos(s * 6.2832) * (0.04 + 1.25 * (1 - t)), np.sin(s * 6.2832) * (0.04 + 1.25 * (1 - t)), H + 1.62 + 0.92 * t), 4, 9, colour=THATCH, inward=(0, 0, H), aged=1, seed=8)
        return C
    return Model({'wood': built(M, seed=4, char=marks(lambda pt: bands(pt, 1.2, 2.6, 0.18, ('ochre', None, 'kaolin')))), 'rope': ropes(J, 260), 'feathers': B.piece(plumage(B, FEATHERS))}, foliage=hat,
                 colliders=[box_col((0, 0, H - 0.02), (0.97, 0.92, 0.08))] + [cyl_col((np.cos(a) * 1.35, np.sin(a) * 1.35, 0.5), 0.12, 0.8) for a in np.radians([90, 210, 330])])


# ------------------------------------------------------------------ skins, screens, standards, posts
def skin_rack(kind=0):
    """Skins rubbed with red earth, drying. a: two on a long line of poles; b: one, pegged on a hoop, with a face of rings."""
    M, J, C, P = Members(5 + kind), [], Members(5), {}
    if kind == 0:
        W, Z = 1.45, 1.92
        for x in (-W, W):
            M.pole((x, -0.42, -0.15), (x * 0.97, 0.08, Z + 0.22), 0.040, 0.030).pole((x, 0.42, -0.15), (x * 0.97, -0.08, Z + 0.20), 0.040, 0.030)
            J.append(((x * 0.97, 0, Z + 0.02), (0, 0, 1), 0.070))
        M.pole((-W - 0.28, 0, Z + 0.05), (W + 0.28, 0, Z + 0.09), 0.040, 0.034)
        for i, (cx, w, h, sd) in enumerate(((-0.68, 0.60, 1.50, 3), (0.70, 0.54, 1.22, 8))):
            def fn(u, v, cx=cx, w=w, h=h, sd=sd):                          # thrown over the pole; legs hang at the corners
                a, s = 2 * u - 1, 1.18 * v - 0.18
                k = 1 - 0.26 * np.sin(np.pi * np.clip(v, 0, 1)) * np.abs(a) ** 2
                drop = h * s * (0.80 + 0.26 * np.abs(a) ** 2.5)
                return np.stack([cx + a * w * k, np.where(s < 0, 0.075 + 0.05 * s, -0.075 - 0.05 * np.sin(a * 5 + sd) * s), Z + 0.115 - np.abs(drop)], 1)
            pat = (lambda pt, cx=cx, i=i: (pt.blend(np.full(len(pt.v), 0.62), 'ochre'), pt.blend(rings(pt.x, pt.z, (cx, 1.15), 0.34, 3) * 0.9, 'kaolin' if i == 0 else 'ochre_dk'),
                                            pt.blend(zigzag(pt.x, pt.z, 1.62, 0.16, 0.18) * 0.85, 'ochre_dk')))
            P[f'skin_{i}'] = EnvPiece(surf=sheet(fn, (7, 8), (110, 150), 0.018, 0.02, sd, lambda u, v: 0.016 * fbm(np.stack([u * 6, v * 2.5, 0 * u], 1), 3, seed=sd)), mat='env_hide', paint=painted_hide(pat, sd), cage=0.03)
        cols = [box_col((0, 0, 1.0), (W, 0.10, 1.05))]
    else:
        zc, R = 1.28, 0.78
        M.curve([(np.cos(a) * R, 0, zc + np.sin(a) * R * 1.08) for a in np.linspace(0, 2 * np.pi, 13)], 0.028, n=2)
        for s in (-1, 1):
            M.pole((s * 0.98, 0.34, -0.15), (s * 0.34, 0.03, 2.42), 0.036, 0.028)
            J += [((s * 0.60, 0.05, 1.86), (0, 1, 0), 0.052)]
        for i in range(16):
            a = 2 * np.pi * i / 16
            C.pole((np.cos(a) * R * 0.82, -0.01, zc + np.sin(a) * R * 0.88), (np.cos(a) * R, 0, zc + np.sin(a) * R * 1.08), 0.007)

        def fn(u, v):
            r, a = 0.03 + 0.97 * v, u * 2 * np.pi
            k = 1 - 0.07 * np.cos(a * 16) * r ** 4
            return np.stack([np.cos(a) * r * R * 0.83 * k, -0.05 * (1 - r * r), zc + np.sin(a) * r * R * 0.89 * k], 1)
        pat = lambda pt: (pt.blend(np.full(len(pt.v), 0.55), 'ochre'), eyes(pt, pt.x, pt.z, zc + 0.12, 0.27, 0.21), pt.blend(zigzag(pt.x, pt.z, zc - 0.42, 0.16, 0.16) * (np.abs(pt.x) < 0.42) * 0.9, 'kaolin'), pt.blend((np.abs(pt.x) < 0.03) * (pt.z < zc + 0.1) * (pt.z > zc - 0.18) * 0.8, 'ochre_dk'))
        P['skin'] = EnvPiece(surf=sheet(fn, (20, 4), (220, 60), 0.014, 0.0, 4, lambda u, v: 0.010 * fbm(np.stack([np.cos(u * 6.28) * 3, np.sin(u * 6.28) * 3, v * 3], 1), 3, seed=2)), mat='env_hide', paint=painted_hide(pat, 4), cage=0.025)
        P['cord'] = cord_piece(C)
        cols = [box_col((0, 0.05, 1.15), (0.82, 0.12, 1.2))]
    return Model({'wood': built(M, seed=5 + kind), 'rope': ropes(J, 120), **P}, colliders=cols)


def painted_hide(pat, seed):
    base = hide([], seed=seed, spots=0.25)

    def rule(v, tags, faces=None):
        out = base(v, tags, faces)
        pt = Paint(v, tags, faces); pt.col, pt.rough = np.array(out[0]), np.array(out[1])
        before = pt.col.copy()
        pat(pt)
        worn = np.clip(0.45 + 1.4 * fbm(v * 7, 3, seed=seed + 40), 0, 1)[:, None] * 0.45     # the paint cracks and rubs off
        pt.col = pt.col * (1 - worn) + before * worn
        return pt.out()
    return rule


def screen(kind=0):
    """Woven screen between bent poles. a: a tall one with two eyes; b: a low broken one."""
    M, J, W, H = Members(8 + kind), [], (1.25, 1.10)[kind], (2.15, 1.45)[kind]
    n = 4
    for i, x in enumerate(np.linspace(-W, W, n)):
        lean = 0.05 * (-1) ** i
        M.pole((x, 0.05, -0.25), (x + lean, 0.03, H + (0.28, 0.45, 0.36, 0.15)[i]), 0.040, 0.026, bow=0.03)
        J += [((x + lean * z / H, 0.04, z), (0, 0, 1), 0.044) for z in (0.42, H - 0.20)]
    for z in (0.42, H - 0.20):
        M.pole((-W - 0.14, 0.095, z), (W + 0.14, 0.095, z + 0.04), 0.026)
    top = (lambda u: 0 * u) if kind == 0 else (lambda u: -0.55 * np.clip((u - 0.62) / 0.38, 0, 1) ** 1.3 - 0.05 * np.sin(u * 40) * (u > 0.6))
    fn = lambda u, v: np.stack([(2 * u - 1) * W, -0.02 - 0.06 * np.sin(u * 3 * np.pi) * np.sin(v * np.pi) + 0 * u, 0.10 + v * (H - 0.12 + top(u))], 1)
    if kind == 0:
        pat = lambda pt, a, b: (eyes(pt, a, b, 1.42, 0.50, 0.34), pt.blend(zigzag(a, b, 0.62, 0.30, 0.36) * 0.9, 'ochre'), pt.blend(((np.abs(b - 0.54) < 0.035) | (np.abs(b - 1.0) < 0.035)) * 0.85, 'ochre_dk'))
    else:
        pat = lambda pt, a, b: [pt.blend(zigzag(a, b, y, 0.26, 0.42) * 0.9, c) for y, c in ((0.30, 'ochre'), (0.64, 'kaolin'), (0.98, 'ochre'))]
    B = Blades(); fan(B, (-W + 0.05, 0.02, H + 0.15), 4, 0.42, 0.11, 80, 12, (0, -1, 0), (0, 1), RNG(9))
    return Model({'wood': built(M, seed=8 + kind, sides=5), 'rope': ropes(J, 300), 'mat': matting(fn, pat, (9, 6), (170, 140), seed=11 + kind), 'feathers': B.piece(plumage(B, FEATHERS))},
                 colliders=[box_col((0, 0.03, H / 2), (W + 0.05, 0.09, H / 2 + 0.05))])


def standard(kind=0):
    """Feather standard. a: a tall sun of feathers over a skull; b: a leaning whip of tiers."""
    M, J, B, C, rng = Members(12 + kind), [], Blades(), Members(1), RNG(12 + kind)
    if kind == 0:
        M.pole((0, 0, -0.35), (0, 0, 3.15), 0.045, 0.034, bow=0.02)
        M.curve([(np.cos(a) * 0.24, 0.0, 3.30 + np.sin(a) * 0.24) for a in np.linspace(0, 2 * np.pi, 9)], 0.024, n=2)
        for i in range(17):
            a = np.radians(-40 + 260 * i / 16)
            d = V_(np.cos(a), 0, np.sin(a))
            B.add(V_(0, 0, 3.30) + d * 0.22, V_(0, 0, 3.30) + d * (0.98 if i % 2 else 0.78) * rng.uniform(0.94, 1.05), 0.17, (0, -1, 0), 0.05 * (-1) ** i, tone=i % 2)
        for x in (-0.13, 0, 0.13):
            B.add((x, -0.05, 2.62), (x * 1.6, -0.09, 1.98 + abs(x)), 0.12, (0, -1, 0), 0.02, tone=3)
        J += [((0, 0, 2.98), (0, 0, 1), 0.050), ((0, 0, 2.62), (0, 0, 1), 0.052)]
        sk = lambda: human_skull((0, -0.055, 3.29), 1.12, R=rx(4))
        top = 3.3
    else:
        P = [(0, 0, -0.35), (0.04, 0, 1.2), (0.22, 0, 2.5), (0.72, 0, 3.5), (1.25, 0, 3.86)]
        M.curve(P, 0.046, 0.012, n=5)
        S = spline(np.array(P), 8)
        for k, j in enumerate((14, 18, 22, 25, 28)):
            c = S[j]
            for i in range(5):
                a = np.radians(200 + 140 * i / 4)
                B.add(c, c + V_(np.cos(a) * 0.30, 0.05 * (i - 2), np.sin(a) * (0.55 - 0.05 * k)), 0.12, (0, -1, 0.2), 0.04, tone=(k + i) % 2 * (1 if k != 2 else 3))
            J.append((tuple(c), tuple(S[j + 1] - S[j]), 0.032))
        C.pole(S[-1], S[-1] - UP3 * 0.62, 0.006)
        sk = lambda: U(beast_jaw(S[-1] - UP3 * 0.62 + V_(-0.12, 0, 0), S[-1] - UP3 * 0.70 + V_(0.12, 0, 0), (0, 0, 1), 0.8))
        top = 2.0
    out = {'wood': built(M, seed=12 + kind, char=marks(lambda pt: bands(pt, 0.6, 2.3, 0.15, ('ochre', None, 'kaolin', None, 'gold_earth', None)))), 'rope': ropes(J, 60 * len(J)), 'feathers': B.piece(plumage(B, FEATHERS)), 'bones': bones(sk, 420, 0.005)}
    if C.m:
        out['cord'] = cord_piece(C)
    return Model(out, colliders=[cyl_col((0.02, 0, 1.1), 0.07, 1.3)])


def post(kind=0):
    """Painted post: a crooked trunk, never straightened. a: forked, with skulls in the fork; b: a short one, bound with cord and jaws."""
    M, J = Members(16 + kind), []
    if kind == 0:
        M.curve([(0, 0, -0.4), (0.06, 0.02, 0.8), (-0.05, 0, 1.6), (0.02, 0, 2.2)], 0.135, 0.105, n=4)
        M.curve([(0.0, 0, 2.1), (0.22, 0, 2.55), (0.30, 0.02, 3.15)], 0.085, 0.045, n=3).curve([(0.0, 0, 2.1), (-0.24, 0, 2.45), (-0.42, 0, 2.85)], 0.075, 0.040, n=3)
        J += [((0.0, 0, 2.0), (0, 0, 1), 0.115), ((-0.04, 0, 1.5), (0, 0, 1), 0.125)]
        bn = lambda: U(human_skull((0.0, -0.05, 2.42), 1.1, R=rx(6)), human_skull((-0.05, -0.17, 1.78), 1.0, R=rx(-6) @ rz(8), jaw=True))
        cols, B = [cyl_col((0, 0, 1.1), 0.15, 1.3)], Blades()
        fan(B, (0.31, 0, 3.05), 4, 0.48, 0.12, 90, 0, (0, -1, 0), (0, 1), RNG(2)); fan(B, (-0.42, 0, 2.78), 3, 0.40, 0.11, 70, 20, (0, -1, 0), (1, 0), RNG(3))
    else:
        M.curve([(0, 0, -0.4), (-0.05, 0.03, 0.5), (0.05, 0, 1.1), (0.0, 0, 1.62)], 0.150, 0.120, n=4)
        J += [((0.01, 0, z), (0, 0, 1), 0.135) for z in (0.72, 1.30)]
        bn = lambda: U(beast_jaw((-0.17, -0.10, 1.02), (0.06, -0.17, 0.96), (0, -0.3, 1), 1.1), beast_jaw((0.17, -0.10, 1.50), (-0.06, -0.15, 1.44), (0, -0.3, 1), 1.0))
        cols, B = [cyl_col((0, 0, 0.75), 0.16, 0.95)], Blades()
        fan(B, (0, 0, 1.58), 6, 0.46, 0.13, 150, 0, (0, -1, 0), (0, 3, 1), RNG(4))
    pat = marks(lambda pt: (bands(pt, 0.35, 2.0, 0.13, ('ochre', 'kaolin', 'ochre', 'ochre_dk', 'gold_earth'), wobble=0.03, amount=0.9), pt.blend((pt.z > 2.45) * 0.75, 'ochre')))
    return Model({'wood': built(M, base='grey_wood', seed=16 + kind, sides=8, char=pat, wear=0.018), 'rope': ropes(J, 120), 'bones': bones(bn, 760, 0.0055), 'feathers': B.piece(plumage(B, FEATHERS))}, colliders=cols)


# ------------------------------------------------------------------ the cage, the paint place, the hearth
def cage(R=1.12, H=2.25):
    """Like a cage for a big bird: saplings bent to one knot, hoops, a red band painted all round, feathers where the ropes meet. Somebody has scratched the bars inside."""
    M, J, n = Members(20), [], 14
    for i in range(n):
        a = 2 * np.pi * (i + 0.5) / n
        d = V_(np.cos(a), np.sin(a), 0)
        M.curve([d * R * 1.02 - UP3 * 0.25, d * R * 1.06 + UP3 * 0.7, d * R * 0.96 + UP3 * 1.45, d * R * 0.52 + UP3 * 2.05, d * 0.05 + UP3 * H], 0.036, 0.024, n=2)
        M.curve([d * 0.05 + UP3 * (H - 0.04), d * 0.16 + UP3 * (H + 0.38 + 0.05 * (i % 3))], 0.022, 0.012, n=1)
    for z, r in ((0.22, 1.07), (0.95, 1.08), (1.55, 0.94)):
        M.curve([(np.cos(a) * r * R, np.sin(a) * r * R, z + 0.02 * np.sin(3 * a)) for a in np.linspace(0, 2 * np.pi, 13)], 0.032, n=1)
        J += [((np.cos(a) * r * R, np.sin(a) * r * R, z), (0, 0, 1), 0.046) for a in 2 * np.pi * (np.arange(0, n, 2) + 0.5) / n]
    J.append(((0, 0, H + 0.02), (0, 0, 1), 0.10))
    B = Blades()
    for k in range(6):
        a = 2 * np.pi * k / 6
        d = V_(np.cos(a), np.sin(a), 0)
        B.add(d * 0.12 + UP3 * (H + 0.05), d * 0.52 + UP3 * (H - 0.38), 0.13, d + UP3, 0.04, tone=k % 2)
    bits = lambda: U(long_bone((-0.45, 0.32, 0.03), (-0.10, 0.50, 0.03), 0.014), long_bone((0.30, -0.42, 0.03), (0.52, -0.16, 0.03), 0.012), rib((0.3, 0.42, 0.03), 0.13, 0.10, 0.008, 150, R=rx(82)))
    return Model({'wood': built(M, base='grey_wood', seed=20, sides=5, char=marks(lambda pt: (bands(pt, 0.98, 1.52, 0.18, ('ochre', 'kaolin', 'ochre')), pt.blend((pt.z > H - 0.1) * 0.7, 'ochre')))),
                  'rope': ropes(J, 640), 'feathers': B.piece(plumage(B, FEATHERS)), 'bones': bones(bits, 200)},
                 colliders=[cyl_col((0, 0, H / 2), R + 0.08, H / 2 + 0.05)])


def ochre_bench():
    """Where the red earth is ground: a hollowed slab, a round stone, bowls and heaps of colour, prints of the hands that were wiped here."""
    slab_ = lambda: SUB(boulder((0.78, 0.46, 0.24), (0, 0, 0.16), 14, seed=5, grain=0.008), U(ellipsoid((-0.12, 0, 0.42), (0.36, 0.20, 0.10)), k=0.02), k=0.02)
    rng = RNG(21)
    heaps = [(0.98, 0.30, 0.20, 0), (1.12, -0.12, 0.15, 1), (-0.96, 0.34, 0.17, 2)]
    bowls = [(0.42, -0.62, 0), (0.06, -0.72, 1), (-0.42, -0.60, 2)]
    prof = [(0.05, -0.01), (0.11, 0.03), (0.145, 0.10), (0.13, 0.10), (0.09, 0.05)]

    def stone_marks(pt):
        pt.blend((pt.z > 0.22) * np.clip(1.25 - np.hypot((pt.x + 0.12) / 0.5, pt.y / 0.32), 0, 1) * 1.5, 'ochre')
        for x, t, l in ((0.30, 12, False), (-0.45, -20, True)):
            pt.blend(hand(pt.x, pt.z, (x, 0.10), 0.18, t, l) * (pt.y < 0) * 0.9, 'ochre')
    heap_col = lambda pt: [pt.blend((np.hypot(pt.x - x, pt.y - y) < r * 1.8) * 1.0, ('ochre', 'gold_earth', 'kaolin')[k]) for x, y, r, k in heaps]
    bowl_col = lambda pt: [pt.blend((np.hypot(pt.x - x, pt.y - y) < 0.105) * (pt.z > 0.035) * 0.95, ('ochre', 'kaolin', 'gold_earth')[k]) for x, y, k in bowls]
    return Model({'slab': EnvPiece(sdf=slab_, budget=420, lo_step=0.010, cage=0.025, paint=stone('sandstone', mossy=0, lichen=0.05, streaks=0, extra=stone_marks)),
                  'mano': EnvPiece(sdf=lambda: ellipsoid((-0.06, 0.02, 0.385), (0.17, 0.065, 0.055), R=rz(24)), budget=70, lo_step=0.007, paint=stone('basalt', mossy=0, lichen=0, streaks=0, extra=lambda pt: pt.blend((pt.z < 0.38) * 0.8, 'ochre'))),
                  'heaps': EnvPiece(sdf=lambda: U(*[displace(cone((x, y, -0.02), (x + 0.01, y, r * 0.75), r, 0.02), lambda p: 0.016 * fbm(p * 14, 2)) for x, y, r, _ in heaps]), budget=210, lo_step=0.009, mat='env_clay', paint=plain('ochre', 'ochre_dk', 1.0, after=heap_col)),
                  'bowls': EnvPiece(sdf=lambda: U(*[turned(prof, c=(x, y, 0)) for x, y, _ in bowls]), low=lambda: merge(*[lathe(prof, 9, c=(x, y, 0)) for x, y, _ in bowls]), crisp=False, lo_step=0.006, mat='env_clay', paint=plain('clay', 'clay_dk', 0.9, after=bowl_col), cage=0.014)},
                 colliders=[box_col((0, 0, 0.18), (0.72, 0.40, 0.21))])


def hearth():
    """Their fire: a clay ring on a bed of red earth, forked sticks, a spit with nothing on it, and a stool too small for a grown man."""
    rng, M, F, J = RNG(23), Members(23), Members(24), []
    ring_ = lambda: displace(torus((0, 0, 0.10), 0.72, 0.13), lambda p: 0.03 * fbm(p * 5, 3, seed=3))
    bed = lambda: displace(ellipsoid((0, 0, -0.04), (0.70, 0.70, 0.11)), lambda p: 0.018 * fbm(p * 12, 2))
    for s in (-1, 1):
        M.pole((s * 1.05, 0.03, -0.2), (s * 1.02, 0, 1.00), 0.040, 0.034).pole((s * 1.02, 0, 0.92), (s * 1.02, 0.17, 1.20), 0.026, 0.018).pole((s * 1.02, 0, 0.92), (s * 1.02, -0.15, 1.17), 0.026, 0.018)
        J.append(((s * 1.02, 0, 0.90), (0, 0, 1), 0.046))
    M.pole((-1.35, 0, 1.03), (1.42, 0, 1.05), 0.030, 0.022)
    for a, z in ((20, 0.10), (85, 0.14), (150, 0.12), (-40, 0.16)):
        d = V_(np.cos(np.radians(a)), np.sin(np.radians(a)), 0)
        F.pole(-d * 0.45 + [0, 0, z], d * 0.55 + V_(0, 0, z + 0.10), 0.050, 0.040)
    glow = lambda pt: pt.blend((fbm(pt.v * 13, 3, seed=2) > 0.10) * np.clip(1.1 - np.hypot(pt.x, pt.y) / 0.6, 0, 1) * 1.6, (0.86, 0.32, 0.08))
    return Model({'ring': EnvPiece(sdf=ring_, budget=420, lo_step=0.012, mat='env_clay', cage=0.03, paint=plain('clay', 'clay_dk', 0.95, scale=5, after=lambda pt: (pt.blend(np.clip((0.70 - np.hypot(pt.x, pt.y)) / 0.1, 0, 1) * 0.85, 'char'), pt.blend((np.sin(np.arctan2(pt.y, pt.x) * 18) > 0.3) * (np.hypot(pt.x, pt.y) > 0.74) * 0.8, 'ochre'))),),
                  'bed': EnvPiece(sdf=bed, budget=90, lo_step=0.014, cage=0.03, paint=plain('ash', 'char', 1.0, scale=6, after=glow)), 'logs': built(F, seed=24, char=lambda pt: 1.35 - np.hypot(pt.x, pt.y) / 0.5),
                  'wood': built(M, seed=23, char=lambda pt: 0.7 * np.clip(1 - np.abs(pt.x) / 0.9, 0, 1)), 'rope': ropes(J, 80)},
                 colliders=[cyl_col((0, 0, 0.10), 0.82, 0.14), cyl_col((-1.03, 0, 0.5), 0.06, 0.6), cyl_col((1.03, 0, 0.5), 0.06, 0.6)], sockets={'hearth': ((0, 0, 0.42), (0, 0, 1))})


KIT = Kit('camp_second', palette=PALETTE, texture_res=4096, style={
    'tone': dict(steps=3, strength=0.12, warm=0.05, light=(0, 0, 1), top=0.05),
    'pixel': dict(res=2048, colors=80, contrast=1.08, saturation=1.10), 'outline': dict(width=0.012, color=(0.07, 0.035, 0.025))}, models={
    'hut_a': hut_a(), 'hut_b': hut_b(), 'walk': walk(), 'watch': watch(), 'skin_rack_a': skin_rack(0), 'skin_rack_b': skin_rack(1), 'screen_a': screen(0), 'screen_b': screen(1),
    'standard_a': standard(0), 'standard_b': standard(1), 'post_a': post(0), 'post_b': post(1), 'cage': cage(), 'ochre_bench': ochre_bench(), 'hearth': hearth()})
