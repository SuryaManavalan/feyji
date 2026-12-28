"""The war camp of the cannibal king: a kingdom's things in the wrong hands. Lacquered timber and gilt from the palace stores, set up as a wall and
gates; bronze braziers from the temple; tall banners; the arms and signs of everybody who came to stop him; and in the court a throne made of
them. The lacquer was brushed on over dirt, the gold leaf over bone (proposed: docs/lore)."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit.env import *
from charkit.env.statuary import metal
from charkit.anatomy import near_box
from charkit.bones import *
PALETTE = dict(ENV_PALETTE, lacquer=(0.42, 0.065, 0.06), lacquer_lt=(0.58, 0.13, 0.09), lacquer_dk=(0.22, 0.035, 0.045), black_lac=(0.085, 0.055, 0.065), gold=(0.93, 0.66, 0.22), gold_dk=(0.60, 0.36, 0.12),
               bronze=(0.60, 0.42, 0.20), bronze_dk=(0.22, 0.29, 0.22), silk=(0.44, 0.05, 0.08), silk_dk=(0.24, 0.03, 0.09), violet=(0.26, 0.13, 0.34), bone=(0.80, 0.72, 0.56), bone_dk=(0.42, 0.31, 0.22), iron=(0.40, 0.40, 0.42), iron_dk=(0.22, 0.18, 0.17), ember=(0.95, 0.38, 0.08),
               wood=(0.36, 0.23, 0.15), wood_lt=(0.52, 0.36, 0.23), wood_dk=(0.18, 0.11, 0.08), grey_wood=(0.40, 0.33, 0.29))
use_palette(PALETTE)
RNG = np.random.default_rng
rz, rx, ry = (lambda a: rot((0, 0, 1), a)), (lambda a: rot((1, 0, 0), a)), (lambda a: rot((0, 1, 0), a))
FEATHERS = ['silk', 'gold', 'black_lac', 'violet']


def gild(pt, m, amount=1.0):
    """Gold leaf laid on by hand: gone at the edges of the squares"""
    k = m & (fbm(pt.v * 13, 3, seed=6) > -0.22)
    pt.where(k, 'gold', rough=0.35, metal=0.7)
    pt.blend(k * np.clip(fbm(pt.v * 5, 2, seed=7) * 1.8, 0, 1) * 0.6, 'gold_dk')


def lacquered(M, seed=0, base='lacquer', gold=None):
    """Timber under lacquer, worn back to the wood at knee height and on the edges; gold(pt) -> where the leaf went."""
    def rule(v, tags, faces=None):
        pt = Paint(v, tags, faces).fill(base, rough=0.45)
        idx, along, across, end = M.coords(v)
        t = RNG(seed + 5).uniform(-1, 1, len(M.m))[idx]
        pt.blend(np.clip(t, 0, 1) * 0.55, 'lacquer_lt').blend(np.clip(-t, 0, 1) * 0.6, 'lacquer_dk')
        g = fbm(np.stack([across[:, 0] * 40 + idx * 7.3, across[:, 1] * 40, along * 1.8], 1), 3, seed=seed)
        pt.blend((g > 0.22) * 0.35, 'lacquer_dk')
        worn = fbm(v * 4.5, 4, seed=seed + 2) + 0.35 * np.clip(0.8 - np.abs(v[:, 2] - 0.7), 0, 1)
        pt.blend((worn > 0.42) * 0.85, 'wood').blend((worn > 0.52) * 0.6, 'wood_lt')
        if gold is not None:
            gild(pt, gold(pt))
        pt.blend(np.clip(1 - v[:, 2] / 0.30, 0, 1) * 0.65 * (v[:, 2] > -1), 'soil')
        return wear(pt, edge=0.35, cavity=0.7, radius=0.02)
    return rule


def wood_(M, seed=0, sides=6, base='lacquer', gold=None, step=0.012):
    return EnvPiece(sdf=lambda: M.sdf(0.004, seed=seed), low=lambda: M.low(sides), lo_step=step, mat='env_wood', cage=0.03, paint=lacquered(M, seed, base, gold))


def bones(sdf, budget, step=0.006, seed=0, after=None, gilt=None):
    more = lambda pt: (after(pt) if after else None, gild(pt, gilt(pt)) if gilt else None)
    return EnvPiece(sdf=sdf, budget=budget, lo_step=step, mat='env_clay', cage=0.015, density=1.3, paint=plain('bone', 'bone_dk', 0.8, scale=9, seed=seed, tagged={'socket': ('char', 0.95), 'tooth': ('bone', 0.5)}, after=more))


def cast(sdf, low=None, budget=300, step=0.008, soot=None, col='bronze', cage=0.02, **kw):
    return EnvPiece(sdf=sdf, low=low, crisp=False, budget=budget, lo_step=step, mat='env_clay', cage=cage, paint=metal(col, col + '_dk', soot, shine=0.6, **kw))


FLAME = ((0.0, 0.30), (0.18, 0.75), (0.42, 1.0), (0.66, 0.62), (0.84, 0.34), (1.0, 0.03))


def gilt_blades(B, col='gold'):
    def rule(v, tags, faces=None):
        pt = Paint(v, tags, faces).fill(col, rough=0.35, metal=0.7)
        tone, t, s = B.coords(v)
        pt.blend((tone == 1) * 0.9, 'lacquer').blend((np.abs(np.abs(s) - 0.55) < 0.12) * 0.5, 'gold_dk').blend((np.abs(s) < 0.08) * 0.6, 'gold_dk').blend((t < 0.12) * 0.6, 'lacquer_dk')
        pt.blend((fbm(v * 12, 2, seed=3) > 0.36) * 0.7, 'lacquer_dk')
        return wear(pt, edge=0.4, radius=0.012)
    return B.piece(rule, 'env_clay')


def feathers(B):
    return B.piece(plumage(B, FEATHERS, tip='black_lac', shaft='gold'))


def crest(B, c, k=1.0, n=5, face=(0, -1, 0), x=(1, 0, 0)):
    """The king's sign: a flame of gilded leaves, highest in the middle."""
    X = V_(*x)
    for i in range(n):
        a = i - (n - 1) / 2
        d = nrm(X * np.sin(np.radians(a * 27)) + UP3 * np.cos(np.radians(a * 27)))
        B.add(V_(*c) + X * a * 0.05 * k, V_(*c) + X * a * 0.05 * k + d * k * (0.62 - 0.10 * abs(a)), 0.19 * k, V_(*face), 0.05 * (1 if a else 0), 0.014, tone=int(abs(a)) % 2)


