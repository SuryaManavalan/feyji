"""Small precious things: what lies about to be found (render/PickupView.js), what is worn and what dresses the ship (render/WornView.js).
Finds hover, so their origin is their middle. Worn things are made at the size they are used and placed in code along the body or the hull:
  flowers and beads are strung (their origin is their middle, +Z is the way they face), armlets go round Z with a 0.050 m bore."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit.env import *
PAL = dict(ENV_PALETTE, **{
    'gold': (0.88, 0.62, 0.20), 'gold_dk': (0.50, 0.29, 0.08), 'gold_lt': (1.0, 0.87, 0.50), 'bronze': (0.58, 0.38, 0.19), 'bronze_dk': (0.25, 0.16, 0.09), 'verdigris': (0.27, 0.52, 0.43), 'brass': (0.80, 0.58, 0.24),
    'ruby': (0.70, 0.07, 0.11), 'carnelian': (0.74, 0.20, 0.08), 'carnelian_lt': (0.95, 0.46, 0.18), 'etch': (0.96, 0.90, 0.78),
    'leafpage': (0.83, 0.70, 0.45), 'leafpage_dk': (0.55, 0.40, 0.21), 'board': (0.42, 0.15, 0.08), 'ink': (0.13, 0.08, 0.05), 'cord': (0.72, 0.18, 0.10),
    'green': (0.28, 0.45, 0.15), 'green_lt': (0.50, 0.63, 0.24), 'green_dk': (0.13, 0.25, 0.09), 'pep_red': (0.75, 0.18, 0.09), 'pep_dk': (0.16, 0.10, 0.08),
    'wax': (0.86, 0.58, 0.18), 'wax_dk': (0.50, 0.27, 0.07), 'honey': (1.0, 0.68, 0.14), 'shell': (0.34, 0.40, 0.27), 'shell_dk': (0.17, 0.20, 0.15), 'claw': (0.72, 0.33, 0.14), 'claw_lt': (0.93, 0.70, 0.45),
    'jack': (0.62, 0.56, 0.20), 'jack_dk': (0.34, 0.30, 0.10), 'jack_in': (0.98, 0.75, 0.22),
    'mari': (0.96, 0.50, 0.08), 'mari_dk': (0.72, 0.24, 0.04), 'mari_y': (0.99, 0.74, 0.16), 'mari_y_dk': (0.84, 0.44, 0.05), 'white': (0.97, 0.94, 0.84), 'white_dk': (0.76, 0.76, 0.58),
    'red_hand': (0.62, 0.13, 0.07), 'red_old': (0.55, 0.20, 0.11), 'red_dry': (0.42, 0.14, 0.09), 'red_wet': (0.74, 0.05, 0.05),
    'crimson': (0.62, 0.09, 0.08), 'crimson_dk': (0.38, 0.04, 0.06), 'teal': (0.06, 0.38, 0.44), 'teal_dk': (0.03, 0.20, 0.29), 'peagreen': (0.22, 0.55, 0.30), 'indigo': (0.10, 0.12, 0.38)})
use_palette(PAL)
ang, rad = (lambda p: np.arctan2(p[:, 1], p[:, 0])), (lambda p: np.hypot(p[:, 0], p[:, 1]))
ring = lambda n, r, z=0.0, a0=0.0: [(r * np.cos(a), r * np.sin(a), z, a) for a in a0 + 2 * np.pi * np.arange(n) / n]
X90, Y90 = rot((1, 0, 0), 90), rot((0, 1, 0), 90)


def gilt(col='gold', dark='gold_dk', lt='gold_lt', green=0.0, tagged=None, extra=None):
    """Worked metal: dark in the hollows, bright where hands rub it, green where they do not."""
    def rule(v, tags, faces=None):
        pt = Paint(v, tags, faces).fill(col, rough=0.4, metal=0.75)
        pt.blend(smooth01(fbm(v * 28, 3, seed=1) / 0.3 + 0.2) * 0.4, dark)
        c = np.clip(pt.cavity(0.006), 0, 1)
        if green:
            pt.blend(np.clip(c * 1.2 + smooth01((fbm(v * 22, 3, seed=6) - 0.12) / 0.12), 0, 1) * green, 'verdigris')
        pt.blend(c * 0.75, dark).blend(np.clip(pt.ridge(0.006), 0, 1) * 0.8, lt)
        for t, (k, m) in (tagged or {}).items():
            pt.where(pt.tag(t), k, metal=m, rough=0.4)
        if extra:
            extra(pt)
        return pt.out()
    return rule


def flesh(col, dark, lt, tagged=None, extra=None, scale=24):
    def rule(v, tags, faces=None):
        pt = Paint(v, tags, faces).fill(col, rough=0.8)
        pt.blend(smooth01(fbm(v * scale, 3, seed=2) / 0.3 + 0.3) * 0.5, dark)
        for t, (a, b) in (tagged or {}).items():
            m = pt.tag(t)
            pt.where(m, a, rough=0.8)
            pt.blend(m * smooth01(fbm(v * scale * 1.6, 2, seed=3) / 0.25 + 0.3) * 0.7, b)
        pt.blend(np.clip(pt.cavity(0.006), 0, 1) * 0.7, dark).blend(np.clip(pt.ridge(0.006), 0, 1) * 0.6 * (1 - sum(pt.tag(t) * 1.0 for t in (tagged or {})) if tagged else 1), lt)
        if extra:
            extra(pt)
        return pt.out()
    return rule


# ---- finds
def coin():
    """Struck by hand, not quite round: a tiger's face on one side, a lotus on the other, a ring of dots."""
    d = turned([(0.0, -0.0085), (0.072, -0.0085), (0.077, -0.004), (0.077, 0.004), (0.072, 0.0085), (0.0, 0.0085)])
    disc = displace(d, lambda p: 0.0028 * fbm(p * 26, 2, seed=3) + 0.0035 * np.cos(ang(p) * 2 + 0.6))
    dots = [sphere((x, y, s * 0.0085), 0.0034) for s in (-1, 1) for x, y, z, a in ring(22, 0.0635)]
    e = lambda x, y, rx, ry, h=0.005: ellipsoid((x, y, 0.0085), (rx, ry, h))
    tiger = SUB(U(e(0, 0, 0.034, 0.031), e(-0.026, 0.030, 0.012, 0.012), e(0.026, 0.030, 0.012, 0.012), e(0, -0.016, 0.020, 0.014, 0.0085), k=0.003),
                U(*[sphere((s * 0.013, 0.006, 0.0155), 0.0062) for s in (-1, 1)], *[capsule((s * 0.010, -0.015, 0.0175), (s * 0.018, -0.022, 0.0155), 0.0020) for s in (-1, 1)], *[capsule((s * 0.004, 0.018 + 0.006 * i, 0.0145), (s * 0.015, 0.021 + 0.006 * i, 0.0135), 0.0018) for s in (-1, 1) for i in (0, 1)]))
    lotus = U(*[ellipsoid((x, y, -0.0085), (0.021, 0.0085, 0.005), rot((0, 0, 1), np.degrees(a))) for x, y, z, a in ring(8, 0.029)], sphere((0, 0, -0.0085), 0.010))
    return moved(U(disc, *dots, tiger, lotus, k=0.0012), X90)


