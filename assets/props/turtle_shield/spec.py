"""A sea turtle's shell carried as a shield by the tide people (proposed): a long domed carapace, its scutes worn and
barnacled, a scalloped edge, a cord grip lashed across the hollow. Socket space as the brass shield's: centre of the rim
plane at the origin, the dome toward +Z, +Y = up (the head end) when held."""
import os, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit import *

PALETTE = dict(PROP_PALETTE, shell=(0.50, 0.36, 0.20), shell_dk=(0.22, 0.14, 0.08), shell_lt=(0.74, 0.60, 0.38), barnacle=(0.80, 0.78, 0.72),
               belly=(0.70, 0.62, 0.46), cord=(0.30, 0.22, 0.13))
use_palette(PALETTE)
RX, RY, RZ = 0.215, 0.275, 0.085
# scute centres on the dome (x, y): five down the spine, four each side, and the marginal ring
SCUTES = [(0, y) for y in (0.19, 0.095, 0.0, -0.095, -0.19)] + [(s * 0.105, y) for s in (1, -1) for y in (0.15, 0.05, -0.05, -0.15)]
MARGIN = [(np.sin(a) * 0.195, np.cos(a) * 0.255) for a in np.linspace(0, 2 * np.pi, 26, endpoint=False)]
C = np.array(SCUTES + MARGIN)


def _cells(p):
    d = np.sqrt((p[:, 0:1] - C[None, :, 0]) ** 2 + (p[:, 1:2] - C[None, :, 1]) ** 2)
    d.sort(axis=1)
    return d[:, 1] - d[:, 0]                                  # 0 on a seam between two scutes


def carapace():
    dome = ellipsoid((0, 0, 0), (RX, RY, RZ))
    dome = displace(dome, lambda p: 0.0030 * np.clip(1 - _cells(p) / 0.006, 0, 1) - 0.0015 * fbm(p * 60, 2, seed=3))
    rim = lambda p: -p[:, 2] + 0.004 * np.sin(np.arctan2(p[:, 0], p[:, 1]) * 26)          # scalloped edge
    sh = INT(shell(dome, 0.0, 0.011), rim, k=0.002)
    keel = INT(capsule((0, -0.23, 0.078), (0, 0.23, 0.078), 0.010), offset(dome, 0.004), k=0.004)
    grip = tag('cord', U(box((0, 0.02, 0.020), (0.012, 0.075, 0.008), r=0.004), box((0, -0.06, 0.03), (0.13, 0.010, 0.006), r=0.003)))
    return U(sh, keel, grip, k=0.003)


def paint(v, tags, faces=None):
    pt = Paint(v, tags, faces).fill('shell', rough=0.5)
    seam = np.clip(1 - _cells(pt.v) / 0.007, 0, 1)
    pt.blend(seam * 0.85, 'shell_dk')
    pt.patches('shell_lt', scale=22, cover=0.35, amount=0.6, seed=4)
    pt.patches('shell_dk', scale=40, cover=0.25, amount=0.5, seed=5)
    rng = np.random.default_rng(7)
    for x, y in rng.uniform((-0.17, -0.22), (0.17, -0.02), (14, 2)):                     # barnacles near the tail end
        pt.blend(np.clip(1.5 - np.hypot(pt.x - x, pt.y - y) / 0.008, 0, 1) * (pt.z > 0.02), 'barnacle')
    pt.blend((pt.z < 0.035) * (np.hypot(pt.x / RX, pt.y / RY) < 0.9) * 0.8, 'belly')               # the hollow inside
    pt.where(pt.tag('cord'), 'cord', rough=0.9)
    return finish(pt, dict(cavity=0.6, edge=0.35, dust_amt=0.1))


PROP = Prop(
    name='turtle_shield', grip='none', socket='back', palette=PALETTE,
    pieces={'shield': Piece(carapace, 900, 'wood', paint, density=0.7)},
    box=((-0.24, -0.30, -0.03), (0.24, 0.30, 0.12)),
)