# ------------------------------------------------------------------ wall and gate
def palisade(kind=0, L=2.6):
    """Lacquered stakes, gilt points, spikes leaning out at the foot. a: a gilded band of flames; b: hacked at once, mended with bones and shields."""
    M, rng, J, n = Members(1 + kind), RNG(1 + kind), [], 13
    for i in range(n):
        x = -L / 2 + (i + 0.5) * L / n
        h = 2.45 + (0.34 if i % 4 == 2 else 0) + rng.uniform(-0.05, 0.05) - (0.75 if kind and i in (7, 8) else 0)
        M.pole((x, 0, -0.3), (x + rng.normal(0, 0.012), rng.normal(0, 0.015), h), 0.098, 0.090, point=not (kind and i in (7, 8)))
        if i % 3 == 1:
            J += [((x, 0.02, z), (0, 0, 1), 0.112) for z in (0.70, 1.72)]
    for z in (0.70, 1.72):
        M.block((0, 0.13, z), (L / 2 + 0.04, 0.045, 0.075), r=0.015)
    M.block((0, -0.125, 1.32), (L / 2, 0.035, 0.17), r=0.012)
    for i in range(4):
        x = -L / 2 + 0.35 + i * 0.64
        M.pole((x, 0.05, 0.10), (x + rng.normal(0, 0.05), -0.78, 0.98 + rng.normal(0, 0.05)), 0.050, 0.044, point=True)
    band = lambda pt: ((pt.z > 1.17) & (pt.z < 1.47) & (pt.y < -0.12) & (np.abs(((pt.x / 0.26) % 1) - 0.5) * 2 < 1.05 * np.sqrt(np.clip(1 - (pt.z - 1.19) / 0.27, 0, 1)))) | (pt.z > 2.34 + 0.02 * np.sin(pt.x * 30))
    out = {'wood': wood_(M, 1 + kind, 6, gold=band), 'rope': ropes(J, 330)}
    if kind == 0:
        out['skulls'] = bones(lambda: U(*[human_skull((x, -0.19, 1.93), 1.02, R=rx(-4), seed=i) for i, x in enumerate((-0.8, 0.0, 0.8))]), 700, 0.0055, gilt=lambda pt: (pt.z > 1.97) & (pt.y < -0.16))
    else:
        out['shield'] = cast(lambda: round_(0.34, (0.30, -0.24, 1.78), rx(74)), None, 300, 0.007)
        out['bones'] = bones(lambda: U(*[long_bone((0.04 + 0.12 * i, -0.17, 1.98 + 0.03 * (i % 2)), (0.10 + 0.12 * i, -0.15, 2.42), 0.017) for i in range(5)]), 300, 0.006)
    return Model(out, colliders=[box_col((0, 0.0, 1.1), (L / 2, 0.16, 1.40), climb=False)])


def round_(r, c, R, solid=False):
    """A bronze shield: domed, a boss, a rolled rim, a dent."""
    f = U(INT(ellipsoid((0, 0, -r * 0.55), (r * 1.16, r * 1.16, r * 0.90)) if solid else SUB(ellipsoid((0, 0, -r * 0.55), (r * 1.16, r * 1.16, r * 0.90)), ellipsoid((0, 0, -r * 0.55 - 0.022), (r * 1.14, r * 1.14, r * 0.88))), above((0, 0, -0.01), (0, 0, 1))), torus((0, 0, 0.0), r, r * 0.055), ellipsoid((0, 0, r * 0.34), (r * 0.22, r * 0.22, r * 0.16)), torus((0, 0, r * 0.22), r * 0.58, r * 0.028), k=0.012)
    return moved(SUB(f, ellipsoid((r * 0.5, r * 0.42, r * 0.36), (r * 0.26, r * 0.20, r * 0.16)), k=0.03), R, c)


def gate_post(kind=0):
    """What stands beside a gate of his. a: a tall lacquered pillar, a stack of skulls caged in gilt hoops, his flame on top; b: a leaning tusk of an elephant on a painted foot."""
    M, J, B = Members(4 + kind), [], Blades(FLAME)
    if kind == 0:
        M.pole((0, 0, -0.4), (0, 0, 3.3), 0.165, 0.130)
        for z, r in ((0.28, 0.235), (0.42, 0.205), (2.02, 0.20), (3.18, 0.20), (3.30, 0.24)):
            M.pole((0, 0, z - 0.05), (0, 0, z + 0.05), r, r * 0.96)
        crest(B, (0, 0, 3.36), 1.45, 5); crest(B, (0, 0, 3.36), 1.05, 3, (1, 0, 0), (0, 1, 0))
        hoops = Members(5)
        for z in (2.10, 2.44, 2.78, 3.10):
            hoops.curve([(np.cos(a) * 0.30, np.sin(a) * 0.30, z) for a in np.linspace(0, 2 * np.pi, 11)], 0.017, n=1)
        for a in np.linspace(0, 2 * np.pi, 7)[:-1]:
            hoops.curve([(np.cos(a) * 0.30, np.sin(a) * 0.30, z) for z in (2.05, 2.6, 3.15)], 0.013, n=1)
        sk = lambda: U(*[near_box(human_skull((np.cos(a) * 0.205, np.sin(a) * 0.205, z), 0.92, R=rz(np.degrees(a) + 90) @ rx(5)), (np.cos(a) * 0.205, np.sin(a) * 0.205, z), 0.17) for j, z in enumerate((2.27, 2.61, 2.95)) for a in np.linspace(0, 2 * np.pi, 5)[:-1] + 0.4 * j - np.pi / 2])
        gold = lambda pt: (np.hypot(pt.x, pt.y) > 0.185) | (((pt.z * 3.2 + np.arctan2(pt.y, pt.x) / (2 * np.pi)) % 1 < 0.13) & (pt.z > 0.5) & (pt.z < 1.95))
        return Model({'wood': wood_(M, 4, 10, gold=gold), 'crest': gilt_blades(B), 'hoops': EnvPiece(sdf=lambda: hoops.sdf(0), low=lambda: hoops.low(4), crisp=False, lo_step=0.007, mat='env_clay', cage=0.012, paint=metal('gold', 'gold_dk', shine=0.6)), 'skulls': bones(sk, 1500, 0.007)},
                     colliders=[cyl_col((0, 0, 1.6), 0.25, 2.0, climb=False)])
    M.block((0, 0, 0.18), (0.42, 0.30, 0.24), r=0.03); M.block((0, 0, 0.47), (0.33, 0.24, 0.07), r=0.02)
    tusk = lambda: displace(tube([(0, 0, 0.30, 0.150), (-0.10, 0, 1.05, 0.140), (-0.02, 0, 1.80, 0.112), (0.32, 0, 2.55, 0.072), (0.86, 0, 3.05, 0.018)], 8), lambda p: 0.004 * fbm(p * V_(20, 20, 3), 2))
    for z, x in ((0.95, -0.095), (1.65, -0.055)):
        J.append(((x, 0, z), (0, 0, 1), 0.140))
    for i in range(7):
        a = np.radians(-70 + 140 * i / 6 - 90)
        B.add((-0.05 + 0.15 * np.cos(a), 0.15 * np.sin(a), 1.62), (-0.05 + 0.24 * np.cos(a), 0.24 * np.sin(a), 1.12 - 0.05 * (i % 2)), 0.12, (np.cos(a), np.sin(a), 0), 0.03, tone=i % 2)
    return Model({'wood': wood_(M, 5, gold=lambda pt: (np.abs(pt.z - 0.30) < 0.06) & (((pt.x + pt.y) * 7 % 1) < 0.5)), 'tusk': EnvPiece(sdf=tusk, budget=420, lo_step=0.010, mat='env_clay', cage=0.02, paint=plain('bone', 'bone_dk', 0.7, scale=3, after=lambda pt: (gild(pt, (np.abs(pt.z - 2.05) < 0.10) | (pt.z > 2.86)), pt.blend((np.sin(pt.z * 46) > 0.8) * (pt.z > 1.1) * (pt.z < 1.5) * 0.7, 'lacquer')))),
                  'rope': ropes(J, 130, 0.014, 6), 'crest': gilt_blades(B)}, colliders=[box_col((0, 0, 0.27), (0.42, 0.30, 0.30)), cyl_col((-0.05, 0, 1.2), 0.16, 0.9)])