def bead():
    """Etched carnelian, long and barrel-shaped, white lines burnt into it, a gold cap at each end."""
    body = turned([(0.020, -0.066), (0.046, -0.052), (0.063, -0.022), (0.066, 0.0), (0.063, 0.022), (0.046, 0.052), (0.020, 0.066)], 0)
    body = displace(body, lambda p: 0.0016 * np.abs(np.cos(ang(p) * 5)))
    caps = [displace(turned([(0.018, s * 0.080), (0.030, s * 0.074), (0.046, s * 0.054), (0.049, s * 0.050), (0.030, s * 0.052)][::s]), lambda p: -0.003 * np.abs(np.cos(ang(p) * 6))) for s in (-1, 1)]
    grain = [sphere((x, y, s * 0.050), 0.0042) for s in (-1, 1) for x, y, z, a in ring(16, 0.0475)]
    tag('cap', offset(U(*caps, *grain), 0.002))
    return SUB(U(body, *caps, *grain, k=0.001), capsule((0, 0, -0.1), (0, 0, 0.1), 0.011))


def bead_paint(v, tags, faces=None):
    pt = Paint(v, tags, faces).fill('carnelian', rough=0.3)
    z, a = v[:, 2], ang(v)
    pt.blend(smooth01(fbm(v * np.array([14, 14, 40]), 3, seed=4) / 0.25 + 0.35) * 0.75, 'carnelian_lt')
    pt.blend(smooth01((fbm(v * 20, 3, seed=8) - 0.1) / 0.15) * 0.5, 'ruby')
    zig = np.abs(((a / (2 * np.pi) * 7) % 1.0) - 0.5) * 2
    line = (np.abs(np.abs(z) - 0.034) < 0.0028) | (np.abs(np.abs(z) - 0.042) < 0.0018) | (np.abs(np.abs(z) - 0.024 * zig) < 0.0034)
    pt.blend(line * 0.92, 'etch')
    c = pt.tag('cap')
    pt.where(c, 'gold', rough=0.4, metal=0.75)
    pt.blend(c * np.clip(pt.cavity(0.005), 0, 1), 'gold_dk').blend(c * np.clip(pt.ridge(0.005), 0, 1) * 0.8, 'gold_lt')
    return pt.out()


def bell(k=1.0, handle=True):
    """A small temple bell: lotus on its shoulder, two cords, a flared lip; the loop is a bull lying down, as on Shiva's bells."""
    out = turned([(0.0, 0.092), (0.040, 0.088), (0.062, 0.070), (0.070, 0.040), (0.074, 0.0), (0.086, -0.045), (0.110, -0.078), (0.113, -0.090), (0.0, -0.090)])
    out = displace(out, petals(9, 0.036, 0.086, 0.0065))
    inn = turned([(0.0, 0.070), (0.050, 0.055), (0.060, 0.0), (0.074, -0.050), (0.098, -0.10), (0.0, -0.10)])
    cords = [torus((0, 0, z), r, 0.0045) for z, r in ((0.026, 0.0715), (0.016, 0.0725), (-0.052, 0.090))]
    beads = [sphere((x, y, z), 0.0055) for x, y, z, a in ring(18, 0.0785, -0.018)]
    clap = U(capsule((0, 0, 0.07), (0.010, 0, -0.082), 0.0055), sphere((0.011, 0, -0.092), 0.019))
    bull = U(ellipsoid((0, 0, 0.116), (0.038, 0.020, 0.018)), ellipsoid((0.012, 0, 0.134), (0.014, 0.012, 0.013)), ellipsoid((0.038, 0, 0.138), (0.017, 0.0115, 0.0125)), *[tube([(0.036, s * 0.007, 0.148, 0.0045), (0.038, s * 0.016, 0.158, 0.0038), (0.044, s * 0.013, 0.168, 0.0018)]) for s in (-1, 1)],
             torus((-0.012, 0, 0.140), 0.017, 0.0055, R=X90), turned([(0.030, 0.088), (0.034, 0.094), (0.030, 0.104), (0.0, 0.104)]), k=0.005) if handle else torus((0, 0, 0.108), 0.020, 0.0065, R=X90)
    f = U(SUB(out, inn), *cords, *beads, bull, clap, k=0.002)
    return f if k == 1 else lambda p: f(p / k) * k


def page():
    """A palm-leaf book: six long leaves between painted boards, tied with a red cord, the top leaf slipped out and written on."""
    R = lambda d: rot((0, 0, 1), d)
    leaves = [box((0.004 * (i % 3 - 1), 0.003 * (i % 2), -0.024 + 0.0072 * i), (0.168 + 0.004 * (i % 2), 0.041, 0.0026), 0.0015, R(1.2 * (i % 3 - 1))) for i in range(6)]
    slip = displace(box((0.055, -0.022, 0.0215), (0.170, 0.039, 0.0028), 0.0015, R(-9)), lambda p: 0.0035 * np.sin(p[:, 0] * 14))
    board = box((0, 0, -0.034), (0.178, 0.046, 0.0065), 0.004)
    top = moved(box((0, 0, 0), (0.178, 0.046, 0.0065), 0.004), rot((0, 0, 1), 5) @ rot((1, 0, 0), 14), (-0.018, 0.030, 0.038))
    cord = [tube([(x, -0.050, -0.030, 0.0042), (x, -0.047, -0.044, 0.0042), (x, 0.047, -0.044, 0.0042), (x + 0.01, 0.058, -0.004, 0.0042), (x + 0.004, 0.050, 0.054, 0.0042), (x - 0.004, -0.018, 0.034, 0.0042), (x, -0.052, 0.018, 0.0042), (x, -0.050, -0.030, 0.0042)]) for x in (-0.062,)]
    end = tube([(-0.062, -0.052, 0.0, 0.004), (-0.080, -0.078, -0.020, 0.004), (-0.066, -0.092, -0.050, 0.0036), (-0.082, -0.090, -0.078, 0.003)])
    tag('board', offset(U(board, top), 0.0014)); tag('cord', offset(U(*cord, end), 0.0014)); tag('slip', offset(slip, 0.0010))
    return U(*leaves, slip, board, top, *cord, end)


