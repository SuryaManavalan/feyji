"""Parameterized head/face SDF. All features are multipliers around a sculpted adult-male base.
Coordinates are head-local (origin at head centre, front = -Y) and scale with body height."""
from dataclasses import dataclass
import numpy as np
from .sdf import *

A = lambda *v: np.array(v, dtype=np.float64)


@dataclass
class Face:
    cranium_width: float = 1.0
    face_width: float = 1.0
    jaw_width: float = 1.0
    jaw_strength: float = 1.0
    chin_size: float = 1.0
    chin_forward: float = 0.0      # metres (head-local) at reference scale
    cheekbones: float = 1.0
    brow_ridge: float = 1.0
    eye_spacing: float = 1.0
    eye_open: float = 1.0          # eyelid gap multiplier
    nose_length: float = 1.0
    nose_width: float = 1.0
    nose_tip: float = 1.0
    lip_size: float = 1.0
    ear_size: float = 1.0

    EYE_R = 0.0122

    def attach(self, centre, k):
        self.c, self.k = np.asarray(centre, dtype=np.float64), k

    def H(self, x, y, z):
        return self.c + A(x, y, z) * self.k

    def eye_centre(self, s):
        return self.H(0.032 * s * self.eye_spacing, -0.0805, -0.0035)

    def sdf(self):
        H, k = self.H, self.k
        e = lambda c, r, **kw: ellipsoid(H(*c), A(*r) * k, **kw)
        cw, fw, jw = self.cranium_width, self.face_width, self.jaw_width
        es = self.eye_spacing
        cran = U(e((0, 0.014, 0.028), (0.080 * cw, 0.097, 0.088)),
                 e((0, 0.022, 0.052), (0.074 * cw, 0.078, 0.062)), k=0.03 * k)
        upface = e((0, -0.040, -0.005), (0.062 * fw, 0.062, 0.078))
        jaw = e((0, -0.022, -0.058), (0.054 * jw, 0.066, 0.047))
        f = U(cran, upface, jaw, k=0.04 * k)
        feats = []
        for s in (1, -1):
            feats += [
                capsule(H(0.056 * s * jw, 0.014, -0.070), H(0.022 * s, -0.078 - self.chin_forward, -0.104),
                        0.0155 * k * self.jaw_strength),
                e((0.048 * s * fw, -0.062, -0.016), (0.020, 0.017, 0.013 * self.cheekbones)),
                capsule(H(0.010 * s, -0.090, 0.018), H(0.052 * s * es, -0.072, 0.017), 0.010 * k * self.brow_ridge),
            ]
        f = U(f, *feats, k=0.022 * k)
        cs = self.chin_size
        f = U(f, e((0, -0.081 - self.chin_forward, -0.102), (0.026 * cs, 0.019 * cs, 0.021 * cs)), k=0.016 * k)
        f = U(f, e((0, -0.068, -0.062), (0.031, 0.026, 0.030)), k=0.02 * k)                           # muzzle
        eo = self.eye_open
        for s in (1, -1):
            f = SUB(f, e((0.032 * s * es, -0.094, -0.002), (0.019, 0.016, 0.012)), k=0.010 * k)       # socket
            f = U(f, e((0.032 * s * es, -0.0835, 0.0040 + 0.0032 * eo), (0.0158, 0.0115, 0.0060)), k=0.004 * k)
            f = U(f, e((0.032 * s * es, -0.0828, -0.0106 - 0.0032 * eo), (0.0140, 0.0090, 0.0042)), k=0.004 * k)
        nl, nw = self.nose_length, self.nose_width
        tip = H(0, -0.088 - 0.023 * nl, -0.038)
        nose = U(cone(H(0, -0.088, 0.006), H(0, -0.088 - 0.021 * nl, -0.032), 0.0062 * k, 0.0095 * k * nw),
                 sphere(tip, 0.0112 * k * self.nose_tip), k=0.008 * k)
        for s in (1, -1):
            nose = U(nose, e((0.0128 * s * nw, -0.100, -0.042), (0.0082 * nw, 0.0085, 0.0072)), k=0.006 * k)
        f = U(f, nose, k=0.008 * k)
        for s in (1, -1):
            f = SUB(f, e((0.0065 * s * nw, -0.1050, -0.0505), (0.0035, 0.0050, 0.0022)), k=0.0015 * k)  # nostril
        ls = self.lip_size
        f = U(f, e((0, -0.0960, -0.0612), (0.0205 * ls, 0.0090, 0.0060 * ls)), k=0.005 * k)
        f = U(f, capsule(H(0, -0.1015, -0.0545), H(0, -0.1045, -0.0590), 0.0035 * k), k=0.004 * k)    # philtrum
        f = U(f, e((0, -0.0930, -0.0738), (0.0175 * ls, 0.0090, 0.0068 * ls)), k=0.005 * k)
        f = SUB(f, capsule(H(-0.020 * ls, -0.0985, -0.0680), H(0.020 * ls, -0.0985, -0.0680), 0.0013 * k), k=0.002 * k)
        er = self.ear_size
        for s in (1, -1):
            ear = e((0.075 * s * cw, 0.012, -0.006), (0.010, 0.020 * er, 0.030 * er), R=rot((0, 0, 1), 14 * s))
            ear = SUB(ear, e((0.082 * s * cw, 0.010, -0.004), (0.006, 0.013 * er, 0.021 * er), R=rot((0, 0, 1), 14 * s)),
                      k=0.003 * k)
            f = U(f, ear, k=0.006 * k)
        return f
