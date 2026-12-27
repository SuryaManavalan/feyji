"""Masks sculpted from the parametric Face: an almost-right human face, hollowed to fit a wearer's head.
Socket space of a worn mask ('face' socket): origin = the wearer's head centre, +Y up, +Z out of the face."""
import numpy as np
from .sdf import *
from .humanoid import A, nrm
from .garments import tag


def to_head(p):
    """Socket space -> head space (front -Y, up +Z)."""
    p = np.asarray(p)
    return np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1)


def in_socket(f):
    return lambda p: f(to_head(p))


def mask_shell(face, wearer, thick=0.005, gap=0.0025, least=0.0035, back=-0.012, oval=(0.080, 0.108, -0.020),
               ragged=0.003, seed=0):
    """The front of `face`, thickened and hollowed by the wearer's own face so it always fits. Head space.
    least: minimum thickness: where the wearer's features stand prouder than the mask's, it stretches over them.
    back: how far round the head it reaches (y); oval: outline from the front (half width, half height, centre z)."""
    k = face.k
    out, own = offset(face.sdf(), thick * k), wearer.sdf()
    def f(p):
        q = p / k
        n = ragged * fbm(q * 60, 2, seed=seed) if ragged else 0.0
        r = ((np.abs(q[:, 0]) / oval[0]) ** 2.4 + (np.abs(q[:, 2] - oval[2]) / oval[1]) ** 2.4) ** (1 / 2.4)
        edge = np.maximum(q[:, 1] - back + n, (r - 1) * oval[0] * 0.8 + n) * k
        d = edge
        m = d < 0.012 * k                                 # the faces are costly: skip them where the answer is already far
        if m.any():
            d = d.copy()
            w = own(p[m])
            o = np.full(len(w), 1.0)
            near = w < 0.05 * k
            o[near] = out(p[m][near])
            over = w - (gap + least) * k                  # smooth union: skin pulled over what lies beneath
            h = np.clip(0.5 + 0.5 * (over - o) / (0.006 * k), 0, 1)
            o = over * (1 - h) + o * h - 0.006 * k * h * (1 - h)
            d[m] = np.maximum.reduce([d[m], o, gap * k - w])
        return d
    return f


def lens_prism(face, centre, half, bend=0.0, y0=-0.2, y1=0.05, tilt=0.0):
    """Lens-shaped hole through the front of a face: centre (x, z), half (width, height); bend > 0 lifts the ends."""
    k, (cx, cz), (w, h) = face.k, centre, half
    ct, st = np.cos(np.radians(tilt)), np.sin(np.radians(tilt))
    def f(p):
        q = (p - face.c) / k
        u, v = q[:, 0] - cx, q[:, 2] - cz
        u, v = u * ct + v * st, -u * st + v * ct
        t = np.clip(np.abs(u) / w, 0, 1.4)
        d = np.maximum(np.abs(v - bend * t * t) - h * np.sqrt(np.clip(1 - t * t, 0, 1)), (np.abs(u) - w))
        return np.maximum.reduce([d * 0.7, q[:, 1] - y1, y0 - q[:, 1]]) * k
    return f


def grin(face, shell, half=0.037, z=-0.0655, bend=0.016, gape=0.0060, teeth=22, tooth_h=0.0058, depth=0.0035):
    """Cut a too-wide smile into a mask and set a row of small, even, human teeth in it.
    Tags: 'lip' (raised rim), 'tooth', 'gum' (the dark behind)."""
    k = face.k
    hole = lens_prism(face, (0, z), (half * 0.95, gape), bend * 0.90)
    surf = lambda x, zz: project(shell, [face.H(x, -0.16, zz)], FRONT_, tmax=0.2)[0]
    xs = np.linspace(-half, half, 13)
    zc = z + bend * (xs / half) ** 2
    hh = gape * np.sqrt(np.clip(1 - (xs / half) ** 2, 0, 1))
    up = [surf(x, c + h) for x, c, h in zip(xs, zc, hh)]
    lo = [surf(x, c - h) for x, c, h in zip(xs, zc, hh)]
    lip = tag('lip', U(chain(up, [0.0018 * k] * 13), chain(lo, [0.0023 * k] * 13), k=0.001 * k))
    f = U(SUB(shell, INT(hole, offset(shell, 0.02)), k=0.0012 * k), lip, k=0.0022 * k)
    folds_ = []
    for s in (1, -1):                                              # the cheek bunched up behind each corner
        e = z + bend
        folds_.append(stroke(f, [face.H(s * (half + dx), -0.16, e + dz) for dx, dz in ((-0.006, 0.0135), (0.0045, 0.0060), (0.0065, -0.0040), (0.0020, -0.0150))],
                             [0.0020 * k, 0.0045 * k, 0.0042 * k, 0.0018 * k], 0.0013 * k, FRONT_))
    f = SUB(f, U(*folds_), k=0.007 * k)
    parts = []
    tx = np.linspace(-half * 0.93, half * 0.93, teeth)
    dx = tx[1] - tx[0]
    for x in tx:
        zz = z + bend * (x / half) ** 2
        c = surf(x, zz) + A(0, depth, 0) * k
        for s in (1, -1):
            parts.append(box(c + A(0, 0, s * tooth_h * 0.52) * k, A(dx * 0.44, 0.0022, tooth_h * 0.50) * k, r=0.0011 * k))
    back = tag('gum', U(*[sphere(surf(x, z + bend * (x / half) ** 2) + A(0, depth + 0.0060, 0) * k, 0.0062 * k) for x in tx[2:-2]]))
    return U(f, back, tag('tooth', U(*parts)))


FRONT_ = (0, 1, 0)


def stitches(f, pts, n=8, length=0.010, r=0.0010, k=1.0, seed=0, tagname='stitch'):
    """Crude thread stitches across a polyline drawn on f from the front."""
    pts, rng = np.asarray(pts, float), np.random.default_rng(seed)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
    out = []
    for t in np.linspace(0.04, 0.96, n) * L[-1]:
        c = np.array([np.interp(t, L, pts[:, i]) for i in range(3)])
        c2 = np.array([np.interp(min(t + 1e-3, L[-1]), L, pts[:, i]) for i in range(3)])
        c1 = np.array([np.interp(t - 1e-3, L, pts[:, i]) for i in range(3)])
        d = nrm(c2 - c1)
        a = np.radians(90 + rng.normal(0, 14))
        x = A(d[0] * np.cos(a) - d[2] * np.sin(a), 0, d[0] * np.sin(a) + d[2] * np.cos(a)) * length * rng.uniform(0.4, 0.6)
        q = project(f, [c - x, c, c + x], FRONT_, tmax=0.2)
        out.append(chain(list(q), [r * k] * 3))
    return tag(tagname, U(*out))