def page_paint(v, tags, faces=None):
    pt = Paint(v, tags, faces).fill('leafpage', rough=0.85)
    pt.blend(smooth01(fbm(v * np.array([6, 60, 60]), 3, seed=4) / 0.3 + 0.3) * 0.55, 'leafpage_dk')
    s, b = pt.tag('slip'), pt.tag('board')
    q = (v - [0.055, -0.022, 0]) @ rot((0, 0, 1), -9)
    row, col = q[:, 1] / 0.0125, q[:, 0] / 0.0075
    glyph = np.sin(np.floor(col) * 12.9 + np.floor(row + 0.5) * 78.2) * 43758.5
    pt.blend(s * (np.abs(row - np.round(row)) < 0.27) * ((glyph % 1.0) > 0.30) * (np.abs(q[:, 0]) < 0.150) * (np.abs(np.abs(q[:, 0]) - 0.080) > 0.010) * (np.abs(q[:, 1]) < 0.030) * 0.9, 'ink')
    pt.where(b, 'board', rough=0.6)
    u = np.abs(v[:, 0]) / 0.178
    fl = np.abs(((v[:, 0] / 0.044) % 1.0) - 0.5) * 2
    pt.blend(b * ((np.abs(v[:, 1] - 0.03 * (v[:, 2] > 0)) - 0.012 * (1 - fl) < 0.004) & (u < 0.93)) * 0.9, 'gold').blend(b * smooth01((fbm(v * 26, 3, seed=9) - 0.12) / 0.1) * 0.6, 'wood_lt')
    pt.where(pt.tag('cord'), 'cord', rough=0.8)
    pt.blend(np.clip(pt.cavity(0.004), 0, 1) * 0.6, 'ink')
    return pt.out()


def leaf(at, d, up, L, w, curl=0.25):
    """One leaf: a thin bowed blade with a midrib, from `at` along d."""
    at, d = np.array(at, float), nrm(np.array(d, float)); s = nrm(np.cross(up, d)); n = np.cross(d, s)

    def f(p):
        q = p - at
        t = np.clip((q @ d) / L, 0, 1); x = np.abs(q @ s); z = q @ n + curl * L * t * t - 0.12 * x
        half = w * np.sin(np.pi * t ** 0.75) ** 0.8 + 0.0015
        return np.maximum(np.maximum(x - half, np.abs(z) - 0.0024 - 0.0028 * np.exp(-(x / 0.004) ** 2)), np.abs((q @ d) / L - 0.5) * L - L / 2) * 0.7
    return f


def pepper():
    rng = np.random.default_rng(2)
    stems, corns = [], [[], [], []]
    for j, (dx, dy, n, L) in enumerate(((-0.055, 0.01, 17, 0.20), (0.015, -0.03, 20, 0.24), (0.070, 0.03, 13, 0.16))):
        P = [(dx * 0.3, dy * 0.3, 0.135, 0.005), (dx * 0.8, dy, 0.095, 0.0045), (dx * 1.05, dy * 1.2, 0.095 - L * 0.5, 0.004), (dx * 0.95, dy * 1.2, 0.095 - L, 0.003)]
        stems.append(tube(P)); S = spline(P, 10)
        for i in range(n * 2):
            c = S[int(5 + (len(S) - 8) * i / (n * 2))][:3]; a = i * 2.4
            r = rng.uniform(0.0125, 0.0165)
            corns[rng.choice(3, p=(0.45, 0.35, 0.20))].append(sphere(c + [np.cos(a) * 0.017, np.sin(a) * 0.017, 0], r))
    vine = tube([(-0.13, 0.02, 0.120, 0.008), (-0.04, 0, 0.142, 0.009), (0.05, 0.01, 0.136, 0.008), (0.135, -0.01, 0.160, 0.005)])
    lv = [leaf((-0.05, 0, 0.142), (-0.75, -0.45, 0.35), (0, 0, 1), 0.125, 0.043), leaf((0.04, 0, 0.140), (0.55, -0.75, 0.30), (0, 0, 1), 0.135, 0.047), leaf((0.0, 0, 0.142), (0.1, 0.85, 0.35), (0, 0, 1), 0.120, 0.041)]
    tag('red', offset(U(*corns[1]), 0.0018)); tag('dark', offset(U(*corns[2]), 0.0018)); tag('stem', offset(U(vine, *stems), 0.0012)); tag('corn', offset(U(*corns[0]), 0.0018))
    return U(vine, *stems, *lv, *corns[0], *corns[1], *corns[2])


def honey():
    """Wild comb, a half moon built round a branch: cells on both faces, a torn edge, honey running down."""
    k = lambda p: (p[:, 0] / 0.155) ** 2 + (np.minimum(p[:, 2] - 0.075, 0) / 0.185) ** 2
    slabf = lambda p: np.maximum(np.maximum((np.sqrt(k(p)) - 1) * 0.13 + 0.010 * fbm(p * 18, 3, seed=4), np.abs(p[:, 1]) - 0.034 + 0.016 * k(p)), p[:, 2] - 0.095)

    def cells(p):
        x, z = p[:, 0] / 0.0215, p[:, 2] / 0.0186
        r = np.round(z); dx = np.abs(x + 0.5 * (r % 2) - np.round(x + 0.5 * (r % 2))) * 0.0215; dz = np.abs(z - r) * 0.0186
        cap = (np.sin(np.round(x) * 91.7 + r * 47.3) * 437.5 % 1.0) < 0.28
        return 0.009 * smooth01((0.0082 - np.hypot(dx, dz)) / 0.003) * (np.abs(p[:, 1]) > 0.012) * (~cap | (p[:, 2] < 0.0))
    comb = displace(slabf, cells)
    branch = displace(tube([(-0.205, 0.0, 0.105, 0.016), (-0.06, 0.01, 0.112, 0.019), (0.08, -0.005, 0.106, 0.018), (0.215, 0.01, 0.128, 0.013)]), lambda p: 0.003 * fbm(p * np.array([20, 70, 70]), 2, seed=2))
    twig = tube([(0.09, 0, 0.115, 0.009), (0.12, -0.03, 0.150, 0.006), (0.150, -0.04, 0.172, 0.004)])
    drip = U(*[tube([(x, y, z + 0.060, 0.008), (x, y * 1.05, z + 0.02, 0.0065), (x, y, z, 0.0105)]) for x, y, z in ((0.02, -0.032, -0.128), (-0.048, -0.028, -0.092), (0.072, 0.024, -0.070), (-0.01, 0.022, -0.140))], ellipsoid((0.0, -0.030, -0.045), (0.065, 0.010, 0.050)), k=0.012)
    tag('branch', offset(U(branch, twig), 0.0015)); tag('honey', offset(drip, 0.0015))
    return U(comb, branch, twig, drip, k=0.004)


