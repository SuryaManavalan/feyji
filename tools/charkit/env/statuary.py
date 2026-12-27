"""Cast and carved figures for temples and ships: a peacock figurehead, lion-dragon (yali) fire siphons, a standing Murugan
in the manner of Chola bronzes, a small tiered shrine roof. Each returns an SDF (and leaves tags for its paint)."""
import numpy as np
from ..sdf import *
from ..humanoid import align_z, nrm
from ..garments import tag
from ..paint import Paint
from .shapes import *
from .patches import scales


def metal(col='gold', dark='gold_dk', soot=None, tagged=None, shine=0.75):
    """Gilt or bronze: bright on the edges, dark and greenish in the hollows. soot: pt -> 0..1; tagged: {tag: (colour, metal)};
    shine: how metallic; full metal goes black in the shade, as levels have no reflections."""
    def rule(v, tags, faces=None):
        pt = Paint(v, tags, faces).fill(col, rough=0.35, metal=shine)
        pt.blend(np.clip(fbm(v * 4.0, 3) * 1.6, 0, 1) * 0.45, dark)
        for t, (c, m) in (tagged or {}).items():
            pt.where(pt.tag(t), c, metal=m, rough=0.45)
        pt.blend(pt.cavity(0.03) * 0.8, 'grime')
        pt.blend(pt.ridge(0.03) * 0.5, (1.0, 0.90, 0.60))
        if soot is not None:
            w = np.clip(soot(pt), 0, 1)
            pt.blend(w * 0.9, 'char')
            pt.metal *= 1 - w
        return pt.out()
    return rule


