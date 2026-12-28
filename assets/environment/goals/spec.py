"""What the side goals and the fires are made of (src/content/sides.js, FireSystem): banners on bent bamboo, war drums, temple bells in their frames,
garlanded hoops to run through, lamps, a torch, a brazier, a beacon fire, daubed stones for a circle, birds that show the place from afar.
Cloth is a model of its own with a socket `pin` (src/render/Cloth.js makes it wave)."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit.env import *
from charkit.env.signs import SIGNS
from charkit.env.emblems import decal
from charkit.env.statuary import metal

PAL = {**ENV_PALETTE,
       'bronze': (0.62, 0.42, 0.19), 'bronze_dk': (0.26, 0.33, 0.24), 'verdigris': (0.28, 0.47, 0.38), 'gold': (0.93, 0.68, 0.24), 'gold_dk': (0.62, 0.38, 0.12),
       'indigo': (0.09, 0.24, 0.48), 'indigo_dk': (0.05, 0.10, 0.23), 'sky': (0.36, 0.66, 0.82), 'saffron': (0.90, 0.56, 0.08), 'saffron_dk': (0.55, 0.25, 0.05),
       'linen': (0.84, 0.76, 0.58), 'linen_dk': (0.58, 0.47, 0.31), 'madder': (0.66, 0.09, 0.06), 'madder_dk': (0.30, 0.04, 0.05), 'plum': (0.23, 0.08, 0.21), 'plum_dk': (0.10, 0.04, 0.11),
       'flame': (0.96, 0.44, 0.08), 'ink': (0.07, 0.05, 0.06), 'chalk': (0.90, 0.88, 0.80), 'lacquer': (0.50, 0.08, 0.05), 'leaf': (0.20, 0.38, 0.12), 'leaf_lt': (0.42, 0.56, 0.18),
       'marigold': (0.97, 0.58, 0.06), 'jasmine': (0.94, 0.92, 0.80), 'hibiscus': (0.80, 0.10, 0.14), 'feather': (0.88, 0.88, 0.84), 'feather_dk': (0.16, 0.17, 0.20)}
use_palette(PAL)
RNG = np.random.default_rng


# ------------------------------------------------------------------ helpers
def tube_low(rows, sides=6, n=3):
    """Low mesh of a round chain through (x, y, z, r) rows."""
    S = spline(rows, n); P, r = S[:, :3], S[:, 3]
    T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
    a = 2 * np.pi * np.arange(sides) / sides
    up, v = None, []
    for p, t, k in zip(P, T, r):                                            # a frame carried along, so it never twists
        up = align_z(t)[:, 0] if up is None else nrm(up - (up @ t) * t)
        v.append(p + (np.cos(a)[:, None] * up + np.sin(a)[:, None] * np.cross(t, up)) * k * 1.06)
    m, f = len(P), []
    v = np.concatenate(v + [P[:1], P[-1:]])
    for j in range(m - 1):
        for i in range(sides):
            p, q = j * sides + i, j * sides + (i + 1) % sides
            f += [(p, q, q + sides), (p, q + sides, p + sides)]
    for i in range(sides):
        f += [(m * sides, (i + 1) % sides, i), (m * sides + 1, (m - 1) * sides + i, (m - 1) * sides + (i + 1) % sides)]
    return v.astype(np.float32), np.array(f, np.int32)


def along(rows, v, n=10):
    """How far along the chain (m) each point lies."""
    S = spline(rows, n)[:, :3]; s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(S, axis=0), axis=1))])
    best, out = np.full(len(v), np.inf), np.zeros(len(v))
    for a, b, l0 in zip(S[:-1], S[1:], s):
        d = b - a; L = np.linalg.norm(d); t = np.clip((v - a) @ d / L ** 2, 0, 1); e = np.linalg.norm(v - a - t[:, None] * d, axis=1)
        w = e < best; best[w] = e[w]; out[w] = l0 + t[w] * L
    return out


def cane(rows_list, sides=6, gap=0.36, base='bamboo_lt', aged=0.45, seed=0, low_n=3, rag=None):
    """Bent bamboo: swollen, darker rings at the joints, sun-bleached. rag: (z0, z1, colour) lacquered band."""
    def f(p):
        d = U(*[tube(r) for r in rows_list])(p); l = np.min([np.abs((along(r, p) / gap) % 1.0 - 0.5) for r in rows_list], axis=0) if len(rows_list) == 1 else np.abs((p[:, 2] / gap) % 1.0 - 0.5)
        return d - 0.006 * np.exp(-(l / 0.035) ** 2)

    def rule(v, tags, faces=None):
        pt = Paint(v, tags, faces).fill(base, rough=0.7)
        l = np.abs(((along(rows_list[0], v) if len(rows_list) == 1 else v[:, 2]) / gap) % 1.0 - 0.5)
        pt.blend((fbm(v * np.array([30, 30, 2.0]), 3, seed=seed) > 0.05) * 0.35, 'bamboo_dk').blend(np.clip(fbm(v * 1.3, 3, seed=seed + 1) + aged, 0, 1) * 0.75, 'palm_lt')
        pt.blend((l < 0.05) * 0.85, 'wood_dk').blend(((l > 0.05) & (l < 0.10)) * 0.5, 'linen')
        for z0, z1, c in rag or ():
            pt.where((v[:, 2] > z0) & (v[:, 2] < z1), c, rough=0.6)
        return wear(pt, edge=0.3, cavity=0.5, radius=0.012)
    return EnvPiece(sdf=lambda: f, low=lambda: merge(*[tube_low(r, sides, low_n) for r in rows_list]), lo_step=0.009, crisp=False, mat='env_wood', paint=rule, cage=0.025, density=0.8)


def tagged(f, d=0.004, **parts):
    """f, with its parts named for the paint. Call it inside a piece's sdf lambda: tags belong to the piece that is being meshed."""
    for n, g in parts.items():
        tag(n, offset(g, d))
    return f


def cloth(fn, lo, paint, hi=None, ragged=0.012, seed=0, amp=0.007, density=1.0):
    crease = lambda u, v: amp * (1 - 2 * np.abs(fbm(np.stack([u * 4, v * 5, 0 * u], 1), 3, seed=seed)))
    return EnvPiece(surf=sheet(fn, lo, hi or (260, 260), 0.016, ragged, seed, crease), mat='env_fungus', paint=paint, cage=0.022, density=density)