def crab():
    """A mud crab, claws up: broad spined shell, one claw bigger than the other."""
    shell = displace(ellipsoid((0, 0.01, 0), (0.118, 0.080, 0.042)), lambda p: 0.004 * fbm(p * 34, 2, seed=5) - 0.004 * np.exp(-((np.abs(p[:, 0]) - 0.035) / 0.010) ** 2) * (p[:, 2] > 0))
    spines = [cone((s * (0.045 + 0.018 * i), -0.066 + 0.011 * i * i * 0.6, 0.004), (s * (0.052 + 0.021 * i), -0.082 + 0.011 * i * i * 0.6, 0.007), 0.0075, 0.0015) for s in (-1, 1) for i in range(4)]
    eyes = [U(capsule((s * 0.022, -0.068, 0.012), (s * 0.026, -0.082, 0.030), 0.0050), sphere((s * 0.026, -0.083, 0.033), 0.0085)) for s in (-1, 1)]
    legs = [tube([(s * 0.085, 0.004 + 0.027 * i, -0.008, 0.0125), (s * (0.150 + 0.008 * i), 0.006 + 0.040 * i, 0.028, 0.0110), (s * (0.186 + 0.006 * i), 0.010 + 0.048 * i, -0.012, 0.0080), (s * (0.196 + 0.004 * i), 0.012 + 0.052 * i, -0.055, 0.0025)]) for s in (-1, 1) for i in range(3)]
    claws, tips = [], []
    for s, k in ((-1, 1.0), (1, 1.32)):
        arm = tube([(s * 0.075, -0.040, 0.0, 0.017), (s * 0.135, -0.072, 0.016, 0.018), (s * 0.132, -0.112, 0.036, 0.016 * k)])
        c = np.array((s * 0.118, -0.135, 0.050)); d = nrm(np.array((-s * 0.55, -0.55, 0.55))); u = nrm(np.array((s * 0.4, -0.2, 0.7)))
        palm = tube([(*c, 0.020 * k), (*(c + d * 0.035 * k), 0.029 * k), (*(c + d * 0.065 * k), 0.024 * k)])
        t1 = tube([(*(c + d * 0.060 * k + u * 0.012 * k), 0.015 * k), (*(c + d * 0.100 * k + u * 0.018 * k), 0.010 * k), (*(c + d * 0.128 * k + u * 0.002), 0.003)])
        t2 = tube([(*(c + d * 0.055 * k - u * 0.014 * k), 0.012 * k), (*(c + d * 0.090 * k - u * 0.024 * k), 0.009 * k), (*(c + d * 0.120 * k - u * 0.008), 0.003)])
        claws += [arm, palm]; tips += [t1, t2]
    tag('eye', offset(U(*[sphere((s * 0.026, -0.083, 0.033), 0.0085) for s in (-1, 1)]), 0.0015)); tag('tip', offset(U(*tips), 0.0015)); tag('claw', offset(U(*claws, *legs), 0.0015))
    return U(U(shell, *spines, k=0.004), *eyes, *legs, U(*claws, *tips, k=0.006), k=0.004)


def jackfruit():
    """Ripe, one side torn open on the yellow flesh."""
    body = ellipsoid((0, 0, 0), (0.118, 0.112, 0.168))
    n = 150
    i = np.arange(n) + 0.5; z = 1 - 2 * i / n; a = np.pi * (1 + 5 ** 0.5) * i
    D = np.stack([np.cos(a) * np.sqrt(1 - z * z), np.sin(a) * np.sqrt(1 - z * z), z], 1)

    def knobs(p):
        u = p / np.array([0.118, 0.112, 0.168]); u = u / np.maximum(np.linalg.norm(u, axis=1), 1e-6)[:, None]
        return -0.0135 * np.clip(1 - np.arccos(np.clip((u @ D.T).max(1), -1, 1)) / 0.155, 0, 1)
    whole = displace(body, knobs)
    cut = ellipsoid((0.075, -0.115, -0.035), (0.075, 0.060, 0.095), rot((0, 0, 1), 32))
    bulbs = [ellipsoid(c, (0.020, 0.019, 0.030)) for c in ((0.050, -0.066, -0.070), (0.072, -0.050, -0.030), (0.036, -0.078, -0.022), (0.060, -0.062, 0.018), (0.028, -0.084, 0.022), (0.083, -0.036, -0.066))]
    stem = tube([(0, 0, 0.16, 0.016), (0.008, 0, 0.198, 0.013), (0.030, 0.004, 0.228, 0.013)])
    lf = [leaf((0.016, 0, 0.206), (-0.9, 0.2, 0.25), (0, 0, 1), 0.125, 0.034), leaf((0.018, 0, 0.206), (0.5, 0.8, 0.2), (0, 0, 1), 0.110, 0.031)]
    tag('flesh', offset(U(*bulbs), 0.0025)); tag('pith', lambda p: np.abs(cut(p)) - 0.004); tag('leaf', offset(U(*lf), 0.0015)); tag('stem', offset(stem, 0.002))
    return U(SUB(whole, cut, k=0.006), *bulbs, stem, *lf, k=0.003)


# ---- strung on garlands
def marigold():
    """Ruffled, near a ball; r about 0.05."""
    P = [ellipsoid((0, 0, 0), (0.030, 0.030, 0.024))]
    for j, (n, r, z, tilt, L) in enumerate(((13, 0.034, -0.008, 8, 0.0165), (12, 0.029, 0.005, 38, 0.0155), (9, 0.020, 0.0165, 62, 0.0135), (5, 0.009, 0.0235, 82, 0.0105))):
        for x, y, _, a in ring(n, r, 0, 0.35 * j):
            P.append(ellipsoid((x, y, z), (L, 0.0098, 0.0042), rot((0, 0, 1), np.degrees(a)) @ rot((0, 1, 0), -tilt)))
    return displace(U(*P, k=0.002), lambda p: 0.0012 * np.sin(ang(p) * 40))


def flower_paint(col, dark):
    def rule(v, tags, faces=None):
        pt = Paint(v, tags, faces).fill(col, rough=0.85)
        r = np.linalg.norm(v, axis=1)
        pt.blend(np.clip(1.15 - r / 0.040, 0, 1) * 0.7, dark).blend(np.clip(pt.cavity(0.006) * 1.6, 0, 1), dark).blend(np.clip(pt.ridge(0.004), 0, 1) * 0.5, 'white')
        return pt.out()
    return rule


