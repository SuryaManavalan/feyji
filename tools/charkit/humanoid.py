"""Parameterized humanoid: proportions -> landmarks -> SDF body sculpt (numpy).
Conventions: metres, Z-up, character faces -Y, character's left = +X, A-pose.

Usage:
    body = Humanoid(height=1.72, shoulder_width=1.05, muscle=1.1)
    f = body.sdf()            # full body SDF (with head from Face params)
    body.P['wrist_L']         # landmarks, mirrored per side
    body.torso_sdf()          # parts for garments to wrap
"""
from dataclasses import dataclass, field
import numpy as np
from .sdf import *
from .face import Face

A = lambda *v: np.array(v, dtype=np.float64)
REF_H = 1.72   # all base measurements below were sculpted at this height


def nrm(v):
    return v / np.linalg.norm(v)


def side(v, s):
    v = np.array(v, dtype=np.float64)
    v[0] *= s
    return v


def align_z(d):
    """Rotation matrix (world from local) whose local Z points along d."""
    z = nrm(A(*d))
    x = nrm(np.cross(A(0, 1, 0), z)) if abs(z[1]) < 0.9 else nrm(np.cross(A(1, 0, 0), z))
    return np.stack([x, np.cross(z, x), z], axis=1)


@dataclass
class Humanoid:
    height: float = 1.72
    # widths / depths (multipliers)
    shoulder_width: float = 1.0
    hip_width: float = 1.0
    chest: float = 1.0          # rib-cage girth
    waist: float = 1.0
    pecs: float = 1.0           # chest plate depth (low = flat, sunken chest)
    upper_chest: float = 0.0    # fills the step between ribs and collar (rounded, hunched backs; 0 = off)
    belly: float = 1.0          # abdomen forward bulge
    seat: float = 1.0           # glutes
    # limbs
    muscle: float = 1.0         # arm/leg muscle mass
    limb_girth: float = 1.0     # bone/limb base radius
    arm_length: float = 1.0
    leg_length: float = 1.0
    neck_girth: float = 1.0
    hand_size: float = 1.0
    foot_size: float = 1.0
    head_size: float = 1.0
    finger_length: float = 1.0
    phalanges: tuple = (0.44, 0.31, 0.25)   # finger segment lengths (fractions); add one for an uncanny extra joint
    knuckles: float = 0.0       # bony swelling at every finger joint (0 = off)
    # sculpt layers (body, sdf) -> sdf laid on the finished body below the head (see anatomy.py: ribs, scapulae, ...)
    details: tuple = ()
    # soft-tissue layers (body, torso sdf) -> sdf that are part of the torso itself, so garments drape over them too
    # (anatomy.py: paunch, soft_chest, ...). They must not call body.torso_sdf().
    soft: tuple = ()
    arm_angle: float = 36.0     # A-pose, degrees from vertical
    face: Face = field(default_factory=Face)

    # ------------------------------------------------------------ landmarks
    def __post_init__(self):
        self.k = self.height / REF_H
        self._build_landmarks()

    def _build_landmarks(self):
        k, L = self.k, self.leg_length
        ang = np.radians(self.arm_angle)
        self.ARM_DIR = A(np.sin(ang), 0.0, -np.cos(ang))
        self.HAND_DIR = nrm(A(np.sin(ang - np.radians(14)), -0.05, -np.cos(ang - np.radians(14))))
        # vertical layout: legs scale with leg_length, torso/head ride on top
        hip_z = 0.89 * k * L
        dz = hip_z - 0.89 * k              # torso offset from leg length change
        T = lambda x, y, z: A(x * k, y * k, z * k + dz)
        P = {
            'pelvis': T(0, 0.0, 0.95), 'waist': T(0, 0.0, 1.07), 'chest': T(0, -0.005, 1.24),
            'upchest': T(0, 0.0, 1.36), 'neck0': T(0, 0.015, 1.45), 'neck1': T(0, 0.02, 1.53),
            'head': T(0, 0.0, 1.615), 'headtop': T(0, 0.01, 1.725),
            'clav': T(0.03, -0.01, 1.43),
            'shoulder': T(0.192 * self.shoulder_width, 0.012, 1.405),
            'hip': A(0.095 * k * self.hip_width, 0.0, hip_z),
            'knee': A(0.103 * k * self.hip_width, -0.012 * k, 0.49 * k * L),
            'ankle': A(0.112 * k * self.hip_width, 0.012 * k, 0.085 * k),
        }
        fs = k * self.foot_size
        an = P['ankle']
        P['heel'] = an + A(0, 0.036 * fs, -0.051 * k)
        P['ball'] = an + A(0.008 * fs, -0.107 * fs, -0.063 * k)
        P['toe'] = an + A(0.014 * fs, -0.162 * fs, -0.069 * k)
        ua, fa = 0.285 * k * self.arm_length, 0.255 * k * self.arm_length
        P['elbow'] = P['shoulder'] + self.ARM_DIR * ua
        P['wrist'] = P['elbow'] + self.ARM_DIR * fa
        hs = k * self.hand_size
        P['knuckle'] = P['wrist'] + self.HAND_DIR * 0.098 * hs
        P['fingertip'] = P['wrist'] + self.HAND_DIR * (0.098 + 0.092 * self.finger_length) * hs
        self.P = P
        # a scaled head grows from the chin up, so the neck joint stays put
        self.face.attach(P['head'] + A(0, 0, 0.10 * k * (self.head_size - 1)), k * self.head_size)
        P['headtop'] = P['headtop'] + A(0, 0, 0.21 * k * (self.head_size - 1))

    def L(self, name, s=1):
        """Landmark for side s (+1 left, -1 right)."""
        return side(self.P[name], s)

    def arm_dir(self, s):
        return side(self.ARM_DIR, s)

    def hand_dir(self, s):
        return side(self.HAND_DIR, s)

    # ------------------------------------------------------------ parts
    def T(self, x, y, z):
        """Map a reference-height torso coordinate to this body."""
        return A(x * self.k, y * self.k, z * self.k + (self.P['pelvis'][2] - 0.95 * self.k))

    def torso_sdf(self, with_neck=True):
        k, T = self.k, self.T
        cw, ww = self.chest, self.waist
        t = U(ellipsoid(T(0, 0.005, 1.285), A(0.152 * cw, 0.104 * cw, 0.160) * k),
              ellipsoid(T(0, 0.000, 1.110), A(0.142 * ww, 0.094 * ww, 0.130) * k),
              ellipsoid(T(0, 0.008, 0.960), A(0.148 * self.hip_width, 0.098, 0.100) * k), k=0.07 * k)
        parts = []
        for s in (1, -1):
            parts += [
                ellipsoid(side(T(0.100 * cw, 0.030, 1.250), s), A(0.058, 0.070, 0.115) * k * cw),       # lat
                ellipsoid(side(T(0.068 * self.hip_width, 0.056, 0.905), s), A(0.070, 0.058 * self.seat, 0.076) * k),
                cone(T(0, 0.030, 1.47), side(T(0.150 * self.shoulder_width, 0.020, 1.430), s),
                     0.045 * k * self.muscle, 0.030 * k),                                           # trap
            ]
        t = U(t, *parts, k=0.045 * k)
        t = U(t, ellipsoid(T(0, -0.050, 1.318), A(0.150 * cw, 0.056 * self.pecs, 0.072) * k), k=0.02 * k)     # chest plate
        if self.upper_chest:
            t = U(t, ellipsoid(T(0, -0.022, 1.375), A(0.128 * cw, 0.062 * self.upper_chest, 0.075) * k), k=0.035 * k)
        t = SUB(t, capsule(T(0, -0.118, 1.36), T(0, -0.112, 1.27), 0.006 * k), k=0.012 * k)          # sternum
        t = U(t, ellipsoid(T(0, -0.030 * self.belly, 1.115), A(0.100, 0.060 * self.belly, 0.090) * k), k=0.04 * k)
        clav = [capsule(side(T(0.03, -0.048, 1.440), s), side(T(0.155 * self.shoulder_width, -0.012, 1.445), s),
                        0.006 * k) for s in (1, -1)]
        t = U(t, *clav, k=0.03 * k)
        if with_neck:
            ng = self.neck_girth * k
            t = U(t, cone(T(0, 0.012, 1.40), T(0, 0.020, 1.565), 0.063 * ng, 0.056 * ng), k=0.035 * k)
        for layer in self.soft:
            t = layer(self, t)
        return t

    def forearm_sdf(self, s):
        k, m, g = self.k, self.muscle, self.limb_girth
        el, wr, ad = self.L('elbow', s), self.L('wrist', s), self.arm_dir(s)
        return U(cone(el, wr, 0.041 * k * g, 0.029 * k * g),
                 ellipsoid(el + ad * 0.075 * k + A(0.006 * s, -0.008, 0) * k, A(0.049, 0.044, 0.085) * k * m,
                           R=align_z(ad)), k=0.025 * k)

    def arm_sdf(self, s):
        k, m, g = self.k, self.muscle, self.limb_girth
        sh, el, ad = self.L('shoulder', s), self.L('elbow', s), self.arm_dir(s)
        up = cone(sh, el, 0.053 * k * g, 0.040 * k * g)
        bic = ellipsoid(sh + ad * 0.14 * k + A(0, -0.017, 0) * k, A(0.042, 0.040, 0.072) * k * m, R=align_z(ad))
        tri = ellipsoid(sh + ad * 0.11 * k + A(0, 0.020, 0) * k, A(0.043, 0.040, 0.078) * k * m, R=align_z(ad))
        delt = ellipsoid(sh + A(0.010 * s, 0.0, -0.022) * k, A(0.052, 0.058, 0.070) * k * m,
                         R=align_z(nrm(ad + A(0, 0, -1.2))))
        a = U(up, bic, tri, k=0.02 * k)
        a = U(a, delt, k=0.02 * k)
        return U(a, self.forearm_sdf(s), k=0.025 * k)

    def shin_sdf(self, s):
        k, g = self.k, self.limb_girth
        return cone(self.L('knee', s), self.L('ankle', s), 0.050 * k * g, 0.032 * k * g)

    def leg_sdf(self, s):
        k, m, g = self.k, self.muscle, self.limb_girth
        hip, kn, an = self.L('hip', s), self.L('knee', s), self.L('ankle', s)
        thigh = cone(hip + A(0, 0, 0.03) * k, kn, 0.094 * k * g, 0.056 * k * g)
        quad = ellipsoid(hip * 0.45 + kn * 0.55 + A(0.010 * s, -0.026, 0) * k, A(0.054, 0.046, 0.125) * k * m)
        ham = ellipsoid(hip * 0.5 + kn * 0.5 + A(0, 0.028, 0) * k, A(0.056, 0.046, 0.13) * k * m)
        kcap = ellipsoid(kn + A(0, -0.040, 0.005) * k, A(0.026, 0.016, 0.028) * k)
        gast = ellipsoid(kn * 0.68 + an * 0.32 + A(0, 0.022, 0) * k, A(0.048, 0.042, 0.095) * k * m)
        mall = [sphere(an + A(0.020 * s, 0.003, 0.004) * k, 0.014 * k), sphere(an + A(-0.016 * s, 0, 0.012) * k, 0.014 * k)]
        l = U(thigh, quad, ham, k=0.035 * k)
        l = U(l, kcap, self.shin_sdf(s), gast, k=0.03 * k)
        l = U(l, *mall, k=0.012 * k)
        return U(l, self.foot_sdf(s), k=0.025 * k)

    def foot_sdf(self, s):
        k = self.k * self.foot_size
        an, heel, ball = self.L('ankle', s), self.L('heel', s), self.L('ball', s)
        foot = U(sphere(heel + A(0, -0.006, 0) * k, 0.030 * k),
                 cone(heel + A(0, -0.02, 0.012) * k, ball + A(-0.004 * s, 0, 0.004) * k, 0.034 * k, 0.030 * k),
                 cone(an + A(0, 0, -0.01) * k, ball * 0.6 + heel * 0.4 + A(0, 0, 0.012) * k, 0.035 * k, 0.032 * k),
                 k=0.02 * k)
        foot = U(foot, ellipsoid(ball + A(0, 0.002, 0) * k, A(0.046, 0.026, 0.020) * k), k=0.015 * k)
        toes = []
        for i, (dx, r, L) in enumerate(((-0.030, 0.0130, 0.040), (-0.010, 0.0100, 0.034), (0.007, 0.0095, 0.031),
                                        (0.022, 0.0090, 0.027), (0.035, 0.0085, 0.022))):
            b0 = ball + A(dx * s, -0.010, 0.002 - 0.0015 * i) * k
            toes.append(cone(b0, b0 + A(0.004 * s * (i - 1), -L, -0.004) * k, r * k, r * 0.85 * k))
        foot = U(foot, *toes, k=0.010 * k)
        return INT(foot, plane((0, 0, -1), 0.0), k=0.004 * k)            # flat sole on the ground

    def hand_frame(self, s):
        """(wrist, grip centre, palm normal) of a hand in the rest pose: the frame of a hand socket."""
        wr, down, hs = self.L('wrist', s), self.hand_dir(s), self.k * self.hand_size
        out = nrm(np.cross(down, A(0, -1, 0)))
        if out @ A(-s, 0, 0) < 0:
            out = -out
        return wr, wr + (down * 0.068 + out * 0.026) * hs, out

    def hand_sdf(self, s, curl=0.16):
        k = self.k * self.hand_size
        wr, down = self.L('wrist', s), self.hand_dir(s)
        fwd = A(0, -1, 0)
        out = nrm(np.cross(down, fwd))
        if out @ A(-s, 0, 0) < 0:
            out = -out
        R = np.stack([fwd, out, down], axis=1)
        palm = box(wr + down * 0.052 * k, A(0.041, 0.0165, 0.046) * k, r=0.014 * k, R=R)
        heel = ellipsoid(wr + down * 0.022 * k + out * 0.004 * k, A(0.034, 0.016, 0.022) * k, R=R)
        thenar = ellipsoid(wr + (down * 0.040 + fwd * 0.024 + out * 0.008) * k, A(0.016, 0.014, 0.026) * k, R=R)
        h = U(palm, heel, thenar, k=0.01 * k)
        fingers = []
        for off, L, r in ((-0.028, 0.086, 0.0095), (-0.0095, 0.095, 0.0098), (0.0095, 0.089, 0.0093),
                          (0.027, 0.071, 0.0082)):
            pts, d = [wr + (down * 0.093 + fwd * off) * k], down.copy()
            L = L * self.finger_length
            for frac in self.phalanges:
                d = nrm(d + out * curl)
                pts.append(pts[-1] + d * L * frac * k)
            taper = 0.24 / len(self.phalanges)
            fingers.append(chain(pts, [r * (1 - taper * i) * k for i in range(len(pts))]))
            if self.knuckles:
                fingers += [sphere(q - out * 0.0018 * k, r * (1.06 + 0.14 * self.knuckles) * k) for q in pts[:-1]]
        tb = wr + (down * 0.030 + fwd * 0.030 + out * 0.010) * k
        td = nrm(down * 0.75 + fwd * 0.55 + out * 0.35)
        td2 = nrm(td + out * 0.35)
        fingers.append(chain([tb, tb + td * 0.035 * k, tb + td * 0.062 * k, tb + (td * 0.062 + td2 * 0.026) * k],
                             [0.0135 * k, 0.0118 * k, 0.0105 * k, 0.009 * k]))
        return U(h, *fingers, k=0.006 * k)

    def sdf(self):
        b = self.torso_sdf()
        limbs = []
        for s in (1, -1):
            limbs += [self.arm_sdf(s), self.leg_sdf(s)]
        b = U(b, *limbs, k=0.03 * self.k)
        b = U(b, self.hand_sdf(1), self.hand_sdf(-1), k=0.012 * self.k)
        for layer in self.details:
            b = layer(self, b)
        return U(b, self.face.sdf(), k=0.03 * self.k)

    def split_at_neck(self, z=1.50, overlap=0.015, shrink=0.0006):
        """Split the body SDF into (body below the seam, head above it) so the head can be its own,
        finer-meshed and separately budgeted piece. The head keeps a neck stub reaching `overlap` below
        the seam, shrunk by `shrink` there so it sits just inside the body's neck: no crack can show.
        z is in reference coordinates (mapped through T)."""
        seam = self.T(0, 0, z)[2]
        whole = self.sdf()
        cache = {}

        def body_f(p):
            return np.maximum(whole(p), p[:, 2] - seam)

        def head_f(p):
            d = whole(p) + shrink * self.k * np.clip((seam - p[:, 2]) / (0.004 * self.k), 0, 1)
            return np.maximum(d, (seam - overlap * self.k) - p[:, 2])
        return body_f, head_f

    # ------------------------------------------------------------ meshing regions
    def bbox(self, pad=0.04):
        xs = max(abs(self.P['fingertip'][0]), abs(self.P['wrist'][0])) + pad
        front = -0.20 * self.k
        if self.soft:                                   # a belly may stand out further than any other body's front
            zs = np.linspace(self.T(0, 0, 0.92)[2], self.T(0, 0, 1.40)[2], 25)
            hits = project(self.torso_sdf(with_neck=False), [(0, -0.6, z) for z in zs], (0, 1, 0), back=0, tmax=0.7, step=0.002)
            front = min(front, float(hits[hits[:, 1] > -0.59][:, 1].min()) - 0.03)
        return (-xs, front - pad, -0.01), (xs, 0.17 * self.k + pad, self.P['headtop'][2] + 0.04)

    def head_box(self):
        c = self.P['head']
        h = self.k * self.head_size
        return c + A(-0.10, -0.135, -0.155) * h, c + A(0.10, 0.125, 0.145) * h