def dyed(pt, base, dark, light=None, seed=0):
    """Hand-dyed, sun-bleached, woven."""
    v = pt.v
    pt.fill(base, rough=0.95)
    pt.blend(np.clip(fbm(v * 2.2, 4, seed=seed) * 1.5, 0, 1) * 0.55, dark)
    pt.blend((fbm(v * np.array([3, 3, 60.0]), 2, seed=seed + 1) > 0.12) * 0.16, dark).blend((fbm(v * np.array([60.0, 3, 3]), 2, seed=seed + 2) > 0.14) * 0.14, light or 'linen')
    return pt


# ------------------------------------------------------------------ banners
Z0, Z1, LEN, NOTCH = 2.25, 4.85, 2.15, 0.50                                   # m: the cloth's lower and upper edge, its length off the pole, how deep the swallow tail is cut
X0 = 0.055
DYE = {  # ground, its shade, border, sign, second colour, streamers
    'race': ('indigo', 'indigo_dk', 'indigo_dk', 'linen', 'sky', 'sky'), 'bells': ('saffron', 'saffron_dk', 'madder_dk', 'madder_dk', 'linen', 'linen'),
    'carry': ('linen', 'linen_dk', 'lacquer', 'ink', 'lacquer', 'lacquer'), 'waves': ('madder', 'madder_dk', 'ink', 'linen', 'saffron', 'saffron'),
    'guard': ('plum', 'plum_dk', 'flame', 'flame', 'marigold', 'flame')}


def banner(kind, seed):
    ground, shade, border, sign, second, tail = DYE[kind]
    reach = lambda v: LEN - NOTCH * (1 - np.abs(2 * v - 1)) ** 0.85
    fn = lambda u, v: np.stack([X0 + u * reach(np.clip(v, 0, 1)), 0 * u, Z0 + v * (Z1 - Z0) - 0.10 * u * (1 - v)], 1)
    img = SIGNS[kind]()

    def paint(P, tags, faces=None):
        pt = dyed(Paint(P, tags, faces), ground, shade, seed=seed)
        x, z = P[:, 0] - X0, P[:, 2]
        v = np.clip((z - Z0) / (Z1 - Z0), 0, 1); u = np.clip(x / reach(v), 0, 1); e = reach(v) - x                          # e: m to the free edge
        # a row of long triangles (tumpal) along the top and the bottom, a woven band by the pole
        for t in (v * (Z1 - Z0), (1 - v) * (Z1 - Z0)):
            tri = np.abs(((x / 0.17) % 1.0) * 2 - 1)
            pt.where(t < 0.36, border); pt.where((t > 0.09) & (t < 0.33) & (tri < (0.33 - t) / 0.24), sign if sign != border else second); pt.where((t > 0.13) & (t < 0.24) & (tri < (0.24 - t) / 0.24), border)
            pt.where((t > 0.36) & (t < 0.395), second)
        mid = (v * (Z1 - Z0) > 0.395) & ((1 - v) * (Z1 - Z0) > 0.395)
        pt.where(mid & (x < 0.13), border); pt.where(mid & (x > 0.035) & (x < 0.095) & ((z / 0.11) % 1.0 < 0.5), second); pt.where(mid & (x > 0.13) & (x < 0.155), second)
        pt.where(e < 0.17, border); pt.where((e < 0.17) & (e > 0.145), second); pt.where((e < 0.125) & ((z / 0.075) % 1.0 < 0.5), second if second != 'linen' else sign)     # knotted tassels
        k = decal(img, x, z - 2.80, (0.17, 0.0, 1.50, 1.42))
        rub = fbm(P * 9.0, 3, seed=seed + 5) > 0.44                                                                   # the paint is worn off in places
        for i, c in ((3, 'ink' if ground != 'plum' else 'plum_dk'), (1, sign), (2, second)):
            if not (i == 3 and sign == 'ink'):
                pt.where((k == i) & ~rub, c)
        if sign == 'ink':
            pt.where((k == 1) & ~rub, 'ink')
        pt.blend(np.clip((x - 0.9) / 1.2, 0, 1) * 0.22, 'linen').blend(np.clip(0.30 - v, 0, 1) * 0.9 * (fbm(P * 4, 3, seed=seed + 6) > -0.1), 'soil')
        return wear(pt, edge=0.15, cavity=0.5, radius=0.02, mottle=0.05)

    def ribbon(z, L, w, drop):
        return lambda u, v: np.stack([X0 + u * L, 0 * u + 0.012, z + (v - 0.5) * w * (1 - 0.55 * u) - drop * u], 1)

    def tail_paint(P, tags, faces=None):
        pt = dyed(Paint(P, tags, faces), tail, shade if tail != 'linen' else 'linen_dk', seed=seed + 9)
        x = P[:, 0]; pt.where((x / 0.42) % 1.0 < 0.13, border)
        return wear(pt, edge=0.1, cavity=0.4, radius=0.02, mottle=0.05)
    return Model({'cloth': cloth(fn, (14, 8), paint, seed=seed), 'tail_a': cloth(ribbon(5.06, 2.9, 0.17, 0.10), (14, 1), tail_paint, (300, 20), 0, seed + 1, 0.003, 0.7),
                  'tail_b': cloth(ribbon(5.27, 2.1, 0.14, 0.02), (11, 1), tail_paint, (260, 20), 0, seed + 2, 0.003, 0.7)},
                 sockets={'pin': ((X0 + 0.02, 0, Z0), (1, 0, 0)), 'cloth': ((LEN, 0.24, 1.0), (0, 0, 0))})


POLE = [(0, 0, -0.45, 0.060), (0.01, 0, 0.9, 0.057), (-0.01, 0, 2.3, 0.050), (0, 0, 3.7, 0.043), (0, 0, 5.0, 0.035), (0.10, 0, 5.75, 0.027), (0.42, 0, 6.35, 0.020), (0.88, 0, 6.60, 0.014), (1.28, 0, 6.52, 0.010)]
TIP = (1.28, 0, 6.50)