def jasmine():
    """Five buds and one open flower, tied in a bunch as garland makers do."""
    buds = [U(capsule((0.012 * np.cos(a), 0.012 * np.sin(a), -0.014), (0.030 * np.cos(a), 0.030 * np.sin(a), 0.006), 0.0042), ellipsoid((0.036 * np.cos(a), 0.036 * np.sin(a), 0.013), (0.013, 0.0085, 0.0085), rot((0, 0, 1), np.degrees(a)) @ rot((0, 1, 0), -38))) for x, y, z, a in ring(6, 1)]
    star = [ellipsoid((x, y, 0.024 + 0.003 * (i % 2)), (0.0165, 0.0080, 0.0030), rot((0, 0, 1), np.degrees(a)) @ rot((0, 1, 0), -14)) for i, (x, y, z, a) in enumerate(ring(6, 0.0165, 0, 0.4))]
    green = U(ellipsoid((0, 0, -0.012), (0.020, 0.020, 0.012)), leaf((0.01, 0, -0.012), (1, 0.3, 0.1), (0, 0, 1), 0.045, 0.012), leaf((-0.01, 0, -0.012), (-1, 0.4, 0.1), (0, 0, 1), 0.045, 0.012))
    tag('green', offset(green, 0.0014)); tag('heart', sphere((0, 0, 0.028), 0.0065))
    return U(*buds, *star, sphere((0, 0, 0.024), 0.007), green, k=0.0015)


def mango_leaf():
    """For the garland on the bow (a toran): it hangs down from its string."""
    return displace(leaf((0, 0, 0), (0, 0, -1), (0, 1, 0), 0.30, 0.036, 0.10), lambda p: -0.0012 * np.abs(np.sin((p[:, 2] - np.abs(p[:, 0]) * 0.8) * 190)))


def tassel():
    """What hangs at the middle of a garland: a gilt bud over a skirt of flowers."""
    cap = displace(turned([(0.0, 0.034), (0.008, 0.032), (0.018, 0.020), (0.021, 0.008), (0.016, 0.0), (0.0, 0.0)]), lambda p: -0.0025 * np.abs(np.cos(ang(p) * 4)))
    skirt = displace(turned([(0.0, 0.002), (0.016, 0.0), (0.027, -0.026), (0.029, -0.050), (0.020, -0.056), (0.0, -0.052)]), lambda p: 0.005 * np.abs(np.sin(ang(p) * 7)) + 0.0025 * np.sin(p[:, 2] * 320))
    tag('cap', offset(cap, 0.001))
    return U(cap, skirt, k=0.001)


# ---- worn
def armlet(gold):
    """Round Z, bore 0.050. Bronze: a twisted hoop whose ends are two cobras' heads. Gold: three cords and a crest like a temple's gable, with a ruby."""
    R = 0.0555
    if not gold:
        P = [(R * np.cos(a), R * np.sin(a), 0.030 * (a / np.pi - 1.0), 0.0062) for a in np.linspace(-0.5, 2 * np.pi + 0.5, 46)]
        coil = displace(chain([p[:3] for p in P], [p[3] for p in P]), lambda p: -0.0016 * np.sin(ang(p) * 34 + p[:, 2] * 400))
        heads = [U(ellipsoid((R * np.cos(a) + 0.003, R * np.sin(a), z + s * 0.006), (0.0065, 0.0115, 0.0135)), ellipsoid((R * np.cos(a) + 0.009, R * np.sin(a), z + s * 0.016), (0.0075, 0.0060, 0.0070)), k=0.004) for a, z, s in ((-0.5, P[0][2], -1), (0.5, P[-1][2], 1))]
        return U(coil, *heads, k=0.003)
    hoops = [displace(torus((0, 0, z), R, r), lambda p: -0.0014 * np.abs(np.sin(ang(p) * 26 + p[:, 2] * 260))) for z, r in ((-0.018, 0.0052), (0.0, 0.0068), (0.018, 0.0052))]
    band = SUB(turned([(R + 0.001, -0.019), (R + 0.001, 0.019)]), turned([(R - 0.006, -0.03), (R - 0.006, 0.03)]))

    def crest(p):
        y, z = np.abs(p[:, 1]), p[:, 2]
        t = np.clip((z + 0.024) / 0.078, 0, 1)
        half = 0.030 * np.sqrt(np.clip(1 - t ** 1.6, 0, 1)) * (1 + 0.10 * np.sin(t * 26))
        x0 = np.sqrt(np.maximum((R + 0.005) ** 2 - y * y, 0))
        return np.maximum(np.maximum(y - half, np.abs(z - 0.015) - 0.040), np.abs(p[:, 0] - x0) - 0.0045 - 0.003 * np.exp(-((y - half * 0.8) / 0.0035) ** 2)) * 0.8
    gem = ellipsoid((R + 0.011, 0, 0.002), (0.0070, 0.0115, 0.0140))
    small = [sphere((R + 0.0085, y, z), 0.0042) for y, z in ((0, 0.026), (-0.013, 0.013), (0.013, 0.013), (0, 0.038))]
    drops = [sphere((x, y, -0.0275), 0.0045) for x, y, z, a in ring(18, R)]
    tag('gem', offset(U(gem, *small[:3]), 0.0010))
    return U(*hoops, band, crest, torus((R + 0.009, 0, 0.002), 0.0135, 0.0024, R=Y90), gem, *small, *drops, k=0.0015)


def small_bead():
    return displace(turned([(0.0045, -0.013), (0.0115, -0.009), (0.0145, 0.0), (0.0115, 0.009), (0.0045, 0.013)]), lambda p: 0.0009 * np.abs(np.cos(ang(p) * 4)))


def spacer():
    return U(torus((0, 0, 0), 0.0075, 0.0035), *[sphere((x, y, 0), 0.0032) for x, y, z, a in ring(8, 0.0110)], k=0.001)


def amulet():
    """The middle of the string of beads: a tiger's claw set in gold."""
    claw = tube([(-0.004, 0, 0.004, 0.0085), (-0.008, -0.002, -0.016, 0.0080), (-0.002, -0.003, -0.034, 0.0050), (0.010, -0.003, -0.044, 0.0012)])
    cap = U(displace(turned([(0.0, 0.016), (0.009, 0.013), (0.0125, 0.003), (0.0115, -0.006), (0.0, -0.006)]), lambda p: -0.0016 * np.abs(np.cos(ang(p) * 5))), torus((0, 0, 0.0195), 0.0055, 0.0024, R=X90), torus((0, 0, -0.005), 0.0115, 0.0024), k=0.0015)
    tag('claw', offset(claw, 0.0008))
    return U(claw, cap, k=0.001)


