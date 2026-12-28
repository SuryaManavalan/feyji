"""The tide people of the drowned island: everything is what the sea leaves. Three places, three ways to live on it:
  the bone hall      (behind the wall)   ribs and skull of a whale, driftwood walls: where the shield bearers eat
  the raft village   (on the platforms)  huts and look-outs lashed on log rafts, canoes, traps
  the shell grounds  (round the stone houses)  shell heaps, nets hung like curtains, the drying racks: where the sea's dead are sorted
Driftwood, bone, shell, cord and nipa thatch; nothing carved (docs/lore/peoples/cannibal-islanders.md)."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit.env import *
from charkit.anatomy import near_box
from charkit.bones import *
PALETTE = dict(ENV_PALETTE, wood=(0.55, 0.51, 0.45), wood_lt=(0.75, 0.72, 0.65), wood_dk=(0.32, 0.29, 0.26), grey_wood=(0.66, 0.65, 0.61), heart=(0.66, 0.58, 0.47),
               rope=(0.52, 0.56, 0.48), net=(0.30, 0.46, 0.43), net_dk=(0.14, 0.24, 0.24), bone=(0.82, 0.80, 0.72), bone_dk=(0.48, 0.49, 0.44), shell=(0.88, 0.82, 0.76), shell_dk=(0.55, 0.48, 0.46),
               coral=(0.86, 0.44, 0.38), coral_lt=(0.94, 0.64, 0.56), pearl=(0.92, 0.91, 0.88), weed=(0.25, 0.30, 0.23), weed_lt=(0.38, 0.43, 0.31), cane=(0.60, 0.56, 0.44), cane_lt=(0.76, 0.73, 0.60), cane_dk=(0.33, 0.31, 0.25),
               fish=(0.62, 0.64, 0.62), fish_dk=(0.30, 0.32, 0.34), moss=(0.24, 0.36, 0.27), moss_lt=(0.38, 0.48, 0.34), hide=(0.46, 0.42, 0.36), hide_lt=(0.64, 0.60, 0.52), hide_dk=(0.26, 0.24, 0.22))
use_palette(PALETTE)
RNG = np.random.default_rng
rz, rx, ry = (lambda a: rot((0, 0, 1), a)), (lambda a: rot((1, 0, 0), a)), (lambda a: rot((0, 1, 0), a))
NIPA = (0.86, 0.95, 0.92)                             # palm thatch gone silver


def bones(sdf, budget, step=0.006, seed=0, after=None, low=None, scale=5, cage=0.015):
    return EnvPiece(sdf=sdf, low=low, crisp=False, budget=budget, lo_step=step, mat='env_clay', cage=cage, density=1.2, paint=plain('bone', 'bone_dk', 0.8, scale=scale, seed=seed, tagged={'socket': ('char', 0.9), 'tooth': ('bone', 0.5)}, after=after))


def tide(pt, z=0.55, col='weed', amount=0.85):
    """The wet foot of everything here: weed up to where the water comes."""
    n = fbm(pt.v * 5, 3, seed=7) * 0.35
    pt.blend(np.clip((z + n - pt.z) / 0.14, 0, 1) * amount, col)
    pt.blend((fbm(pt.v * 24, 2, seed=8) > 0.32) * (pt.z < z + 0.15) * 0.9, 'shell')


wet = lambda z=0.55: marks(lambda pt: tide(pt, z))


def shell_(c, r, R=None, kind=0):
    """a ribbed scallop, a cone, or a clam's half"""
    R = np.eye(3) if R is None else R
    if kind == 1:
        return moved(lambda p: (np.hypot(p[:, 0], p[:, 1]) - 0.42 * (r - p[:, 2]) * (1 + 0.10 * np.sin(p[:, 2] / r * 16)) + np.maximum(-p[:, 2] - 0.8 * r, 0)) * 0.6, R, c)
    f = lambda p: displace(ellipsoid((0, 0, 0), (r, r * 0.92, r * 0.42)), lambda q: 0.07 * r * np.cos(np.arctan2(q[:, 1] + r * 0.9, q[:, 0]) * 22))(p)
    return moved(SUB(f, ellipsoid((0, 0, -r * 0.30), (r * 0.90, r * 0.82, r * 0.44))), R, c)


# ------------------------------------------------------------------ the whale
def rib_pts(s, h, w, y=0.0, lean=0.0, tip=1.0):
    return [(s * w * 0.72, y, -0.45), (s * w * 1.00, y + lean * 0.3, h * 0.30), (s * w * 0.90, y + lean * 0.65, h * 0.68), (s * w * 0.42, y + lean * 0.9, h * 0.94), (s * w * 0.42 * (1 - tip) + s * 0.02, y + lean, h * (0.94 + 0.08 * tip))]