def banner_pole():
    """Bamboo bent over by its own weight, wedged in a heap of stones; a carved sun wheel, shells and a tassel hang from the tip."""
    rng = RNG(3)
    heap = [boulder((0.19 * rng.uniform(0.8, 1.25), 0.15, 0.13), (np.cos(a) * 0.21, np.sin(a) * 0.21, 0.04 + 0.05 * (i % 2)), 13, seed=30 + i, grain=0.006) for i, a in enumerate(np.linspace(0, 6.283, 7)[:-1])]
    x, _, z = TIP
    y90 = rot((1, 0, 0), 90)
    wheel = [torus((x, 0, z - 0.34), 0.135, 0.020, R=y90), ellipsoid((x, 0, z - 0.34), (0.045, 0.030, 0.045))] + [capsule((x, 0, z - 0.34), (x + np.cos(a) * 0.135, 0, z - 0.34 + np.sin(a) * 0.135), 0.011) for a in np.arange(8) * np.pi / 4]
    petals_ = [ellipsoid((x + np.cos(a) * 0.170, 0, z - 0.34 + np.sin(a) * 0.170), (0.034, 0.012, 0.022), rot((0, 1, 0), -np.degrees(a))) for a in np.arange(12) * np.pi / 6]
    cord = [capsule((x, 0, z + 0.03), (x, 0, z - 0.20), 0.008), capsule((x, 0, z - 0.48), (x, 0, z - 0.60), 0.008), sphere((x, 0, z - 0.60), 0.035)]
    tassel = displace(cone((x, 0, z - 0.62), (x, 0, z - 0.98), 0.030, 0.060), folds(60, 0.012, along=(0, 0, 1)))
    J = [((0, 0, zz), (0, 0, 1), r) for zz, r in ((Z0 + 0.06, 0.052), (Z0 + 0.72, 0.049), (Z0 + 1.38, 0.046), (Z0 + 2.0, 0.043), (Z1 - 0.05, 0.039), (5.06, 0.037), (5.27, 0.036))]
    return Model({'pole': cane([POLE], 7, seed=1, rag=((1.50, 1.58, 'lacquer'), (1.62, 1.66, 'gold_dk'), (1.70, 1.78, 'lacquer'))), 'rope': ropes(J, 330, 0.012, 4),
                  'stones': EnvPiece(sdf=lambda: U(*heap), budget=260, lo_step=0.012, paint=stone('basalt', mossy=0.5, lichen=0.3, streaks=0), cage=0.03),
                  'finial': EnvPiece(sdf=lambda: tagged(U(*wheel, *petals_, *cord, tassel, k=0.004), wheel=U(*wheel, *petals_), tassel=tassel), budget=620, lo_step=0.007, mat='env_wood', cage=0.014, density=1.5,
                                     paint=plain('lacquer', 'madder_dk', 0.7, scale=9, tagged={'wheel': ('gold', 0.6), 'tassel': ('madder', 0.95)}))},
                 colliders=[cyl_col((0, 0, 1.2), 0.09, 1.3)], sockets={'tip': (TIP, (0, 0, -1))})