# ---- on the ship
def deck_lamp():
    """A brass oil lamp for the rail: lotus foot, knotted stem, a bowl with four spouts and a goose on top. The flames stand at the spouts."""
    f = turned([(0.115, 0), (0.118, 0.022), (0.085, 0.045), (0.045, 0.060), (0.030, 0.085), (0.052, 0.115), (0.030, 0.145), (0.024, 0.250), (0.044, 0.275), (0.024, 0.300), (0.022, 0.400), (0.046, 0.430), (0.034, 0.455), (0.090, 0.490), (0.145, 0.525), (0.150, 0.545), (0.130, 0.548), (0.105, 0.525), (0.030, 0.520), (0.022, 0.600), (0.034, 0.612), (0.0, 0.622)])
    f = displace(displace(f, petals(10, 0.012, 0.058, 0.010)), petals(12, 0.462, 0.530, 0.008))
    lips = [SUB(ellipsoid((x, y, 0.538), (0.050, 0.028, 0.020), rot((0, 0, 1), np.degrees(a))), ellipsoid((x * 1.02, y * 1.02, 0.556), (0.040, 0.018, 0.018), rot((0, 0, 1), np.degrees(a)))) for x, y, z, a in ring(4, 0.150, 0, np.pi / 4)]
    goose = U(ellipsoid((-0.004, 0, 0.660), (0.050, 0.029, 0.031)), tube([(0.034, 0, 0.672, 0.016), (0.056, 0, 0.700, 0.012), (0.044, 0, 0.732, 0.011), (0.056, 0, 0.750, 0.0125)]), cone((0.062, 0, 0.750), (0.092, 0, 0.744), 0.0075, 0.003),
              *[tube([(-0.030, s * 0.010, 0.664, 0.013), (-0.066, s * 0.014, 0.690, 0.010), (-0.080, s * 0.010, 0.722, 0.006), (-0.066, s * 0.008, 0.738, 0.003)]) for s in (-1, 0, 1)], *[ellipsoid((-0.004, s * 0.026, 0.664), (0.036, 0.009, 0.020)) for s in (-1, 1)], k=0.006)
    chain_ = [torus((0.15 * np.cos(a), 0.15 * np.sin(a), 0.505), 0.010, 0.003, R=rot((0, 0, 1), np.degrees(a)) @ X90) for a in np.arange(4) * np.pi / 2]
    goose = U(goose, capsule((0, 0, 0.60), (-0.002, 0, 0.655), 0.013), k=0.008)
    drops = [ellipsoid((0.15 * np.cos(a), 0.15 * np.sin(a), 0.480), (0.009, 0.009, 0.016)) for a in np.arange(4) * np.pi / 2]
    return U(f, *lips, goose, *chain_, *drops, k=0.004)


def mast_bells():
    """A collar of rope round the mast (bore 0.24) with six bells of three sizes on cords."""
    cord = [displace(torus((0, 0, z), 0.262, 0.019), lambda p: -0.004 * np.abs(np.sin(ang(p) * 30 + p[:, 2] * 90))) for z in (0.03, -0.005)]
    knots, hang, bells = [], [], []
    for i, (x, y, z, a) in enumerate(ring(6, 0.275)):
        k, dz = (1.25, 0.95, 1.10)[i % 3], (-0.26, -0.20, -0.36)[i % 3]
        knots.append(ellipsoid((x, y, 0.012), (0.034, 0.034, 0.042)))
        out = np.array((np.cos(a), np.sin(a), 0)) * 0.06
        hang.append(tube([(x, y, 0.0, 0.010), (x + out[0], y + out[1], -0.06, 0.009), (x + out[0], y + out[1], dz + 0.13 * k, 0.008)]))
        bells.append(moved(bell(k, handle=False), rot((0, 0, 1), i * 40), (x + out[0], y + out[1], dz)))
    tag('rope', offset(U(*cord, *knots, *hang), 0.004))
    return U(*cord, *knots, *hang, *bells, k=0.003)


LEN = 4.6


def streamer(seed):
    """Swallow-tailed, 4.6 m, flying to -X from its hem at x = 0."""
    def fn(u, v):
        s = 2 * v - 1
        h = 0.36 * (1 - 0.42 * u) + 0.03 * np.sin(u * 5 + seed)
        x = -LEN * u * (1 - 0.24 * (1 - np.abs(s)) * np.clip(u * 1.6 - 0.6, 0, 1))
        return np.stack([x, 0 * u, s * h], 1)
    return sheet(fn, lo=(26, 4), hi=(420, 64), thick=0.012, ragged=0.004, seed=seed, relief=lambda u, v: 0.006 * np.sin(v * 9 + u * 40))


def streamer_paint(kind):
    def rule(v, tags, faces=None):
        u, h = -v[:, 0] / LEN, 0.36 * (1 + 0.42 * v[:, 0] / LEN) + 0.03 * np.sin(-v[:, 0] / LEN * 5 + (3 if kind == 'red' else 7))
        w = np.abs(v[:, 2]) / h                                             # 0 the middle .. 1 the hem
        x, z = -v[:, 0], v[:, 2]
        g, gd = ('crimson', 'crimson_dk') if kind == 'red' else ('teal', 'teal_dk')
        pt = Paint(v, tags, faces).fill(g, rough=0.9)
        pt.blend(smooth01(fbm(v * np.array([3, 1, 14]), 3, seed=3) / 0.3 + 0.2) * 0.5, gd)
        if kind == 'red':                                                   # lotus medallions between bars, a row of steps above and below
            k = (x / 0.46) % 1.0 - 0.5; r = np.hypot(k * 0.46, z) / (h * 0.60); a = np.arctan2(z, k * 0.46)
            pt.blend((r < 0.95) * (r > 0.84) * 0.9, 'gold').blend((r < 0.76 - 0.20 * np.abs(np.sin(a * 4))) * 0.95, 'mari_y').blend((r < 0.50 - 0.15 * np.abs(np.cos(a * 4))) * 0.9, 'crimson_dk').blend((r < 0.18) * 0.95, 'white')
            pt.blend((np.abs(np.abs(k) - 0.5) < 0.035) * (w < 0.78) * 0.9, 'gold')
            pt.blend((w > 0.78) * 0.8, 'indigo').blend((np.abs(w - 0.89 + 0.06 * np.sign(np.sin(x * 52))) < 0.035) * 0.9, 'mari_y')
        else:                                                               # rows of feather eyes, greener toward the tail
            pt.blend(np.clip(u * 1.3, 0, 1) * 0.6, 'peagreen')
            c, row = 0.17, 0.125; j = np.round(z / row); q = x / c + 0.5 * (j % 2); i = np.round(q); dx, dz = (q - i) * c, z - j * row
            r = np.hypot(dx * 0.95, dz * (1.15)) / 0.060; e = np.hypot(dx - 0.010, dz) / 0.060
            pt.blend((r < 1.12) * 0.9, 'gold').blend((r < 0.92) * 0.95, 'peagreen').blend((e < 0.60) * 0.95, 'teal').blend((e < 0.36) * 1.0, 'indigo')
        pt.blend((np.abs(w - 0.985) < 0.055) * 0.95, 'gold').blend((np.abs(w - 0.76) < 0.016) * 0.9, 'gold_lt')
        pt.blend((u < 0.018) * 1.0, 'rope').blend((u > 0.70) * (w * 0.24 + (1 - 0.24) - u < -0.0) * 0.0, 'gold')
        pt.blend(smooth01((fbm(v * np.array([5, 1, 9]), 4, seed=11) - 0.18) / 0.15) * 0.35, 'dust')      # sun and salt
        return pt.out()
    return rule