def rib_arch(kind=0):
    """Two ribs of a whale set in the ground, lashed where they meet. a: whole, hung with floats of shell; b: one has snapped."""
    M, J, C, drops, rng = Members(1 + kind), [], Members(1), [], RNG(1 + kind)
    h, w = ((3.7, 1.85), (3.2, 1.70))[kind]
    M.curve(rib_pts(-1, h, w), 0.155, 0.070, n=4)
    if kind == 0:
        M.curve(rib_pts(1, h * 0.985, w, 0.03), 0.150, 0.070, n=4)
        J += [((0, 0.02, h * 1.0), (1, 0, 0), 0.095)]
        for i, x in enumerate((-0.62, -0.30, 0.08, 0.40, 0.70)):
            top = V_(x, 0.02, h * (0.97 - 0.16 * x * x))
            L = rng.uniform(0.5, 1.1)
            C.curve([top, top - UP3 * L], 0.008, n=1)
            drops.append(near_box(shell_(top - UP3 * (L + 0.05), rng.uniform(0.09, 0.13), rx(80) @ rz(i * 40), 0), top - UP3 * (L + 0.05), 0.18))
    else:
        P = rib_pts(1, h, w, 0.03)
        M.curve(P[:3], 0.150, 0.118, n=4)
        J += [((-0.95 * w, 0, 1.0), (0, 0, 1), 0.155), ((0.98 * w, 0.02, 1.3), (0, 0, 1), 0.145)]
        M.curve([(1.25, -0.55, 0.06), (0.55, -0.80, 0.10), (-0.10, -0.72, 0.10)], 0.105, 0.065, n=3)         # what fell
        drops = [near_box(shell_((-1.62, -0.10, 1.05), 0.11, rx(90)), (-1.62, -0.10, 1.05), 0.2)]
    grain = lambda pt: (pt.blend((fbm(pt.v * V_(22, 22, 2.2), 2, seed=3) > 0.18) * 0.45, 'bone_dk'), tide(pt, 0.5))
    parts = {'ribs': EnvPiece(sdf=lambda: M.sdf(0.010, 7), low=lambda: M.low(7), crisp=False, lo_step=0.014, mat='env_clay', cage=0.04, paint=plain('bone', 'bone_dk', 0.8, scale=4, seed=kind, after=grain)),
             'rope': ropes(J, 110 * len(J), 0.018, 5), 'shells': EnvPiece(sdf=lambda: U(*drops), budget=70 * len(drops), lo_step=0.006, mat='env_clay', cage=0.014, paint=plain('shell', 'coral_lt', 0.6, scale=7))}
    if C.m:
        parts['cord'] = cord_piece(C)
    side = lambda s: [cyl_col((s * w * 0.94, 0, h * 0.28), 0.17, h * 0.33), box_col((s * w * 0.72, 0.02, h * 0.80), (0.42, 0.12, 0.12), 0, 0) ]
    return Model(parts, colliders=(side(-1) + side(1)) if kind == 0 else side(-1) + [cyl_col((w * 0.94, 0, h * 0.28), 0.17, h * 0.36)])


def whale_skull(L=3.6):
    """The skull, jaws to the sea: a long low beak, the great hollow of the eye, big enough to sit in. Somebody has: there is a mat in it."""
    def f():
        beak = warp(ellipsoid((0, -1.0, 0.48), (0.52, 1.75, 0.26)), lambda p: p - np.stack([0 * p[:, 0], 0 * p[:, 0], 0.16 * np.clip(-p[:, 1] - 0.2, 0, 3) ** 1.5 * -0.25], 1))
        brain = ellipsoid((0, 0.95, 0.72), (0.86, 0.66, 0.62))
        wings = U(*[ellipsoid((s * 0.92, 0.62, 0.52), (0.46, 0.40, 0.24), R=rz(s * 18)) for s in (-1, 1)])
        g = U(beak, brain, wings, k=0.24)
        g = SUB(g, U(*[ellipsoid((s * 0.80, 0.20, 0.50), (0.34, 0.26, 0.22)) for s in (-1, 1)], ellipsoid((0, 0.10, 0.98), (0.17, 0.44, 0.24)), ellipsoid((0, 1.50, 0.62), (0.40, 0.34, 0.34)), k=0.06), k=0.07)
        tag('socket', offset(U(*[ellipsoid((s * 0.86, 0.20, 0.50), (0.27, 0.20, 0.16)) for s in (-1, 1)], ellipsoid((0, 1.62, 0.62), (0.32, 0.26, 0.26))), 0.01))
        g = displace(g, lambda p: 0.022 * fbm(p * V_(7, 1.6, 7), 3, seed=2) + 0.012 * np.abs(fbm(p * V_(16, 3, 16), 2, seed=3)))
        jaws = U(*[tube([(s * 0.90, 0.85, 0.20, 0.13), (s * 1.02, -0.5, 0.10, 0.12), (s * 0.80, -1.9, 0.10, 0.10), (s * 0.34, -2.75, 0.12, 0.06)], 5) for s in (-1, 1)])
        teeth = U(*[near_box(cone((s * (1.02 - 0.12 * max(-y - 0.5, 0)), y, 0.16), (s * (0.98 - 0.12 * max(-y - 0.5, 0)), y, 0.34), 0.036, 0.008), (s * 0.95, y, 0.25), 0.16) for s in (-1, 1) for y in np.linspace(-0.6, -2.2, 9)])
        return U(g, jaws, tag('tooth', teeth))
    return Model({'skull': bones(f, 2400, 0.020, after=lambda pt: (pt.blend((fbm(pt.v * V_(12, 2, 12), 2, seed=5) > 0.12) * 0.40, 'bone_dk'), tide(pt, 0.30), pt.blend((np.abs(pt.x) < 0.5) * (np.abs(((pt.y * 3) % 1) - 0.5) < 0.16) * (pt.z > 0.62) * (pt.y < -0.3) * (pt.y > -1.9) * 0.75, 'coral')), scale=2, cage=0.045)},
                 colliders=[box_col((0, -1.1, 0.42), (0.55, 1.5, 0.36)), box_col((0, 0.85, 0.62), (0.95, 0.62, 0.66))])


