"""Camp and village building: lashed poles, planks, stretched hides, pots, baskets. No nails, no sawn joinery: parts are
split, charred, pegged or tied, as fits the first centuries CE."""
import numpy as np
from ..sdf import *
from ..humanoid import nrm, align_z
from ..garments import tag
from .shapes import *
from .kit import EnvPiece
from .paint import timber, plain


def built(members, mat='env_wood', base='wood', wear=0.006, step=0.012, sides=6, char=None, mossy=0.0, seed=0, bamboo=False,
          density=1.0):
    """EnvPiece for a Members list with its own clean low mesh."""
    return EnvPiece(sdf=lambda: members.sdf(wear=wear, seed=seed), low=lambda: members.low(sides), lo_step=step, mat=mat,
                    paint=timber(members, base, mossy, char, seed, bamboo=bamboo), cage=0.03, density=density)


def ropes(joints, budget=None, rope=0.011, turns=4, step=0.0075):
    """EnvPiece for lashings: joints = [(centre, axis, member radius)]."""
    return EnvPiece(sdf=lambda: U(*[lashing(c, a, r, turns, rope) for c, a, r in joints]), lo_step=step, mat='env_rope',
                    budget=budget or 44 * len(joints), paint=plain('rope', 'wood_dk', 0.95, scale=14), cage=0.02, density=0.8)


def plank_deck(M, x_half, y_half, z, n, t=0.022, gap=0.012, rng=None, overhang=0.05):
    """Split planks laid across X, side by side along Y."""
    w = 2 * y_half / n
    for i in range(n):
        y = -y_half + (i + 0.5) * w
        M.block((rng.normal(0, 0.012), y, z + rng.normal(0, 0.003)), (x_half + rng.uniform(-overhang, overhang), w / 2 - gap / 2, t * rng.uniform(0.85, 1.15)),
                R=rot((0, 0, 1), rng.normal(0, 0.7)), r=0.008)


def pallet(M, z0=0.0, x_half=0.62, y_half=0.52, seed=1, yaw=0.0, planks=6):
    """Carrying platform: three log skids under a split-plank deck. Returns the lashing joints."""
    rng = np.random.default_rng(seed)
    Rz = rot((0, 0, 1), yaw)
    k = len(M.m)
    joints = []
    for x in (-x_half * 0.74, 0.0, x_half * 0.74):
        M.pole((x, -y_half - 0.05, z0 + 0.055), (x + rng.normal(0, 0.01), y_half + 0.05, z0 + 0.055), 0.055, 0.050)
        if x:
            joints += [((x, s * (y_half - 0.10), z0 + 0.085), (0, 1, 0), 0.066) for s in (-1, 1)]
    plank_deck(M, x_half, y_half, z0 + 0.128, planks, rng=rng)
    for m in M.m[k:]:                                                       # turn the finished pallet as a whole
        if m['kind'] == 'box':
            m['c'], m['R'] = Rz @ m['c'], Rz @ m['R']
        else:
            m['pts'] = [Rz @ p for p in m['pts']]
            m['a'], m['b'], m['d'] = Rz @ m['a'], Rz @ m['b'], Rz @ m['d']
    return [(tuple(Rz @ np.asarray(c)), tuple(Rz @ np.asarray(a)), r) for c, a, r in joints]


def jar(r=0.24, h=0.46, neck=0.11, wall=0.02, cords=True):
    """Round-bottomed paddle-and-anvil storage jar with cord marking. Tag: 'mouth'."""
    out = [(r * 0.30, -0.03), (r * 0.72, h * 0.10), (r * 0.98, h * 0.34), (r, h * 0.46), (r * 0.86, h * 0.68), (neck, h * 0.84),
           (neck * 0.96, h * 0.90), (neck * 1.32, h * 0.985), (neck * 1.32, h)]
    S = spline(np.array(out)[:-1], 5)
    solid = turned([tuple(x) for x in S] + [out[-1]])
    hole = turned([(r * 0.5, h * 0.2), (r - wall * 2, h * 0.45), (neck - wall, h * 0.82), (neck - wall, h * 0.92), (neck * 1.32 - wall, h * 1.02)])
    tag('mouth', offset(hole, 0.005))
    f = SUB(solid, hole, k=0.006)
    if cords:
        f = displace(f, lambda p: 0.0025 * np.sin(p[:, 2] * 190 + 2.5 * np.sin(np.arctan2(p[:, 1], p[:, 0]) * 9)) * (p[:, 2] < h * 0.66))
    return f


def jar_low(r=0.24, h=0.46, neck=0.11, wall=0.02, sides=12, **place):
    return lathe([(r * 0.34, -0.03), (r * 0.74, h * 0.10), (r * 0.98, h * 0.33), (r, h * 0.47), (r * 0.86, h * 0.68), (neck, h * 0.85), (neck * 1.32, h * 0.985),
                  (neck * 1.30, h), (neck - wall, h * 0.88), (neck - wall, h * 0.78)], sides, **place)


def basket(r=0.26, h=0.36, wall=0.022, lid=False):
    """Coarse split-cane basket, woven over uprights."""
    body = turned([(r * 0.80, -0.01), (r * 0.98, h * 0.4), (r, h * 0.93), (r * 1.05, h * 0.95), (r * 1.05, h)])
    hole = turned([(r * 0.78 - wall, 0.03), (r - wall * 1.6, h * 0.5), (r - wall, h * 1.05)])
    f = body if lid else SUB(body, hole, k=0.004)
    if not lid:
        tag('mouth', offset(hole, 0.004))
    else:
        f = U(f, turned([(r * 1.10, h * 0.98), (r * 1.10, h * 1.05), (r * 0.72, h * 1.24), (0.05, h * 1.32), (0.05, h * 1.40)]), k=0.004)

    def weave(p):
        a = np.arctan2(p[:, 1], p[:, 0]) * 14
        row = np.floor(p[:, 2] / 0.030)
        return -0.006 * np.abs(np.sin(p[:, 2] / 0.030 * np.pi)) * (0.55 + 0.45 * np.sin(a + np.pi * row))
    return displace(f, weave)


def dugout(length=4.2, beam=0.36, depth=0.40):
    """Dugout canoe along X, hull resting on the ground. Tag 'inside': the adzed interior."""
    def hull(p, s=1.0, lift=0.0):
        t = np.clip(np.abs(p[:, 0]) / (length / 2 * s), 0, 1.2)
        w = beam * s * np.sqrt(np.clip(1 - t ** 2.6, 1e-4, 1))
        keel = lift + 0.26 * np.clip(t, 0, 1) ** 4
        z = (p[:, 2] - keel - depth)
        r = np.hypot(p[:, 1] / w, np.minimum(z, 0) / (depth * (1 - 0.35 * np.clip(t, 0, 1) ** 4)))
        return np.maximum((r - 1) * w * 0.85, np.abs(p[:, 0]) - length / 2 * s)
    sheer = lambda p: (p[:, 2] - (depth + 0.16 * np.clip(np.abs(p[:, 0]) / (length / 2), 0, 1) ** 3)) * 0.95
    inner = lambda p: hull(p, 0.86, 0.075)
    tag('inside', offset(inner, 0.008))
    f = SUB(INT(hull, sheer, k=0.01), inner, k=0.01)
    thwarts = U(*[box((x, 0, depth - 0.03), (0.06, beam * 0.88, 0.018), 0.008) for x in (-0.75, 0.65)])
    return displace(U(f, thwarts, k=0.006), lambda p: 0.007 * fbm(p * np.array([5.0, 14, 14]), 2, seed=3))