# ------------------------------------------------------------------ drums
def drum_great():
    """A felled trunk, hollowed, with a buffalo hide on either end, slung in a lacquered frame between two carved posts. Its painted head faces -Y."""
    C, R, L = np.array((0, 0, 1.28)), 0.70, 0.62
    lay = rot((1, 0, 0), 90)                                                # turned axis z -> -y
    prof = [(R * 0.86, -L), (R * 0.95, -L * 0.72), (R * 1.05, 0), (R * 0.95, L * 0.72), (R * 0.86, L)]
    P = np.array([(x, z) for x, z in spline(np.array(prof), 4)])
    shell_ = turned([tuple(p) for p in P], c=C, R=lay)
    head = U(*[turned([(R * 0.80, s * L - 0.012), (R * 0.885, s * L - 0.03), (R * 0.90, s * L), (R * 0.86, s * (L + 0.020) if s > 0 else s * L + 0.02)] if s > 0 else [(R * 0.86, -L - 0.022), (R * 0.90, -L), (R * 0.885, -L + 0.03), (R * 0.80, -L + 0.012)], c=C, R=lay) for s in (-1, 1)])
    pegs, laces = [], []
    for s in (-1, 1):
        for a in np.arange(18) * 2 * np.pi / 18:
            d = np.array((np.cos(a), 0, np.sin(a))); pegs.append(capsule(C + d * R * 0.93 + [0, s * (L - 0.10), 0], C + d * R * 1.02 + [0, s * (L - 0.13), 0], 0.021))
    for i in range(18):
        a, b = [2 * np.pi * (i + k) / 18 for k in (0, 0.5)]; c = 2 * np.pi * (i + 1) / 18
        p = lambda t, y, r: C + np.array((np.cos(t) * r, y, np.sin(t) * r))
        laces += [chain([p(a, -L + 0.12, R * 0.97), p(b, 0, R * 1.065), p(c, L - 0.12, R * 0.97)], [0.011] * 3), chain([p(c, -L + 0.12, R * 0.97), p(b, 0, R * 1.065), p(a, L - 0.12, R * 0.97)], [0.011] * 3)]

    def skin(v, tags, faces=None):
        pt = Paint(v, tags, faces).fill('lacquer', rough=0.6)
        th, r = np.arctan2(v[:, 2] - C[2], v[:, 0]), np.hypot(v[:, 0], v[:, 2] - C[2]); y = v[:, 1]
        pt.blend((fbm(np.stack([th * 9, y * 1.5, r], 1), 3) > 0.05) * 0.45, 'madder_dk')
        for y0 in (-0.22, 0.22):                                            # gilt bands of lozenges round the barrel
            pt.where(np.abs(y - y0) < 0.055, 'ink'); pt.where((np.abs(y - y0) < 0.055) & (np.abs(((th / (2 * np.pi) * 26) % 1) * 2 - 1) + np.abs(y - y0) / 0.050 < 0.85), 'gold')
        s = pt.tag('skin'); face = s | (np.abs(np.abs(y) - L) < 0.03) & (r < R * 0.84)
        pt.where(face, 'hide_lt', rough=0.9); pt.blend(face * (fbm(v * 5, 4) > 0.0) * 0.4, 'hide').blend(face * np.clip(1 - r / 0.22, 0, 1) * 0.6, 'hide_dk')
        ring = lambda a, b: face & (r > a) & (r < b)
        pt.where(ring(0.50, 0.535), 'madder_dk'); pt.where(ring(0.40, 0.49) & (np.abs(((th / (2 * np.pi) * 20) % 1) * 2 - 1) < (0.49 - r) / 0.09), 'madder_dk')
        spiral = (np.sin(th * 3 + r * 26) > 0.35) & ring(0.17, 0.355); pt.where(spiral, 'madder'); pt.where(ring(0.375, 0.395), 'ink')
        pt.where(pt.tag('peg'), 'wood_dk').where(pt.tag('lace'), 'rope')
        return wear(pt, edge=0.45, cavity=0.7, radius=0.02)
    low = lambda: merge(lathe([tuple(p) for p in spline(np.array([(a * 1.015, z) for a, z in prof]), 1)] , 18, c=C, R=lay))
    M, J = Members(4), []
    for s in (-1, 1):
        for y in (-0.46, 0.46):
            M.pole((s * 0.98, y, -0.12), (s * 0.90, y * 0.72, 1.52), 0.062, 0.055)
        M.pole((s * 0.96, -0.62, 0.40), (s * 0.96, 0.62, 0.40), 0.048); M.pole((s * 0.91, -0.50, 1.20), (s * 0.91, 0.50, 1.20), 0.055)
        J += [((s * 0.955, y * 0.93, 0.40), (0, 0, 1), 0.075) for y in (-0.46, 0.46)] + [((s * 0.915, y * 0.8, 1.20), (0, 0, 1), 0.072) for y in (-0.46, 0.46)]
    for y in (-0.40, 0.40):
        M.pole((-1.12, y, 0.50), (1.12, y, 0.50), 0.050); M.pole((-0.95, y, 0.52), (-0.42, y, 0.70), 0.05); M.pole((0.95, y, 0.52), (0.42, y, 0.70), 0.05)
    horns = [tube([(s * 0.90, y * 0.72, 1.46, 0.062), (s * 0.92, y * 0.74, 1.66, 0.075), (s * 1.02, y * 0.80, 1.86, 0.058), (s * 1.17, y * 0.88, 1.98, 0.036), (s * 1.24, y * 0.90, 2.12, 0.012)]) for s in (-1, 1) for y in (-0.46, 0.46)]
    beads = [torus((s * 0.905, y * 0.725, 1.50), 0.066, 0.022) for s in (-1, 1) for y in (-0.46, 0.46)]
    B = Members(6).pole((0.72, -0.78, 0.02), (0.30, -0.66, 0.86), 0.024, 0.020).pole((1.22, -0.30, 0.02), (1.02, -0.52, 0.92), 0.024, 0.020)
    knobs = lambda: displace(U(ellipsoid((0.28, -0.655, 0.93), (0.085, 0.085, 0.11)), ellipsoid((1.005, -0.535, 0.99), (0.085, 0.085, 0.11))), folds(34, 0.008, across=(0, 0, 1), stretch=4))
    return Model({'shell': EnvPiece(sdf=lambda: tagged(U(shell_, head, *pegs, *laces, k=0.004), peg=U(*pegs), lace=U(*laces), skin=head), low=low, crisp=False, lo_step=0.011, mat='env_clay', paint=skin, cage=0.05, density=1.5),
                  'frame': built(M, seed=4, base='wood_dk', mossy=0.12, sides=7), 'rope': ropes(J, 420, 0.014, 4),
                  'horns': EnvPiece(sdf=lambda: tagged(U(*horns, *beads, k=0.006), bead=U(*beads)), budget=420, lo_step=0.011, mat='env_wood', paint=plain('lacquer', 'madder_dk', 0.7, tagged={'bead': ('gold', 0.5)}, after=lambda pt: pt.where(pt.z > 1.98, 'bone')), cage=0.02),
                  'sticks': built(B, seed=6), 'knobs': EnvPiece(sdf=knobs, budget=180, lo_step=0.008, mat='env_rope', paint=plain('linen', 'hide_dk', 0.95), cage=0.016)},
                 colliders=[box_col((0, 0, 1.0), (1.02, 0.62, 1.0))])


def drum_small():
    """A pot-bellied hand drum on three legs, tilted toward the player."""
    R = rot((1, 0, 0), 24); at_ = lambda p: R @ np.asarray(p, float) + [0, 0, 0.42]
    prof = [(0.10, -0.26), (0.20, -0.20), (0.285, -0.02), (0.295, 0.10), (0.255, 0.23), (0.245, 0.27)]
    body = moved(turned([tuple(p) for p in spline(np.array(prof), 5)] + [(0.245, 0.275)]), R, (0, 0, 0.42))
    skin = moved(turned([(0.262, 0.21), (0.272, 0.235), (0.262, 0.285), (0.235, 0.292)]), R, (0, 0, 0.42))
    cords = [capsule(at_((np.cos(a) * 0.272, np.sin(a) * 0.272, 0.21)), at_((np.cos(b) * 0.20, np.sin(b) * 0.20, -0.19)), 0.007) for i in range(14) for a, b in ((2 * np.pi * i / 14, 2 * np.pi * (i + 0.5) / 14), (2 * np.pi * i / 14, 2 * np.pi * (i - 0.5) / 14))]
    cords = [INT(U(*cords), offset(body, 0.05))]
    M = Members(8)
    for a in np.radians([90, 210, 330]):
        d = np.array((np.cos(a), np.sin(a), 0)); M.pole(d * 0.40 + [0, 0, -0.06], d * 0.20 + [0, 0, 0.42], 0.028, 0.024)

    def after(pt):
        q = (pt.v - [0, 0, 0.42]) @ R; r = np.hypot(q[:, 0], q[:, 1]); s = pt.tag('skin') | (q[:, 2] > 0.262)
        pt.where(s, 'hide_lt').blend(s * (r < 0.09) * 0.9, 'madder_dk').blend(s * (np.abs(r - 0.15) < 0.012) * 0.9, 'madder_dk'); pt.where((np.abs(q[:, 2] - 0.05) < 0.03) & ~pt.tag('cord'), 'saffron')
    return Model({'drum': EnvPiece(sdf=lambda: tagged(U(body, skin, *cords, k=0.004), skin=skin, cord=U(*cords)), low=lambda: lathe([(0.11, -0.262), (0.205, -0.20), (0.292, -0.02), (0.30, 0.10), (0.268, 0.22), (0.268, 0.290)], 14, c=(0, 0, 0.42), R=R), crisp=False, lo_step=0.007, mat='env_clay',
                                   paint=plain('clay', 'clay_dk', 0.8, tagged={'cord': ('rope', 0.9)}, after=after), cage=0.03, density=1.3), 'legs': built(M, seed=8, base='wood_dk')})


