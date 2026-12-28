"""The sacred stones of the campaign's second half.
crystal_lingam  the last one, on the king's island. In the three parts such stones have (square foot, eight-sided middle, round shaft), of clear crystal
                held by lotus collars of gold and a shoe of bronze. It was thrown down: mended with gold where it had split, chipped at the foot, a torn collar, cracks.
crystal_seat    its own base: a double lotus on a stepped plinth, a naga coiled round the waist, the water led out through a makara's mouth (+X).
lingam_base / _middle / _top   the third island's stone, broken in three long ago and grown over by the sea. Same outline as 'ruins/lingam'.
Roughness says what a surface is to render/crystal.js: < 0.16 clear crystal, 0.2-0.3 inlay that lights up, the rest stone and metal.
Seats: content/sites.js. The slab's top is at 1.364 and the crystal's foot at 0.968; the pieces stand at 0.44 + FOOT in a 'ruins/yoni'."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from itertools import combinations
from charkit.env import *
from charkit.env.patches import scales
PAL = dict(ENV_PALETTE, **{
    'crystal': (0.46, 0.69, 0.80), 'crystal_lt': (0.82, 0.94, 0.97), 'crystal_dk': (0.17, 0.33, 0.47), 'crystal_vi': (0.47, 0.42, 0.68), 'flaw': (0.95, 0.99, 1.0),
    'gold': (0.86, 0.60, 0.20), 'gold_dk': (0.50, 0.29, 0.08), 'gold_lt': (1.0, 0.85, 0.47), 'bronze': (0.50, 0.33, 0.17), 'bronze_dk': (0.23, 0.16, 0.10), 'verdigris': (0.25, 0.50, 0.42), 'ruby': (0.62, 0.06, 0.09),
    'dusk': (0.355, 0.305, 0.335), 'dusk_lt': (0.52, 0.45, 0.46), 'dusk_dk': (0.20, 0.165, 0.205), 'lacquer': (0.42, 0.08, 0.07), 'inlay': (0.55, 0.84, 0.92),
    'fresh': (0.74, 0.67, 0.53), 'fresh_lt': (0.92, 0.87, 0.74), 'coral': (0.68, 0.40, 0.36), 'coral_lt': (0.82, 0.62, 0.54), 'algae': (0.20, 0.33, 0.24), 'barnacle': (0.80, 0.78, 0.69), 'wet': (0.33, 0.32, 0.28)})
use_palette(PAL)

V = lambda c: np.array(c, float)
ang = lambda p: np.arctan2(p[:, 1], p[:, 0])
rad = lambda p: np.hypot(p[:, 0], p[:, 1])


def lotus(profile, n, z0, z1, amp, down=False, turn=0.0):
    """A ring of lotus petals: rounded leaves with a raised rim and a mid rib, pointing up or down, over a turned body."""
    body = turned(profile)

    def relief(p):
        t = np.clip((p[:, 2] - z0) / (z1 - z0), 0, 1)
        t = 1 - t if down else t
        a = np.abs(((ang(p) / (2 * np.pi) * n + turn) % 1.0) - 0.5) * 2
        edge = np.sqrt(np.clip(1 - t ** 2.2, 0, 1)) - a                       # > 0 inside the petal
        m = (p[:, 2] > z0 - 0.01) & (p[:, 2] < z1 + 0.01)
        rim = np.exp(-((edge - 0.10) / 0.07) ** 2) * 0.45
        rib = np.exp(-(a / 0.09) ** 2) * 0.35 * (edge > 0.1)
        return -amp * m * (np.clip(edge / 0.22, 0, 1) * (0.75 + 0.25 * np.cos(a * 2.2)) + rim + rib - 0.35)
    return displace(body, relief)


# ---- the crystal
def spire(base, d, r, L, twist=0.0, seed=0, solid=False):
    """One natural crystal: six unequal faces and a slanting point, along d from base."""
    rng = np.random.default_rng(seed)
    d = nrm(V(d)); F = align_z(d); base = V(base)
    a = np.radians(twist) + np.arange(6) * np.pi / 3
    N, w = np.stack([np.cos(a), np.sin(a)], 1), r * rng.uniform(0.84, 1.06, 6)
    tip = rng.uniform(0.50, 0.75, 6); off = rng.uniform(0.0, 0.35, 6) * r

    if solid:                                                                    # the same stone as an exact mesh: its flat faces and sharp edges
        c = np.sqrt(1 - tip ** 2)
        H = np.concatenate([np.column_stack([N, w * 0.10 / L, -w]), np.column_stack([N * tip[:, None], c, -(L - off) * c]), [[0, 0, -1, -r]]])
        n, k = H[:, :3], -H[:, 3]                                                # n·p <= k; plain numpy, because Blender's Python runs this too
        T = np.array([t for t in combinations(range(len(H)), 3) if abs(np.linalg.det(n[list(t)])) > 1e-5])
        v = np.linalg.solve(n[T], k[T][..., None])[..., 0]
        v = v[(v @ n.T <= k + 1e-7).all(1)]
        v = v[np.sort(np.unique(np.round(v, 4), axis=0, return_index=True)[1])]
        t = []
        for m, d_ in zip(n, k):                                                  # the corners of one face, in order round its middle
            on = np.nonzero(np.abs(v @ m - d_) < 1.2e-4)[0]
            if len(on) < 3: continue
            q = v[on] - v[on].mean(0); x = nrm(q[0]); y = np.cross(nrm(m), x)
            on = on[np.argsort(np.arctan2(q @ y, q @ x))]
            t += [(on[0], on[i], on[i + 1]) for i in range(1, len(on) - 1)]
        t = np.array(t)
        return (v @ F.T + base).astype(np.float32), t.astype(np.int32)

    def f(p):
        q = (p - base) @ F
        side = q[:, :2] @ N.T
        taper = 1 - 0.10 * np.clip(q[:, 2] / L, 0, 1)
        return np.maximum(np.maximum((side - w * taper[:, None]).max(1), ((side * tip + (q[:, 2:3] - L + off) * np.sqrt(1 - tip ** 2)) / 1.0).max(1)), -q[:, 2] - r)
    return f


# the rough stone it was cut from still stands round its foot: [angle, height of the root, lean outward, radius, length]
SPIRES = [(18, 0.60, 0.30, 0.105, 0.78), (47, 0.58, 0.55, 0.080, 0.46), (74, 0.60, 0.36, 0.092, 0.60), (103, 0.58, 0.70, 0.066, 0.36), (128, 0.60, 0.28, 0.098, 0.92), (152, 0.58, 0.50, 0.074, 0.52), (181, 0.60, 0.34, 0.088, 0.66),
          (208, 0.58, 0.72, 0.062, 0.33), (229, 0.60, 0.42, 0.084, 0.50), (258, 0.57, 0.62, 0.070, 0.30), (283, 0.58, 0.66, 0.058, 0.26), (312, 0.60, 0.40, 0.086, 0.44), (338, 0.58, 0.58, 0.072, 0.40),
          (33, 0.56, 0.95, 0.050, 0.27), (90, 0.56, 1.00, 0.046, 0.24), (140, 0.56, 0.98, 0.052, 0.30), (195, 0.56, 1.05, 0.044, 0.23), (243, 0.56, 1.0, 0.046, 0.22), (325, 0.56, 1.0, 0.044, 0.22)]


def cluster(solid=False):
    return (lambda *a: merge(*a) if solid else U(*a))(*[spire((0.255 * np.cos(np.radians(a)), 0.255 * np.sin(np.radians(a)), z - 0.02), (lean * np.cos(np.radians(a)), lean * np.sin(np.radians(a)), 1), rr, L, a * 1.7, i, solid) for i, (a, z, lean, rr, L) in enumerate(SPIRES)])


def spires():
    f = cluster()
    tag('spire', offset(f, 0.05))
    return f


# where it broke and was mended with gold: planes through the stone
SEAMS = [((0.75, 0.35, 0.56), 1.22, 1), ((-0.62, 0.55, 0.56), 1.02, 2), ((0.10, -0.80, 0.59), 1.13, 3), ((0.70, -0.62, 0.35), 0.76, 4)]


def seam(p):
    """m to the nearest mended crack; they stay on the polished part."""
    d = np.min([np.abs(p @ nrm(V(n)) - h + 0.075 * fbm(p * 4.2, 4, seed=s)) for n, h, s in SEAMS], axis=0)
    return d + 0.05 * (p[:, 2] < 1.46) + 0.02 * np.clip(p[:, 2] - 2.24, 0, 1)


R0 = 0.33                                              # half width of the stone; the socket is 0.36


def crystal_body():
    foot = box((0, 0, 0.33), (R0, R0, 0.36), 0.035)
    octo = turned([(R0 * 0.99, 0.60), (R0 * 0.99, 1.30)], 8, yaw=22.5)

    def panels(p):                                    # each of the eight faces: a sunk panel with a flame-leaf standing in it
        a = ((ang(p) + np.pi / 8) % (np.pi / 4)) - np.pi / 8
        u, z = rad(p) * np.sin(a), p[:, 2]
        frame = np.maximum(np.abs(u) - 0.098, np.abs(z - 0.99) - 0.155)
        s = np.clip((z - 0.87) / 0.24, 0, 1)
        leaf = np.abs(u) - 0.062 * np.sin(np.pi * s ** 0.62) - 0.012 * np.abs(np.sin(s * 11)) * (s < 0.9)
        inside = smooth01(-frame / 0.012)
        return inside * (0.030 - 0.026 * smooth01(-leaf / 0.010) * (s > 0) * (s < 1) + 0.012 * (np.abs(u) < 0.006) * (leaf < 0))
    octo = displace(octo, panels)
    shaft = turned([(0.330, 1.28), (0.338, 1.75), (0.334, 1.98), (0.318, 2.10), (0.288, 2.21), (0.238, 2.30), (0.165, 2.36), (0.08, 2.387), (0.0, 2.392)])

    def lines(p):                                     # brahmasutra: two lines rising on the front, meeting under the dome; three rings carry on round it
        x, z = p[:, 0], p[:, 2]
        t = np.clip((z - 1.52) / 0.55, 0, 1)
        arch = 0.088 * np.sqrt(np.clip(1 - t ** 3, 0, 1))
        g = np.exp(-((np.abs(x) - arch) / 0.0075) ** 2) * (z > 1.52) * (z < 2.075) * (p[:, 1] < 0)
        g += np.exp(-(x / 0.0065) ** 2) * (z > 1.52) * (z < 1.92) * (p[:, 1] < 0)
        for zz in (1.475, 1.50):
            g += np.exp(-((z - zz) / 0.0065) ** 2)
        return 0.011 * np.clip(g, 0, 1)
    f = U(foot, octo, displace(shaft, lines), k=0.01)
    cleave = lambda n, h, sd: (lambda p: p @ nrm(V(n)) - h + 0.030 * fbm(p * 4.5, 3, seed=sd) + 0.016 * np.round(fbm(p * 8, 2, seed=sd + 1) * 3) / 3)     # crystal splits in planes, in steps
    whole_, c1, c2 = f, cleave((0.62, -0.42, 0.66), 1.735, 21), cleave((0.25, -0.80, 0.55), 1.545, 25)
    f = lambda p: np.maximum(np.maximum(whole_(p), c1(p) * 0.85), c2(p) * 0.85)
    hurt = [((0.34, 0.33, 0.56), 0.13), ((-0.36, -0.33, 0.12), 0.16), ((0.12, 0.345, 1.18), 0.085), ((-0.30, -0.16, 0.80), 0.075)]
    f = bites(f, hurt, rough=0.45, seed=5)

    body = weathered(f, 0.006, 5, 3)
    mended = displace(body, lambda p: -0.006 * np.clip(1 - seam(p) / 0.011, 0, 1) ** 0.5)
    return mended


def paint_crystal(v, tags, faces=None):
    pt = Paint(v, tags, faces).fill('crystal', rough=0.08)
    z = v[:, 2]
    pt.blend(np.clip((0.75 - z) / 0.75, 0, 1) * 0.65, 'crystal_vi')           # it takes the colour of the dusk from below
    pt.blend(smooth01((fbm(v * np.array([4, 4, 1.7]), 4, seed=2) - 0.02) / 0.25) * 0.7, 'crystal_dk')
    pt.blend(smooth01((fbm(v * np.array([3, 3, 2.4]) + 9, 3, seed=7) - 0.12) / 0.15) * 0.65, 'crystal_lt')
    for s, k in ((11, 6.0), (12, 9.0)):                                       # feathers and needles frozen into it
        n = fbm(v * np.array([k, k, k * 0.45]), 3, seed=s)
        pt.blend((np.abs(n) < 0.020) * 0.7, 'flaw')
    pt.blend(np.clip(pt.cavity(0.025), 0, 1) * 0.75, 'crystal_dk')
    pt.blend(np.clip(pt.ridge(0.02), 0, 1) * 0.85, 'flaw')
    sp = pt.tag('spire')
    pt.blend(sp * np.clip(1.1 - (z - 0.42) / 0.45, 0, 1) * 0.55, 'crystal_vi').blend(sp * np.clip((z - 0.75) / 0.6, 0, 1) * 0.5, 'crystal_lt')
    m = (seam(v) < 0.0125) & ~(sp > 0)
    pt.where(m, 'gold', rough=0.38, metal=0.8)
    pt.blend(m * smooth01(fbm(v * 30, 2, seed=5) / 0.2 + 0.3) * 0.5, 'gold_dk').blend((seam(v) < 0.004) * m * 0.8, 'gold_lt')
    pt.blend((z < 0.42) * smooth01(fbm(v * 6, 3, seed=4) / 0.2 + 0.4) * 0.45, 'dusk_dk')         # earth in the part that stands in the socket
    return pt.out()


def collars():
    """Gold: a double lotus where the square turns eight-sided, a jewelled band where it turns round; and the bronze shoe of the foot."""
    low = U(lotus([(0.30, 0.60), (0.385, 0.615), (0.425, 0.665), (0.40, 0.715), (0.355, 0.735), (0.30, 0.735)], 16, 0.61, 0.715, 0.018, down=True),
            lotus([(0.30, 0.725), (0.355, 0.735), (0.395, 0.785), (0.410, 0.835), (0.375, 0.838), (0.30, 0.80)], 16, 0.735, 0.835, 0.018, turn=0.5), torus((0, 0, 0.728), 0.362, 0.017), k=0.006)
    beads = [sphere((0.372 * np.cos(a), 0.372 * np.sin(a), 1.325), 0.019) for a in np.linspace(0, 2 * np.pi, 41)[:-1]]
    jewels = [ellipsoid((0.383 * np.cos(a), 0.383 * np.sin(a), 1.262), (0.020, 0.036, 0.030), rot((0, 0, 1), np.degrees(a))) for a in np.linspace(0, 2 * np.pi, 9)[:-1]]
    leaves = lotus([(0.31, 1.345), (0.368, 1.35), (0.352, 1.44), (0.338, 1.455), (0.31, 1.455)], 20, 1.35, 1.45, 0.012)
    high = U(turned([(0.31, 1.20), (0.375, 1.205), (0.388, 1.22), (0.375, 1.235), (0.375, 1.29), (0.388, 1.30), (0.375, 1.345), (0.31, 1.345)]), leaves, *jewels, *beads, k=0.004)
    high = bites(high, [((0.31, -0.29, 1.43), 0.115), ((0.40, -0.10, 1.40), 0.075)], rough=0.55, seed=8)                                  # torn where it fell
    shoe = SUB(box((0, 0, 0.465), (R0 + 0.022, R0 + 0.022, 0.055), 0.012), box((0, 0, 0.46), (R0 - 0.02, R0 - 0.02, 0.2), 0.02))
    studs = [sphere((x * (R0 + 0.026) if ax else t * 0.24, t * 0.24 if ax else x * (R0 + 0.026), 0.465), 0.021) for ax in (0, 1) for x in (-1, 1) for t in (-1, 0, 1)]
    tag('jewel', offset(U(*jewels), 0.004)); tag('bronze', offset(U(shoe, *studs), 0.005))
    return U(low, high, U(shoe, *studs, k=0.006))


def paint_metal(v, tags, faces=None):
    pt = Paint(v, tags, faces).fill('gold', rough=0.38, metal=0.8)
    pt.blend(smooth01(fbm(v * 5, 3, seed=1) / 0.3 + 0.2) * 0.45, 'gold_dk')
    b = pt.tag('bronze')
    pt.where(b, 'bronze', rough=0.5, metal=0.6)
    pt.blend(b * smooth01((fbm(v * 9, 3, seed=6) - 0.05) / 0.15) * 0.75, 'verdigris')
    pt.blend(np.clip(pt.cavity(0.018), 0, 1) * 0.8, 'bronze_dk')
    pt.blend(np.clip(pt.ridge(0.016), 0, 1) * 0.75 * (1 - b), 'gold_lt')
    pt.where(pt.tag('jewel'), 'ruby', rough=0.24, metal=0.0)
    return pt.out()


# ---- its seat
TOP, SOCKET = 1.364, 0.968


def makara(f, z):
    """The spout's end: a sea beast's head, mouth open round the channel, trunk curled up. Looks along +X from x = 1.55."""
    k = lambda x, y, dz: (x, y, z + dz)
    skull = U(ellipsoid(k(1.62, 0, -0.10), (0.30, 0.235, 0.17)), ellipsoid(k(1.92, 0, -0.17), (0.34, 0.165, 0.09)), k=0.06)
    lips = [tube([(*k(1.62, s * 0.19, 0.00), 0.060), (*k(1.90, s * 0.155, 0.015), 0.050), (*k(2.12, s * 0.120, 0.035), 0.045), (*k(2.26, s * 0.10, 0.10), 0.030)]) for s in (-1, 1)]
    curls = [torus(k(2.27, s * 0.10, 0.145), 0.042, 0.022, R=rot((1, 0, 0), 90)) for s in (-1, 1)]
    eyes = [sphere(k(1.66, s * 0.215, 0.030), 0.052) for s in (-1, 1)]
    brows = [tube([(*k(1.80, s * 0.205, 0.05), 0.020), (*k(1.68, s * 0.235, 0.115), 0.034), (*k(1.52, s * 0.25, 0.13), 0.030), (*k(1.42, s * 0.29, 0.21), 0.012)]) for s in (-1, 1)]
    mane = [tube([(*k(1.52, s * 0.215, dz), 0.045), (*k(1.40, s * 0.275, dz + 0.02), 0.036), (*k(1.30, s * 0.285, dz + 0.075), 0.012)]) for s in (-1, 1) for dz in (-0.17, -0.09, -0.01)]
    teeth = [cone(k(x, s * y, 0.045), k(x + 0.01, s * y, 0.115), 0.022, 0.005) for s in (-1, 1) for x, y in ((1.86, 0.155), (1.96, 0.145), (2.06, 0.130))]
    tag('eye', offset(U(*eyes), 0.005)); tag('gilt', offset(U(*teeth, *curls, *brows), 0.005))
    return U(f, U(skull, *lips, *curls, *brows, *mane, *eyes, k=0.03), *teeth, k=0.02)


def naga(R=0.985, z=0.685, r=0.115):
    """One coil and a half round the waist; the neck climbs at the front left and five small hoods spread there."""
    t = np.linspace(-0.35, 1.18, 40)
    P = [(R * np.cos(2 * np.pi * u + 2.0) * (1 + 0.05 * u), R * np.sin(2 * np.pi * u + 2.0) * (1 + 0.05 * u), z - 0.075 + 0.13 * u, r * min(1, 0.25 + (u + 0.35) * 1.4)) for u in t]
    body = displace(chain([p[:3] for p in P], [p[3] for p in P]), lambda p: -0.010 * np.abs(np.sin(ang(p) * 42 + (p[:, 2] - z) * 34)) * np.abs(np.sin(ang(p) * 42 - (p[:, 2] - z) * 34)))
    a0 = 2 * np.pi * 1.18 + 2.0
    out, side = V((np.cos(a0), np.sin(a0), 0)), V((-np.sin(a0), np.cos(a0), 0))
    b = V(P[-1][:3])
    neck = tube([(*b, r), (*(b + out * 0.20 + side * 0.16 + V((0, 0, 0.02))), r), (*(b + out * 0.38 + side * 0.24 + V((0, 0, 0.17))), r * 0.98), (*(b + out * 0.44 + side * 0.25 + V((0, 0, 0.36))), r * 0.9)])
    c = b + out * 0.44 + side * 0.25 + V((0, 0, 0.40))
    heads = []
    for i in range(-2, 3):
        d = nrm(side * i * 0.40 + V((0, 0, 1.0)))
        top = c + d * (0.27 - 0.025 * i * i)
        heads += [tube([(*(c - V((0, 0, 0.05))), 0.075), (*(c + d * 0.13), 0.070), (*top, 0.052)]), ellipsoid(top + out * 0.045, (0.075, 0.075, 0.042)), cone(top + d * 0.03, top + d * 0.115 - out * 0.02, 0.026, 0.004)]
    hood = ellipsoid(c + V((0, 0, 0.10)) - out * 0.035, (0.235, 0.05, 0.20), np.stack([side, out, V((0, 0, 1))], 1))
    tag('naga', offset(U(body, neck, hood, *heads), 0.012))
    return U(body, U(neck, hood, *heads, k=0.03), k=0.04)


def seat():
    sq = lambda rows: turned(rows, 4)
    plinth = U(sq([(1.50, -0.25), (1.50, 0.07), (1.44, 0.11), (1.44, 0.16), (1.36, 0.20), (1.36, 0.25)]), *[box((x * 0.75, y * 0.75, -0.07), (0.86 if x else 0.72, 0.86 if y else 0.72, 0.15), 0.02) for x, y in ((1, 0), (-1, 0), (0, 1), (0, -1))], k=0.01)
    down = lotus([(1.10, 0.22), (1.42, 0.235), (1.40, 0.33), (1.22, 0.47), (1.00, 0.555), (0.80, 0.56)], 16, 0.24, 0.55, 0.045, down=True)
    waist = turned([(0.90, 0.50), (0.88, 0.62), (0.88, 0.76), (0.92, 0.86)])
    up = lotus([(0.80, 0.80), (0.94, 0.82), (1.10, 0.90), (1.28, 1.02), (1.36, 1.125), (1.25, 1.15), (0.9, 1.15)], 16, 0.83, 1.12, 0.045, turn=0.5)
    up2 = lotus([(0.80, 0.86), (1.00, 0.90), (1.16, 0.97), (1.33, 1.08), (1.37, 1.14), (1.2, 1.16)], 16, 0.88, 1.13, 0.030)
    slab8 = turned([(1.27, 1.10), (1.33, 1.13), (1.33, 1.18), (1.30, 1.20), (1.30, 1.29), (1.34, 1.31), (1.34, TOP)], 4)
    corner = turned([(1.60, 1.0), (1.60, TOP + 0.1)], 4, yaw=45)                                # the square slab with its corners cut
    slab8 = displace(INT(slab8, corner, k=0.01), lambda p: 0.018 * (np.abs(p[:, 2] - 1.245) < 0.036) * (np.abs(np.sin(np.where(np.abs(p[:, 0]) > np.abs(p[:, 1]), p[:, 1], p[:, 0]) * 15)) > 0.32))

    def spout(p):
        t = np.clip((p[:, 0] - 1.2) / 1.0, 0, 1)
        return np.stack([np.abs(p[:, 1]) - (0.30 - 0.15 * t), np.abs(p[:, 2] - (TOP - 0.13)) - (0.125 - 0.02 * t), p[:, 0] - 2.20, 1.0 - p[:, 0]], 1).max(1) * 0.9
    body = U(plinth, down, waist, U(up, up2, k=0.01), slab8, spout, k=0.012)
    body = makara(U(body, naga(), k=0.012), TOP)
    ring = SUB(turned([(1.17, TOP - 0.10), (1.17, TOP + 0.10)], 4), turned([(0.95, TOP - 0.2), (0.95, TOP + 0.2)], 4), k=0.01)
    ring = INT(ring, turned([(1.42, 1.0), (1.42, 2.0)], 4, yaw=45))
    chan = box((1.75, 0, TOP), (0.75, 0.085, 0.085), 0.02)
    hole = box((0, 0, TOP), (0.362, 0.362, TOP - SOCKET), 0.012)
    body = SUB(body, U(ring, chan, hole), k=0.012)
    body = bites(body, [((-1.46, -1.44, 0.10), 0.30), ((1.36, -1.10, 1.33), 0.16), ((-1.33, 1.05, 1.30), 0.20), ((1.50, 1.46, 0.02), 0.22), ((0.35, -1.42, 0.27), 0.13)], rough=0.4, seed=3)
    return displace(weathered(body, 0.010, 4.5, 5), lambda p: 0.004 * fbm(p * 22, 2, seed=8))


def paint_seat(v, tags, faces=None):
    def extra(pt):
        z, r, a = v[:, 2], rad(v), ang(v)
        up = vertex_n(v, faces)[:, 2]
        red = ((z > 0.50) & (z < 0.90) & (r < 1.0)) | (np.abs(z - 1.245) < 0.034) & (np.maximum(np.abs(v[:, 0]), np.abs(v[:, 1])) < 1.31)
        flake = smooth01(fbm(v * 5.5, 4, seed=31) / 0.18 + 0.75)
        pt.blend(red * flake * 0.85, 'lacquer')
        leaf = (((z > 0.245) & (z < 0.545)) | ((z > 0.84) & (z < 1.125))) & (r > 0.95)
        pt.blend(leaf * np.clip(pt.ridge(0.03) * 1.6, 0, 1) * flake, 'gold')
        band = ((z > 1.12) & (z < 1.195)) | ((z > 1.30) & (z < 1.345))
        pt.where(band & (flake > 0.55) & (up < 0.6), 'gold', rough=0.42, metal=0.7)
        nag = pt.tag('naga')
        pt.where(nag & (flake > 0.35), 'gold', rough=0.45, metal=0.65)
        pt.blend(nag * np.clip(pt.cavity(0.02) * 1.3, 0, 1), 'verdigris')
        pt.where(pt.tag('gilt') & (flake > 0.3), 'gold_lt', rough=0.4, metal=0.7)
        q = np.maximum(np.abs(v[:, 0]), np.abs(v[:, 1]))
        # inlay: eight rays of crystal from the socket to the channel, a line round it, and one along the plinth
        top = (z > TOP - 0.03) & (up > 0.7)
        ray = (np.abs(r - 0.60 - 0.25 * np.abs(np.cos(a * 4)) ** 0.6) < 0.016) | (np.abs(r - 0.50 - 0.13 * np.abs(np.sin(a * 4)) ** 0.7) < 0.011)      # a lotus opening round the socket
        edge = np.abs(q - 0.415) < 0.013
        low = (np.abs(z - 0.035) < 0.016) & (up < 0.5)
        pt.where((top & ((ray & (q > 0.43) & (q < 0.92)) | edge)) | (low & (fbm(v * 3, 2, seed=9) > -0.25)), 'inlay', rough=0.25, metal=0.0)
        pt.where(pt.tag('eye'), 'inlay', rough=0.25, metal=0.0)
    return stone('dusk', mossy=0.28, lichen=0.12, streaks=0.35, edge=0.5, seed=40, ground=0.25, extra=extra)(v, tags, faces)


from charkit.paint import vertex_normals as vertex_n


# ---- the third island's stone, in three
FOOT = {'base': 0.0, 'middle': 0.3131, 'top': 0.6701}


def whole():
    foot = box((0, 0, 0.16), (0.150, 0.150, 0.16), 0.012)
    octo = turned([(0.150, 0.30), (0.150, 0.56)], 8)
    shaft = turned([(0.150, 0.55), (0.153, 0.80), (0.150, 0.92), (0.132, 1.00), (0.098, 1.05), (0.050, 1.077), (0.0, 1.085)])
    f = U(foot, octo, shaft, k=0.008)
    return displace(f, lambda p: 0.006 * (np.exp(-((p[:, 2] - 0.60) / 0.006) ** 2) + np.exp(-((p[:, 2] - 0.62) / 0.006) ** 2)))


def fracture(n, z, seed):
    """How far a point lies above a rough break: conchoidal steps with grit on them."""
    n = nrm(V(n))
    return lambda p: (p @ n - z * n[2]) + 0.030 * fbm(p * 8, 3, seed=seed) + 0.010 * np.round(fbm(p * 13, 2, seed=seed + 1) * 3) / 3 + 0.004 * fbm(p * 45, 2, seed=seed + 2)


B1, B2 = fracture((0.24, 0.10, 1), 0.345, 41), fracture((-0.20, 0.16, 1), 0.700, 51)


def broken(part, budget, chips):
    dz = FOOT[part]

    def sdf():
        cuts = [B1] if part == 'base' else [lambda p: 0.004 - B1(p), B2] if part == 'middle' else [lambda p: 0.004 - B2(p)]
        f, up = whole(), V((0, 0, dz))
        rng = np.random.default_rng(len(part))
        crust = [sphere((0.147 * np.cos(a), 0.147 * np.sin(a), h), s) for a, h, s in zip(rng.uniform(0, 1.9, 11) + len(part), dz + rng.uniform(0.03, 0.22, 11), rng.uniform(0.008, 0.017, 11))]
        solid = bites(U(weathered(f, 0.008, 9, 4), *crust, k=0.008), [(V(c) , r) for c, r in chips], rough=0.4, seed=6)
        body = lambda p: np.max([solid(p)] + [c(p) * 0.8 for c in cuts], axis=0)
        tag('break', lambda p: np.min([np.abs(c(p + up)) for c in cuts], axis=0) - 0.003)
        tag('crust', lambda p: U(*crust)(p + up) - 0.003)
        return lambda p: body(p + up)

    def extra(pt):
        b = pt.tag('break')
        pt.where(b, 'fresh', rough=0.95)                                                 # the inside of the stone: pale, grains that catch the light, dark at the steps
        pt.blend(b * smooth01(fbm(pt.v * 38, 2, seed=2) / 0.15) * 0.75, 'fresh_lt').blend(b * smooth01((fbm(pt.v * 16, 3, seed=7) - 0.08) / 0.1) * 0.6, 'sandstone')
        pt.blend(b * np.clip(pt.cavity(0.008) * 1.5, 0, 1) * 0.8, 'sandstone_dk')
        w = smooth01((fbm(pt.v * 6.5, 4, seed=len(part)) - 0.13) / 0.05) * (1 - b)                  # the sea's rings: lichen, pale at the rim, and a green stain below
        pt.blend(w * 0.7, 'lichen').blend(w * smooth01((fbm(pt.v * 6.5, 4, seed=len(part)) - 0.22) / 0.05) * 0.8, 'algae')
        pt.where(pt.tag('crust'), 'barnacle', rough=0.9)
        pt.blend(pt.tag('crust') * np.clip(pt.cavity(0.01), 0, 1), 'wet')
    h = {'base': 0.375, 'middle': 0.42, 'top': 0.415}[part]
    return Model({'stone': EnvPiece(sdf=sdf, budget=budget, lo_step=0.0055, density=2.6, bounds=((-0.35, -0.35, -0.1), (0.35, 0.35, 0.55)), paint=stone('sandstone', mossy=0.35, lichen=0.1, streaks=0.3, seed=60 + len(part), ground=0.1, extra=extra))},
                 colliders=[box_col((0, 0, h / 2), (0.14, 0.14, h / 2 - 0.012))])


SMALL = ((-0.8, -0.8, -0.2), (0.8, 0.8, 2.7))
KIT = Kit('sacred', palette=PAL, texture_res=4096, style={
    'tone': dict(steps=3, strength=0.10, warm=0.03, light=(0, 0, 1), top=0.05), 'material': 'crystal',
    'pixel': dict(res=2048, colors=96, contrast=1.08, saturation=1.12), 'outline': dict(width=0.014, color=(0.05, 0.04, 0.05))}, models={
    'crystal_lingam': Model({
        'crystal': EnvPiece(sdf=crystal_body, budget=2600, lo_step=0.010, bounds=SMALL, paint=paint_crystal, mat='env_fungus'),
        'spires': EnvPiece(sdf=spires, low=lambda: cluster(True), cage=0.02, ray=0.05, lo_step=0.0065, bounds=SMALL, paint=paint_crystal, mat='env_fungus'),
        'gold': EnvPiece(sdf=collars, budget=2300, lo_step=0.0065, bounds=SMALL, paint=paint_metal, mat='env_fungus')},
        colliders=[box_col((0, 0, 0.35), (0.33, 0.33, 0.35)), box_col((0, 0, 0.96), (0.33, 0.33, 0.26)), box_col((0, 0, 1.78), (0.30, 0.30, 0.55))]),
    'crystal_seat': Model({'stone': EnvPiece(sdf=seat, budget=6500, lo_step=0.0135, bounds=((-2.0, -2.0, -0.4), (2.6, 2.0, 1.9)), paint=paint_seat)},
        colliders=[box_col((0, 0, 0.0), (1.52, 1.52, 0.22)), box_col((0, 0, 0.58), (1.05, 1.05, 0.40)), *[box_col((x * 0.845, y * 0.845, 1.17), (0.485 if x else 1.33, 0.485 if y else 1.33, 0.195)) for x, y in ((1, 0), (-1, 0), (0, 1), (0, -1))],
                   box_col((1.8, 0, 1.20), (0.48, 0.20, 0.14))]),
    'lingam_base': broken('base', 560, [((0.17, -0.12, 0.33), 0.075), ((-0.16, 0.15, 0.36), 0.05)]),
    'lingam_middle': broken('middle', 560, [((-0.15, -0.09, 0.36), 0.06), ((0.13, 0.10, 0.72), 0.07)]),
    'lingam_top': broken('top', 560, [((0.12, -0.11, 0.70), 0.06), ((-0.10, 0.07, 1.03), 0.07)]),
})
