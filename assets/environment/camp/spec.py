"""Camp gear, first centuries CE: hide tents on lashed poles, thatch lean-to, carrying pallets, stretched skins, palisade,
hearth, jars, baskets, a dugout. Everything is split, tied or pegged: no nails, no sawn planks, no metal."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit.env import *
use_palette(ENV_PALETTE)
RNG = np.random.default_rng


def hides(surf, seams=(), cage=0.035, **kw):
    return EnvPiece(surf=surf, mat='env_hide', paint=hide(seams, **kw), cage=cage)


def seam(surf, u=None, v=None, n=14):
    """Polyline along a sheet at constant u or v."""
    t = np.linspace(0.02, 0.98, n)
    return surf.point(t if u is None else np.full(n, u), t if v is None else np.full(n, v))


def creases(freq=7.0, amp=0.022, seed=0, su=1.0, sv=1.0):
    return lambda u, v: amp * (1 - 2 * np.abs(fbm(np.stack([u * freq * su, v * freq * sv, 0 * u], 1), 3, seed=seed)))


# ------------------------------------------------------------------ tents
def tent_a(L=3.0, H=1.95, W=1.45):
    """Ridge tent: skins sewn together over a ridge pole on two pairs of crossed poles."""
    M, J = Members(1), []
    for y in (-L / 2, L / 2):
        for s in (-1, 1):
            M.pole((s * W * 0.98, y, -0.12), (-s * 0.26, y + 0.045 * s, H + 0.36), 0.045, 0.034, bow=0.02)
        J.append(((0, y, H + 0.03), (0, 1, 0), 0.075))
    M.pole((0, -L / 2 - 0.35, H + 0.045), (0, L / 2 + 0.35, H + 0.045), 0.042, 0.036)
    for s in (-1, 1):
        for y in (-L * 0.40, 0, L * 0.40):
            M.pole((s * (W + 0.02), y, 0.17), (s * (W + 0.20), y, -0.16), 0.022, point=True)

    def fn(u, v):
        s = 2 * u - 1
        a = np.abs(s)
        sag = 0.13 * np.sin(np.pi * np.clip(a, 0, 1)) * (1 + 0.45 * np.sin(np.pi * v))
        ridge = -0.045 * np.exp(-(a / 0.10) ** 2)
        z = (H + 0.09) * (1 - a) - sag * 0.8 - ridge + 0.03 + 0.04 * a
        return np.stack([np.sign(s) * np.sqrt(a * a + 0.0016) * (W + 0.03) - np.sign(s) * sag * 0.55, (v - 0.5) * (L + 0.24), z], 1)
    S = sheet(fn, (12, 6), (190, 150), 0.026, 0.028, 1, creases(6, 0.020, 1, 1.6, 1.0))
    back = lambda u, v: np.stack([(2 * u - 1) * W * 0.93 * (1 - v * 0.97), np.full(len(u), L / 2 - 0.06) + 0.07 * np.sin(np.pi * u) * (1 - v), 0.02 + v * (H - 0.10)], 1)
    B = sheet(back, (6, 5), (110, 110), 0.024, 0.0, 2, creases(6, 0.018, 3))
    flap = lambda u, v: np.stack([W * 0.93 * (1 - v * 0.97) * (0.36 + 0.64 * u), -L / 2 + 0.05 - (1 - u) ** 2 * (1 - v) * 0.55, 0.03 + v * (H - 0.12)], 1)
    F = sheet(flap, (4, 5), (80, 110), 0.024, 0.0, 3, creases(6, 0.018, 5))
    seams = [seam(S, v=0.34), seam(S, v=0.68), seam(S, u=0.25), seam(S, u=0.74)]
    half = np.degrees(np.arctan2(H, W))
    cols = [box_col((s * W / 2, 0, H / 2), (0.05, L / 2, np.hypot(H, W) / 2)) for s in (-1, 1)]
    for c, s in zip(cols, (-1, 1)):
        c['roll'] = -s * (90 - half)                                        # sloping sides
    cols.append(box_col((0, L / 2 - 0.03, 0.8), (W * 0.62, 0.05, 0.8)))
    return Model({'poles': built(M, seed=1), 'rope': ropes(J, 150, turns=5), 'hide': hides(S, seams, seed=1), 'back': hides(B, [seam(B, u=0.5)], seed=2), 'flap': hides(F, seed=3)}, colliders=cols)


def tent_cone(R=1.75, H=2.75, n=9):
    """Conical tent: skins wrapped round a ring of poles, door gap at the front (-Y), smoke-blackened at the top."""
    M = Members(2)
    for i in range(n):
        a = np.radians(-90 + 24 + (360 - 48) * i / (n - 1))
        d = np.array([np.cos(a), np.sin(a), 0])
        M.pole(d * (R - 0.02) + [0, 0, -0.1], -d * 0.30 + np.array([0.02 * (i % 3), 0.02 * (i % 2), H + 0.52 + 0.10 * (i % 3)]), 0.040, 0.028, bow=0.01)

    def fn(u, v):
        a = np.radians(-90 + 21 + (360 - 42) * u)
        r = (R + 0.05) * (1 - v) + 0.30 * v - 0.10 * np.sin(np.pi * np.clip(v, 0, 1))
        r = r * (1 - 0.035 * np.abs(np.sin(np.pi * u * (n - 1))) * (1 - 0.6 * v))      # sags between the poles
        return np.stack([np.cos(a) * r, np.sin(a) * r, 0.03 + v * (H - 0.28)], 1)
    S = sheet(fn, (18, 5), (260, 110), 0.026, 0.02, 3, creases(7, 0.020, 7, 2.2, 0.9))
    door = lambda u, v: np.stack([-0.62 + 0.10 * v - 0.32 * u * (1 - v * 0.8), -(R - 0.02) * (1 - v * 0.80) - 0.10 - 0.42 * u * (1 - v), 0.05 + v * 1.75], 1)
    D = sheet(door, (3, 5), (60, 100), 0.024, 0.03, 4, creases(5, 0.02, 8))
    seams = [seam(S, v=0.36), seam(S, v=0.70), seam(S, u=0.22), seam(S, u=0.5), seam(S, u=0.77)]
    cols = [box_col((np.cos(a) * R * 0.76, np.sin(a) * R * 0.76, 0.65), (0.46, 0.05, 0.75), np.degrees(a) + 90) for a in np.radians([-20, 25, 70, 110, 155, 200])]
    return Model({'poles': built(M, seed=2), 'rope': ropes([((0, 0, H + 0.02), (0, 0, 1), 0.17)], 120, 0.016, 4), 'hide': hides(S, seams, seed=4, smoke_z=1.95), 'door': hides(D, seed=5)}, colliders=cols)


def lean_to(W=1.55, D=1.7, H=1.75):
    """Palm-thatch lean-to over a sleeping platform."""
    M, J = Members(3), []
    for x in (-W, W):
        M.pole((x, -D / 2, -0.15), (x, -D / 2, H + 0.12), 0.050, 0.042).pole((x, D / 2, -0.15), (x, D / 2, 0.72), 0.045)
        M.pole((x, -D / 2 - 0.36, H + 0.27), (x, D / 2 + 0.36, 0.42), 0.034)
        J += [((x, -D / 2, H + 0.02), (0, 0, 1), 0.056), ((x, D / 2, 0.62), (0, 0, 1), 0.052)]
    for t in (0.04, 0.36, 0.68, 0.98):
        M.pole((-W - 0.22, -D / 2 - 0.30 + t * (D + 0.60), H + 0.29 - t * 1.32), (W + 0.22, -D / 2 - 0.30 + t * (D + 0.60), H + 0.29 - t * 1.32), 0.026)
    rng = RNG(3)
    for y in (-0.42, 0.48):
        M.pole((-W + 0.12, y, 0.28), (W - 0.12, y, 0.28), 0.045)
        for x in (-W + 0.3, W - 0.3):
            M.pole((x, y, -0.12), (x, y, 0.27), 0.042)
    for i in range(12):
        x = -W + 0.24 + i * (2 * W - 0.48) / 11
        M.pole((x, -0.62, 0.345), (x + rng.normal(0, 0.02), 0.66, 0.345), 0.030, 0.026)

    def roof():
        C = Cards(3)
        up = np.array([0, -(D + 0.60), 1.32]); up /= np.linalg.norm(up)
        n = np.cross((1, 0, 0), up); n = n if n[2] > 0 else -n
        for r in range(6):
            t = 1 - (r + 0.35) / 6.2
            for i in range(5):
                c = np.array([-W - 0.25 + (i + 0.5) * (2 * W + 0.5) / 5, -D / 2 - 0.34 + t * (D + 0.72), H + 0.31 - t * 1.36]) + n * (0.045 + 0.008 * (r % 2) + 0.010 * r)
                P = np.stack([c - up * 0.56 * s + n * 0.05 * s for s in (0.0, 0.5, 1.0)])
                C.strip(P + up * 0.20, (1, 0, 0), 0.86, 'thatch', tint=0.80 + 0.06 * r + C.rng.uniform(-0.06, 0.06), normal=n + [0, 0, 0.3], sway=(0, 0.015), rev=True)
        return C
    a = np.degrees(np.arctan2(1.32, D + 0.6))
    return Model({'poles': built(M, seed=3, base='grey_wood'), 'rope': ropes(J, 220)}, foliage=roof,
                 colliders=[box_col((0, 0.03, 0.19), (W - 0.1, 0.64, 0.19)), box_col((0, 0, H + 0.29 - 0.66), (W + 0.2, np.hypot(D + 0.6, 1.32) / 2, 0.05), pitch=-a)]
                 + [cyl_col((x, -D / 2, 0.9), 0.06, 1.0) for x in (-W, W)])


# ------------------------------------------------------------------ hides, frames
def skin_outline(cx, cz, w, h, y, bulge=0.05):
    """A whole skin laced in a frame: four legs pulled to the corners. Lies in the XZ plane at y."""
    def fn(u, v):
        a, b = 2 * u - 1, 2 * v - 1
        k = 1 - 0.30 * (1 - np.abs(b) ** 3.0) * np.abs(a) ** 2.0 * 0.9
        m = 1 - 0.22 * (1 - np.abs(a) ** 3.0) * np.abs(b) ** 2.0
        return np.stack([cx + a * w * k * (1 + 0.10 * b * -1), y + bulge * np.cos(a * 1.57) * np.cos(b * 1.57), cz + b * h * m], 1)
    return fn


def rack():
    """Drying frame with a skin stretched to be scraped."""
    M, J = Members(4), []
    X, Z0, Z1 = 0.95, 0.32, 1.95
    for s in (-1, 1):
        M.pole((s * X, 0, -0.15), (s * X * 0.97, 0, 2.15), 0.042, 0.034, bow=0.015)
        M.pole((s * X * 0.90, 0.75, -0.1), (s * X * 0.95, 0.03, 1.72), 0.032)
        J += [((s * X, 0, z), (0, 0, 1), 0.050) for z in (Z0, Z1)]
    for z in (Z0, Z1):
        M.pole((-X - 0.16, -0.055, z), (X + 0.16, -0.055, z + 0.02), 0.034)
    fn = skin_outline(0, 1.13, 0.80, 0.70, -0.06)
    S = sheet(fn, (8, 8), (130, 130), 0.018, 0.0, 6, creases(5, 0.012, 9))
    C = Members(5)
    for u, v in ((0, 0), (0, 1), (1, 0), (1, 1), (0, 0.5), (1, 0.5), (0.3, 0), (0.7, 0), (0.3, 1), (0.7, 1), (0.04, 0.25), (0.96, 0.25), (0.04, 0.75), (0.96, 0.75)):
        p = S.point(u, v)[0]
        side = np.array([np.sign(u - 0.5) * X, -0.05, p[2]]) if u in (0, 1, 0.04, 0.96) and v not in (0, 1) else np.array([p[0] * 1.05, -0.06, Z0 if v < 0.5 else Z1])
        C.pole(p + (np.array([0, -0.05, 1.13]) - p) * 0.05, side, 0.008)
    return Model({'poles': built(M, seed=4), 'cord': EnvPiece(sdf=lambda: C.sdf(0), low=lambda: C.low(3), lo_step=0.006, mat='env_rope', paint=plain('rope', 'wood_dk'), cage=0.012),
                  'rope': ropes(J, 200), 'hide': hides(S, seed=6, spots=0.35, cage=0.025)}, colliders=[box_col((0, 0, 1.0), (1.0, 0.09, 1.1))])


def bundle_hides():
    """Pile of folded skins."""
    f = [ellipsoid((0.02 * i, 0.01, 0.055 + 0.085 * i), (0.46 - 0.025 * i, 0.33 - 0.01 * i, 0.062), R=rot((0, 0, 1), 8 * (-1) ** i)) for i in range(5)]
    f = [INT(g, slab((0, 0, 0.055 + 0.085 * i), (0, 0, 1), 0.043), k=0.03) for i, g in enumerate(f)]
    return displace(U(*f, k=0.008), folds(9, 0.010, seed=4))


# ------------------------------------------------------------------ pallets and platforms
def pallet_model(n=1, seed=1, load=None):
    M, J = Members(seed), []
    for i in range(n):
        J += pallet(M, i * 0.158, seed=seed + i, yaw=RNG(seed + i).normal(0, 5) if n > 1 else 0)
    p = {'wood': built(M, seed=seed), 'rope': ropes(J, 34 * len(J), turns=3)}
    return Model(p, colliders=[box_col((0, 0, 0.079 * n), (0.62, 0.52, 0.079 * n))])


def platform(X=1.3, Y=1.0, H=0.95):
    """Raised log deck: storage out of the damp, or a lookout."""
    M, J = Members(7), []
    for x in (-X, 0, X):
        for y in (-Y, Y):
            M.pole((x, y, -0.2), (x, y, H + (0.95 if x and y > 0 else 0.02)), 0.070, 0.060)
            J.append(((x, y, H - 0.12), (0, 0, 1), 0.076))
    for y in (-Y, Y):
        M.pole((-X - 0.25, y - np.sign(y) * 0.11, H - 0.06), (X + 0.25, y - np.sign(y) * 0.11, H - 0.06), 0.052)
    M.pole((-X, Y, H + 0.72), (X, Y, H + 0.74), 0.036)
    for x in (-X, X):
        M.pole((x, -Y, 0.12), (x, Y, H - 0.22), 0.032)
    k = len(M.m)
    plank_deck(M, Y + 0.10, X + 0.12, 0, 11, 0.024, rng=RNG(7))
    Rz = rot((0, 0, 1), 90)
    for m in M.m[k:]:
        m['c'], m['R'] = Rz @ m['c'] + np.array([0, 0, H + 0.02]), Rz @ m['R']
    for x in (-0.24, 0.24):                                                 # ladder
        M.pole((x, -Y - 0.62, -0.1), (x, -Y - 0.13, H + 0.42), 0.034)
    for i in range(4):
        t = (i + 0.9) / 4.6
        M.pole((-0.34, -Y - 0.62 + 0.49 * t - 0.03, -0.1 + (H + 0.52) * t), (0.34, -Y - 0.62 + 0.49 * t - 0.03, -0.1 + (H + 0.52) * t), 0.024)
    return Model({'wood': built(M, seed=7), 'rope': ropes(J, 260)}, colliders=[box_col((0, 0, H - 0.03), (X + 0.12, Y + 0.10, 0.08)), box_col((0, Y, H + 0.4), (X, 0.05, 0.4))]
                 + [cyl_col((x, y, H / 2), 0.08, H / 2) for x in (-X, X) for y in (-Y, Y)])


def palisade(L=2.6, seed=8):
    M, rng, J = Members(seed), RNG(seed), []
    n = 14
    for i in range(n):
        x = -L / 2 + (i + 0.5) * L / n
        h = rng.uniform(1.85, 2.25)
        M.pole((x, rng.normal(0, 0.012), -0.25), (x + rng.normal(0, 0.02), rng.normal(0, 0.03), h), rng.uniform(0.082, 0.096), rng.uniform(0.070, 0.080), point=True)
        if i % 3 == 1:
            J += [((x, 0.03, z), (0, 0, 1), 0.105) for z in (0.55, 1.45)]
    for z in (0.55, 1.45):
        M.pole((-L / 2, 0.115, z), (L / 2, 0.115, z + 0.03), 0.040)
    return Model({'wood': built(M, base='grey_wood', seed=seed, mossy=0.35), 'rope': ropes(J, 240)}, colliders=[box_col((0, 0.02, 0.95), (L / 2, 0.11, 1.15))])


def fence(L=2.4):
    M, J = Members(9), []
    for x in (-L / 2 + 0.05, 0, L / 2 - 0.05):
        M.pole((x, 0, -0.2), (x, 0, 1.0), 0.045, 0.040)
        J += [((x, 0, z), (0, 0, 1), 0.050) for z in (0.42, 0.82)]
    for z in (0.42, 0.82):
        M.pole((-L / 2 - 0.1, -0.07, z), (L / 2 + 0.1, -0.07, z + 0.03), 0.030, nodes=True)
    return Model({'wood': built(M, base='palm', seed=9), 'rope': ropes(J, 220)}, colliders=[box_col((0, -0.03, 0.45), (L / 2, 0.08, 0.5))])


# ------------------------------------------------------------------ poles
def pole_single():
    M = Members(10).pole((0, 0, -0.3), (0.05, 0, 2.6), 0.050, 0.036, bow=0.03)
    return Model({'wood': built(M, seed=10)}, colliders=[cyl_col((0, 0, 1.2), 0.06, 1.4)])


def poles_stack():
    M, rng = Members(11), RNG(11)
    for row, n in enumerate((5, 4, 3)):
        for i in range(n):
            M.pole((-1.35 + rng.normal(0, 0.07), (i - (n - 1) / 2) * 0.125, 0.055 + row * 0.102), (1.35 + rng.normal(0, 0.07), (i - (n - 1) / 2) * 0.125 + rng.normal(0, 0.01), 0.055 + row * 0.102), 0.058, 0.048)
    return Model({'wood': built(M, seed=11, mossy=0.25)}, colliders=[box_col((0, 0, 0.15), (1.35, 0.30, 0.17))])


def tripod():
    """Cooking tripod with a hanging pot."""
    M = Members(12)
    for a in np.radians([90, 210, 330]):
        d = np.array([np.cos(a), np.sin(a), 0])
        M.pole(d * 0.72 + [0, 0, -0.06], -d * 0.12 + np.array([0, 0, 1.62]), 0.030, 0.024)
    M.pole((0, 0, 0.72), (0, 0, 1.42), 0.008)
    return Model({'wood': built(M, seed=12), 'rope': ropes([((0, 0, 1.40), (0, 0, 1), 0.060)], 70),
                  'pot': EnvPiece(sdf=lambda: moved(jar(0.17, 0.27, 0.10, 0.016), None, (0, 0, 0.44)), low=lambda: jar_low(0.17, 0.27, 0.10, 0.016, 10, c=(0, 0, 0.44)), crisp=False, lo_step=0.007, mat='env_clay', paint=plain('clay_dk', 'char', 0.9, tagged={'mouth': ('char', 0.95)}), cage=0.015)},
                 colliders=[cyl_col((0, 0, 0.5), 0.35, 0.6)])


def torch():
    M = Members(13).pole((0, 0, -0.25), (0.02, 0, 1.55), 0.036, 0.032)
    head = lambda: displace(U(ellipsoid((0.02, 0, 1.62), (0.075, 0.075, 0.15)), lashing((0.02, 0, 1.53), (0, 0, 1), 0.050, 5, 0.012), k=0.01), folds(28, 0.008, across=(0, 0, 1), stretch=4))
    burnt = plain('hide_dk', 'char', 0.95, after=lambda pt: pt.blend(np.clip((pt.z - 1.54) / 0.10, 0, 1) * 0.9, 'char'))
    return Model({'wood': built(M, seed=13), 'head': EnvPiece(sdf=head, budget=130, lo_step=0.006, mat='env_rope', paint=burnt, cage=0.015)}, colliders=[cyl_col((0, 0, 0.7), 0.05, 0.9)])


def totem():
    """Boundary marker: a carved post hung with skulls and feathers of the islanders."""
    M = Members(14).pole((0, 0, -0.3), (0, 0, 2.35), 0.085, 0.070).pole((-0.42, 0, 1.72), (0.42, 0, 1.76), 0.028)
    def skull(c, s=1.0):
        c = np.asarray(c, float)
        f = U(ellipsoid(c, np.array((0.078, 0.095, 0.085)) * s), box(c + np.array((0, -0.060, -0.070)) * s, np.array((0.042, 0.035, 0.040)) * s, 0.014 * s), k=0.03 * s)
        holes = [ellipsoid(c + np.array((x * 0.033, -0.088, -0.012)) * s, np.array((0.021, 0.03, 0.021)) * s) for x in (-1, 1)] + [ellipsoid(c + np.array((0, -0.098, -0.048)) * s, np.array((0.010, 0.02, 0.015)) * s)]
        h = U(*holes)
        tag('socket', offset(h, 0.004))
        return SUB(f, h, k=0.003)
    skulls = lambda: U(skull((0, -0.02, 2.42), 1.15), skull((-0.37, -0.05, 1.58)), skull((0.37, -0.05, 1.62)))
    wood = built(M, seed=14)
    base = wood.paint
    def paint(v, tags, faces=None):                                        # ochre bands on the post
        col, r, m, a = base(v, tags, faces)
        b = (np.sin(v[:, 2] * 26) > 0.45) & (v[:, 2] > 0.7) & (v[:, 2] < 1.6)
        col[b] = col[b] * 0.35 + np.array((0.60, 0.17, 0.10)) * 0.65
        return col, r, m, a
    wood.paint = paint
    return Model({'wood': wood, 'rope': ropes([((0, 0, 1.74), (0, 0, 1), 0.085), ((0, 0, 2.26), (0, 0, 1), 0.078)], 110),
                  'skulls': EnvPiece(sdf=skulls, budget=520, lo_step=0.006, mat='env_clay', paint=plain('bone', 'hide_dk', 0.85, scale=9, tagged={'socket': ('char', 0.95)}), cage=0.015, density=1.4)},
                 colliders=[cyl_col((0, 0, 1.1), 0.10, 1.4)])


# ------------------------------------------------------------------ hearth and wares
def hearth():
    M = Members(15)
    for a, z in ((10, 0.10), (75, 0.12), (140, 0.10)):
        d = np.array([np.cos(np.radians(a)), np.sin(np.radians(a)), 0])
        M.pole(-d * 0.42 + [0, 0, z - 0.04], d * 0.40 + np.array([0, 0, z + 0.10]), 0.048, 0.040)
    rng = RNG(15)
    stones = [boulder((0.15 * rng.uniform(0.85, 1.15), 0.115, 0.10), (np.cos(a) * 0.60, np.sin(a) * 0.60, 0.05), 14, seed=60 + i, grain=0.006) for i, a in enumerate(np.linspace(0, 2 * np.pi, 11)[:-1])]
    ash = displace(ellipsoid((0, 0, -0.03), (0.50, 0.50, 0.075)), lambda p: 0.016 * fbm(p * 16, 2))
    return Model({'stones': EnvPiece(sdf=lambda: U(*stones), budget=520, lo_step=0.010, paint=stone('basalt', mossy=0, lichen=0.1, streaks=0, extra=lambda pt: pt.blend(np.clip((0.60 - np.hypot(pt.x, pt.y)) / 0.10, 0, 1) * 0.8, 'char')), cage=0.02),
                  'ash': EnvPiece(sdf=lambda: ash, budget=60, lo_step=0.012, paint=plain('ash', 'char', 1.0, scale=7), cage=0.02),
                  'wood': built(M, seed=15, char=lambda pt: 1.15 - np.hypot(pt.x, pt.y) / 0.45)}, colliders=[cyl_col((0, 0, 0.05), 0.68, 0.11)])


def ware(sdf, budget, step, paint, mat='env_clay', cols=(), low=None):
    return Model({'ware': EnvPiece(sdf=sdf, low=low, crisp=False, budget=budget, lo_step=step, mat=mat, paint=paint, cage=max(0.012, step * 2))}, colliders=list(cols))


def bands(z0, z1, col='clay_dk'):
    """Red-slipped, dark zigzag band on a jar's shoulder."""
    def f(pt):
        a = np.arctan2(pt.y, pt.x)
        m = (pt.z > z0) & (pt.z < z1)
        zig = np.abs(((a / (2 * np.pi) * 16) % 1.0) * 2 - 1) - (pt.z - z0) / (z1 - z0)
        pt.blend(m * (np.abs(zig) < 0.22) * 0.85, col)
        pt.blend(((np.abs(pt.z - z0) < 0.007) | (np.abs(pt.z - z1) < 0.007)) * 0.85, col)
    return f