def drift_wall(kind=0, L=2.7):
    """Driftwood set on end between two bigger trunks, bound with net rope, vertebrae threaded on the points. b: with a whale's shoulder blade for a shield."""
    M, rng, J, n = Members(3 + kind), RNG(3 + kind), [], 11
    for i in range(n):
        x = -L / 2 + (i + 0.5) * L / n
        h, r = rng.uniform(1.75, 2.5), rng.uniform(0.085, 0.135)
        M.curve([(x, rng.normal(0, 0.03), -0.3), (x + rng.normal(0, 0.05), rng.normal(0, 0.05), h * 0.5), (x + rng.normal(0, 0.09), rng.normal(0, 0.06), h)], r, r * rng.uniform(0.35, 0.7), n=3)
        if i % 3 == 1:
            J += [((x, 0.0, z), (0, 0, 1), 0.125) for z in (0.62, 1.42)]
    for z in (0.62, 1.42):
        M.curve([(-L / 2 - 0.08, 0.14, z), (0, 0.17, z + rng.normal(0, 0.06)), (L / 2 + 0.08, 0.14, z + 0.04)], 0.052, 0.040, n=2)
    M.curve([(-L / 2, -0.16, 0.15), (0.1, -0.20, 1.0), (L / 2, -0.17, 1.65)], 0.075, 0.045, n=3)            # a twisted trunk leans across

    def bone_():
        out = []
        for i, (x, z) in enumerate(((-0.86, 1.95), (0.15, 2.12), (0.92, 1.80))):
            c = V_(x, -0.10, z)
            out.append(near_box(U(ellipsoid(c, (0.13, 0.10, 0.12)), capsule(c - V_(0.30, 0, 0.03), c + V_(0.30, 0, 0.03), 0.030), capsule(c, c + V_(0, -0.02, 0.27), 0.032), k=0.05), c, 0.40))
        if kind:
            blade = INT(ellipsoid((0.05, -0.26, 1.02), (0.66, 0.07, 0.62)), lambda p: (np.abs(p[:, 0] - 0.05) - 0.18 - 0.62 * np.clip((p[:, 2] - 0.42) / 1.0, 0, 1)) * 0.8, k=0.05)
            out.append(U(blade, capsule((0.05, -0.31, 0.50), (0.12, -0.33, 1.45), 0.035), k=0.05))
        return U(*out)
    mark = (lambda pt: (pt.blend(rings(pt.x, pt.z, (0.05, 1.08), 0.42, 3, 0.4) * (pt.y < -0.2) * 0.85, 'coral'))) if kind else None
    return Model({'wood': EnvPiece(sdf=lambda: M.sdf(0.014, 7, seed=kind), low=lambda: M.low(6), lo_step=0.015, mat='env_wood', cage=0.04, paint=timber(M, 'grey_wood', 0.15, wet(0.45), 3 + kind)), 'rope': ropes(J, 420, 0.014), 'bone': bones(bone_, 760 if kind else 420, 0.010, after=mark, cage=0.055 if kind else 0.015)},
                 colliders=[box_col((0, 0.0, 0.95), (L / 2, 0.17, 1.2), climb=False)])


# ------------------------------------------------------------------ rafts
def raft(M, J, X, Y, H, seed, n=9):
    """A raft of logs on six crooked stilts, its cross beams and lashings"""
    rng = RNG(seed)
    for x in (-X * 0.82, 0, X * 0.82):
        for s in (-1, 1):
            M.curve([(x + rng.normal(0, 0.08), s * (Y + 0.16), -0.5), (x + rng.normal(0, 0.05), s * (Y + 0.02), H * 0.5), (x, s * (Y - 0.08), H + 0.05)], 0.088, 0.070, n=2)
            J.append(((x, s * (Y - 0.08), H - 0.18), (0, 0, 1), 0.085))
        M.pole((x, -Y - 0.24, H - 0.16), (x, Y + 0.24, H - 0.15), 0.060)
    w = 2 * Y / n
    for i in range(n):
        y = -Y + (i + 0.5) * w
        M.pole((-X - rng.uniform(0.0, 0.30), y, H - 0.03), (X + rng.uniform(0.0, 0.30), y, H - 0.02), w * 0.53, w * 0.46)


def deck(H=1.02):
    """Look-out on stilts, a raft lashed high: a mast with a net for shade at the back, floats and a coil of rope. The front is free to stand and shoot from."""
    M, J, C, X, Y = Members(6), [], Members(6), 1.35, 1.05
    raft(M, J, X, Y, H, 6)
    M.curve([(-1.05, 0.96, -0.3), (-1.10, 0.98, 1.6), (-0.92, 0.94, 3.3)], 0.062, 0.034, n=3); M.curve([(1.08, 0.96, -0.3), (1.12, 0.98, 1.5), (1.20, 0.92, 2.75)], 0.055, 0.032, n=3)
    M.pole((-1.25, 0.94, 2.66), (1.42, 0.92, 2.60), 0.030)
    J += [((-0.97, 0.95, 2.66), (0, 0, 1), 0.050), ((1.18, 0.93, 2.60), (0, 0, 1), 0.044)]
    netting(C, lambda u, v: V_(-0.98 + 2.18 * u, 0.94 + 0.30 * np.sin(np.pi * v) * 0.6 + 0.10 * np.sin(u * 9), 2.62 - v * 1.45 - 0.20 * np.sin(u * np.pi) * (0.4 + v)), 11, 7, 0.008)
    ladder(M, (0.45, -1.75, -0.1), (0.45, -1.10, H + 0.30), 0.42, 4)
    fl = [(-0.70, 0.80, 0.13), (-0.42, 0.86, 0.11), (-0.58, 0.62, 0.10)]
    floats = lambda: U(*[ellipsoid((x, y, H + 0.05 + r * 0.8), (r, r, r * 0.86)) for x, y, r in fl])
    return Model({'wood': built(M, base='grey_wood', seed=6, char=wet(0.45)), 'rope': ropes(J, 300), 'net': cord_piece(C, 'net', 'net_dk', 0.007),
                  'floats': EnvPiece(sdf=floats, budget=170, lo_step=0.008, mat='env_clay', cage=0.02, paint=plain('coral', 'shell_dk', 0.8, scale=7))},
                 colliders=[box_col((0, 0, H - 0.06), (X + 0.12, Y + 0.10, 0.12)), box_col((0, 1.02, H + 0.75), (1.15, 0.06, 0.85))] + [cyl_col((x, s * (Y + 0.05), H / 2 - 0.1), 0.10, H / 2) for x in (-1.1, 1.1) for s in (-1, 1)])