# ---- the story's
def leaf_lamp():
    """A lotus leaf folded up at its rim, with a clay lamp and a flower in it: floats on the water. Stands on z = 0."""
    def leafy(p):
        r, a = rad(p), ang(p)
        z = 0.012 + 1.9 * np.maximum(r - 0.085, 0) ** 1.6 + 0.007 * np.sin(a * 7) * (r / 0.17) ** 2
        edge = r - 0.168 - 0.007 * np.sin(a * 5 + 1)
        return np.maximum(np.abs(p[:, 2] - z) - 0.0035 - 0.0022 * np.exp(-(np.abs(((a / (2 * np.pi) * 11) % 1) - 0.5) * r / 0.010) ** 2), edge) * 0.6
    cup = SUB(turned([(0.0, 0.012), (0.030, 0.014), (0.046, 0.034), (0.044, 0.044), (0.0, 0.044)]), ellipsoid((0, 0, 0.048), (0.037, 0.037, 0.018)))
    lip = ellipsoid((0.044, 0, 0.040), (0.018, 0.013, 0.007))
    petals_ = [ellipsoid((-0.070 + 0.018 * np.cos(a), 0.052 + 0.018 * np.sin(a), 0.034), (0.020, 0.0095, 0.004), rot((0, 0, 1), np.degrees(a)) @ rot((0, 1, 0), -38)) for a in np.linspace(0, 2 * np.pi, 9)[:-1]]
    tag('clay', offset(U(cup, lip), 0.0018)); tag('petal', offset(U(*petals_), 0.0016)); tag('mid', sphere((-0.070, 0.052, 0.034), 0.010))
    return U(leafy, U(cup, lip, k=0.006), *petals_, sphere((-0.070, 0.052, 0.032), 0.008), k=0.0015)


def hand_stone():
    """A leaning slab beside the cage on the second island. Everybody who was locked in pressed a red hand on it. Its face looks to -y."""
    slab_ = box((0, 0.05, 0.62), (0.62, 0.15, 0.80), 0.06, rot((1, 0, 0), -9))
    f = bites(slab_, [((0.62, 0.0, 1.42), 0.30), ((-0.66, 0.1, 1.20), 0.20), ((0.70, 0.0, 0.15), 0.18)], rough=0.5, seed=4)
    return U(displace(weathered(f, 0.022, 4.0, 6), lambda p: 0.012 * np.round(fbm(p * np.array([2.2, 2.2, 5.5]), 3, seed=9) * 3) / 3), boulder((0.42, 0.34, 0.26), (0.52, -0.12, 0.05), seed=5), boulder((0.30, 0.26, 0.20), (-0.60, -0.08, 0.03), seed=8), k=0.02)


HANDS = [(x, z, t, k, c) for x, z, t, k, c in (
    (-0.40, 1.06, 14, 1.0, 0), (-0.21, 1.17, -6, 1.06, 1), (0.02, 1.10, 8, 0.94, 0), (0.22, 1.20, -16, 1.0, 2), (-0.44, 0.83, -10, 0.98, 1), (-0.24, 0.90, 20, 0.62, 0), (-0.05, 0.86, -4, 1.04, 2), (0.16, 0.94, 12, 0.97, 1), (0.37, 0.98, -12, 1.02, 0),
    (-0.42, 0.59, 6, 1.0, 2), (-0.20, 0.64, -18, 1.03, 0), (0.03, 0.61, 10, 0.60, 1), (0.19, 0.68, -8, 1.0, 0), (0.40, 0.73, 18, 0.95, 2), (-0.34, 0.36, -14, 0.96, 1), (-0.12, 0.40, 4, 1.05, 2), (0.10, 0.38, -10, 0.98, 1), (0.31, 0.45, 9, 1.0, 1), (-0.02, 1.32, 22, 0.9, 2), (-0.28, 1.34, -8, 1.0, 1), (0.43, 0.26, -20, 0.93, 2))]
OWN = (0.17, 0.155, 6, 1.02, 3)                                                                                     # the twenty-second: Maran's, still wet


def hand2(x, z, deg, k):
    """2D distance to an open hand of about 0.17 m, fingers up."""
    a = np.radians(deg); c, s = np.cos(a), np.sin(a)

    def f(u, w):
        p, q = ((u - x) * c + (w - z) * s) / k, (-(u - x) * s + (w - z) * c) / k
        d = np.hypot(np.maximum(np.abs(p) - 0.022, 0), np.maximum(np.abs(q) - 0.022, 0)) - 0.017
        for x0, z0, x1, z1, r in ((-0.030, 0.03, -0.043, 0.086, 0.0082), (-0.011, 0.035, -0.015, 0.106, 0.0088), (0.009, 0.035, 0.013, 0.102, 0.0088), (0.028, 0.03, 0.040, 0.080, 0.0078), (0.030, -0.018, 0.070, 0.022, 0.0095)):
            t = np.clip(((p - x0) * (x1 - x0) + (q - z0) * (z1 - z0)) / ((x1 - x0) ** 2 + (z1 - z0) ** 2), 0, 1)
            d = np.minimum(d, np.hypot(p - x0 - t * (x1 - x0), q - z0 - t * (z1 - z0)) - r)
        return d * k
    return f