def jars():
    return U(jar(0.24, 0.48), moved(jar(0.17, 0.33, 0.085), rot((0, 0, 1), 40), (0.44, 0.10, 0)), moved(jar(0.14, 0.30, 0.06), rot((0, 1, 0.3), 82), (0.16, -0.42, 0.13)))


def jars_low():
    return merge(jar_low(0.24, 0.48), jar_low(0.17, 0.33, 0.085, sides=10, c=(0.44, 0.10, 0), R=rot((0, 0, 1), 40)),
                 jar_low(0.14, 0.30, 0.06, sides=10, c=(0.16, -0.42, 0.13), R=rot((0, 1, 0.3), 82)))


wicker = lambda **kw: plain('rope', 'wood_dk', 0.9, scale=10, tagged={'mouth': ('wood_dk', 0.95)},
                            after=lambda pt: pt.blend((np.sin(np.arctan2(pt.y, pt.x) * 14 + np.pi * np.floor(pt.z / 0.030)) < -0.2) * 0.45, 'wood'), **kw)


def bench():
    M = Members(16)
    M.pole((-0.95, 0, 0.36), (0.95, 0.02, 0.36), 0.135, 0.120)
    for x in (-0.58, 0.58):
        M.pole((x, -0.26, 0.12), (x, 0.26, 0.12), 0.115, 0.105)
    return Model({'wood': built(M, seed=16, sides=8, mossy=0.2)}, colliders=[box_col((0, 0, 0.24), (0.95, 0.13, 0.25))])


