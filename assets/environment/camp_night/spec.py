"""The lightless: people of the dark island, eyes grown over. No fire, no paint for show. They sleep in pits under hides, find their way along knotted
strings, know each other by hands pressed in chalk, and hear who comes by the bones they hang up. In the middle lies what they took from the temple
and could not bear: every lamp, snuffed. (proposed: docs/lore)"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit.env import *
from charkit.anatomy import near_box
from charkit.bones import *
PALETTE = dict(ENV_PALETTE, wood=(0.36, 0.33, 0.31), wood_lt=(0.56, 0.53, 0.49), wood_dk=(0.17, 0.15, 0.15), grey_wood=(0.60, 0.58, 0.55), heart=(0.52, 0.47, 0.41),
               hide=(0.34, 0.30, 0.30), hide_lt=(0.50, 0.46, 0.44), hide_dk=(0.16, 0.14, 0.15), hide_in=(0.46, 0.40, 0.38), rope=(0.44, 0.40, 0.36), chalk=(0.90, 0.91, 0.90),
               bone=(0.84, 0.83, 0.77), bone_dk=(0.40, 0.38, 0.37), ash=(0.44, 0.44, 0.46), char=(0.055, 0.052, 0.062), soil=(0.17, 0.15, 0.15), moss=(0.19, 0.22, 0.20), moss_lt=(0.28, 0.33, 0.29),
               clay=(0.42, 0.30, 0.26), clay_dk=(0.20, 0.15, 0.15), bronze=(0.44, 0.36, 0.22), bronze_dk=(0.18, 0.26, 0.23), hair=(0.12, 0.11, 0.12))
use_palette(PALETTE)
RNG = np.random.default_rng
rz, rx, ry = (lambda a: rot((0, 0, 1), a)), (lambda a: rot((1, 0, 0), a)), (lambda a: rot((0, 1, 0), a))


def bones(sdf, budget, step=0.006, seed=0, after=None):
    return EnvPiece(sdf=sdf, budget=budget, lo_step=step, mat='env_clay', cage=0.015, density=1.3, paint=plain('bone', 'bone_dk', 0.8, scale=9, seed=seed, tagged={'socket': ('char', 0.95), 'tooth': ('bone', 0.5)}, after=after))


def chalk(pt, a, b, places, m=True):
    """Hands in chalk: places = [(a, b, size, turn, left)]; the powder is thin where the palm was hollow."""
    thin = np.clip(1.15 + 1.1 * fbm(pt.v * 22, 2, seed=5), 0.25, 1) * 0.95
    for x, y, s, t, l in places:
        pt.blend(hand(a, b, (x, y), s, t, l, long=1.28) * thin * m, 'chalk')


def many_hands(rng, box_, n, size=(0.17, 0.23)):
    x0, x1, y0, y1 = box_
    out = []
    for _ in range(400):
        p = (rng.uniform(x0, x1), rng.uniform(y0, y1))
        if all(np.hypot(p[0] - q[0], p[1] - q[1]) > 0.25 for q in out):
            out.append((*p, rng.uniform(*size), rng.normal(0, 22), rng.random() < 0.5))
        if len(out) == n:
            break
    return out


# ------------------------------------------------------------------ where they sleep
def bank(R, Y, h, w, mouth, seed):
    """Dug-out earth heaped round a pit, low at the mouth (towards -y), black inside."""
    def f(p):
        a = np.arctan2(p[:, 1] / Y, p[:, 0] / R)
        r = np.hypot(p[:, 0] / R, p[:, 1] / Y)
        open_ = np.clip(1 - np.abs(((a + np.pi / 2 + np.pi) % (2 * np.pi)) - np.pi) / mouth, 0, 1)
        k = h * (1 - 0.80 * smooth01(open_ * 1.8)) * (0.85 + 0.35 * vnoise(np.stack([np.cos(a) * 2, np.sin(a) * 2, 0 * a], 1), seed=seed))
        d = (r - 1) * min(R, Y)
        z = k * np.exp(-(d / w) ** 2 * np.where(d < 0, 2.6, 1.0)) - 0.03
        z = np.where(r > 1, z - 0.06 * np.clip(d - w, 0, 9), np.maximum(z, 0.015))
        return np.maximum((p[:, 2] - z - 0.035 * fbm(p * 6, 3, seed=seed)) * 0.62, np.maximum(d - 2.2 * w, -p[:, 2] - 0.25))
    return f


def pit(kind=0):
    """a: round, skins over bent saplings, one wide low mouth; b: long, roofed along the spine of something big."""
    R, Y, H = ((1.75, 1.60, 1.22), (1.35, 2.35, 1.30))[kind]
    M, C, rng, extra = Members(1 + kind), Members(2), RNG(1 + kind), {}
    back = Y * 0.98
    if kind == 0:                                                          # ribs of the roof meet over the back
        for x in np.linspace(-1, 1, 7):
            e = V_(x * R * 0.99, back * np.sqrt(max(1 - x * x * 0.96, 0.02)), 0.15)
            M.curve([e, V_(x * 0.62 * R, 0.50 * back * (1 - 0.35 * x * x), H * 0.93), V_(x * 0.86 * R, -0.62 * Y, H * 0.86 + 0.05 * x * x)], 0.034, 0.022, n=4)
        M.curve([(-R * 0.98, -0.52 * Y, 0.25), (-0.86 * R, -0.60 * Y, H * 0.84), (0, -0.66 * Y, H * 0.93), (0.86 * R, -0.60 * Y, H * 0.84), (R * 0.98, -0.52 * Y, 0.25)], 0.042, n=4)

        def fn(u, v):
            a = 2 * u - 1
            x = a * R * (1.04 - 0.14 * v)
            y = back * 1.04 * np.sqrt(np.clip(1 - (a * 0.985) ** 2, 0, 1)) * (1 - v) + (-0.74 * Y - 0.10 * np.cos(a * 9)) * v
            dome = np.sin(np.pi * np.clip(0.06 + 0.60 * v, 0, 1)) ** 0.75 * np.clip(1 - np.abs(a) ** 5, 0, 1) ** 0.5
            z = 0.12 + (H * 0.98 - 0.12) * dome - 0.05 * np.sin(np.pi * (a * 3.5 + 0.5)) ** 2 * np.sin(np.pi * v)
            return np.stack([x, y, z], 1)
    else:
        P = [(0, Y * 1.05, 0.20), (0, Y * 0.75, 0.92), (0, 0.1 * Y, H), (0, -0.55 * Y, H * 1.02), (0, -0.92 * Y, H * 0.86)]
        S = spline(np.array(P), 5)
        M.curve(P, 0.040, n=5)
        for y in np.linspace(-0.80, 0.80, 7):
            for s in (-1, 1):
                z = np.interp(y * Y, S[::-1, 1], S[::-1, 2])
                M.curve([(s * R * np.sqrt(1 - (y * 0.9) ** 2) * 0.98, y * Y, 0.15), (s * R * 0.62, y * Y, z * 0.80), (0, y * Y, z)], 0.026, 0.020, n=3)

        def fn(u, v):
            a, y = 2 * u - 1, (0.98 - 1.80 * v) * Y
            z = np.interp(y, S[::-1, 1], S[::-1, 2])
            w = R * np.sqrt(np.clip(1 - (0.9 * y / Y) ** 2, 0.04, 1)) * 1.03
            k = np.abs(a)
            return np.stack([a * w, y - 0.06 * np.cos(a * 11) * v ** 4, 0.12 + (z - 0.12) * np.clip(1 - k ** 2.3, 0, 1) ** 0.85 - 0.05 * np.sin(np.pi * v * 6) ** 2 * k * (1 - k) * 4], 1)

        def spine():
            parts = []
            for i, t in enumerate(np.linspace(0.10, 0.96, 13)):
                c = np.array([np.interp(t, np.linspace(0, 1, len(S)), S[:, k]) for k in range(3)]) + UP3 * 0.05
                s = 1.0 - 0.45 * abs(t - 0.6)
                parts.append(near_box(U(ellipsoid(c, V_(0.085, 0.060, 0.070) * s), capsule(c, c + V_(0, 0.10, 0.20) * s, 0.020 * s), capsule(c - V_(0.21 * s, 0, 0.05), c + V_(0.21 * s, 0, -0.05), 0.022 * s), k=0.03), c, 0.34))
            return U(*parts)
        extra['spine'] = bones(spine, 900, 0.010)
    S_ = sheet(fn, (12, 9), (190, 160), 0.024, 0.03, 3 + kind, lambda u, v: 0.022 * (1 - 2 * np.abs(fbm(np.stack([u * 9, v * 5, 0 * u], 1), 3, seed=kind))))
    places = many_hands(RNG(31 + kind), (-R * 0.8, R * 0.8, -Y * 0.7, Y * 0.6), 11)
    base = hide([S_.point(np.linspace(0.03, 0.97, 14), np.full(14, v)) for v in (0.36, 0.7)] + [S_.point(np.full(14, u), np.linspace(0.03, 0.97, 14)) for u in (0.28, 0.62)], seed=kind)
    for i in range(9):                                                      # pebbles sewn along the edge keep it down
        p = S_.point(0.08 + 0.105 * i, 0.985)[0]
        C.curve([p, p - UP3 * (0.16 + 0.06 * (i % 3))], 0.006, n=1); extra.setdefault('_drops', []).append(p - UP3 * (0.18 + 0.06 * (i % 3)))
    drops = extra.pop('_drops')
    extra['drops'] = bones(lambda: U(*[ellipsoid(q, (0.030, 0.022, 0.045)) for q in drops]), 200, 0.006)
    earth = lambda pt: pt.blend(np.clip(1.10 - np.hypot(pt.x / (R * 0.98), pt.y / (Y * 0.98)), 0, 0.3) * 6, 'char')
    return Model({'bank': EnvPiece(sdf=lambda: bank(R, Y, 0.42, 0.36, 0.8, 3 + kind), budget=620, lo_step=0.024, cage=0.05, paint=plain('soil', 'char', 1.0, scale=3, mossy=0.12, after=earth)),
                  'ribs': built(M, base='grey_wood', seed=1 + kind, sides=5), 'hide': EnvPiece(surf=S_, mat='env_hide', paint=over(base, lambda pt: chalk(pt, pt.x, pt.y, places, pt.z > 0.35)), cage=0.04), 'cord': cord_piece(C), **extra},
                 colliders=[hull_col()])


def over(base, fn):
    """A paint rule with more painted on top."""
    def rule(v, tags, faces=None):
        out = base(v, tags, faces)
        pt = Paint(v, tags, faces); pt.col, pt.rough = np.array(out[0]), np.array(out[1])
        fn(pt)
        return pt.out()
    return rule


def nest(kind=0):
    """a: a ring of snapped twigs lined with hair and skins, as wide as somebody curled up; b: two small ones, close together."""
    rng, M = RNG(5 + kind), Members(5 + kind)
    rings_ = ((0, 0, 0.78, 1.0, 74),) if kind == 0 else ((-0.42, 0.05, 0.46, 0.75, 40), (0.50, -0.10, 0.38, 0.65, 34))
    for cx, cy, R, k, n in rings_:
        for i in range(n):
            a = 2 * np.pi * i / n * 5.0 + rng.normal(0, 0.1)
            r, z, da = R * rng.uniform(0.92, 1.18), k * rng.uniform(0.02, 0.34), rng.uniform(0.35, 0.62) * (1 if i % 3 else -1)
            q = lambda b, rr, zz: V_(cx + np.cos(b) * rr, cy + np.sin(b) * rr, zz)
            out = 1.0 + (0.28 * rng.random() if i % 4 == 0 else 0.05)
            M.curve([q(a - da, r, z), q(a, r * 1.05, z + 0.03), q(a + da, r * out, z + rng.uniform(-0.03, 0.10))], rng.uniform(0.013, 0.024), 0.008, n=1)
    lining = lambda: U(*[SUB(ellipsoid((cx, cy, 0.05), (R * 1.0, R * 1.0, 0.24 * k)), ellipsoid((cx, cy, 0.24 * k + 0.05), (R * 0.88, R * 0.88, 0.20 * k)), k=0.03) for cx, cy, R, k, _ in rings_])
    hairy = lambda: displace(lining(), folds(26, 0.012, across=(0, 0, 1), stretch=6))
    bits = lambda: U(long_bone((-0.20, 0.10, 0.16), (0.12, 0.22, 0.13), 0.013), *([human_skull((0.34, -0.22, 0.20), 0.98, R=rz(70) @ rx(-30))] if kind == 0 else [ellipsoid((0.50 + 0.07 * i, -0.10 + 0.05 * (i % 2), 0.12), (0.045, 0.034, 0.030)) for i in range(4)]))
    return Model({'twigs': built(M, base='grey_wood', seed=5 + kind, sides=3, step=0.010), 'lining': EnvPiece(sdf=hairy, budget=360, lo_step=0.012, mat='env_rope', cage=0.03, paint=plain('hair', 'hide', 1.0, scale=5)), 'bits': bones(bits, 330 if kind == 0 else 90)},
                 colliders=[cyl_col((cx, cy, 0.12), R * 1.0, 0.16) for cx, cy, R, _, _ in rings_])


# ------------------------------------------------------------------ hands, strings, sounds
def skins(kind=0):
    """(poles, the skins on them): the hung skins are a model of their own, for the wind (render/Cloth.js)."""
    W, Z = ((1.30, 2.35), (0.62, 2.60))[kind]
    M, J = Members(8 + kind), []
    if kind == 0:
        for s in (-1, 1):
            M.curve([(s * W * 1.08, 0.06 * s, -0.3), (s * W * 1.02, 0, 1.2), (s * W * 0.96, 0, Z + 0.18)], 0.050, 0.034, n=3)
            M.curve([(s * W * 0.97, 0, Z + 0.05), (s * W * 1.12, 0.03, Z + 0.42), (s * W * 0.98, 0.05, Z + 0.66)], 0.026, 0.010, n=3)
            J.append(((s * W * 0.97, 0, Z), (0, 0, 1), 0.050))
    else:
        M.curve([(-0.30, 0, -0.35), (-0.42, 0, 1.4), (-0.18, 0, 2.55), (0.42, 0, 2.86), (0.86, 0, 2.62)], 0.062, 0.022, n=5)
        J.append(((-0.17, 0, 2.52), (0.3, 0, 1), 0.052))
    M.pole((-W * 1.12, 0, Z), (W * 1.12, 0, Z + 0.03), 0.028, 0.024)
    parts = {'wood': built(M, base='grey_wood', seed=8 + kind)}
    parts['rope'] = ropes(J, 60 * len(J))
    poles = Model(parts, colliders=[cyl_col((s * W * 1.03, 0, 1.2), 0.07, 1.4) for s in (-1, 1)] if kind == 0 else [cyl_col((-0.38, 0, 1.2), 0.09, 1.4)])
    rng, cloth = RNG(40 + kind), {}
    for i, (cx, w, L) in enumerate(((-0.72, 0.52, 1.72), (0.40, 0.70, 2.02))) if kind == 0 else enumerate(((0, 0.56, 1.95),)):
        def fn(u, v, cx=cx, w=w, L=L, i=i):
            a = 2 * u - 1
            k = 1 - 0.20 * np.sin(np.pi * v) + 0.10 * v
            return np.stack([cx + a * w * k, -0.045 - 0.030 * np.sin(a * 6 + i) * v, Z - 0.01 - v * L * (0.90 + 0.12 * np.abs(a) ** 2 + 0.03 * np.sin(a * 13))], 1)
        S = sheet(fn, (4, 12), (90, 170), 0.014, 0.02, 9 + i, lambda u, v: 0.014 * (1 - 2 * np.abs(fbm(np.stack([u * 7, v * 2.2, 0 * u], 1), 3, seed=6 + i))))
        places = many_hands(rng, (cx - w * 0.62, cx + w * 0.62, Z - L * 0.86, Z - 0.30), 9 if w > 0.6 else 7, (0.19, 0.25))
        cloth[f'skin_{i}'] = EnvPiece(surf=S, mat='env_hide', paint=over(hide([], seed=9 + i, spots=0.25), lambda pt, places=places: chalk(pt, pt.x, pt.z, places)), cage=0.055, density=1.3)
    top = max(1.72, 2.02) if kind == 0 else 1.95
    return poles, Model(cloth, sockets={'pin': ((0, 0, Z), (0, 0, -1)), 'cloth': ((top, 0.10, 0.6), (0, 0, 0))})


def strand(rng, top, length, kind, C):
    x, y, z = top
    end, out = z - length, []
    C.curve([top, (x, y, end + 0.10)], 0.0055, n=1)
    if kind == 0:
        out.append(long_bone((x, y, end + 0.30), (x + rng.normal(0, 0.012), y, end), 0.013))
    elif kind == 1:
        out += [rib((x, y, end + 0.09 * i), 0.10, 0.07, 0.008, 140, R=rz(rng.uniform(0, 360)), start=20) for i in range(4)]
    elif kind == 2:
        for i in range(7):
            q = V_(x, y, end + 0.045 * i)
            out += [ellipsoid(q, (0.024, 0.021, 0.016)), capsule(q - V_(0.040, 0, 0), q + V_(0.040, 0, 0), 0.006)]
    else:
        out.append(beast_jaw((x - 0.09, y, end + 0.09), (x + 0.10, y, end + 0.02), (0, 0, 1), 0.8, tusks=0))
    return out


def chimes(kind=0):
    """a: a dead sapling with every branch hung; b: hoops, one under the other, from a leaning pole, turning slowly."""
    M, C, rng, parts, J = Members(11 + kind), Members(11), RNG(11 + kind), [], []
    if kind == 0:
        M.curve([(0, 0, -0.35), (0.07, 0, 0.9), (-0.06, 0.03, 1.8), (0.10, 0, 2.7), (0.02, 0, 3.4)], 0.080, 0.022, n=4)
        for i, (z, a, L) in enumerate(((1.55, 10, 0.95), (1.85, 140, 1.10), (2.10, 255, 1.00), (2.35, 60, 0.90), (2.60, 190, 0.85), (2.85, 320, 0.65), (3.05, 110, 0.50))):
            d = V_(np.cos(np.radians(a)), np.sin(np.radians(a)), 0)
            b = V_(0, 0, z)
            M.curve([b, b + d * L * 0.55 + UP3 * 0.22, b + d * L + UP3 * (0.28 + 0.1 * (i % 2))], 0.030, 0.010, n=3)
            for t in (0.50, 0.92):
                q = b + d * L * t + UP3 * (0.20 + 0.08 * t)
                parts += strand(rng, q, rng.uniform(0.55, 0.95), (2 * i + (t > 0.6)) % 4 if i % 3 else 0, C)
        q = V_(0.34, -0.42, 2.18); C.curve([q, q - UP3 * 0.62], 0.007, n=1)
        parts.append(human_skull(q - UP3 * 0.70, 1.05, R=rz(-20) @ rx(12), jaw=True))
        cols = [cyl_col((0.02, 0, 1.3), 0.10, 1.6)]
    else:
        M.curve([(-0.95, 0, -0.35), (-0.80, 0, 1.0), (-0.40, 0, 2.3), (0.10, 0, 3.05), (0.42, 0, 3.05)], 0.062, 0.024, n=4)
        M.pole((-1.50, 0.25, -0.1), (-0.62, 0.02, 1.72), 0.036); J.append(((-0.62, 0, 1.68), (0.3, 0, 1), 0.066))
        c0 = V_(0.30, 0, 3.05)
        for j, (z, r, n) in enumerate(((2.55, 0.46, 9), (1.95, 0.32, 6))):
            M.curve([(0.30 + np.cos(a) * r, np.sin(a) * r, z + 0.03 * np.cos(2 * a)) for a in np.linspace(0, 2 * np.pi, 9)], 0.015, n=2)
            for a in np.radians([0, 120, 240]):
                C.curve([c0 - UP3 * (0.52 * j), (0.30 + np.cos(a) * r, np.sin(a) * r, z)], 0.005, n=1)
            for i in range(n):
                a = 2 * np.pi * i / n + j
                parts += strand(rng, V_(0.30 + np.cos(a) * r, np.sin(a) * r, z), rng.uniform(0.42, 0.62), (i * (1 + j)) % 3, C)
        C.curve([c0, (0.30, 0, 1.52)], 0.006, n=1)
        parts.append(human_skull((0.30, 0, 1.42), 1.0, R=rz(30) @ rx(10)))
        cols = [cyl_col((-0.85, 0, 0.9), 0.10, 1.1)]
    pieces = {'wood': built(M, base='grey_wood', seed=11 + kind), 'cord': cord_piece(C), 'bones': bones(lambda: U(*parts), 1900, 0.0065)}
    if J:
        pieces['rope'] = ropes(J, 50)
    return Model(pieces, colliders=cols)


def guide(kind=0, L=4.0):
    """The string they walk by: hand-high between two stakes, knots and shells to tell the place by. a: whole; b: a corner post with four ends."""
    M, C, rng, B = Members(15 + kind), Members(15), RNG(15 + kind), []
    if kind == 0:
        for s in (-1, 1):
            M.pole((s * L / 2, 0, -0.3), (s * L / 2 + 0.04 * s, 0.02, 1.35), 0.042, 0.030)
        P = [(x, 0, 1.12 - 0.20 * (1 - (2 * x / L) ** 2)) for x in np.linspace(-L / 2, L / 2, 9)]
        C.curve(P, 0.013, n=1)
        for i, x in enumerate(np.linspace(-L / 2 + 0.35, L / 2 - 0.35, 9)):
            z = 1.12 - 0.20 * (1 - (2 * x / L) ** 2)
            if i % 3 == 1:
                for k in range(3):
                    C.curve([(x + 0.05 * k, 0, z), (x + 0.05 * k, 0, z - 0.16 - 0.05 * k)], 0.005, n=1); B.append(long_bone((x + 0.05 * k, 0, z - 0.15 - 0.05 * k), (x + 0.05 * k, 0, z - 0.27 - 0.05 * k), 0.007))
            else:
                B += [ellipsoid((x + 0.045 * k, 0, z), (0.026, 0.030, 0.030)) for k in range(1 + i % 3)]
        cols = [cyl_col((s * L / 2, 0, 0.6), 0.06, 0.8) for s in (-1, 1)]
    else:
        M.curve([(0, 0, -0.35), (0.03, 0, 0.8), (-0.02, 0, 1.75)], 0.090, 0.066, n=3)
        for i, a in enumerate((0, 90, 200, 290)):
            d = V_(np.cos(np.radians(a)), np.sin(np.radians(a)), 0)
            C.curve([d * 0.08 + UP3 * 1.12, d * 0.35 + UP3 * 0.95, d * 0.50 + UP3 * (0.45 + 0.1 * i)], 0.012, n=2)
            B += [ellipsoid(d * 0.35 + UP3 * (0.95 - 0.04 * k), (0.026, 0.026, 0.020)) for k in range(i + 1)]
        B.append(human_skull((-0.02, -0.02, 1.84), 1.08, R=rx(-14)))
        cols = [cyl_col((0, 0, 0.8), 0.10, 1.05)]
    hands_ = lambda pt: chalk(pt, np.arctan2(pt.y, pt.x) * 0.09 * 1.6, pt.z, [(-0.13, 1.36, 0.19, 0, False), (0.10, 0.72, 0.19, 10, True)], True) if kind else pt
    return Model({'wood': built(M, base='wood', seed=15 + kind, sides=8 if kind else 6, char=marks(hands_)), 'cord': cord_piece(C, step=0.007), 'bones': bones(lambda: U(*B), 420 if kind else 460)}, colliders=cols)


# ------------------------------------------------------------------ the lamps, the stones, the one who waits
def lamp_heap():
    """Every lamp of the temple and of every ship that came: stone bowls, clay saucers, bronze ones with long spouts, wiped dry and thrown on one heap. Ash was poured over it."""
    def f():
        rng, parts, tagged = RNG(18), [], {'bronze': [], 'stone': []}
        for i in range(46):
            t = i / 45
            a, r = i * 2.4, 1.05 * np.sqrt(1 - t) * rng.uniform(0.75, 1.0)
            c = V_(np.cos(a) * r, np.sin(a) * r * 0.88, 0.10 + 0.62 * t ** 0.8 * (1 - 0.30 * r))
            R = rz(rng.uniform(0, 360)) @ rx(rng.normal(0, 34) + (150 if i % 5 == 0 else 0)) @ ry(rng.normal(0, 28))
            s = rng.uniform(0.85, 1.35)
            k = ('clay', 'bronze', 'clay', 'stone')[i % 4]
            if k == 'stone':
                g = SUB(turned([(0.13, 0), (0.09, 0.05), (0.15, 0.10), (0.17, 0.17), (0.16, 0.17)], 4 if i % 8 == 3 else 0), ellipsoid((0, 0, 0.19), (0.115, 0.115, 0.07)))
            else:
                g = SUB(U(turned([(0.05, 0), (0.12, 0.03), (0.15, 0.07), (0.145, 0.085)]), chain([(0, -0.10, 0.055), (0, -0.19, 0.075)], [0.050, 0.026]), k=0.03), U(ellipsoid((0, 0, 0.095), (0.115, 0.115, 0.050)), capsule((0, -0.08, 0.09), (0, -0.19, 0.105), 0.018)))
                if k == 'bronze':
                    g = U(g, torus((0, 0.17, 0.075), 0.045, 0.011, R=ry(90)), cone((0, 0, 0.0), (0, 0, -0.10), 0.02, 0.05), k=0.01)
            q = near_box(moved(lambda p, g=g, s=s: g(p / s) * s, R, c), c, 0.34 * s)
            parts.append(q)
            if k in tagged:
                tagged[k].append(offset(q, 0.004))
        for k, L in tagged.items():
            tag(k, U(*L))
        core = displace(ellipsoid((0, 0, -0.05), (1.02, 0.90, 0.42)), lambda p: 0.05 * fbm(p * 5, 3, seed=1))
        tag('ash', core)
        return U(*parts, core)
    dust = lambda pt: (pt.blend(np.clip(0.25 + 1.6 * fbm(pt.v * 3.0, 3, seed=9), 0, 1) * 0.55, 'ash'), chalk(pt, pt.x, pt.z, [(-0.35, 0.22, 0.2, -10, False), (0.30, 0.16, 0.2, 14, True)], (pt.y < 0) & pt.tag('ash')))
    return Model({'lamps': EnvPiece(sdf=f, budget=3600, lo_step=0.0095, mat='env_clay', cage=0.02, density=1.2, paint=plain('clay', 'clay_dk', 0.9, scale=7, tagged={'bronze': ('bronze', 0.5), 'stone': ('basalt_lt', 0.9), 'ash': ('ash', 1.0)}, after=dust))},
                 colliders=[cyl_col((0, 0, 0.15), 1.05, 0.25), cyl_col((0, 0, 0.5), 0.55, 0.22)])


def stone_(kind=0):
    """Black stones they set on end. a: tall and narrow, hands all the way up; b: two leaning together over a hole."""
    if kind == 0:
        f = lambda: boulder((0.46, 0.30, 1.35), (0, 0, 0.92), 26, seed=8, lump=0.05, grain=0.012)
        places = many_hands(RNG(50), (-0.26, 0.26, 0.45, 1.95), 9)
        cols = [box_col((0, 0, 0.95), (0.36, 0.24, 1.15))]
    else:
        f = lambda: U(moved(boulder((0.40, 0.28, 1.05), (0, 0, 0.62), 22, seed=9, lump=0.05, grain=0.012), ry(24), (-0.55, 0, 0)), moved(boulder((0.36, 0.30, 0.90), (0, 0, 0.55), 22, seed=12, lump=0.05, grain=0.012), ry(-30), (0.58, 0.05, 0)))
        places = many_hands(RNG(51), (-0.55, 0.55, 0.40, 1.25), 7)
        cols = [box_col((0, 0, 0.65), (0.72, 0.28, 0.85))]
    return Model({'stone': EnvPiece(sdf=f, budget=460, lo_step=0.018, cage=0.035, paint=stone('basalt', mossy=0.30, lichen=0, streaks=0.8, seed=8 + kind, extra=lambda pt: (pt.blend(np.full(len(pt.v), 0.45), 'char'), chalk(pt, pt.x, pt.z, places, pt.y < 0.02))))}, colliders=cols)


def listener():
    """Somebody made of sticks and a skin, kneeling, long hands on the ground. The face is smooth; where eyes would be there is one white hand."""
    M, J = Members(22), []
    M.curve([(0, 0.34, 0.12), (0, 0.24, 0.62), (0, -0.02, 1.02), (0, -0.24, 1.22)], 0.062, 0.036, n=4)
    B = []
    for s in (-1, 1):
        M.curve([(s * 0.07, 0.30, 0.20), (s * 0.34, -0.22, 0.42), (s * 0.30, 0.36, 0.06)], 0.044, 0.030, n=3)
        M.curve([(s * 0.05, -0.02, 1.02), (s * 0.40, -0.10, 0.92), (s * 0.54, -0.40, 0.55), (s * 0.40, -0.66, 0.08)], 0.034, 0.022, n=4)
        for i in range(5):
            M.curve([(s * 0.40, -0.66, 0.08), (s * (0.30 + 0.07 * i), -0.84 - 0.03 * (i % 3), 0.07), (s * (0.27 + 0.10 * i), -1.03 - 0.06 * (2 - abs(i - 2)), -0.01)], 0.012, 0.006, n=2)
        J.append(((s * 0.40, -0.10, 0.92), (s, 0, -0.3), 0.036))
    J.append(((0, -0.20, 1.18), (0, -1, 0.6), 0.045))
    B += [rib((0, 0.02 + 0.075 * i, 0.98 - 0.10 * i), 0.19, 0.16, 0.0085, 250, R=rx(-60 + 6 * i), start=-215) for i in range(5)]

    def cape(u, v):
        a = 2 * u - 1
        y = -0.18 + 0.72 * v
        return np.stack([a * (0.20 + 0.30 * np.sin(np.pi * (0.15 + 0.62 * v))), y + 0.06 * a * a, 1.24 - 0.25 * v - 0.80 * v * v - (0.22 + 0.10 * v) * np.abs(a) ** 1.8 + 0.06], 1)
    c = V_(0, -0.33, 1.27)
    head = lambda: U(ellipsoid(c, (0.105, 0.115, 0.155), R=rx(16)), ellipsoid(c + V_(0, 0.05, 0.04), (0.112, 0.112, 0.112)), k=0.05)
    return Model({'wood': built(M, base='grey_wood', seed=22, sides=5), 'rope': ropes(J, 150), 'ribs': bones(lambda: U(*B), 420),
                  'cape': EnvPiece(surf=sheet(cape, (8, 6), (130, 130), 0.018, 0.05, 6, lambda u, v: 0.018 * (1 - 2 * np.abs(fbm(np.stack([u * 9, v * 3, 0 * u], 1), 3, seed=6)))), mat='env_hide', paint=hide([], seed=22, spots=0.3), cage=0.035),
                  'head': EnvPiece(sdf=head, budget=260, lo_step=0.006, mat='env_clay', density=2.2, cage=0.012, paint=plain('hide_lt', 'hide', 0.7, scale=6, after=lambda pt: chalk(pt, pt.x, pt.z, [(0, 1.255, 0.26, 4, False)], pt.y < -0.33)))},
                 colliders=[cyl_col((0, -0.05, 0.6), 0.42, 0.65)])


_A, _AS = skins(0); _B, _BS = skins(1)
KIT = Kit('camp_night', palette=PALETTE, texture_res=4096, style={
    'tone': dict(steps=3, strength=0.12, warm=0.0, light=(0, 0, 1), top=0.05),
    'pixel': dict(res=2048, colors=64, contrast=1.10, saturation=0.92), 'outline': dict(width=0.012, color=(0.02, 0.022, 0.03))}, models={
    'pit_a': pit(0), 'pit_b': pit(1), 'nest_a': nest(0), 'nest_b': nest(1), 'skins_a': _A, 'skins_a_cloth': _AS, 'skins_b': _B, 'skins_b_cloth': _BS, 'chimes_a': chimes(0), 'chimes_b': chimes(1),
    'guide_a': guide(0), 'guide_b': guide(1), 'lamp_heap': lamp_heap(), 'stone_a': stone_(0), 'stone_b': stone_(1), 'listener': listener()})