def raft_hut(kind=0):
    """a: a hut on a raft, its nipa roof bent over hoops like an upturned hull; b: a smaller one, half a boat for a roof, open to one side."""
    M, J, H = Members(8 + kind), [], 0.95
    X, Y = ((1.75, 1.25), (1.30, 1.05))[kind]
    raft(M, J, X, Y, H, 8 + kind, 10 if kind == 0 else 8)
    P = {}
    if kind == 0:
        hoop = lambda s, x: V_(x, np.cos(np.pi * s) * (Y * 0.98) * (1 - 0.06 * (x / X) ** 2), H + (1.72 + 0.30 * (x / X) ** 2) * np.clip(np.sin(np.pi * s), 0, 1) ** 0.62)
        for x in np.linspace(-X * 0.92, X * 0.92, 5):
            M.curve([hoop(s, x) for s in np.linspace(0, 1, 9)], 0.034, n=1)
        M.curve([(x, 0, H + 1.77 + 0.32 * (x / X) ** 2) for x in np.linspace(-X * 1.22, X * 1.22, 7)], 0.045, n=2)
        back = lambda u, v: np.stack([np.full(len(u), X * 0.90), (2 * u - 1) * Y * 0.92 * np.sqrt(np.clip(1 - (np.clip(v, 0, 1) * 0.97) ** 2.6, 0.01, 1)), H + 0.03 + v * 1.78], 1)
        P['back'] = matting(back, lambda pt, a, b: [pt.blend((np.abs(b - z) < 0.05) * 0.8, c) for z, c in ((H + 0.5, 'coral'), (H + 1.0, 'pearl'), (H + 1.35, 'coral'))], (5, 5), seed=3, plane=lambda pt: (pt.y, pt.z))
        door = lambda u, v: np.stack([np.full(len(u), -X * 0.90) - 0.02, Y * (0.90 - 0.92 * u) * np.sqrt(np.clip(1 - (np.clip(v, 0, 1) * 0.97) ** 2.6, 0.01, 1)), H + 0.03 + v * 1.78], 1)
        P['front'] = matting(door, None, (3, 5), (70, 100), seed=4, plane=lambda pt: (pt.y, pt.z))
        ladder(M, (-X - 0.85, -0.45, -0.1), (-X - 0.22, -0.45, H + 0.1), 0.44, 4, side=(0, 1, 0))

        def roof():
            C = Cards(8)
            for k in (-1, 1):
                def fn(s, t, k=k):
                    x = (2 * s - 1) * X * 1.10
                    q = hoop(0.5 - 0.5 * (1 - np.clip(t, -0.1, 1)) * 0.93, x)
                    return V_(q[0], q[1] * k * (1.04 if t < 0.9 else 1), q[2] + 0.05)
                thatch(C, fn, 6, 5, colour=NIPA, tint=(0.70, 1.02), inward=(0, 0, H))
            return C
        cols = [box_col((0, 0, H - 0.06), (X + 0.15, Y + 0.12, 0.13)), box_col((0, 0, H + 0.85), (X * 0.94, Y * 0.90, 0.90)), cyl_col((-1.2, 0, 0.4), 0.5, 0.5), cyl_col((0, 0, 0.4), 0.8, 0.5), cyl_col((1.2, 0, 0.4), 0.5, 0.5)]
    else:
        for x, y, h in ((-1.05, 0.85, 1.35), (1.05, 0.85, 1.30), (-1.05, -0.75, 2.05), (1.05, -0.75, 2.0)):
            M.pole((x, y, H - 0.1), (x, y, H + h - 0.30), 0.048, 0.040)
        hull = lambda: moved(dugout(3.1, 0.62, 0.42), rx(180 - 24) @ np.eye(3), (0, 0.12, H + 2.02))
        P['boat'] = EnvPiece(sdf=hull, budget=700, lo_step=0.018, mat='env_wood', cage=0.04, paint=plain('wood', 'wood_dk', 0.9, scale=3, tagged={'inside': ('wood_dk', 0.9)}, mossy=0.35, after=lambda pt: (pt.blend((fbm(pt.v * V_(1.4, 20, 20), 2) > 0.12) * 0.4, 'wood_lt'), pt.blend(rings(pt.x, pt.z, (-1.05, H + 1.75), 0.20, 2) * (pt.y < 0) * 0.9, 'coral'))))
        side = lambda u, v: np.stack([(2 * u - 1) * 1.08, np.full(len(u), 0.90) + 0.03 * np.sin(u * 14), H + 0.03 + v * 1.06], 1)
        P['mat'] = matting(side, lambda pt, a, b: pt.blend(zigzag(a, b, H + 0.4, 0.32, 0.4) * 0.8, 'coral'), (6, 3), seed=5)
        ladder(M, (0.2, -1.72, -0.1), (0.2, -1.12, H + 0.1), 0.42, 4)
        roof = None
        cols = [box_col((0, 0, H - 0.06), (X + 0.15, Y + 0.10, 0.13)), box_col((0, 0.90, H + 0.55), (1.1, 0.06, 0.55)), box_col((0, 0.10, H + 1.78), (1.4, 0.55, 0.16)), cyl_col((-0.7, 0, 0.4), 0.7, 0.48), cyl_col((0.7, 0, 0.4), 0.7, 0.48)]
    return Model({'wood': built(M, base='grey_wood', seed=8 + kind, char=wet(0.40)), 'rope': ropes(J, 270), **P}, foliage=roof, colliders=cols)