# ------------------------------------------------------------------ banners (the cloth is a model of its own: render/Cloth.js)
def banner(kind=0):
    """a: a long swallow-tailed one from a bar, his open mouth on it; b: a narrow flag down the length of a bent pole."""
    M, B, J = Members(8 + kind), Blades(FLAME), []
    if kind == 0:
        Z, W, L = 5.0, 0.62, 3.3
        M.pole((0, 0.34, -0.4), (0, 0.34, 5.45), 0.075, 0.048)                  # behind the cloth, clear of its swing
        M.pole((0, 0.44, Z + 0.03), (0, -0.05, Z + 0.03), 0.040)
        M.pole((-W - 0.20, 0, Z), (W + 0.20, 0, Z), 0.036)
        crest(B, (0, 0.34, 5.40), 1.0, 5)
        for s in (-1, 1):
            B.add((s * (W + 0.18), 0, Z), (s * (W + 0.42), 0, Z + 0.16), 0.12, (0, -1, 0), 0.05, 0.012)
        J.append(((0, 0.33, Z), (0, 0, 1), 0.072))
        fn = lambda u, v: np.stack([(2 * u - 1) * W * (1 - 0.05 * v), -0.012 * np.sin(u * 14) * v, Z + 0.02 - v * L * (1 + 0.16 * np.abs(2 * u - 1) ** 1.2 * np.clip((v - 0.75) / 0.25, 0, 1)) ], 1)

        def art(pt):
            a, b = pt.x, pt.z
            edge = np.abs(a) / W
            gild(pt, (edge > 0.84) & (edge < 0.92)); gild(pt, (np.abs(b - 4.72) < 0.035) | (np.abs(b - 2.35) < 0.03))
            pt.blend((edge >= 0.92) * 0.9, 'silk_dk')
            m = np.hypot(a / 0.36, (b - 3.62) / 0.52)                       # a mouth, open: rings of teeth
            pt.blend((m < 1) * 0.95, 'black_lac'); gild(pt, (m > 0.93) & (m < 1.08))
            w = np.arctan2((b - 3.62) / 0.52, a / 0.36)
            tooth = np.abs(((w / (2 * np.pi) * 18) % 1) - 0.5) * 2
            pt.blend(((m < 0.92) & (m > 0.58 + 0.34 * tooth)) * 1.0, 'bone'); pt.blend(((m < 0.50) & (m > 0.26 + 0.22 * tooth)) * 0.9, 'bone_dk')
            for k in range(3):
                d = np.hypot(a, b - (2.05 - 0.36 * k))
                gild(pt, (d < 0.11 - 0.02 * k) & (d > 0.055 - 0.02 * k))
        cols, sock = [cyl_col((0, 0.34, 1.6), 0.09, 2.0)], {'pin': ((0, 0, Z), (0, 0, -1)), 'cloth': ((L, 0.20, 0.8), (0, 0, 0))}
    else:
        M.curve([(0, 0, -0.4), (0, 0, 2.6), (-0.05, 0, 4.4), (0.10, 0, 5.3), (0.62, 0, 5.62)], 0.062, 0.018, n=4)
        J += [((0, 0, z), (0, 0, 1), 0.055) for z in (1.75, 3.2)]
        B.add((0.60, 0, 5.60), (0.98, 0, 5.50), 0.15, (0, -1, 0), 0.08, 0.012)
        fn = lambda u, v: np.stack([0.04 + u * (0.78 - 0.22 * v) , 0.012 * np.sin(v * 16) * u, 4.95 - v * 3.35 - 0.10 * u], 1)

        def art(pt):
            u = (pt.x - 0.04) / 0.78
            pt.blend((((pt.z * 1.55 + u * 0.5) % 1) < 0.5) * 0.85, 'violet'); gild(pt, np.abs(((pt.z * 1.55 + u * 0.5) % 0.5) - 0.02) < 0.035)
            gild(pt, u < 0.07)
        cols, sock = [cyl_col((0, 0, 1.6), 0.08, 2.0)], {'pin': ((0.04, 0, 3.3), (1, 0, 0)), 'cloth': ((0.80, 0.16, 1.0), (0, 0, 0))}

    def cloth(v, tags, faces=None):
        pt = Paint(v, tags, faces).fill('silk', rough=0.8)
        pt.blend(np.clip(fbm(v * V_(9, 9, 1.4), 3, seed=2) * 1.5, 0, 1) * 0.55, 'silk_dk')
        art(pt)
        pt.blend((fbm(v * V_(26, 26, 3), 2, seed=5) > 0.42) * 0.5, 'silk_dk')
        pt.blend(np.clip(1.9 - v[:, 2], 0, 1) * (fbm(v * 5, 3, seed=9) > 0.02) * 0.45, 'soil')      # dragged through mud, or something
        return wear(pt, edge=0.2, cavity=0.4, radius=0.02)
    S = sheet(fn, (5, 14) if kind == 0 else (10, 12), (120, 260), 0.010, 0.018, 3 + kind, lambda u, v: 0.007 * fbm(np.stack([u * 9, v * 5, 0 * u], 1), 3, seed=kind))
    pole = Model({'wood': wood_(M, 8 + kind, 8 if kind == 0 else 6, gold=lambda pt: (((pt.z * 1.7) % 1) < 0.10) & (pt.z > 0.6)), 'crest': gilt_blades(B), 'rope': ropes(J, 45 * len(J))}, colliders=cols)
    return pole, Model({'cloth': EnvPiece(surf=S, mat='env_hide', paint=cloth, cage=0.02, density=1.2)}, sockets=sock)