class Peacock:
    """Neck and head rising from a ship's stem. path: (x, y, z, r) from the breast up to the head."""

    def __init__(self, path, head=1.0):
        self.S = spline(path, 9)
        P = self.S[:, :3]
        self.at = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
        self.h, self.k = P[-1], head
        self.fwd = np.array([np.cos(np.radians(-14)), 0, np.sin(np.radians(-14))])
        self.R = np.stack([self.fwd, [0, 1, 0], np.cross(self.fwd, [0, 1, 0])], 1)                        # head frame: x beak, z up
        self.muzzle = self.head((1.10, 0, -0.10))

    def head(self, p):
        return self.h + self.R @ (np.asarray(p, float) * self.k)

    def coords(self, p):
        """(metres along the neck, metres round it from the front, unit radial)"""
        P = self.S[:, :3]
        i = np.argmin(((p[:, None] - P[None]) ** 2).sum(2), 1) if len(p) < 200000 else np.concatenate([np.argmin(((q[:, None] - P[None]) ** 2).sum(2), 1) for q in np.array_split(p, len(p) // 100000)])
        t = np.gradient(P, axis=0)[i]
        t /= np.linalg.norm(t, axis=1)[:, None]
        d = p - P[i]
        s = self.at[i] + (d * t).sum(1)
        front = np.cross([0, 1, 0], t)
        front *= np.sign(front[:, :1] + 1e-9)
        a = np.arctan2(d[:, 1], (d * front).sum(1))
        return s, a, self.S[i, 3]

    def sdf(self):
        k, H = self.k, self.head
        neck = chain(list(self.S[:, :3]), list(self.S[:, 3]))

        def feathered(p):
            d = neck(p)
            w = np.abs(d) < 0.12
            if w.any():
                s, a, r = self.coords(p[w])
                pitch = 0.30
                t, c = scales(-s, a * 18 / (2 * np.pi) * pitch, pitch)
                d[w] -= 0.035 * (1 - np.clip(t, 0, 1)) * (1 - 0.5 * c ** 2) * np.clip((self.at[-1] - 0.25 - s) / 0.4, 0, 1)
            return d
        rings = []
        L = self.at[-1]
        for f, w, out in ((0.30, 0.10, 0.07), (0.36, 0.05, 0.10), (0.63, 0.07, 0.05), (0.90, 0.05, 0.04)):                 # collars
            i = int(np.argmin(np.abs(self.at - f * L)))
            t = np.gradient(self.S[:, :3], axis=0)[i]
            rings.append(INT(offset(neck, out), slab(self.S[i, :3], t / np.linalg.norm(t), w), k=0.03))
        i = int(np.argmin(np.abs(self.at - 0.30 * L)))                                                                   # pendants on the breast
        for a in np.radians([-62, -31, 0, 31, 62]):
            q = self.S[i]
            dirn = nrm(np.array([np.cos(a), np.sin(a), -0.35 - 0.25 * np.cos(a)]))
            c = surface_along(neck, q[:3] + dirn * q[3] * 1.8, -dirn, tmax=q[3] * 1.8, step=0.01)
            rings.append(ellipsoid(c, (0.13, 0.13, 0.20)))
        gold = U(*rings, k=0.02)
        skull = U(ellipsoid(H((0.02, 0, 0.02)), np.array((0.50, 0.36, 0.40)) * k, self.R), ellipsoid(H((0.34, 0, -0.03)), np.array((0.30, 0.25, 0.25)) * k, self.R), k=0.12 * k)
        up = tube([(*H(p), r * k) for *p, r in ((0.42, 0, 0.08, 0.20), (0.80, 0, 0.10, 0.145), (1.10, 0, 0.03, 0.085), (1.28, 0, -0.10, 0.03))])
        low = tube([(*H(p), r * k) for *p, r in ((0.40, 0, -0.18, 0.15), (0.72, 0, -0.29, 0.10), (0.98, 0, -0.36, 0.04))])
        beak = U(up, low, k=0.03)
        nozzle = U(capsule(H((0.35, 0, -0.08)), self.muzzle, 0.085 * k), torus(self.muzzle, 0.095 * k, 0.035 * k, R=align_z(self.fwd)))
        nozzle = SUB(nozzle, capsule(H((0.95, 0, -0.098)), H((1.4, 0, -0.105)), 0.06 * k))
        cheek = U(*[ellipsoid(H((0.20, y * 0.30, z)), np.array((0.20, 0.09, 0.036)) * k, self.R @ rot((0, 1, 0), -t)) for y in (-1, 1) for z, t in ((0.175, 10), (-0.11, -8))])
        eye = U(*[ellipsoid(H((0.24, y * 0.315, 0.04)), np.array((0.115, 0.07, 0.10)) * k, self.R) for y in (-1, 1)])
        pupil = U(*[ellipsoid(H((0.27, y * 0.375, 0.04)), np.array((0.055, 0.04, 0.06)) * k, self.R) for y in (-1, 1)])
        crest, gems = [], []
        for j, a in enumerate(np.linspace(-58, 26, 9)):                                                                  # an upright fan over the head
            d = np.array([np.sin(np.radians(a)), 0.16 * (-1) ** j, np.cos(np.radians(a))])
            tip = H(np.array([-0.05, 0, 0.32]) + d * (0.95 - 0.12 * abs(j - 4) / 4))
            crest.append(capsule(H((-0.05 + 0.10 * np.sin(np.radians(a)), 0, 0.28)), tip, 0.030 * k))
            e = ellipsoid(tip, np.array((0.13, 0.055, 0.17)) * k, self.R @ rot((0, 1, 0), a))
            crest.append(e); gems.append(ellipsoid(tip, np.array((0.07, 0.085, 0.09)) * k, self.R @ rot((0, 1, 0), a)))
        crown = torus(H((-0.03, 0, 0.33)), 0.17 * k, 0.055 * k, R=self.R)
        for n, f in (('gold', U(gold, crown, *crest)), ('gem', U(*gems)), ('beak', beak), ('nozzle', nozzle), ('cheek', cheek), ('pupil', pupil), ('eye', eye)):
            tag(n, offset(f, 0.004))
        return U(U(feathered, skull, k=0.10 * k), gold, crown, *crest, *gems, beak, nozzle, cheek, eye, pupil, k=0.015)

    def paint(self, v, tags, faces=None):
        pt = Paint(v, tags, faces).fill('pea_blue', rough=0.55)
        s, a, r = self.coords(v)
        pitch = 0.30
        t, c = scales(-s, a * 18 / (2 * np.pi) * pitch, pitch)
        pt.blend(np.clip(1 - s / (self.at[-1] * 0.42), 0, 1) * 0.9, 'pea_green')                                      # green at the breast, blue at the throat
        pt.blend(np.clip(t, 0, 1) * 0.55, 'pea_deep').blend((t < 0.16) * 0.75, 'turquoise').blend((c < 0.10) * (t < 0.7) * 0.5, 'gold')
        below = (s > self.at[-1] - 0.35)
        pt.blend(below * 0.75, 'pea_blue')
        for n, col, m in (('gold', 'gold', 1), ('gem', 'pea_blue', 0), ('beak', 'gold_dk', 1), ('nozzle', 'bronze', 1), ('cheek', 'ivory', 0), ('eye', 'ivory', 0), ('pupil', 'pea_navy', 0)):
            pt.where(pt.tag(n), col, metal=m, rough=0.4)
        pt.blend(pt.falloff(self.muzzle, 0.55 * self.k) * 1.1, 'char')
        pt.blend(pt.cavity(0.03) * 0.6, 'grime').blend(pt.ridge(0.03) * 0.3, (1.0, 0.95, 0.75))
        return pt.out()


def yali(L=1.9):
    """A bronze siphon with a lion-dragon's head, along +x; the breech at x = 0, on a yoke. Its muzzle is at (L, 0, 0)."""
    barrel = turned([(0.0, -0.12), (0.12, -0.10), (0.17, 0.0), (0.17, 0.18), (0.135, 0.24), (0.135, L * 0.55), (0.16, L * 0.58), (0.16, L * 0.64), (0.13, L * 0.66), (0.13, L * 0.72), (0.0, L * 0.72)], R=rot((0, 1, 0), 90))
    rings = [torus((x, 0, 0), 0.145, 0.032, R=rot((0, 1, 0), 90)) for x in (0.36, 0.62, 0.86)]
    h = L - 0.52
    head = U(ellipsoid((h, 0, 0.05), (0.27, 0.22, 0.23)), ellipsoid((h + 0.27, 0, 0.12), (0.24, 0.155, 0.10)), ellipsoid((h + 0.44, 0, 0.17), (0.10, 0.12, 0.085)), ellipsoid((h + 0.18, 0, -0.17), (0.27, 0.13, 0.065), rot((0, 1, 0), 14)), k=0.07)
    eyes = U(*[sphere((h + 0.12, s * 0.155, 0.19), 0.070) for s in (-1, 1)])
    brows = [tube([(h + 0.24, s * 0.10, 0.22, 0.03), (h + 0.10, s * 0.17, 0.30, 0.045), (h - 0.06, s * 0.20, 0.36, 0.035), (h - 0.14, s * 0.25, 0.47, 0.015)]) for s in (-1, 1)]
    horns = [tube([(h - 0.04, s * 0.13, 0.22, 0.06), (h - 0.22, s * 0.22, 0.40, 0.05), (h - 0.42, s * 0.25, 0.44, 0.035), (h - 0.52, s * 0.22, 0.34, 0.012)]) for s in (-1, 1)]
    mane = [ellipsoid((h - 0.20 - 0.03 * (i % 2), np.cos(a) * 0.225, np.sin(a) * 0.225 + 0.02), (0.17, 0.065, 0.065), rot((1, 0, 0), 0)) for i, a in enumerate(np.linspace(0, 2 * np.pi, 13)[:-1])]
    teeth = [cone((h + x, s * y, z), (h + x + 0.01, s * y, z + dz), 0.026, 0.006) for s in (-1, 1) for x, y, z, dz in ((0.42, 0.085, 0.09, -0.10), (0.30, 0.10, 0.06, -0.06), (0.36, 0.075, -0.17, 0.09))]
    nozzle = SUB(U(capsule((h, 0, -0.02), (L, 0, -0.02), 0.062), torus((L - 0.01, 0, -0.02), 0.066, 0.022, R=rot((0, 1, 0), 90))), capsule((L - 0.12, 0, -0.02), (L + 0.2, 0, -0.02), 0.040))
    yoke = U(box((0.62, 0, -0.32), (0.07, 0.22, 0.035), 0.02), *[box((0.62, s * 0.20, -0.16), (0.06, 0.028, 0.18), 0.02) for s in (-1, 1)], capsule((0.62, -0.25, 0), (0.62, 0.25, 0), 0.04),
             turned([(0.18, -1.86), (0.18, -1.72), (0.09, -1.62), (0.065, -0.9), (0.10, -0.5), (0.10, -0.36), (0.05, -0.33)], c=(0.62, 0, 0)))
    tag('eye', offset(eyes, 0.004)); tag('tooth', offset(U(*teeth), 0.004))
    return U(U(barrel, *rings, head, *mane, *brows, *horns, eyes, k=0.018), nozzle, *teeth, yoke, k=0.006)


def cauldron():
    """The fire-oil vessel: a riveted bronze belly on three lion feet, domed lid, pump beam. Stands on z = 0."""
    pot = turned([(0.0, 0.18), (0.30, 0.20), (0.52, 0.38), (0.60, 0.62), (0.54, 0.86), (0.40, 0.98), (0.44, 1.03), (0.44, 1.08), (0.34, 1.10), (0.27, 1.24), (0.12, 1.33), (0.07, 1.38), (0.10, 1.44), (0.06, 1.52), (0.0, 1.56)])
    feet = [tube([(np.cos(a) * 0.36, np.sin(a) * 0.36, 0.34, 0.10), (np.cos(a) * 0.50, np.sin(a) * 0.50, 0.20, 0.075), (np.cos(a) * 0.46, np.sin(a) * 0.46, 0.05, 0.055), (np.cos(a) * 0.56, np.sin(a) * 0.56, 0.03, 0.06)]) for a in np.radians([90, 210, 330])]
    rivets = [sphere((np.cos(a) * 0.605, np.sin(a) * 0.605, 0.62), 0.030) for a in np.linspace(0, 2 * np.pi, 19)[:-1]]
    band = [torus((0, 0, 0.62), 0.585, 0.028), torus((0, 0, 0.86), 0.535, 0.024)]
    pump = [capsule((-0.30, -0.34, 0.9), (-0.30, -0.34, 1.62), 0.05), capsule((-0.30, 0.34, 0.9), (-0.30, 0.34, 1.62), 0.05), capsule((-0.30, -0.80, 1.60), (-0.30, 0.80, 1.60), 0.035), *[sphere((-0.30, s * 0.80, 1.60), 0.06) for s in (-1, 1)]]
    return U(pot, *feet, *rivets, *band, *pump, k=0.012)


def murugan(h=1.3):
    """Standing Murugan with the vel, in the slender, hip-swung stance of Chola bronzes, on a lotus base. Faces -y, feet at z = 0.30."""
    k = h / 1.3
    p = lambda *q: tuple(np.array(q, float) * k + [0, 0, 0.30])
    limb = lambda *rows: chain([p(*r[:3]) for r in rows], [r[3] * k for r in rows])
    torso = limb((0.03, 0, 0.60, 0.115), (0.02, 0, 0.70, 0.088), (-0.005, -0.005, 0.82, 0.112), (-0.01, 0, 0.90, 0.105), (-0.01, 0, 0.98, 0.05), (-0.012, -0.01, 1.03, 0.045))
    shoulders = limb((-0.165, 0, 0.905, 0.055), (0.145, 0, 0.895, 0.055))
    legs = U(limb((0.075, 0, 0.58, 0.088), (0.075, -0.01, 0.32, 0.060), (0.070, 0.01, 0.04, 0.038)), limb((-0.045, 0, 0.58, 0.088), (-0.085, -0.035, 0.32, 0.060), (-0.095, 0, 0.04, 0.038)))
    feet = U(ellipsoid(p(0.072, -0.05, 0.025), np.array((0.042, 0.095, 0.028)) * k), ellipsoid(p(-0.105, -0.05, 0.025), np.array((0.042, 0.095, 0.028)) * k))
    arm_r = limb((-0.175, 0, 0.90, 0.048), (-0.245, -0.01, 0.74, 0.038), (-0.270, -0.12, 0.88, 0.030), (-0.275, -0.14, 0.93, 0.034))                      # holds the vel
    arm_l = limb((0.155, 0, 0.89, 0.048), (0.215, 0.005, 0.72, 0.038), (0.170, -0.15, 0.80, 0.030), (0.172, -0.165, 0.86, 0.036))                        # open palm: have no fear
    palm = ellipsoid(p(0.172, -0.172, 0.90), np.array((0.036, 0.016, 0.055)) * k)
    head = U(ellipsoid(p(-0.012, -0.015, 1.115), np.array((0.072, 0.078, 0.092)) * k), ellipsoid(p(-0.012, -0.090, 1.105), np.array((0.013, 0.016, 0.024)) * k), k=0.012 * k)
    crown = turned([(0.090, 1.165), (0.096, 1.185), (0.088, 1.205), (0.080, 1.215), (0.086, 1.235), (0.072, 1.255), (0.070, 1.268), (0.074, 1.285), (0.054, 1.310), (0.050, 1.322), (0.036, 1.350), (0.020, 1.385), (0.004, 1.40)], c=p(-0.012, 0, 0))
    ears = [torus(p(-0.012 + s * 0.082, 0, 1.065), 0.024 * k, 0.010 * k, R=rot((0, 1, 0), 90)) for s in (-1, 1)]
    jewel = [torus(p(-0.008, -0.012, 0.955), 0.075 * k, 0.014 * k, R=rot((1, 0, 0), 20)), torus(p(-0.006, -0.02, 0.905), 0.105 * k, 0.012 * k, R=rot((1, 0, 0), 42)),
             torus(p(0.028, 0, 0.635), 0.118 * k, 0.020 * k), torus(p(0.030, 0, 0.60), 0.122 * k, 0.014 * k)]
    bands = [torus(p(*c), r * k, 0.012 * k) for c, r in (((-0.200, 0, 0.84), 0.050), ((0.178, 0, 0.83), 0.050), ((0.070, 0.008, 0.075), 0.045), ((-0.094, 0, 0.075), 0.045))]
    sash = [tube([(*p(0.03 + s * 0.12, -0.02, 0.60), 0.026 * k), (*p(0.03 + s * 0.185, -0.03, 0.47), 0.030 * k), (*p(0.03 + s * 0.165, -0.02, 0.30), 0.022 * k), (*p(0.03 + s * 0.20, -0.01, 0.20), 0.010 * k)]) for s in (-1, 1)]
    apron = tube([(*p(0.028, -0.115, 0.60), 0.030 * k), (*p(0.02, -0.105, 0.42), 0.034 * k), (*p(0.01, -0.075, 0.26), 0.012 * k)])
    x, y = -0.275, -0.14
    blade = lambda q: _leaf((q - np.array(p(x, y, 1.42))) / k, 0.34) * k * 0.7
    spear = U(capsule(p(x, y, 0.0), p(x, y, 1.42), 0.013 * k), sphere(p(x, y, 1.40), 0.026 * k), sphere(p(x, y, 1.35), 0.020 * k), blade, k=0.006)
    pleats = displace(legs, lambda q: -0.006 * k * np.abs(np.sin((q[:, 2] - 0.30) * 95 / k)) * ((q[:, 2] - 0.30) / k > 0.30))
    base = U(turned([(0.34, 0.0), (0.34, 0.06), (0.29, 0.09), (0.25, 0.13), (0.27, 0.17), (0.33, 0.24), (0.30, 0.285), (0.24, 0.30)]))
    lotus = displace(base, lambda q: -0.020 * np.abs(np.sin(np.arctan2(q[:, 1], q[:, 0]) * 7)) * ((q[:, 2] > 0.10) & (q[:, 2] < 0.27)))
    tag('vel', offset(spear, 0.003))
    return U(U(torso, shoulders, pleats, k=0.035 * k), U(feet, arm_r, arm_l, palm, head, k=0.02 * k), crown, *ears, *jewel, *bands, *sash, apron, spear, lotus, k=0.008)


def standing_lamp(h=1.25):
    """Kuthuvilakku: a tall brass oil lamp with five spouts. Stands on z = 0."""
    k = h / 1.25
    f = turned([(r * k, z * k) for r, z in ((0.20, 0), (0.20, 0.04), (0.10, 0.10), (0.05, 0.16), (0.075, 0.24), (0.035, 0.32), (0.035, 0.50), (0.065, 0.56), (0.035, 0.62), (0.035, 0.80), (0.075, 0.86), (0.17, 0.93), (0.20, 0.97), (0.17, 0.985), (0.05, 0.99), (0.03, 1.08), (0.06, 1.13), (0.02, 1.19), (0.0, 1.25))])
    spouts = [ellipsoid((np.cos(a) * 0.20 * k, np.sin(a) * 0.20 * k, 0.965 * k), np.array((0.075, 0.035, 0.022)) * k, rot((0, 0, 1), np.degrees(a))) for a in np.linspace(0, 2 * np.pi, 6)[:-1]]
    return U(f, *spouts, k=0.01)


def _leaf(q, L):
    t = np.clip(q[:, 2] / L, 0, 1)
    half = 0.36 * L * np.sin(np.pi * t ** 0.55) ** 0.9 * (1 - 0.25 * t)
    side = np.maximum(np.abs(q[:, 0]) - half, np.maximum(-q[:, 2], q[:, 2] - L))
    return np.maximum(side * 0.7, np.abs(q[:, 1]) - 0.004 - 0.022 * np.clip(1 - np.abs(q[:, 0]) / np.maximum(half, 1e-3), 0, 1))


def spire_vel(L=0.9, c=(0, 0, 0)):
    """A gilt vel as a finial, its blade in the x-z plane... turned across the ship. Stands on c."""
    c = np.asarray(c, float)
    return U(lambda p: _leaf(((p - c) @ rot((0, 0, 1), 90)) / L - [0, 0, 0.30], 0.72) * L * 0.7, turned([(0.05 * L, 0), (0.10 * L, 0.06 * L), (0.05 * L, 0.12 * L), (0.09 * L, 0.19 * L), (0.04 * L, 0.26 * L), (0.03 * L, 0.34 * L)], c=c), k=0.01)


def vimana(w=0.9, h=1.9):
    """Tiered shrine roof, square below and domed on top, with a pot finial. Stands on z = 0; half width w at the eaves."""
    q = lambda *rows: turned([(r * w, z * h) for r, z in rows], sides=4)
    tiers = [q((1.0, 0), (1.12, 0.035), (1.12, 0.06), (0.92, 0.13), (0.78, 0.15), (0.78, 0.23)), q((0.86, 0.22), (0.92, 0.245), (0.92, 0.265), (0.74, 0.33), (0.60, 0.345), (0.60, 0.43)),
             q((0.68, 0.42), (0.73, 0.44), (0.73, 0.46), (0.58, 0.51), (0.42, 0.53), (0.42, 0.58))]
    dome = turned([(0.44 * w, 0.57 * h), (0.55 * w, 0.62 * h), (0.56 * w, 0.68 * h), (0.44 * w, 0.76 * h), (0.24 * w, 0.82 * h), (0.10 * w, 0.84 * h)], sides=8, yaw=22.5)
    pot = turned([(0.07 * w, 0.82 * h), (0.18 * w, 0.85 * h), (0.17 * w, 0.88 * h), (0.06 * w, 0.905 * h), (0.09 * w, 0.925 * h), (0.03 * w, 0.96 * h), (0.0, 1.0 * h)])
    niche = [ellipsoid((c * w * r, s * w * r, z * h), (0.15 * w,) * 3) for z, r in ((0.185, 0.76), (0.385, 0.58)) for c, s in ((1, 0), (-1, 0), (0, 1), (0, -1))]
    corner = [turned([(0.10 * w, 0), (0.12 * w, 0.04 * h), (0.05 * w, 0.075 * h), (0.0, 0.10 * h)], c=(a * w * r, b * w * r, z * h)) for z, r in ((0.13, 0.86), (0.33, 0.67)) for a in (-1, 1) for b in (-1, 1)]
    tag('pot', offset(pot, 0.004)); tag('niche', offset(U(*niche, *corner), 0.004))
    return U(*tiers, dome, pot, *niche, *corner, k=0.010)


def vimana_low(w=0.9, h=1.9):
    """Its low mesh: square tiers, eight-sided dome."""
    k = np.sqrt(2) ** 0.5
    sq = lambda rows: lathe([(r * w * k, z * h) for r, z in rows], 4)
    return merge(sq([(0.98, 0), (1.12, 0.03), (1.12, 0.06), (0.80, 0.15), (0.78, 0.22), (0.92, 0.25), (0.92, 0.265), (0.62, 0.345), (0.60, 0.42), (0.73, 0.44), (0.73, 0.46), (0.44, 0.53), (0.42, 0.58)]),
                 lathe([(0.44 * w, 0.57 * h), (0.56 * w, 0.64 * h), (0.54 * w, 0.70 * h), (0.26 * w, 0.815 * h), (0.08 * w, 0.835 * h), (0.18 * w, 0.855 * h), (0.16 * w, 0.885 * h), (0.07 * w, 0.915 * h), (0.0, 1.0 * h)], 8))