# ------------------------------------------------------------------ what they work with
def fish_trap(kind=0):
    """a: a long bottle of split cane, its throat turned in, on two crutches; b: a dome trap stood on end, another leaning on it."""
    M, J = Members(12 + kind), []

    def bottle(at, prof, n=16, r=0.011):                                    # prof: (z, radius); at(z, x, y) -> world
        for i in range(n):
            a = 2 * np.pi * i / n
            M.curve([at(z, np.cos(a) * w, np.sin(a) * w) for z, w in prof], r, r * 0.8, n=1)
        for z, w in prof[::1]:
            M.curve([at(z, np.cos(a) * w * 1.03, np.sin(a) * w * 1.03) for a in np.linspace(0, 2 * np.pi, 11)], r * 1.15, n=1)
    if kind == 0:
        lie = lambda z, x, y: V_(z - 0.95, x, 0.62 + y + 0.05 * (z - 1))
        bottle(lie, [(0.0, 0.40), (0.45, 0.38), (0.95, 0.33), (1.45, 0.22), (1.90, 0.07)])
        bottle(lie, [(0.02, 0.38), (0.35, 0.17), (0.62, 0.10)], 9, 0.009)
        for x in (-0.62, 0.50):
            for s in (-1, 1):
                M.pole((x, s * 0.42, -0.15), (x, -s * 0.10, 0.36 + 0.03 * (x > 0)), 0.028, 0.022)
        cols = [box_col((0, 0, 0.55), (0.98, 0.34, 0.45))]
    else:
        up = lambda z, x, y: V_(x - 0.25, y, z)
        bottle(up, [(-0.04, 0.46), (0.30, 0.50), (0.70, 0.44), (1.05, 0.26), (1.25, 0.10)], 18)
        R, c = ry(38), V_(0.80, -0.10, 0.18)
        bottle(lambda z, x, y: c + R @ V_(x, y, z) - V_(0.75, 0, 0) * 0.35, [(-0.02, 0.30), (0.30, 0.32), (0.62, 0.24), (0.88, 0.08)], 13, 0.010)
        cols = [cyl_col((-0.25, 0, 0.55), 0.46, 0.62), cyl_col((0.72, -0.08, 0.35), 0.34, 0.40)]
    return Model({'cane': EnvPiece(sdf=lambda: M.sdf(0), low=lambda: M.low(3), lo_step=0.0075, mat='env_rope', cage=0.014, paint=plain('cane', 'cane_dk', 0.9, scale=8, after=lambda pt: tide(pt, 0.22)))}, colliders=cols)


def net_poles(kind=0):
    """Nets hung to dry, high as a house. a: between two bent poles, a skirt of stones along the foot; b: a cone of net round one mast."""
    M, C, J, w = Members(14 + kind), Members(14), [], []
    if kind == 0:
        W = 1.9
        for s in (-1, 1):
            M.curve([(s * W * 1.02, 0.05 * s, -0.35), (s * W * 1.05, 0, 1.6), (s * W * 0.94, 0, 3.55 - 0.3 * (s > 0))], 0.064, 0.034, n=3)
            J.append(((s * W * 0.965, 0, 3.10), (0, 0, 1), 0.050))
        C.curve([(-W * 0.97, 0, 3.12), (-0.6, 0, 2.92), (0.6, 0, 2.90), (W * 0.97, 0, 3.08)], 0.018, n=3)
        fn = lambda u, v: V_((2 * u - 1) * W * (0.95 - 0.13 * np.sin(np.pi * v)), 0.10 * np.sin(u * 11) * v, 3.10 - 0.72 * u * (1 - u) - v * (2.15 + 0.28 * np.sin(u * 8)))
        netting(C, fn, 15, 9, 0.0085, 8)
        w = [fn(u, 1.0) for u in np.linspace(0.04, 0.96, 9)]
        cols = [cyl_col((s * W * 1.03, 0, 1.5), 0.09, 1.7) for s in (-1, 1)]
    else:
        M.curve([(0, 0, -0.4), (0.08, 0, 1.8), (-0.03, 0, 4.1)], 0.080, 0.034, n=4)
        for a in np.radians([0, 60, 120]):
            d = V_(np.cos(a), np.sin(a), 0) * 0.42
            M.pole(-d + UP3 * 3.55, d + UP3 * 3.55, 0.022)
        J.append(((0, 0, 3.55), (0, 0, 1), 0.052))
        cone_ = lambda u, v: V_(np.cos(u * 2 * np.pi) * (0.40 + 0.95 * v ** 1.6), np.sin(u * 2 * np.pi) * (0.40 + 0.95 * v ** 1.6), 3.55 - 3.15 * v)
        netting(C, cone_, 16, 11, 0.0085, 9)
        w = [cone_(u, 1.0) for u in np.linspace(0, 0.92, 11)]
        cols = [cyl_col((0, 0, 1.6), 0.30, 1.9), cyl_col((0, 0, 0.5), 1.0, 0.6)]
    stones = lambda: U(*[ellipsoid(V_(*q) - UP3 * 0.07, (0.055, 0.045, 0.075)) for q in w])
    return Model({'wood': built(M, base='grey_wood', seed=14 + kind, char=wet(0.5)), 'net': cord_piece(C, 'net', 'net_dk', 0.0075), 'rope': ropes(J, 60 * len(J)),
                  'stones': EnvPiece(sdf=stones, budget=40 * len(w), lo_step=0.008, paint=plain('shell', 'coral', 0.7, scale=9), cage=0.018)}, colliders=cols)