# ------------------------------------------------------------------ bells
def bell():
    """A cast temple bell: petals on the shoulder, bosses, two bands, a flared lip; it hangs from its loop at the origin."""
    prof = [(0.045, -0.105), (0.115, -0.125), (0.168, -0.185), (0.188, -0.29), (0.205, -0.42), (0.236, -0.52), (0.268, -0.575)]
    S = [tuple(p) for p in spline(np.array(prof), 5)]
    out = turned(S[::-1] + [(0.0, -0.100)])
    out = turned([(0.268, -0.585)] + S[::-1])
    hole = turned([(0.240, -0.62), (0.232, -0.57), (0.185, -0.46), (0.160, -0.26), (0.09, -0.17), (0.01, -0.16)])
    leafy = displace(out, lambda p: -0.013 * np.abs(np.cos(np.arctan2(p[:, 1], p[:, 0]) * 6)) * smooth01((p[:, 2] + 0.215) / 0.02) * (p[:, 2] < -0.10))
    rings = [torus((0, 0, z), r, w) for z, r, w in ((-0.222, 0.178, 0.011), (-0.255, 0.184, 0.007), (-0.435, 0.208, 0.010), (-0.468, 0.216, 0.007), (-0.565, 0.262, 0.013))]
    boss = [sphere((np.cos(a) * 0.196, np.sin(a) * 0.196, z), 0.017) for z in (-0.31, -0.375) for a in np.arange(12) * np.pi / 6 + (0.26 if z < -0.35 else 0)]
    loop = [torus((0, 0, -0.045), 0.050, 0.017, R=rot((1, 0, 0), 90)), tube([(0.075, 0, -0.115, 0.022), (0.085, 0, -0.07, 0.020), (0.060, 0, -0.035, 0.013), (0.10, 0, -0.02, 0.006)]), tube([(-0.075, 0, -0.115, 0.022), (-0.085, 0, -0.07, 0.020), (-0.060, 0, -0.035, 0.013), (-0.10, 0, -0.02, 0.006)])]
    shape = lambda: tagged(SUB(U(leafy, *rings, *boss, *loop, k=0.006), hole, k=0.003), mouth=hole)
    low = lambda: merge(lathe([(0.225, -0.50), (0.243, -0.585), (0.278, -0.588), (0.274, -0.560), (0.226, -0.47), (0.205, -0.32), (0.190, -0.20), (0.125, -0.125), (0.055, -0.100)], 16), tube_low([(-0.062, 0, -0.11, 0.024), (-0.058, 0, -0.03, 0.019), (0, 0, 0.012, 0.018), (0.058, 0, -0.03, 0.019), (0.062, 0, -0.11, 0.024)], 5, 2))
    clap = Members(9).pole((0, 0, -0.17), (0, 0, -0.60), 0.012)
    green = metal('gold', 'bronze', tagged={'mouth': ('bronze_dk', 0.2)}, shine=0.55)

    def paint(v, tags, faces=None):
        col, r, m, a = green(v, tags, faces); w = np.clip(fbm(v * np.array([14, 14, 4.0]), 3, seed=4) * 2.2 - 0.25, 0, 0.75) * (tags != 'mouth')
        col = col * (1 - w[:, None]) + np.array(PAL['verdigris']) * w[:, None]
        return col, r, m * (1 - w), a
    return Model({'bell': EnvPiece(sdf=shape, low=low, crisp=False, lo_step=0.0055, mat='env_clay', paint=paint, cage=0.03, density=1.6),
                  'clapper': EnvPiece(sdf=lambda: U(clap.sdf(0), ellipsoid((0, 0, -0.62), (0.045, 0.045, 0.055))), budget=90, lo_step=0.006, mat='env_clay', paint=metal('bronze_dk', 'char', shine=0.3), cage=0.012)})


HOOK = 4.0


def bell_frame():
    """Two leaning posts and a beam with upturned, carved ends (stretched in the game to the bell's height). The bell hangs at z = 4."""
    M, J = Members(10), []
    for s in (-1, 1):
        M.pole((s * 0.86, 0, -0.5), (s * 0.60, 0, 4.36), 0.062, 0.046, bow=0.02)
        M.pole((s * 0.95, 0.55, -0.4), (s * 0.69, 0.03, 2.55), 0.040, 0.034); M.pole((s * 0.38, 0, 4.20), (s * 0.68, 0, 3.62), 0.028)
        J += [((s * 0.61, 0, 4.20), (0, 0, 1), 0.064), ((s * 0.70, 0.015, 2.46), (0, 0, 1), 0.066), ((s * 0.675, 0, 3.66), (0, 0, 1), 0.054)]
    M.pole((-0.74, 0, 0.62), (0.74, 0, 0.66), 0.036)
    J += [((s * 0.80, 0, 0.64), (0, 0, 1), 0.066) for s in (-1, 1)] + [((0, 0, 4.20), (1, 0, 0), 0.055)]
    beam = [(-1.22, 0, 4.62, 0.014), (-1.08, 0, 4.42, 0.034), (-0.84, 0, 4.24, 0.048), (-0.4, 0, 4.20, 0.050), (0, 0, 4.19, 0.050), (0.4, 0, 4.20, 0.050), (0.84, 0, 4.24, 0.048), (1.08, 0, 4.42, 0.034), (1.22, 0, 4.62, 0.014)]
    curl = [torus((s * 1.02, 0, 4.48), 0.060, 0.018, R=rot((1, 0, 0), 90)) for s in (-1, 1)]

    def bp(pt):
        x = np.abs(pt.x); pt.blend((x > 0.80) * 1.0, 'gold_dk'); pt.where((np.abs(x - 0.76) < 0.022) | (np.abs(x - 0.30) < 0.022) | (np.abs(x - 0.24) < 0.012), 'gold')
    return Model({'posts': built(M, seed=10, base='grey_wood', mossy=0.35), 'rope': ropes(J, 380, 0.013, 4),
                  'beam': EnvPiece(sdf=lambda: U(tube(beam), *curl, k=0.01), low=lambda: tube_low(beam, 6, 2), crisp=False, lo_step=0.010, mat='env_wood', paint=plain('lacquer', 'madder_dk', 0.7, after=bp), cage=0.09),
                  'cord': EnvPiece(sdf=lambda: U(capsule((0, 0, HOOK + 0.17), (0, 0, HOOK - 0.02), 0.014), torus((0, 0, HOOK - 0.015), 0.024, 0.012, R=rot((0, 1, 0), 90))), budget=90, lo_step=0.006, mat='env_rope', paint=plain('rope', 'wood_dk'), cage=0.012)},
                 sockets={'hook': ((0, 0, HOOK), (0, 0, -1))})