# ------------------------------------------------------------------ the throne
def throne():
    """His seat: thigh bones for legs, ribs for a back, a whale-bone wide enough for two men, a fan of spears and gilded skulls above; a step of shields; a small stool beside it for whoever amuses him."""
    M, B, rng = Members(12), Blades(), RNG(12)
    M.block((0, 0.10, 0.09), (1.55, 1.25, 0.14), r=0.03); M.block((0, 0.25, 0.33), (1.15, 0.92, 0.12), r=0.03)
    for i in range(9):                                                      # broken spears fanned behind
        a = np.radians(-56 + 14 * i)
        c, t = V_(np.sin(a) * 0.35, 0.82, 1.2), V_(np.sin(a), 0.04, np.cos(a))
        k = 1.75 - 0.10 * abs(i - 4) + rng.uniform(-0.12, 0.12)
        M.pole(c - t * 0.8, c + t * k, 0.024, 0.020)
        B.add(c + t * (k - 0.05), c + t * (k + 0.36), 0.115, (0, -1, 0), 0, 0.012, tone=0)
    gold = lambda pt: ((np.abs(((pt.x * 3.1) % 1) - 0.5) < 0.18) & (pt.y < -0.6) & (pt.z < 0.5)) | (np.abs(pt.z - 0.42) < 0.02)

    def seat():
        out = []
        N = lambda f, c, r: out.append(near_box(f, c, r))
        for s in (-1, 1):
            for y in (-0.36, 0.52):                                         # legs: bundles of thigh bones
                for k in range(4):
                    o = V_(s * 0.60 + 0.055 * (k % 2) * s, y + 0.055 * (k // 2), 0)
                    N(long_bone(o + V_(0, 0, 0.45), o + V_(0, 0, 0.98), 0.030, bow=0.02), o + V_(0, 0, 0.71), 0.36)
            for k in range(3):                                              # arms
                N(long_bone((s * (0.70 + 0.05 * k), 0.52, 1.36 + 0.05 * (k % 2)), (s * (0.70 + 0.05 * k), -0.42, 1.30 + 0.05 * (k % 2)), 0.032), (s * 0.75, 0.05, 1.33), 0.62)
            N(human_skull((s * 0.75, -0.47, 1.38), 1.12, R=rx(-6)), (s * 0.75, -0.47, 1.38), 0.22)
            for y in (-0.34, 0.46):
                N(long_bone((s * 0.73, y, 1.00), (s * 0.75, y, 1.34), 0.028), (s * 0.74, y, 1.17), 0.28)
        for i in range(8):                                                  # the seat: shin bones side by side
            y = -0.42 + 0.135 * i
            N(long_bone((-0.72, y, 1.02), (0.72, y + 0.01, 1.02), 0.036, bow=-0.05), (0, y, 1.0), 0.85)
        for i in range(7):                                                  # the back: ribs either side of a spine
            z = 1.18 + 0.165 * i
            w = 0.66 + 0.10 * np.sin(i * 0.55)
            for s in (-1, 1):
                N(tube([(0, 0.66, z, 0.028), (s * w * 0.62, 0.70, z + 0.10, 0.026), (s * w, 0.50, z + 0.10, 0.020), (s * w * 1.02, 0.26, z - 0.02, 0.010)], 5), (s * w * 0.5, 0.50, z + 0.03), 0.52)
            q = V_(0, 0.66, z)
            N(U(ellipsoid(q, (0.070, 0.060, 0.062)), capsule(q, q + V_(0, 0.13, -0.05), 0.020), k=0.02), q, 0.22)
        for i, (x, z, s) in enumerate(((-0.52, 2.36, 1.0), (-0.27, 2.52, 1.08), (0, 2.62, 1.32), (0.27, 2.52, 1.08), (0.52, 2.36, 1.0))):
            N(human_skull((x, 0.58, z), s, R=rx(8) @ rz(-x * 26), jaw=i == 2, seed=i), (x, 0.58, z), 0.24)
        return U(*out)
    stool = lambda: U(turned([(0.21, 0.44), (0.21, 0.50), (0.19, 0.52)], c=(1.32, -0.55, -0.22)), *[capsule((1.32 + 0.13 * np.cos(a), -0.55 + 0.13 * np.sin(a), 0.24), (1.32 + 0.17 * np.cos(a), -0.55 + 0.17 * np.sin(a), 0.20), 0.024) for a in np.radians([90, 210, 330])])
    skin = lambda u, v: np.stack([(2 * u - 1) * 0.60 * (1 - 0.25 * np.sin(np.pi * v)), 0.50 - 1.02 * np.clip(v / 0.62, 0, 1) - 0.10 * np.clip((v - 0.62) / 0.38, 0, 1), 1.085 - 0.55 * np.clip((v - 0.62) / 0.38, 0, 1) ** 1.2], 1)
    shields = lambda: U(round_(0.36, (-0.78, -1.10, 0.30), rx(58) @ rz(20), True), round_(0.40, (0.02, -1.19, 0.30), rx(56) @ rz(140), True), round_(0.34, (0.74, -1.10, 0.30), rx(60) @ rz(260), True))
    return Model({'dais': wood_(M, 12, 5, gold=gold), 'points': B.piece(gilt_point(B), 'env_clay'), 'bones': bones(seat, 5200, 0.0095, gilt=lambda pt: ((pt.z > 2.36) & (pt.y < 0.62) & (np.abs(pt.x) < 0.16)) | (np.abs(pt.z - 0.72) < 0.03)),
                  'skin': EnvPiece(surf=sheet(skin, (6, 9), (110, 160), 0.018, 0.05, 4, lambda u, v: 0.010 * fbm(np.stack([u * 7, v * 5, 0 * u], 1), 3)), mat='env_hide', cage=0.03, paint=hide([], base='hide', seed=3, spots=0.42)),
                  'shields': cast(shields, None, 1300, 0.010, cage=0.06), 'stool': EnvPiece(sdf=stool, budget=130, lo_step=0.008, mat='env_wood', paint=plain('lacquer', 'lacquer_dk', 0.5))},
                 colliders=[box_col((0, 0.10, 0.06), (1.55, 1.25, 0.17)), box_col((0, 0.25, 0.33), (1.15, 0.92, 0.13)), box_col((0, 0.05, 0.75), (0.82, 0.60, 0.34)), box_col((0, 0.66, 1.75), (0.80, 0.16, 0.95))]
                 + [box_col((s * 0.75, 0.05, 1.25), (0.12, 0.55, 0.22)) for s in (-1, 1)])


def gilt_point(B, col='iron'):
    def rule(v, tags, faces=None):
        pt = Paint(v, tags, faces).fill(col, rough=0.4, metal=0.5)
        tone, t, s = B.coords(v)
        pt.blend((np.abs(s) < 0.14) * 0.6, 'iron_dk').blend((fbm(v * 20, 2) > 0.2) * 0.5, 'iron_dk')
        pt.where(tone == 1, 'bronze', metal=0.6)
        return wear(pt, edge=0.6, radius=0.010)
    return rule


# ------------------------------------------------------------------ arms, trophies, fire, shelter
def rack(kind=0):
    """a: spears and shields, ready; b: low, for clubs and axes, with a row of helmets nobody will come back for."""
    M, B, W = Members(16 + kind), Blades(), 1.05
    shafts = Members(17)
    if kind == 0:
        for s in (-1, 1):
            M.block((s * W, 0, 0.72), (0.055, 0.075, 0.92), r=0.015); M.block((s * W, 0, 0.05), (0.075, 0.40, 0.06), r=0.015)
        M.block((0, 0, 1.42), (W + 0.16, 0.055, 0.060), r=0.012); M.block((0, 0, 0.42), (W, 0.045, 0.050), r=0.012)
        for i, x in enumerate(np.linspace(-0.82, 0.82, 7)):
            a, b = V_(x + 0.05, -0.36, 0.0), V_(x - 0.02 * (i % 3), 0.02, 2.05 + 0.14 * (i % 3))
            shafts.pole(a, b, 0.020, 0.017)
            d = nrm(b - a)
            B.add(b - d * 0.04, b + d * (0.40 if i % 2 else 0.30), 0.13 if i % 2 else 0.09, (0, -1, 0), 0, 0.012, tone=i % 2)
        sh = lambda: U(round_(0.33, (-0.46, -0.44, 0.50), rx(72)), round_(0.29, (0.42, -0.42, 0.46), rx(70) @ rz(120)))
        more = {'shields': cast(sh, None, 560, 0.008)}
        cols = [box_col((0, -0.06, 0.95), (W + 0.12, 0.30, 1.0))]
    else:
        for s in (-1, 1):
            M.pole((s * W, -0.34, -0.1), (s * W, 0.04, 1.12), 0.045).pole((s * W, 0.34, -0.1), (s * W, -0.04, 1.12), 0.045)
        M.block((0, 0, 1.02), (W + 0.20, 0.050, 0.050), r=0.012); M.block((0, -0.20, 0.42), (W + 0.05, 0.10, 0.030), r=0.012)
        for i, x in enumerate((-0.78, -0.40, 0.02, 0.44, 0.80)):
            shafts.pole((x, -0.10, 1.20), (x + 0.03, -0.17, 0.36 + 0.06 * (i % 2)), 0.024, 0.021)
            for s in ((-1, 1) if i % 2 == 0 else (1,)):
                B.add((x, -0.115, 1.12), (x + s * 0.21, -0.115, 1.12 + 0.03 * s), 0.24, (0, -1, 0), 0, 0.016, tone=1 - i % 2)
        hel = [(-0.72, 0), (-0.22, 1), (0.30, 0), (0.78, 2)]
        def helmets():
            out = []
            for x, k in hel:
                g = SUB(turned([(0.150, 0.0), (0.140, 0.09), (0.095, 0.18), (0.040, 0.23), (0.020, 0.33), (0.0, 0.36)] if k != 1 else [(0.145, 0.0), (0.150, 0.10), (0.110, 0.19), (0.0, 0.225)]), ellipsoid((0, 0, -0.01), (0.125, 0.125, 0.16)))
                g = U(g, torus((0, 0, 0.012), 0.148, 0.013))
                out.append(near_box(moved(g, rx(-6) @ rz(k * 40) @ ry(12 if k == 2 else 0), (x, -0.21, 0.455)), (x, -0.21, 0.60), 0.26))
            return U(*out)
        more = {'helmets': cast(helmets, None, 620, 0.0065)}
        cols = [box_col((0, -0.05, 0.60), (W + 0.12, 0.28, 0.68))]
    return Model({'wood': wood_(M, 16 + kind, 6, 'black_lac', gold=lambda pt: np.abs(((pt.x * 2.4) % 1) - 0.5) < 0.05), 'shafts': built(shafts, seed=17), 'blades': B.piece(gilt_point(B), 'env_clay', 0.006), **more}, colliders=cols)


def trophy(kind=0):
    """What he keeps of those who came. a: a ship's steering oar on end, its captain's coat, lamp and shield; b: a cross of masks."""
    M, B, J, C = Members(20 + kind), Blades(), [], Members(20)
    if kind == 0:
        M.pole((0, 0, -0.35), (0, 0, 2.55), 0.062, 0.052); M.block((0, 0, 2.98), (0.23, 0.030, 0.55), r=0.025)
        M.pole((-0.62, -0.05, 1.86), (0.62, -0.05, 1.90), 0.032)
        J += [((0, 0, 1.88), (0, 0, 1), 0.066)]

        def coat(u, v):
            a = np.radians(-260 + 340 * u)
            w = 0.46 * (0.55 + 0.45 * (1 - v)) + 0.10 * np.clip(1 - np.abs(v - 0.88) / 0.12, 0, 1) * np.abs(np.cos(a))
            return np.stack([np.cos(a) * w, -0.05 + np.sin(a) * (0.17 + 0.05 * (1 - v) + 0.02 * np.sin(a * 6) * (1 - v)), 0.72 + 1.20 * v], 1)
        wv = lambda pt: (pt.blend((np.abs(pt.z - 0.84) < 0.05) * 0.8, 'gold_dk'), pt.blend((np.abs(pt.x) < 0.03) * (pt.y < 0) * 0.7, 'gold_dk'), pt.blend((np.hypot(pt.x - 0.10, pt.z - 1.42) < 0.05) * (pt.y < 0) * 1.0, 'char'), pt.blend((np.hypot((pt.x - 0.10) / 0.10, (pt.z - 1.28) / 0.24) < 1) * (pt.y < 0) * 0.55, 'lacquer_dk'))
        more = {'coat': EnvPiece(surf=sheet(coat, (12, 6), (190, 110), 0.018, 0.03, 5, lambda u, v: 0.016 * (1 - 2 * np.abs(fbm(np.stack([u * 13, v * 2.5, 0 * u], 1), 3, seed=6)))), mat='env_hide', cage=0.03, paint=plain('hide_in', 'hide_dk', 0.9, scale=3, after=wv)),
                'metal': cast(lambda: U(round_(0.31, (-0.50, -0.20, 1.18), rx(80) @ rz(30)), moved(turned([(0.03, 0.34), (0.09, 0.30), (0.10, 0.24), (0.07, 0.22), (0.075, 0.06), (0.11, 0.03), (0.11, 0.0)]), None, (0.60, -0.05, 1.30))), None, 420, 0.007)}
        C.curve([(0.60, -0.05, 1.88), (0.60, -0.05, 1.62)], 0.007, n=1); C.curve([(-0.50, -0.05, 1.86), (-0.50, -0.16, 1.48)], 0.007, n=1)
        for k in range(5):
            B.add((-0.10 + 0.05 * k, -0.04, 1.98), (-0.34 + 0.17 * k, -0.07, 2.48 - 0.06 * abs(k - 2)), 0.12, (0, -1, 0), 0.04, tone=k % 4)
        cols = [cyl_col((0, 0, 1.2), 0.22, 1.4)]
    else:
        M.pole((0, 0, -0.35), (0, 0, 2.75), 0.085, 0.062); M.pole((-0.95, -0.05, 2.02), (0.95, -0.05, 2.08), 0.042); M.pole((-0.62, -0.05, 1.32), (0.62, -0.05, 1.30), 0.038)
        J += [((0, 0, 2.05), (0, 0, 1), 0.080), ((0, 0, 1.31), (0, 0, 1), 0.086)]
        spots = [(-0.78, 1.72), (-0.27, 1.76), (0.27, 1.75), (0.78, 1.73), (-0.44, 0.98), (0.42, 0.97)]
        faces = lambda pt: [pt.blend((np.hypot(pt.x - x, pt.z - z) < 0.19) * 0.85, c) for (x, z), c in zip(spots, ('lacquer', 'bone', 'black_lac', 'gold_dk', 'violet', 'lacquer'))]

        def masks():
            out, holes = [], []
            for i, (x, z) in enumerate(spots):
                k = (1.0, 1.2, 0.9)[i % 3]
                g = U(ellipsoid((0, 0, 0), (0.120, 0.070, 0.165 * k)), ellipsoid((0, -0.066, -0.01), (0.020, 0.030, 0.050)), *[ellipsoid((s * 0.05, -0.050, 0.055), (0.045, 0.028, 0.016), R=ry(s * (18 if i % 2 else -14))) for s in (-1, 1)], ellipsoid((0, -0.045, -0.088), (0.060, 0.035, 0.030)), k=0.018)
                h = U(*[ellipsoid((s * 0.050, -0.07, 0.022), (0.026, 0.05, 0.014), R=ry(s * (16 if i % 2 else -16))) for s in (-1, 1)], ellipsoid((0, -0.08, -0.088), (0.040, 0.045, 0.006 + 0.010 * (i % 3))))
                g = SUB(INT(g, above((0, 0.012, 0), (0, -1, 0))), U(ellipsoid((0, 0.03, 0), (0.100, 0.070, 0.140)), h))
                p, R = V_(x, -0.115, z), ry((-1) ** i * 5) @ rx(-5)
                out.append(near_box(moved(g, R, p), p, 0.24)); holes.append(near_box(moved(h, R, p), p, 0.2))
            tag('hole', offset(U(*holes), 0.004))
            return U(*out)
        more = {'masks': EnvPiece(sdf=masks, budget=1300, lo_step=0.0060, mat='env_clay', cage=0.014, density=1.4, paint=plain('hide_in', 'wood_dk', 0.7, scale=9, tagged={'hole': ('char', 0.95)}, after=lambda pt: (faces(pt), pt.where(pt.tag('hole'), 'char', rough=0.95))))}
        for (x, z) in spots:
            top = 2.05 if z > 1.5 else 1.31
            C.curve([(x, -0.06, top), (x, -0.10, z + 0.14)], 0.007, n=1)
        for k in range(5):
            B.add((0, -0.03, 2.68), (0.30 * (k - 2), -0.05, 3.30 - 0.09 * abs(k - 2)), 0.14, (0, -1, 0), 0.05, tone=k)
        cols = [cyl_col((0, 0, 1.2), 0.12, 1.5), box_col((0, -0.06, 1.70), (0.95, 0.10, 0.45))]
    return Model({'wood': wood_(M, 20 + kind, 7, 'wood' if kind == 0 else 'lacquer', gold=(lambda pt: (pt.z > 3.40) & (np.abs(pt.x) < 0.2)) if kind == 0 else (lambda pt: ((pt.z * 2) % 1) < 0.12)), 'rope': ropes(J, 60 * len(J)), 'cord': cord_piece(C), 'feathers': feathers(B), **more}, colliders=cols)


def brazier(kind=0):
    """Temple bronze, burning the wrong things. a: a wide bowl on three lion legs; b: a tall lotus cup on a turned stem."""
    if kind == 0:
        prof = [(0.10, 0.52), (0.34, 0.58), (0.52, 0.74), (0.57, 0.90), (0.63, 0.93), (0.63, 0.97), (0.54, 0.96), (0.48, 0.80), (0.30, 0.70)]
        legs = [[(np.cos(a) * 0.34, np.sin(a) * 0.34, 0.66, 0.085), (np.cos(a) * 0.54, np.sin(a) * 0.54, 0.46, 0.072), (np.cos(a) * 0.46, np.sin(a) * 0.46, 0.18, 0.045), (np.cos(a) * 0.58, np.sin(a) * 0.58, 0.03, 0.060)] for a in np.radians([90, 210, 330])]
        f = lambda: U(turned(prof), *[tube(q, 5) for q in legs], *[torus((np.cos(a) * 0.62, np.sin(a) * 0.62, 0.80), 0.085, 0.016, R=rz(np.degrees(a)) @ ry(90)) for a in np.radians([30, 150, 270])], *[sphere((np.cos(a) * 0.555, np.sin(a) * 0.555, 0.86), 0.026) for a in np.linspace(0, 2 * np.pi, 19)[:-1]], k=0.014)
        low = lambda: merge(lathe(prof, 14), Members(0).curve([q[:3] for q in legs[0]], 0.075, 0.055, n=3).low(6), Members(0).curve([q[:3] for q in legs[1]], 0.075, 0.055, n=3).low(6), Members(0).curve([q[:3] for q in legs[2]], 0.075, 0.055, n=3).low(6))
        R, zc, cols = 0.50, 0.88, [cyl_col((0, 0, 0.47), 0.58, 0.50)]
    else:
        prof = [(0.34, -0.02), (0.34, 0.06), (0.20, 0.14), (0.10, 0.22), (0.075, 0.42), (0.12, 0.48), (0.075, 0.55), (0.065, 0.95), (0.13, 1.03), (0.08, 1.10), (0.20, 1.20), (0.38, 1.38), (0.43, 1.52), (0.38, 1.50), (0.30, 1.36), (0.10, 1.30)]
        f = lambda: displace(turned(prof), lambda p: -0.022 * np.abs(np.sin(np.arctan2(p[:, 1], p[:, 0]) * 6)) * (p[:, 2] > 1.16) * (p[:, 2] < 1.47))
        low = lambda: lathe(prof, 12)
        R, zc, cols = 0.36, 1.42, [cyl_col((0, 0, 0.05), 0.32, 0.10), cyl_col((0, 0, 0.8), 0.22, 0.75)]

    def fuel():
        rng, out = RNG(24 + kind), [displace(ellipsoid((0, 0, zc - 0.05), (R * 0.95, R * 0.95, 0.12)), lambda p: 0.02 * fbm(p * 14, 2))]
        for i in range(7):
            a = rng.uniform(0, 6.28)
            c, d = V_(np.cos(a) * R * 0.35, np.sin(a) * R * 0.35, zc + 0.06), nrm(V_(rng.normal(), rng.normal(), 0.5)) * R * 0.55
            out.append(long_bone(c - d * 0.6, c + d, 0.022) if i % 2 else capsule(c - d, c + d, 0.034))
        return U(*out)
    glow = lambda pt: (pt.blend((fbm(pt.v * 12, 3, seed=3) > -0.05) * np.clip((zc + 0.10 - pt.z) / 0.10, 0, 1) * 1.0, 'ember'))
    return Model({'bowl': EnvPiece(sdf=f, low=low, crisp=False, lo_step=0.009, mat='env_clay', cage=0.035, paint=metal('bronze', 'bronze_dk', lambda pt: np.clip((zc + 0.02 - pt.z) / 0.1, 0, 1) * (np.hypot(pt.x, pt.y) < R * 0.98) * (pt.z > zc - 0.3), shine=0.6)),
                  'fuel': EnvPiece(sdf=fuel, budget=330, lo_step=0.009, mat='env_clay', cage=0.02, paint=plain('char', 'ash', 1.0, scale=11, after=glow))}, colliders=cols, sockets={'brazier': ((0, 0, zc + 0.22), (0, 0, 1))})


def pavilion(kind=0):
    """a: a war tent: a red cloth roof on lacquered posts, high in the middle, the wall hung on one side only; b: an archer's stand, a low lacquered deck under a small gilded roof."""
    M, J, B = Members(26 + kind), [], Blades(FLAME)
    if kind == 0:
        X, Y, G = 1.9, 1.5, Members(28)
        for x in (-X, X):
            for y in (-Y, Y):
                M.pole((x, y, -0.3), (x, y, 2.15), 0.070, 0.062); J.append(((x, y, 2.02), (0, 0, 1), 0.066))
                M.pole((x * 1.35, y * 1.30, 0.10), (x * 1.32, y * 1.26, -0.05), 0.02)
                G.pole((x, y, 2.08), (x * 1.34, y * 1.29, 0.07), 0.011)
        for x in (-0.75, 0.75):
            M.pole((x, 0, -0.3), (x, 0, 3.55), 0.080, 0.062)
            crest(B, (x, 0, 3.55), 0.85, 5)
        M.pole((-1.0, 0, 3.42), (1.0, 0, 3.42), 0.045)

        def top(u, v):                                                      # u round, v from eave to ridge
            a = 2 * np.pi * u
            sq = lambda c: np.sign(c) * np.abs(c) ** 0.42
            ex, ey = sq(np.cos(a)) * (X + 0.32), sq(np.sin(a)) * (Y + 0.32)
            rx_, ry_ = np.clip(np.cos(a) * 1.4, -1, 1) * 0.80, 0.03 * np.sin(a)
            k = 1 - (1 - v) ** 1.0
            sag = 0.34 * np.sin(np.pi * k) + 0.10 * (1 - k) * np.abs(np.sin(2 * a)) ** 0 * (1 - np.abs(np.cos(a) * np.sin(a)) * 2)
            return np.stack([ex + (rx_ - ex) * k, ey + (ry_ - ey) * k, 2.16 + 1.30 * k - sag - 0.10 * np.clip(1 - v / 0.2, 0, 1)], 1)

        def roof(pt):
            a = np.arctan2(pt.y / Y, pt.x / X)
            pt.blend((((a / (2 * np.pi) * 16) % 1) < 0.5) * 0.75, 'silk_dk'); gild(pt, (np.maximum(np.abs(pt.x) / (X + 0.32), np.abs(pt.y) / (Y + 0.32)) > 0.955)); pt.blend(np.clip((pt.z - 3.0) / 0.5, 0, 1) * 0.5, 'char')
            pt.blend(pt.tag('inside') * 0.5, 'silk_dk')
        side = lambda u, v: np.stack([(2 * u - 1) * X * 0.98, np.full(len(u), Y) + 0.06 * np.sin(u * 19) * (1 - v * 0.7), 0.06 + v * 1.98], 1)
        side_paint = lambda pt: (gild(pt, np.abs(pt.z - 1.86) < 0.03), pt.blend(rings(pt.x, pt.z, (0, 1.08), 0.52, 4, 0.35) * 0.9, 'gold_dk'), pt.blend(np.clip(0.6 - pt.z, 0, 1) * 0.9, 'soil'))
        cl = lambda art, s: plain('silk', 'silk_dk', 0.85, scale=2, seed=s, after=art)
        more = {'guys': cord_piece(G), 'top': EnvPiece(surf=sheet(top, (32, 5), (300, 90), 0.020, 0.0, 3, lambda u, v: 0.010 * fbm(np.stack([np.cos(u * 6.28) * 4, np.sin(u * 6.28) * 4, v * 3], 1), 3), wrap=True), mat='env_hide', cage=0.04, paint=cl(roof, 1)),
                'side': EnvPiece(surf=sheet(side, (12, 3), (200, 90), 0.016, 0.02, 4, lambda u, v: 0.012 * np.sin(u * 60) * (1 - v)), mat='env_hide', cage=0.035, paint=cl(side_paint, 2))}
        cols = [cyl_col((x, y, 1.0), 0.09, 1.2) for x in (-X, X) for y in (-Y, Y)] + [cyl_col((x, 0, 1.6), 0.10, 1.9) for x in (-0.75, 0.75)] + [box_col((0, Y, 1.0), (X, 0.08, 1.05), climb=False)]
        g = lambda pt: (((pt.z * 1.6) % 1) < 0.10) & (pt.z > 0.4)
    else:
        X, Y, H = 1.35, 1.10, 1.05
        for x in (-X, X):
            for y in (-Y, Y):
                M.pole((x, y, -0.3), (x, y, H + (2.05 if y > 0 else 0.62)), 0.080, 0.068)
        M.block((0, 0, H - 0.13), (X + 0.16, Y + 0.14, 0.07), r=0.015)
        plank_deck(M, X + 0.12, Y + 0.12, H - 0.03, 9, 0.026, rng=RNG(27))
        for x in (-X, X):
            M.pole((x, -Y, H + 0.55), (x, Y, H + 0.62), 0.036)
        for i in range(5):                                                  # a breastwork of stakes, notched for a pipe
            for s in (-1, 1):
                x = s * (0.38 + 0.205 * i)
                M.pole((x, -Y - 0.10, 0.35), (x, -Y - 0.13, H + 0.62 + 0.10 * (i % 2)), 0.066, 0.060, point=True)
        ladder(M, (0, Y + 0.95, -0.05), (0, Y + 0.18, H + 0.12), 0.5, 4)
        M.pole((-X - 0.25, Y, H + 1.98), (X + 0.25, Y, H + 1.98), 0.045); M.pole((-X - 0.2, Y - 1.05, H + 2.18), (X + 0.2, Y - 1.05, H + 2.18), 0.036)
        for x in (-X, X):
            M.pole((x, Y + 0.10, H + 1.90), (x, Y - 1.15, H + 2.22), 0.036)
        crest(B, (0, Y - 1.05, H + 2.22), 0.9, 5)
        for s in (-1, 1):
            B.add((s * (X + 0.2), Y - 1.05, H + 2.18), (s * (X + 0.62), Y - 1.05, H + 2.42), 0.17, (0, -1, 0), 0.08, 0.014)
        awn = lambda u, v: np.stack([(2 * u - 1) * (X + 0.20), Y + 0.22 - v * 1.42, H + 2.01 + 0.24 * v - 0.13 * np.sin(np.pi * v) - 0.06 * np.abs(np.sin(u * np.pi * 3)) * (v < 0.9)], 1)
        ap = lambda pt: (gild(pt, np.abs(np.abs(pt.x) - X) < 0.04), pt.blend((((pt.x / 0.42) % 1) < 0.5) * 0.7, 'silk_dk'))
        more = {'awning': EnvPiece(surf=sheet(awn, (9, 5), (150, 80), 0.016, 0.02, 4, lambda u, v: 0.008 * fbm(np.stack([u * 7, v * 4, 0 * u], 1), 3)), mat='env_hide', cage=0.035, paint=plain('silk', 'silk_dk', 0.85, scale=2, after=ap))}
        cols = [box_col((0, 0, H / 2 - 0.02), (X + 0.14, Y + 0.12, H / 2 + 0.02)), box_col((-0.80, -Y - 0.11, H + 0.28), (0.52, 0.07, 0.36)), box_col((0.80, -Y - 0.11, H + 0.28), (0.52, 0.07, 0.36))] + [cyl_col((x, Y, H + 1.0), 0.09, 1.0) for x in (-X, X)] + [box_col((x, 0, H + 0.40), (0.05, Y, 0.22)) for x in (-X, X)]
        g = lambda pt: ((pt.z > H + 0.56) & (pt.y < -Y)) | ((np.abs(pt.z - H + 0.13) < 0.035) & (((pt.x + pt.y) * 4 % 1) < 0.6))
    out = {'wood': wood_(M, 26 + kind, 7, gold=g), 'crest': gilt_blades(B), **more}
    if J:
        out['rope'] = ropes(J, 160)
    return Model(out, colliders=cols)


def feast():
    """A long low table set for many, on a lacquered door taken from the temple. The bowls are clean. There are no stools."""
    M, rng = Members(30), RNG(30)
    M.block((0, 0, 0.44), (1.65, 0.48, 0.045), r=0.015)
    for x in (-1.25, 1.25):
        M.block((x, 0, 0.20), (0.10, 0.36, 0.20), r=0.02)
    for x in (-1.1, -0.37, 0.37, 1.1):
        M.block((x, 0, 0.495), (0.29, 0.36, 0.012), r=0.008)
    prof = [(0.05, 0), (0.09, 0.02), (0.125, 0.075), (0.110, 0.075), (0.075, 0.035)]
    at = [(x + rng.normal(0, 0.03), s * 0.30) for x in np.linspace(-1.35, 1.35, 6) for s in (-1, 1)]
    bowls = lambda: U(*[turned(prof, c=(x, y, 0.505)) for x, y in at], turned([(0.10, 0), (0.17, 0.10), (0.18, 0.24), (0.09, 0.34), (0.11, 0.42), (0.09, 0.42)], c=(0.12, 0.02, 0.505)))
    low = lambda: merge(*[lathe(prof, 8, c=(x, y, 0.505)) for x, y in at], lathe([(0.10, 0), (0.17, 0.10), (0.18, 0.24), (0.09, 0.34), (0.11, 0.42), (0.09, 0.42)], 10, c=(0.12, 0.02, 0.505)))
    dish = lambda: U(human_skull((-0.55, 0, 0.60), 1.1, R=rz(-20)), *[near_box(long_bone((0.62 + 0.07 * i, -0.15, 0.53), (0.66 + 0.07 * i, 0.16, 0.53), 0.013), (0.65 + 0.07 * i, 0, 0.53), 0.22) for i in range(6)])
    gold = lambda pt: ((pt.z > 0.44) & (pt.z < 0.515) & (((np.abs(pt.y) > 0.40) & (np.abs(pt.y) < 0.44)) | rings(np.abs(np.abs(pt.x) - 0.735) - 0.365, pt.y, (0, 0), 0.24, 3, 0.4)))
    return Model({'table': wood_(M, 30, gold=gold), 'bowls': cast(bowls, low, step=0.0065, cage=0.014), 'dish': bones(dish, 620, 0.006, gilt=lambda pt: pt.z > 0.655)}, colliders=[box_col((0, 0, 0.26), (1.62, 0.46, 0.27))])


_A, _AC = banner(0); _B, _BC = banner(1)
KIT = Kit('camp_king', palette=PALETTE, texture_res=4096, style={
    'tone': dict(steps=3, strength=0.12, warm=0.05, light=(0, 0, 1), top=0.05), 'glint': True,
    'pixel': dict(res=2048, colors=80, contrast=1.10, saturation=1.08), 'outline': dict(width=0.012, color=(0.05, 0.02, 0.03))}, models={
    'palisade_a': palisade(0), 'palisade_b': palisade(1), 'gate_post_a': gate_post(0), 'gate_post_b': gate_post(1), 'banner_a': _A, 'banner_a_cloth': _AC, 'banner_b': _B, 'banner_b_cloth': _BC, 'throne': throne(),
    'rack_a': rack(0), 'rack_b': rack(1), 'trophy_a': trophy(0), 'trophy_b': trophy(1), 'brazier_a': brazier(0), 'brazier_b': brazier(1), 'war_tent': pavilion(0), 'archer_stand': pavilion(1), 'feast': feast()})