def shell_heap(kind=0):
    """a: a mound taller than it should be, with a way worn up it; b: a low one, somebody's hand of bones laid out on it in order."""
    R, H, n = ((1.35, 0.80, 72), (0.95, 0.30, 42))[kind]

    def shells():                                                           # (middle, size, turn, kind) of each: the fine and the low mesh share them
        rng = RNG(18 + kind)
        for i in range(n):
            t = np.sqrt((i + 0.5) / n)
            a, r = i * 2.39996, R * t
            c = V_(np.cos(a) * r, np.sin(a) * r, H * np.exp(-(r / R * 1.35) ** 2 * 1.5) + 0.01)
            slope = np.degrees(np.arctan2(H * 1.6 * (r / R), R))
            Q = rz(np.degrees(a)) @ ry(slope + rng.normal(0, 20)) @ rx(rng.normal(0, 20)) @ rz(rng.uniform(0, 360))
            yield c, rng.uniform(0.125, 0.21), Q, 1 if i % 4 == 0 else 0

    def low():
        L = [lathe([(0.72 * s, -0.75 * s), (0.42 * s, 0.05 * s), (0.02, 1.0 * s)], 6, c, Q) if k else lathe([(0.96 * s, -0.02 * s), (0.74 * s, 0.28 * s), (0.03, 0.42 * s)], 7, c, Q) for c, s, Q, k in shells()]
        prof = [(r, H * np.exp(-((r / R) ** 2) * 2.7) - 0.06 - 0.10 * (r / R) ** 3) for r in R * np.array([1.12, 0.9, 0.65, 0.4, 0.2, 0.02])]
        return merge(lathe([(R * 1.12, -0.15)] + prof, 16), *L)

    def f():
        parts, pink = [], []
        for i, (c, s, Q, k) in enumerate(shells()):
            q = near_box(shell_(c, s, Q, k), c, s * 1.5)
            parts.append(q)
            if i % 3 == 0:
                pink.append(offset(q, 0.004))
        tag('pink', U(*pink))
        core = displace(lambda p: (p[:, 2] - H * np.exp(-((p[:, 0] ** 2 + p[:, 1] ** 2) / R ** 2) * 2.7) + 0.06 + 0.10 * np.clip(np.hypot(p[:, 0], p[:, 1]) / R, 0, 2) ** 3) * 0.7, lambda p: 0.03 * fbm(p * 7, 3, seed=2))
        core = INT(core, lambda p: np.maximum(np.hypot(p[:, 0], p[:, 1]) - R * 1.12, -p[:, 2] - 0.15))
        tag('silt', core)
        return U(*parts, core)

    def top():
        extra = []
        if kind:
            for i in range(5):
                a = np.radians(60 + 15 * i)
                b = V_(np.cos(a), np.sin(a), 0)
                o = V_(0, -0.34, H + 0.035)
                for j, (r0, r1) in enumerate(((0.10, 0.24), (0.26, 0.35), (0.37, 0.44), (0.455, 0.50))):
                    p0, p1 = o + b * r0 - UP3 * 0.18 * r0, o + b * r1 - UP3 * 0.22 * r1
                    extra.append(near_box(long_bone(p0, p1, 0.010), (p0 + p1) / 2, 0.14))
        else:
            c = V_(0.05, -0.05, H + 0.12)
            extra.append(near_box(human_skull(c, 1.1, R=rz(14) @ rx(-8)), c, 0.2))
        return U(*extra)
    return Model({'shells': EnvPiece(sdf=f, low=low, crisp=False, lo_step=0.0095, mat='env_clay', cage=0.03, density=1.2,
                                     paint=plain('shell', 'pearl', 0.65, scale=5, tagged={'pink': ('coral_lt', 0.6), 'silt': ('shell_dk', 0.95), 'socket': ('char', 0.9)}, after=lambda pt: pt.blend(np.clip(fbm(pt.v * 4, 3, seed=6) * 1.8, 0, 1) * 0.35, 'weed'))),
                  'top': bones(top, 420 if kind else 260, 0.006)},
                 colliders=[hull_col()])