def hangings(places, W, L, cols, seed, border='linen'):
    """Strips of cloth hanging from a bar. places: [(x, z of the top, colour)]."""
    def strip(x, z):
        return lambda u, v: np.stack([x + (v - 0.5) * W * (1 - 0.25 * u), 0 * u, z - u * L * (1 - 0.12 * np.abs(2 * v - 1))], 1)

    def paint(col, z):
        def rule(P, tags, faces=None):
            pt = dyed(Paint(P, tags, faces), col[0], col[1], seed=seed); d = z - P[:, 2]
            for a, b in ((0.10, 0.14), (L * 0.72, L * 0.76), (L * 0.80, L * 0.82)):
                pt.where((d > a) & (d < b), border)
            return wear(pt, edge=0.1, cavity=0.4, radius=0.02, mottle=0.05)
        return rule
    top = max(z for _, z, _ in places)
    return Model({f's{i}': cloth(strip(x, z), (cols, 2), paint(c, z), (150, 40), 0.0, seed + i, 0.004) for i, (x, z, c) in enumerate(places)},
                 sockets={'pin': ((0, 0, top - 0.03), (0, 0, -1)), 'cloth': ((L, 0.13, 0.9), (0, 0, 0))})


# ------------------------------------------------------------------ hoops to run through
HOOP, MID = 1.25, 1.62


def hoop(seed, flowers, share):
    """A rattan hoop between two bamboo stakes, wound with leaves and flowers. The way through it is along y."""
    rng = RNG(seed)
    ring = [(np.sin(a) * HOOP, 0, MID - np.cos(a) * HOOP, 0.030) for a in np.linspace(0, 2 * np.pi, 25)]
    leaves, blooms = [], {f: [] for f in flowers}
    for i in range(132):
        a = 2 * np.pi * i / 132 + rng.normal(0, 0.02); d = np.array((np.sin(a), 0, -np.cos(a))); t = np.array((np.cos(a), 0, np.sin(a)))
        b = rng.uniform(0, 6.283); o = d * np.cos(b) + np.array((0, 1, 0)) * np.sin(b); c = np.array((0, 0, MID)) + d * HOOP
        if i % 5 in (1, 3) or rng.random() > share:
            w = nrm(o * 0.8 + t * rng.choice((-1, 1)) * 0.9); F = align_z(w); leaves.append(ellipsoid(c + w * 0.11, (0.045, 0.012, 0.115), F))
        else:
            r = rng.uniform(0.060, 0.095); blooms[flowers[int(rng.random() ** 1.5 * len(flowers))]].append(displace(ellipsoid(c + o * 0.06, (r, r, r)), lambda p, c=c + o * 0.06: 0.010 * np.sin((p - c) @ np.array((90, 40, 60))) * np.sin((p - c) @ np.array((-30, 95, 55)))))
    allb = [b for L in blooms.values() for b in L]
    paint = plain('bamboo_dk', 'wood_dk', 0.9, tagged={'leaf': ('leaf', 0.9), **{f: (f, 0.9) for f in flowers}}, after=lambda pt: pt.blend(pt.tag('leaf') * (fbm(pt.v * 9, 2) > 0.05) * 0.7, 'leaf_lt'))
    stakes = [[(s * 1.40, 0, -1.15, 0.042), (s * 1.375, 0, 0.6, 0.040), (s * 1.36, 0, 2.0, 0.034), (s * 1.40, 0, 3.0, 0.024), (s * 1.52, 0, 3.55, 0.012)] for s in (-1, 1)]
    J = [((s * 1.31, 0, z), (1, 0, 0), 0.045) for s in (-1, 1) for z in (MID - 0.12, MID + 0.12)]
    return Model({'garland': EnvPiece(sdf=lambda: tagged(U(tube(ring), *leaves, *allb), leaf=U(*leaves), **{f: U(*L) for f, L in blooms.items() if L}), budget=2200, lo_step=0.012, mat='env_fungus', paint=paint, cage=0.02), 'stakes': cane(stakes, 6, seed=seed), 'rope': ropes(J, 120, 0.013, 4)})


# ------------------------------------------------------------------ fire
def lamp():
    """The dark island's lamp where no carved pillar stands: a stone post with a bronze bowl, its rim at z = 1.42."""
    post = lambda: weathered(U(turned([(0.42, -0.25), (0.42, 0.10), (0.36, 0.13), (0.36, 0.20), (0.27, 0.30), (0.185, 0.34)], sides=4), turned([(0.19, 0.30), (0.175, 0.62), (0.21, 0.66), (0.21, 0.72), (0.165, 0.76), (0.150, 1.02), (0.20, 1.08), (0.29, 1.17), (0.29, 1.22)], sides=8), k=0.01), 0.008, 9)
    bowl = lambda: SUB(U(turned([(0.10, 1.20), (0.20, 1.23), (0.36, 1.34), (0.41, 1.40), (0.41, 1.43)]), *[ellipsoid((np.cos(a) * 0.42, np.sin(a) * 0.42, 1.415), (0.085, 0.045, 0.024), rot((0, 0, 1), np.degrees(a))) for a in np.arange(5) * 2 * np.pi / 5], k=0.012), turned([(0.05, 1.31), (0.30, 1.36), (0.36, 1.41), (0.36, 1.50)]), k=0.006)
    oil = lambda pt: np.clip(1 - np.hypot(pt.x, pt.y) / 0.30, 0, 1) * 1.5 * (pt.z > 1.28)
    k4 = np.sqrt(2) ** 0.5
    return Model({'post': EnvPiece(sdf=post, low=lambda: merge(lathe([(0.42 * k4, -0.25), (0.42 * k4, 0.10), (0.36 * k4, 0.13), (0.36 * k4, 0.20), (0.19 * k4, 0.34)], 4), lathe([(0.19, 0.31), (0.175, 0.62), (0.215, 0.69), (0.165, 0.76), (0.150, 1.02), (0.29, 1.17), (0.29, 1.22)], 8)), lo_step=0.011, paint=stone('basalt', mossy=0.45, lichen=0.4), cage=0.05),
                  'bowl': EnvPiece(sdf=bowl, budget=360, lo_step=0.008, mat='env_clay', paint=metal('bronze', 'bronze_dk', oil, shine=0.5), cage=0.018)}, sockets={'wick': ((0, 0, 1.37), (0, 0, 1))}, colliders=[cyl_col((0, 0, 0.7), 0.24, 0.72)])


