"""Shared by the islander masks: the wearer they are hollowed for, the palette and the socket-space wrapping."""
import copy, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "tools"))
from charkit import *
from charkit.spec import load

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
WEARER = copy.copy(load('cannibal_islander', ROOT).body.face)
WEARER.attach((0, 0, 0), WEARER.k)
K = WEARER.k

PALETTE = dict(PROP_PALETTE, skin=(0.79, 0.67, 0.57), iris=(0.30, 0.26, 0.20), iris_lt=(0.50, 0.46, 0.36), skin_red=(0.70, 0.36, 0.29), skin_gold=(0.82, 0.72, 0.58), skin_cool=(0.68, 0.56, 0.48),
               skin_crease=(0.36, 0.20, 0.15), skin_light=(0.92, 0.80, 0.68), skin_dark=(0.50, 0.32, 0.25), lips=(0.60, 0.33, 0.30),
               lash=(0.24, 0.13, 0.11), duct=(0.62, 0.30, 0.28), hair=(0.22, 0.16, 0.12), clay=(0.83, 0.81, 0.75), clay_dk=(0.55, 0.49, 0.41),
               tooth=(0.86, 0.80, 0.64), gum=(0.09, 0.03, 0.03), shell=(0.93, 0.92, 0.86), pin=(0.04, 0.03, 0.03), ochre=(0.58, 0.20, 0.12),
               hide=(0.68, 0.51, 0.39), hide_dk=(0.40, 0.25, 0.18), hide_lt=(0.82, 0.67, 0.52), thread=(0.13, 0.09, 0.07), char=(0.08, 0.06, 0.05))


def mask_prop(name, sculpt, paint, budget, mat='skin_pale', detail=()):
    """sculpt: () -> SDF in head space; paint(pt): paints a Paint whose points are in head space.
    detail: [((lo, hi) corners in socket space, triangles kept)] parts that carry the expression (eyes, teeth).
    The ink line must stay thinner than the eye slits: it is an inflated hull and would close them."""
    def rule(v, tags, faces=None):
        pt = Paint(to_head(np.asarray(v, float)), tags, faces)
        paint(pt)
        return pt.out()
    def build():
        n = len(__import__('charkit.garments', fromlist=['_TAGS'])._TAGS)
        f = sculpt()
        T = __import__('charkit.garments', fromlist=['_TAGS'])._TAGS
        T[n:] = [(t, in_socket(g)) for t, g in T[n:]]
        return in_socket(f)
    return Prop(name=name, grip=None, socket='face', palette=PALETTE,
                pieces={'mask': Piece(build, budget, mat, rule, lo_step=0.0013, density=1.0, keep_regions=[(*b, n) for b, n in detail],
                              density_regions=[(*b, 2.2) for b, _ in detail])},
                style={'tone': dict(steps=3, strength=0.14, warm=0.02), 'pixel': dict(res=256, colors=48, contrast=1.08, saturation=1.0),
                       'outline': dict(width=0.002, color=(0.06, 0.04, 0.035))},
                box=((-0.13, -0.19, -0.02), (0.13, 0.14, 0.20)))


def near_mouth(pt, face, r=0.0014):
    """0..1 along the closed lip line."""
    from charkit.paint import _segments_dist
    ml = face.mouth_line()
    d = _segments_dist(pt.v[:, [0, 2]], ml[:, [0, 2]])
    return np.clip(1.3 - d / (r * face.k), 0, 1) * ((pt.v[:, 1] - face.c[1]) / face.k < -0.08)


def region(face, x, z, half_w, half_h):
    """Box in socket space round a feature at (x, z) of a face, for mask_prop's detail."""
    k = face.k
    c = face.c + A(x, 0, z) * k
    return (c[0] - half_w * k, c[2] - half_h * k, 0.03), (c[0] + half_w * k, c[2] + half_h * k, 0.20)