def canoe_rack():
    """Three canoes on one trestle: one turned over, one right way up and full of oars, one with its bottom stove in."""
    M, J = Members(22), []
    for x in (-1.15, 1.15):
        for s in (-1, 1):
            M.pole((x, s * 0.78, -0.2), (x, s * 0.52, 2.02), 0.058, 0.046)
            J += [((x, s * 0.70, 0.48), (0, 0, 1), 0.064), ((x, s * 0.57, 1.36), (0, 0, 1), 0.060)]
        for z in (0.48, 1.36):
            M.pole((x, -0.92, z), (x, 0.92, z), 0.048)
    for s, d in ((0, 0.10), (1, -0.08), (2, 0.02)):
        M.pole((-1.5 + 0.2 * s, d, 1.62 + 0.03 * s), (1.55, d + 0.06, 1.88), 0.020)
        M.block((1.70 + 0.04 * s, d + 0.06, 1.90), (0.22, 0.012, 0.075), r=0.01)
    a = lambda: moved(dugout(4.3, 0.36, 0.40), None, (0, 0.05, 1.40))
    def b():
        g = moved(dugout(3.9, 0.36, 0.38), rx(180), (0.1, 0.0, 0.93))
        return bites(g, [((0.9, -0.12, 0.93), 0.20)], seed=4)
    grain = lambda pt: (pt.blend((fbm(pt.v * V_(1.5, 24, 24), 2) > 0.10) * 0.4, 'wood_lt'), [pt.blend(rings(pt.x, pt.z, (s * 1.45, 1.66), 0.15, 2) * (pt.z > 1.3) * 0.9, 'coral') for s in (-1, 1)], pt.blend((np.abs(pt.z - 1.72) < 0.03) * (np.abs(pt.x) < 1.3) * 0.7, 'pearl'))
    hull = lambda f, bd: EnvPiece(sdf=f, budget=bd, lo_step=0.018, mat='env_wood', cage=0.04, paint=plain('wood', 'wood_dk', 0.9, scale=3, tagged={'inside': ('wood_dk', 0.9)}, mossy=0.2, after=grain))
    return Model({'wood': built(M, base='grey_wood', seed=22, char=wet(0.35)), 'rope': ropes(J, 330), 'boat_a': hull(a, 620), 'boat_b': hull(b, 560)}, colliders=[box_col((0, 0, 0.95), (2.0, 0.50, 1.0))])


def fish_rack():
    """Fish split and hung by the tail, tier on tier; one place on the line is much longer than a fish, and empty but for the cord."""
    M, J, C, B, rng = Members(24), [], Members(24), Blades(((0.0, 0.75), (0.10, 0.22), (0.35, 0.95), (0.62, 1.0), (0.90, 0.5), (1.0, 0.06))), RNG(24)
    W = 1.35
    for x in (-W, W):
        M.pole((x, -0.62, -0.2), (x, 0.10, 2.30), 0.042, 0.032).pole((x, 0.62, -0.2), (x, -0.10, 2.30), 0.042, 0.032)
        J.append(((x, 0, 1.94), (0, 0, 1), 0.066))
    tiers = ((0.0, 1.98), (-0.27, 1.42), (0.27, 1.42), (-0.42, 0.90))
    for y, z in tiers:
        M.pole((-W - 0.22, y, z), (W + 0.22, y, z + 0.02), 0.024)
        for x in np.arange(-W + 0.16, W - 0.08, 0.175):
            if abs(x - 0.45) < 0.32 and y <= 0 and z > 1:
                continue
            L = rng.uniform(0.30, 0.46)
            B.add((x, y, z - 0.02), (x + rng.normal(0, 0.03), y - 0.02, z - L), L * 0.34, (rng.normal(0, 0.35), -1, 0), 0.03, 0.020, tone=int(rng.integers(3)))
    for x in (0.28, 0.62):
        C.curve([(x, 0, 2.0), (x + 0.01, -0.02, 1.72)], 0.010, n=1); C.curve([(x + 0.05 * np.cos(a), -0.02 + 0.05 * np.sin(a), 1.68) for a in np.linspace(0, 6.28, 7)], 0.010, n=1)

    def scales_(v, tags, faces=None):
        pt = Paint(v, tags, faces).fill('fish', rough=0.5)
        tone, t, s = B.coords(v)
        pt.blend((tone == 1) * 0.5, 'coral_lt').blend((np.abs(s) > 0.55) * 0.6, 'fish_dk').blend((np.sin(t * 60) * np.sin(s * 9) > 0.35) * 0.4, 'pearl').blend((t < 0.12) * 0.7, 'fish_dk').blend((np.hypot((t - 0.90) * 8, s - 0.2) < 0.22) * 1.0, 'char')
        return wear(pt, edge=0.3, radius=0.012)
    return Model({'wood': built(M, base='grey_wood', seed=24, sides=5, char=wet(0.35)), 'rope': ropes(J, 100), 'fish': B.piece(scales_, 'env_clay', 0.0075), 'ties': cord_piece(C)}, colliders=[box_col((0, 0, 1.0), (W + 0.05, 0.40, 1.1))])