def hands_paint(v, tags, faces=None):
    from charkit.paint import vertex_normals

    def extra(pt):
        front = (vertex_normals(v, faces)[:, 1] < -0.55) & (np.abs(v[:, 0]) < 0.6)
        rub = smooth01(fbm(v * 34, 3, seed=2) / 0.25 + 1.05)
        for x, z, t, k, c in (*HANDS, OWN):
            m = front * smooth01(-hand2(x, z, t, k * 1.36)(v[:, 0], v[:, 2]) / 0.006 + 0.5)
            pt.blend(m * (0.97 if c == 3 else rub * (1.0, 0.95, 0.85)[c]), ('red_hand', 'red_old', 'red_dry', 'red_wet')[c])
        drip = front * (np.abs(v[:, 0] - 0.15) < 0.006) * (v[:, 2] < 0.13) * (v[:, 2] > 0.02)
        pt.blend(drip * 0.9, 'crimson')
    return stone('karst', mossy=0.12, lichen=0.12, streaks=0.35, seed=14, ground=0.2, extra=extra, edge=0.3)(v, tags, faces)


S = lambda r: ((-r, -r, -r), (r, r, r))
P = lambda sdf, budget, paint, step, r, d=2.4: Model({'x': EnvPiece(sdf=sdf, budget=budget, lo_step=step, bounds=S(r), paint=paint, mat='env_fungus', density=d)})
brz = dict(col='bronze', dark='bronze_dk', lt='gold_lt', green=0.55)
dome = lambda rows, sides=9: (lambda: lathe(rows, sides))
FLOWER = [(0.018, -0.021), (0.044, -0.013), (0.049, -0.003), (0.043, 0.009), (0.031, 0.020), (0.014, 0.027)]
flower = lambda col, dark: Model({'x': EnvPiece(sdf=marigold, low=dome(FLOWER), crisp=False, cage=0.012, ray=0.030, lo_step=0.0014, bounds=S(0.07), paint=flower_paint(col, dark), mat='env_fungus', density=4.5)})
KIT = Kit('finds', palette=PAL, texture_res=4096, style={
    'tone': dict(steps=3, strength=0.12, warm=0.04, light=(0, 0, 1), top=0.05), 'glint': True,
    'pixel': dict(res=1024, colors=112, contrast=1.08, saturation=1.12), 'outline': dict(width=0.0055, color=(0.05, 0.035, 0.025))}, models={
    'coin': P(coin, 260, gilt(), 0.0019, 0.10, 3.2), 'bead': P(bead, 300, bead_paint, 0.0024, 0.11, 2.8), 'bell': P(bell, 900, gilt(**brz), 0.0026, 0.21), 'page': P(page, 620, page_paint, 0.0024, 0.26),
    'pepper': P(pepper, 1700, flesh('green', 'green_dk', 'green_lt', {'corn': ('green_lt', 'green'), 'red': ('pep_red', 'crimson_dk'), 'dark': ('pep_dk', 'ink'), 'stem': ('bark_lt', 'green')}), 0.0026, 0.27),
    'honey': P(honey, 900, flesh('wax', 'wax_dk', 'gold_lt', {'branch': ('bark', 'bark_dk'), 'honey': ('honey', 'mari')}), 0.0028, 0.29),
    'crab': P(crab, 1200, flesh('shell', 'shell_dk', 'claw_lt', {'claw': ('claw', 'shell'), 'tip': ('claw_lt', 'claw'), 'eye': ('ink', 'ink')}), 0.0026, 0.31),
    'jackfruit': P(jackfruit, 1100, flesh('jack', 'jack_dk', 'green_lt', {'flesh': ('jack_in', 'mari'), 'pith': ('white', 'jack_in'), 'leaf': ('green', 'green_dk'), 'stem': ('bark', 'bark_dk')}), 0.0030, 0.29),
    'marigold': flower('mari', 'mari_dk'), 'marigold_y': flower('mari_y', 'mari_y_dk'),
    'jasmine': P(jasmine, 260, flesh('white', 'white_dk', 'white', {'green': ('green', 'green_dk'), 'heart': ('mari_y', 'mari')}), 0.0015, 0.08, 3.2),
    'mango_leaf': P(mango_leaf, 60, flesh('green', 'green_dk', 'green_lt'), 0.0028, 0.33, 1.6), 'tassel': P(tassel, 220, flesh('mari', 'mari_dk', 'mari_y', {'cap': ('gold', 'gold_dk')}), 0.0017, 0.09, 3.0),
    'armlet_bronze': P(lambda: armlet(False), 700, gilt(**brz), 0.0015, 0.10, 3.0), 'armlet_gold': P(lambda: armlet(True), 900, gilt(tagged={'gem': ('ruby', 0.0)}), 0.0014, 0.10, 3.0),
    'small_bead': P(small_bead, 44, flesh('carnelian', 'ruby', 'carnelian_lt', scale=70), 0.0010, 0.03, 4.0), 'spacer': P(spacer, 60, gilt(), 0.0009, 0.03, 4.0), 'amulet': P(amulet, 200, flesh('gold', 'gold_dk', 'gold_lt', {'claw': ('bone', 'horn' if 'horn' in PAL else 'bark_lt')}, scale=60), 0.0012, 0.06, 4.0),
    'leaf_lamp': Model({'x': EnvPiece(sdf=leaf_lamp, budget=420, lo_step=0.0030, bounds=((-0.22, -0.22, -0.02), (0.22, 0.22, 0.16)), paint=flesh('green', 'green_dk', 'green_lt', {'clay': ('clay', 'clay_dk'), 'petal': ('white', 'ruby'), 'mid': ('mari_y', 'mari')}), mat='env_fungus', density=1.6)}),
    'hand_stone': Model({'x': EnvPiece(sdf=hand_stone, budget=620, lo_step=0.013, bounds=((-1.2, -0.8, -0.4), (1.2, 0.8, 1.8)), paint=hands_paint, mat='env_fungus', density=1.7)}, colliders=[box_col((0, 0.05, 0.62), (0.60, 0.17, 0.78))]),
    'deck_lamp': Model({'x': EnvPiece(sdf=deck_lamp, budget=1300, lo_step=0.0045, bounds=((-0.3, -0.3, -0.05), (0.3, 0.3, 0.85)), paint=gilt('brass', 'bronze_dk', 'gold_lt', green=0.2), mat='env_fungus', density=1.5)}),
    'mast_bells': Model({'x': EnvPiece(sdf=mast_bells, budget=2400, lo_step=0.0055, bounds=((-0.55, -0.55, -0.6), (0.55, 0.55, 0.12)), paint=gilt(**brz, tagged={'rope': ('rope', 0.0)}), mat='env_fungus', density=1.1)}),
    **{f'streamer_{k}': Model({'x': EnvPiece(surf=streamer(s), lo_step=0.02, cage=0.03, paint=streamer_paint(k), mat='env_fungus', density=0.42, crisp=False)}, sockets={'pin': ((0, 0, 0), (-1, 0, 0)), 'cloth': ((4.6, 0.42, 1.25), (0, 0, 0))}) for k, s in (('red', 3), ('peacock', 7))},
})