def hand_torch():
    """The flame in the hero's hand: resin-soaked bark cloth on a stick. The grip is at the origin."""
    M = Members(13).pole((0, 0, -0.16), (0.012, 0, 0.42), 0.019, 0.024)
    head = lambda: displace(U(ellipsoid((0.012, 0, 0.47), (0.052, 0.052, 0.10)), lashing((0.012, 0, 0.385), (0, 0, 1), 0.027, 5, 0.009), torus((0.012, 0, 0.45), 0.044, 0.012, R=rot((1, 0.3, 0), 18)), torus((0.012, 0, 0.50), 0.040, 0.011, R=rot((1, -0.4, 0), -20)), k=0.008), folds(40, 0.006, across=(0, 0, 1), stretch=4))
    return Model({'stick': built(M, seed=13, step=0.007, char=lambda pt: (pt.z - 0.30) / 0.12), 'head': EnvPiece(sdf=head, budget=190, lo_step=0.005, mat='env_rope', cage=0.012, density=1.6, paint=plain('hide_dk', 'char', 0.95, after=lambda pt: pt.blend(np.clip((pt.z - 0.42) / 0.07, 0, 1) * 0.92, 'char')))},
                 sockets={'wick': ((0.012, 0, 0.52), (0, 0, 1))})


def brazier():
    """A bronze fire bowl on three lion-footed legs, full of coals."""
    legs = [tube([(np.cos(a) * 0.30, np.sin(a) * 0.30, 0.66, 0.045), (np.cos(a) * 0.46, np.sin(a) * 0.46, 0.46, 0.040), (np.cos(a) * 0.36, np.sin(a) * 0.36, 0.18, 0.030), (np.cos(a) * 0.47, np.sin(a) * 0.47, 0.02, 0.045), (np.cos(a) * 0.53, np.sin(a) * 0.53, 0.01, 0.03)]) for a in np.radians([90, 210, 330])]
    bowl = SUB(turned([(0.10, 0.52), (0.30, 0.58), (0.46, 0.74), (0.50, 0.86), (0.54, 0.88), (0.54, 0.93)]), turned([(0.05, 0.72), (0.34, 0.76), (0.46, 0.88), (0.47, 1.0)]), k=0.008)
    rings = [torus((np.cos(a) * 0.515, np.sin(a) * 0.515, 0.76), 0.07, 0.013, R=rot((0, 0, 1), np.degrees(a)) @ rot((0, 1, 0), 80)) for a in np.radians([30, 150, 270])]
    rng = RNG(21); coals = [boulder((0.10, 0.08, 0.07), (rng.normal(0, 0.16), rng.normal(0, 0.16), 0.80 + rng.uniform(0, 0.05)), 10, seed=80 + i, grain=0.004) for i in range(13)]
    return Model({'bronze': EnvPiece(sdf=lambda: U(bowl, *legs, *rings, torus((0, 0, 0.24), 0.36, 0.016), k=0.012), budget=900, lo_step=0.0095, mat='env_clay', paint=metal('bronze', 'bronze_dk', lambda pt: np.clip((pt.z - 0.76) / 0.12, 0, 1) * (np.hypot(pt.x, pt.y) < 0.475), shine=0.5), cage=0.02),
                  'coals': EnvPiece(sdf=lambda: U(*coals), budget=240, lo_step=0.010, paint=plain('char', 'ash', 0.95, scale=12, after=lambda pt: pt.blend(pt.cavity(0.05) * 0.9 * (fbm(pt.v * 8, 2) > -0.1), 'flame')), cage=0.02)}, sockets={'brazier': ((0, 0, 0.86), (0, 0, 1))}, colliders=[cyl_col((0, 0, 0.46), 0.50, 0.48)])


def beacon():
    """A big signal fire: split logs stacked in a cone in a ring of stones, tinder below."""
    M, rng = Members(15), RNG(15)
    for i in range(11):
        a = 2 * np.pi * i / 11 + rng.normal(0, 0.12); d = np.array((np.cos(a), np.sin(a), 0)); k = rng.uniform(0.9, 1.25)
        M.pole(d * 0.62 * rng.uniform(0.85, 1.1) + [0, 0, -0.03], -d * 0.10 + [rng.normal(0, 0.05), rng.normal(0, 0.05), 1.12 * k], rng.uniform(0.045, 0.068), rng.uniform(0.036, 0.05), bow=0.02)
    for a, z in ((15, 0.07), (70, 0.13), (130, 0.08)):
        d = np.array((np.cos(np.radians(a)), np.sin(np.radians(a)), 0)); M.pole(-d * 0.66 + [0, 0, z], d * 0.70 + [0, 0, z + 0.03], 0.07, 0.06)
    stones_ = [boulder((0.19 * rng.uniform(0.8, 1.2), 0.15, 0.13), (np.cos(a) * 0.95, np.sin(a) * 0.95, 0.05), 14, seed=160 + i, grain=0.007) for i, a in enumerate(np.linspace(0, 2 * np.pi, 14)[:-1])]
    ash = displace(ellipsoid((0, 0, -0.03), (0.86, 0.86, 0.09)), lambda p: 0.018 * fbm(p * 14, 2))
    return Model({'logs': built(M, seed=15, char=lambda pt: 0.95 - np.hypot(pt.x, pt.y) / 0.42 - np.maximum(pt.z - 0.75, 0) * 0.5), 'ash': EnvPiece(sdf=lambda: ash, budget=70, lo_step=0.014, paint=plain('ash', 'char', 1.0, scale=7), cage=0.025),
                  'stones': EnvPiece(sdf=lambda: U(*stones_), budget=620, lo_step=0.013, paint=stone('basalt', mossy=0, lichen=0.1, streaks=0, extra=lambda pt: pt.blend(np.clip((0.98 - np.hypot(pt.x, pt.y)) / 0.12, 0, 1) * 0.8, 'soot')), cage=0.03)}, sockets={'wick': ((0, 0, 0.42), (0, 0, 1))})