def pearl_table():
    """A turtle's shell upside down on three stones, water in it, and what was found in the shells: pearls, a ring, an earring, a tooth."""
    f = lambda: SUB(displace(ellipsoid((0, 0, 0.52), (0.62, 0.74, 0.34)), lambda p: 0.014 * np.maximum(np.cos(p[:, 0] * 14), np.cos(p[:, 1] * 11 + (np.floor(p[:, 0] / 0.224) % 2) * 3.1))), U(ellipsoid((0, 0, 0.72), (0.55, 0.66, 0.36)), box((0, 0, 1.2), (1, 1, 0.55))), k=0.03)
    stones = lambda: U(*[boulder((0.24, 0.20, 0.20), (np.cos(a) * 0.46, np.sin(a) * 0.50, 0.10), 12, seed=30 + i, grain=0.006) for i, a in enumerate(np.radians([80, 200, 320]))])
    rng = RNG(26)
    P = [(rng.uniform(-0.3, 0.3), rng.uniform(-0.38, 0.38)) for _ in range(16)]
    bits = lambda: U(*[sphere((x, y, 0.42 + 0.55 * (x * x + y * y)), 0.026) for x, y in P], torus((0.10, -0.12, 0.44), 0.040, 0.010, R=rx(30)))
    water = lambda pt: pt.blend((pt.z > 0.36) * (np.hypot(pt.x / 0.46, pt.y / 0.56) < 1) * 0.9, (0.42, 0.62, 0.58))
    return Model({'shell': EnvPiece(sdf=f, budget=520, lo_step=0.012, mat='env_clay', cage=0.03, paint=plain('weed', 'hide', 0.6, scale=5, after=lambda pt: (pt.blend((np.maximum(np.cos(pt.x * 14), np.cos(pt.y * 11 + (np.floor(pt.x / 0.224) % 2) * 3.1)) > 0.86) * 0.8, 'char'), water(pt)))),
                  'stones': EnvPiece(sdf=stones, budget=210, lo_step=0.012, paint=stone('basalt', mossy=0.5, lichen=0.2, streaks=0)), 'finds': EnvPiece(sdf=bits, budget=330, lo_step=0.0055, mat='env_clay', paint=plain('pearl', 'coral_lt', 0.4, scale=20))},
                 colliders=[cyl_col((0, 0, 0.34), 0.62, 0.36)])


def driftpost(kind=0):
    """Tide marks: a root end up, hung with shells and floats, that says whose ground this is. a: the hall's (a jaw), b: the shell people's (a hand of coral)."""
    M, C, rng, drops, J = Members(28 + kind), Members(28), RNG(28 + kind), [], []
    M.curve([(0, 0, -0.4), (0.07, 0.03, 0.9), (-0.05, 0, 1.75), (0.0, 0, 2.2)], 0.130, 0.105, n=4)
    for i in range(7):
        a = 2 * np.pi * i / 7 + 0.3
        d = V_(np.cos(a), np.sin(a), 0)
        L = rng.uniform(0.40, 0.72)
        M.curve([(0, 0, 2.05), d * L * 0.5 + UP3 * 2.34, d * L + UP3 * (2.42 + rng.uniform(-0.12, 0.35))], 0.060, 0.014, n=3)
        if i % 2 == 0:
            q = d * L * 0.85 + UP3 * 2.36
            k = rng.uniform(0.35, 0.8)
            C.curve([q, q - UP3 * k], 0.007, n=1); drops.append(near_box(shell_(q - UP3 * (k + 0.06), 0.10, rz(i * 50) @ rx(84)), q - UP3 * (k + 0.06), 0.17))
    J += [((0, 0, 1.62), (0, 0, 1), 0.120)]
    if kind == 0:
        bn = lambda: U(beast_jaw((-0.30, -0.13, 1.62), (0.30, -0.16, 1.48), (0, -0.2, 1), 2.0), near_box(human_skull((0.02, -0.17, 1.20), 1.05, R=rx(-4)), (0.02, -0.17, 1.20), 0.2))
        col, dark = 'bone', 'bone_dk'
    else:
        bn = lambda: U(*[tube([(0.0, -0.12, 1.45, 0.045), (0.10 * (i - 2), -0.20, 1.72, 0.034), (0.17 * (i - 2) + 0.03 * (-1) ** i, -0.22, 1.98 - 0.05 * abs(i - 2), 0.018)], 4) for i in range(5)], k=0.02)
        col, dark = 'coral', 'coral_lt'
    return Model({'wood': built(M, base='grey_wood', seed=28 + kind, sides=7, wear=0.016, char=wet(0.6)), 'cord': cord_piece(C), 'rope': ropes(J, 100, 0.015, 6), 'shells': EnvPiece(sdf=lambda: U(*drops), budget=300, lo_step=0.006, mat='env_clay', cage=0.014, paint=plain('shell', 'coral_lt', 0.6, scale=7)),
                  'sign': EnvPiece(sdf=bn, budget=560, lo_step=0.006, mat='env_clay', cage=0.015, paint=plain(col, dark, 0.8, scale=8, tagged={'socket': ('char', 0.95)}))}, colliders=[cyl_col((0, 0, 1.0), 0.15, 1.3)])


KIT = Kit('camp_third', palette=PALETTE, texture_res=4096, style={
    'tone': dict(steps=3, strength=0.12, warm=0.02, light=(0, 0, 1), top=0.05),
    'pixel': dict(res=2048, colors=80, contrast=1.08, saturation=1.08), 'outline': dict(width=0.012, color=(0.03, 0.04, 0.045))}, models={
    'rib_arch_a': rib_arch(0), 'rib_arch_b': rib_arch(1), 'whale_skull': whale_skull(), 'drift_wall_a': drift_wall(0), 'drift_wall_b': drift_wall(1), 'deck': deck(), 'raft_hut_a': raft_hut(0), 'raft_hut_b': raft_hut(1),
    'fish_trap_a': fish_trap(0), 'fish_trap_b': fish_trap(1), 'net_poles_a': net_poles(0), 'net_poles_b': net_poles(1), 'shell_heap_a': shell_heap(0), 'shell_heap_b': shell_heap(1), 'canoe_rack': canoe_rack(),
    'fish_rack': fish_rack(), 'pearl_table': pearl_table(), 'post_a': driftpost(0), 'post_b': driftpost(1)})