KIT = Kit('camp', palette=ENV_PALETTE, texture_res=4096, style={
    'tone': dict(steps=3, strength=0.12, warm=0.04, light=(0, 0, 1), top=0.04),
    'pixel': dict(res=2048, colors=72, contrast=1.08, saturation=1.08), 'outline': dict(width=0.010, color=(0.05, 0.035, 0.03))}, models={
    'tent_ridge': tent_a(), 'tent_cone': tent_cone(), 'lean_to': lean_to(), 'hide_rack': rack(),
    'hide_pile': Model({'hide': EnvPiece(sdf=bundle_hides, budget=420, lo_step=0.010, mat='env_hide', paint=hide(seed=8, spots=0.3), cage=0.02)}, colliders=[box_col((0, 0, 0.21), (0.42, 0.30, 0.22))]),
    'pallet': pallet_model(1, 1), 'pallet_stack': pallet_model(4, 3), 'platform': platform(),
    'palisade': palisade(), 'fence': fence(), 'pole': pole_single(), 'pole_stack': poles_stack(), 'tripod': tripod(), 'torch': torch(), 'totem': totem(),
    'hearth': hearth(), 'bench': bench(),
    'jar': ware(lambda: jar(0.30, 0.62, 0.13), 330, 0.0095, plain('clay', 'clay_dk', 0.85, tagged={'mouth': ('clay_dk', 0.95)}, after=bands(0.42, 0.52)), cols=[cyl_col((0, 0, 0.3), 0.28, 0.32)], low=lambda: jar_low(0.30, 0.62, 0.13, sides=14)),
    'jars': ware(jars, 640, 0.0085, plain('clay', 'clay_dk', 0.85, seed=3, tagged={'mouth': ('clay_dk', 0.95)}), cols=[cyl_col((0, 0, 0.24), 0.23, 0.25), cyl_col((0.44, 0.10, 0.16), 0.16, 0.17)], low=jars_low),
    'basket': ware(lambda: basket(), 300, 0.007, wicker(), 'env_rope', [cyl_col((0, 0, 0.18), 0.26, 0.19)]),
    'basket_lid': ware(lambda: basket(0.30, 0.46, lid=True), 260, 0.0075, wicker(), 'env_rope', [cyl_col((0, 0, 0.26), 0.31, 0.29)]),
    'dugout': ware(lambda: dugout(), 620, 0.015, plain('wood', 'wood_dk', 0.85, scale=3, tagged={'inside': ('wood_lt', 0.9)}, after=lambda pt: pt.blend((fbm(pt.v * np.array([1.5, 24, 24]), 2) > 0.1) * 0.4, 'wood_dk')), 'env_wood', [box_col((0, 0, 0.20), (1.6, 0.30, 0.24))]),
})