def lantern():
    """A split-cane lantern with bark-cloth sides, hung from a banner's tip on the dark islands. It hangs from the origin."""
    M = Members(17)
    for a in np.arange(6) * np.pi / 3:
        d = np.array((np.cos(a), np.sin(a), 0)); M.pole(d * 0.10 + [0, 0, -0.20], d * 0.155 + [0, 0, -0.36], 0.010); M.pole(d * 0.155 + [0, 0, -0.36], d * 0.10 + [0, 0, -0.56], 0.010)
    skin = turned([(0.09, -0.55), (0.150, -0.36), (0.09, -0.21)], sides=6, yaw=0); caps = [turned([(0.12, -0.215), (0.12, -0.195), (0.03, -0.14), (0.01, -0.13)]), turned([(0.02, -0.62), (0.09, -0.575), (0.115, -0.555)]), capsule((0, 0, 0.02), (0, 0, -0.16), 0.008), displace(cone((0, 0, -0.60), (0, 0, -0.80), 0.018, 0.040), folds(80, 0.008, along=(0, 0, 1)))]
    return Model({'lantern': EnvPiece(sdf=lambda: tagged(U(skin, M.sdf(0), *caps), 0.002, skin=skin), budget=360, lo_step=0.006, mat='env_fungus', paint=plain('wood_dk', 'char', 0.9, tagged={'skin': ('marigold', 0.9)}), cage=0.014, density=1.4)}, sockets={'wick': ((0, 0, -0.38), (0, 0, 1))})


# ------------------------------------------------------------------ a circle's edge, birds
def daubed(size, seed, sign=0):
    """A stone with a hand's width of white chalk on it."""
    def white(pt):
        n = fbm(pt.v * 9, 3, seed=seed); top = pt.z - size[2] * 0.55 + n * 0.05
        pt.where(top > 0, 'chalk', rough=0.95)
        if sign:
            pt.where((top > 0.02) & (np.hypot(pt.x, pt.y) < 0.045), 'lacquer')
    return Model({'stone': EnvPiece(sdf=lambda: boulder(size, (0, 0, size[2] * 0.45), 15, seed=seed, grain=0.006), budget=80, lo_step=0.012, paint=stone('basalt', mossy=0.25, lichen=0.1, streaks=0, extra=white), cage=0.03)})


def bird():
    """A white tern with dark wing tips, wings spread; the game beats them (|x| is how far out on the wing)."""
    wing = lambda s: chain([(s * 0.03, -0.02, 0.0), (s * 0.20, -0.07, 0.02), (s * 0.36, -0.02, 0.015), (s * 0.56, 0.12, 0.0)], [0.070, 0.058, 0.040, 0.008])
    flat_ = lambda f, k: (lambda p: f(p * np.array((1, 1, k))) / k ** 0.5)
    f = lambda: U(flat_(U(wing(-1), wing(1)), 4.0), chain([(0, -0.20, 0.01), (0, -0.10, 0), (0, 0.08, 0), (0, 0.20, 0)], [0.026, 0.048, 0.045, 0.018]), chain([(0, -0.21, 0.01), (0, -0.28, 0)], [0.012, 0.004]), flat_(U(*[chain([(0, 0.17, 0), (s * 0.07, 0.36, 0)], [0.028, 0.006]) for s in (-1, 1)]), 3.0), k=0.012)
    return Model({'bird': EnvPiece(sdf=f, budget=150, lo_step=0.0075, mat='env_fungus', paint=plain('feather', 'ash', 0.9, after=lambda pt: (pt.blend(np.clip((np.abs(pt.x) - 0.36) / 0.06, 0, 1), 'feather_dk'), pt.where(pt.y < -0.215, 'flame'), pt.where((pt.y < -0.13) & (pt.z > 0.02), 'feather_dk'))), cage=0.015, density=0.6)})


RED, GOLD, BLUE = ('madder', 'madder_dk'), ('saffron', 'saffron_dk'), ('indigo', 'indigo_dk')
KIT = Kit('goals', palette=PAL, texture_res=int(os.environ.get('GOALS_RES', 4096)), style={
    'tone': dict(steps=3, strength=0.12, warm=0.04, light=(0, 0, 1), top=0.04), 'glint': True,
    'pixel': dict(res=2048, colors=96, contrast=1.08, saturation=1.12), 'outline': dict(width=0.012, color=(0.05, 0.035, 0.03))}, models={
    'banner_pole': banner_pole(), **{f'flag_{k}': banner(k, 20 + 7 * i) for i, k in enumerate(DYE)},
    'drum_great': drum_great(), 'drum_small': drum_small(), 'bell': bell(), 'bell_frame': bell_frame(),
    'bell_cloth': hangings([(-1.06, 4.40, RED), (1.06, 4.40, GOLD)], 0.20, 1.15, 9, 70),
    'hoop_a': hoop(41, ('marigold', 'jasmine'), 0.92), 'hoop_b': hoop(42, ('hibiscus', 'jasmine', 'marigold'), 0.80),
    'hoop_cloth': hangings([(-1.52, 3.36, BLUE), (1.52, 3.36, GOLD)], 0.22, 1.30, 10, 80),
    'lamp': lamp(), 'hand_torch': hand_torch(), 'brazier': brazier(), 'beacon': beacon(), 'lantern': lantern(),
    'edge_a': daubed((0.17, 0.14, 0.13), 91), 'edge_b': daubed((0.13, 0.15, 0.18), 92, 1), 'edge_c': daubed((0.21, 0.13, 0.10), 93), 'bird': bird(),
})
