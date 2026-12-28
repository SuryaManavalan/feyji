"""Parameterized head/face SDF, built in anatomical layers (skull masses -> brow/eyes -> cheeks -> nose ->
mouth -> jaw/chin -> ears -> surface strokes). Every feature is a multiplier or offset around a sculpted
adult-male base, so variants are parameter changes. Expression is part of the sculpt (brow_furrow, squint,
mouth_corners). The default leans open and at ease: a gathered brow, a squint and a down-turned mouth on every NPC
read as blank and hostile (docs/wiki/concepts/faces.md); give them to the ones who should look it.
Coordinates are head-local (origin at head centre, front = -Y, +X = character's left) and scale with height."""
from dataclasses import dataclass
import numpy as np
from .sdf import *

A = lambda *v: np.array(v, dtype=np.float64)
FRONT = (0, 1, 0)     # strokes are projected onto the face from the front


@dataclass
class Face:
    # skull / proportions
    cranium_width: float = 1.0
    cranium_depth: float = 1.0
    face_width: float = 1.0
    jaw_width: float = 1.0
    jaw_strength: float = 1.0
    chin_size: float = 1.0
    chin_forward: float = 0.0      # metres (head-local) at reference scale
    chin_square: float = 1.0       # 0 = round chin, 1 = squared (two mental bumps)
    cheekbones: float = 1.0
    cheek_hollow: float = 0.0      # submalar hollow under the cheekbone (0 = off; subtle values 0.2-0.5)
    temple_hollow: float = 0.0     # 0 = off
    brow_ridge: float = 1.0
    # eyes
    eye_spacing: float = 1.0
    eye_open: float = 1.12         # lid aperture height multiplier
    eye_width: float = 1.0
    canthal_tilt: float = 5.0      # degrees, outer corner up
    hooded: float = 0.5            # upper-lid fold overhang
    lid_crease: float = 1.0
    # nose
    nose_length: float = 1.0
    nose_width: float = 1.0
    nose_tip: float = 1.0
    nose_bridge: float = 1.0       # bridge height/projection
    # mouth
    lip_size: float = 1.0
    lip_upper: float = 1.0
    lip_lower: float = 1.0
    mouth_width: float = 1.0
    nasolabial: float = 1.0        # fold depth
    # expression
    brow_furrow: float = 0.2       # corrugator bunching + inner brows down
    squint: float = 0.1            # lower lid up, upper lid down
    mouth_corners: float = 0.05   # + smile, - frown
    # surface
    age: float = 0.25              # forehead lines, crow's feet, under-eye
    ear_size: float = 1.0
    lines: bool = True             # False: no surface strokes at all (folds, creases, crow's feet): a face without age

    EYE_R = 0.0122

    def attach(self, centre, k):
        self.c, self.k = np.asarray(centre, dtype=np.float64), k
        self._sdf = None

    def H(self, x, y, z):
        return self.c + A(x, y, z) * self.k

    def eye_centre(self, s):
        return self.H(0.032 * s * self.eye_spacing, -0.0805, -0.0035)

    def eye_box(self):
        """World box around both eyes and lids (for decimation keep-regions / texel density)."""
        es = self.eye_spacing
        return self.H(-0.056 * es, -0.108, -0.020), self.H(0.056 * es, -0.064, 0.014)

    def face_box(self):
        """World box around the front of the face (brow to chin): for texel density."""
        return self.H(-0.064, -0.135, -0.118), self.H(0.064, -0.040, 0.060)

    # ------------------------------------------------------------ eye aperture (shared with paint)
    def aperture(self, p, s):
        """2D lid-opening SDF for eye s (negative inside the opening), evaluated at world points p."""
        e = self.eye_centre(s)
        q = (np.asarray(p) - e) / self.k
        u, w = q[:, 0] * s, q[:, 2]
        t = np.radians(self.canthal_tilt)
        u, w = u * np.cos(t) + w * np.sin(t), -u * np.sin(t) + w * np.cos(t)
        up = 0.0047 * self.eye_open * (1 - 0.22 * self.squint)
        down = 0.0050 * self.eye_open * (1 - 0.35 * self.squint)
        return lens2(u, w, 0.0142 * self.eye_width, up, down, peak_up=-0.0016, peak_down=0.0018) * self.k

    def brow_path(self, s):
        """Eyebrow centreline (world, before projection): low and heavy, inner end pulled down by furrow."""
        es, bf = self.eye_spacing, self.brow_furrow
        pts = [(0.009, 0.0170 - 0.0030 * bf), (0.019, 0.0205 - 0.0015 * bf), (0.032, 0.0228), (0.045, 0.0212),
               (0.055, 0.0165)]
        return np.array([self.H(x * s * es, -0.13, z) for x, z in pts])

    def mouth_line(self):
        mw, mc = self.mouth_width, self.mouth_corners
        pts = []
        for x, z in ((-0.0235, -0.0660), (-0.0150, -0.0657), (-0.0060, -0.0662), (0, -0.0660),
                     (0.0060, -0.0662), (0.0150, -0.0657), (0.0235, -0.0660)):
            corner = (abs(x) / 0.0235) ** 3
            pts.append(self.H(x * mw, -0.13, z + 0.0035 * mc * corner))
        return np.array(pts)

    # ------------------------------------------------------------ the moving face (render/look.js moves these in the
    # vertex shader: there are no face bones). Head-local units like everything here; world points in, weights out.
    HINGE = (0.0, 0.004, -0.014)       # the jaw's turning axis runs left-right through here (in front of the ears)

    def lid_weight(self, p):
        """Upper-lid skin that slides down over the eyeball to blink (1 = moves fully)."""
        p = np.asarray(p, np.float64)
        sm = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1)
        R, w = self.EYE_R, np.zeros(len(p))
        for s in (1, -1):
            q = (p - self.eye_centre(s)) / self.k
            r = np.linalg.norm(q, axis=1)
            w = np.maximum(w, sm(R + 0.0075, R + 0.0030, r) * sm(-0.0012, 0.0012, q[:, 2]) * sm(0.006, -0.002, q[:, 1])
                           * sm(0.0180 * self.eye_width, 0.0130 * self.eye_width, np.abs(q[:, 0])))
        return w

    def jaw_weight(self, p):
        """Lower lip, chin and jaw: what drops when the mouth opens (1 = moves fully)."""
        q = (np.asarray(p, np.float64) - self.c) / self.k
        sm = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1)
        line = -0.0660 + 0.0035 * self.mouth_corners * (np.abs(q[:, 0]) / 0.0235).clip(0, 1) ** 3
        return sm(line + 0.0012, line - 0.0040, q[:, 2]) * sm(0.030, -0.025, q[:, 1]) * sm(-0.175, -0.135, q[:, 2])

    def rig_meta(self):
        """Pivots (world, Blender axes) and the full-blink angle (radians) for the runtime."""
        up = 0.0047 * self.eye_open * (1 - 0.22 * self.squint)
        down = 0.0050 * self.eye_open * (1 - 0.35 * self.squint)
        rl = self.EYE_R + 0.0018
        return {'eyes': [self.eye_centre(s).tolist() for s in (1, -1)], 'hinge': self.H(*self.HINGE).tolist(),
                'blink': float(np.arcsin(min(up / rl, 1)) + np.arcsin(min(down / rl, 1))), 'k': float(self.k)}

    # ------------------------------------------------------------ layers
    def _skull(self):
        H, k = self.H, self.k
        e = lambda c, r, **kw: ellipsoid(H(*c), A(*r) * k, **kw)
        cw, cd, fw, jw = self.cranium_width, self.cranium_depth, self.face_width, self.jaw_width
        cran = U(e((0, 0.008 * cd, 0.030), (0.077 * cw, 0.088 * cd, 0.087)),
                 e((0, 0.014 * cd, 0.053), (0.070 * cw, 0.071 * cd, 0.061)), k=0.03 * k)
        forehead = e((0, -0.044, 0.032), (0.061 * cw, 0.050, 0.054))
        upface = e((0, -0.040, -0.012), (0.060 * fw, 0.057, 0.070))
        jaw = e((0, -0.020, -0.060), (0.046 * jw, 0.062, 0.044))
        muzzle = e((0, -0.066, -0.060), (0.030 * self.mouth_width, 0.028, 0.026))
        return U(cran, forehead, upface, jaw, muzzle, k=0.035 * k)

    def _brow(self, f):
        H, k = self.H, self.k
        es, br, bf = self.eye_spacing, self.brow_ridge, self.brow_furrow
        parts = [sphere(H(0, -0.0905, 0.0150), 0.0085 * k * br)]                      # glabella
        for s in (1, -1):
            parts += [capsule(H(0.009 * s, -0.0905, 0.0185), H(0.050 * s * es, -0.0770, 0.0185), 0.0090 * k * br),
                      ellipsoid(H(0.0125 * s, -0.0935, 0.0150 - 0.0020 * bf),
                                A(0.0085, 0.0055, 0.0060) * k * (0.6 + 0.4 * bf))]       # corrugator bunch
        return U(f, *parts, k=0.014 * k)

    def _eyes(self, f):
        H, k, R = self.H, self.k, self.EYE_R * self.k
        es, sq = self.eye_spacing, self.squint
        for s in (1, -1):
            E = self.eye_centre(s)
            ex = 0.032 * s * es
            f = SUB(f, ellipsoid(H(ex, -0.0945, -0.0020), A(0.0185, 0.0130, 0.0120) * k), k=0.012 * k)   # socket
            # lids: a skin shell around the eyeball, cut open by the almond aperture
            lid = INT(sphere(E, R + 0.0018 * k), above(E + A(0, 0.004, 0) * k, (0, -1, 0)))
            ap = lambda p, s=s, E=E: np.maximum(self.aperture(p, s), (p[:, 1] - E[1]) - 0.002 * k)
            lid = SUB(lid, ap, k=0.0012 * k)
            f = U(f, lid, k=0.0070 * k)
            # upper-lid fold (hooding) above the crease, lower-lid roll and squint bulge
            f = U(f, ellipsoid(H(ex + 0.0010 * s, -0.0905, 0.0088), A(0.0160, 0.0055, 0.0042 + 0.0010 * self.hooded) * k),
                  k=0.0035 * k)
            f = U(f, ellipsoid(H(ex + 0.0010 * s, -0.0912, -0.0110 + 0.0010 * sq), A(0.0135, 0.0040, 0.0030 + 0.0010 * sq) * k),
                  k=0.0030 * k)
            f = SUB(f, sphere(E, R + 0.0004 * k))                                        # room for the eyeball
        return f

    def _cheeks(self, f):
        H, k = self.H, self.k
        e = lambda c, r, **kw: ellipsoid(H(*c), A(*r) * k, **kw)
        fw, cb = self.face_width, self.cheekbones
        parts = []
        for s in (1, -1):
            parts += [e((0.047 * s * fw, -0.0640, -0.0170), (0.0200, 0.0160, 0.0120 * cb)),            # zygoma
                      capsule(H(0.050 * s * fw, -0.0600, -0.0180), H(0.066 * s * fw, -0.0100, -0.0140), 0.0068 * k),
                      e((0.0300 * s, -0.0815, -0.0340), (0.0140, 0.0100, 0.0160))]                   # malar pad
        f = U(f, *parts, k=0.012 * k)
        for s in (1, -1):
            if self.cheek_hollow > 0:
                f = SUB(f, e((0.0470 * s * fw, -0.0560 - 0.0035 * self.cheek_hollow, -0.0500), (0.0160, 0.0060, 0.0160)),
                    k=0.020 * k)
            if self.temple_hollow > 0:
                f = SUB(f, e((0.0755 * s * self.cranium_width, -0.0340, 0.0230), (0.0050 * self.temple_hollow, 0.0220, 0.0220)),
                    k=0.025 * k)
        return f

    def _nose(self, f):
        H, k = self.H, self.k
        nl, nw, nt, nb = self.nose_length, self.nose_width, self.nose_tip, self.nose_bridge
        tip_y = -0.0880 - 0.0225 * nl
        bridge = chain([H(0, -0.0915 - 0.002 * nb, 0.0040), H(0, -0.0985 - 0.003 * nb, -0.0100),
                        H(0, tip_y + 0.0060, -0.0270)], [0.0046 * k, 0.0050 * k, 0.0058 * k * nw])
        nose = U(bridge, *[ellipsoid(H(0.0085 * s * nw, -0.0950, -0.0220), A(0.0075 * nw, 0.0090, 0.0140) * k)
                           for s in (1, -1)], k=0.006 * k)
        tip = U(sphere(H(0, tip_y + 0.0005, -0.0355), 0.0082 * k * nt),
                *[sphere(H(0.0042 * s * nw, tip_y + 0.0015, -0.0365), 0.0070 * k * nt) for s in (1, -1)], k=0.004 * k)
        nose = U(nose, tip, k=0.006 * k)
        alae = [ellipsoid(H(0.0145 * s * nw, -0.0990, -0.0410), A(0.0072 * nw, 0.0080, 0.0068) * k) for s in (1, -1)]
        nose = U(nose, *alae, k=0.0042 * k)
        f = U(f, nose, k=0.0070 * k)
        for s in (1, -1):
            f = SUB(f, ellipsoid(H(0.0060 * s * nw, tip_y + 0.0095, -0.0462), A(0.0026 * nw, 0.0042, 0.0017) * k,
                                 R=rot((0, 0, 1), -18 * s)), k=0.0012 * k)                      # nostrils
        return f

    def _mouth(self, f):
        H, k = self.H, self.k
        ls, lu, ll, mw = self.lip_size, self.lip_upper, self.lip_lower, self.mouth_width
        upper = U(ellipsoid(H(0, -0.0960, -0.0615), A(0.0200 * ls * mw, 0.0062, 0.0042 * ls * lu) * k, R=rot((1, 0, 0), -15)),
                  sphere(H(0, -0.0995, -0.0628), 0.0034 * k * lu), k=0.004 * k)
        lower = ellipsoid(H(0, -0.0940, -0.0705), A(0.0172 * ls * mw, 0.0068, 0.0050 * ls * ll) * k, R=rot((1, 0, 0), 12))
        f = U(f, U(upper, lower, k=0.003 * k), k=0.0028 * k)
        # mouth corners (modiolus) and the lip line
        for s in (1, -1):
            f = SUB(f, sphere(H(0.0245 * s * mw, -0.0880, -0.0665 + 0.0035 * self.mouth_corners), 0.0022 * k), k=0.0025 * k)
        f = SUB(f, stroke(f, self.mouth_line(), 0.0010 * k, 0.0016 * k, FRONT), k=0.0010 * k)
        return f

    def _jaw(self, f):
        H, k = self.H, self.k
        jw, js, cs, cf = self.jaw_width, self.jaw_strength, self.chin_size, self.chin_forward
        parts = []
        for s in (1, -1):
            parts += [capsule(H(0.056 * s * jw, 0.014, -0.070), H(0.022 * s, -0.078 - cf, -0.104), 0.0135 * k * js),
                      sphere(H(0.054 * s * jw, 0.010, -0.074), 0.0090 * k * js),                       # gonial angle
                      ellipsoid(H(0.047 * s * jw, -0.024, -0.052), A(0.0060, 0.0150, 0.0170) * k * js)]  # masseter
        f = U(f, *parts, k=0.020 * k)
        chin = ellipsoid(H(0, -0.0810 - cf, -0.1020), A(0.0240, 0.0180, 0.0200) * k * cs)
        if self.chin_square > 0:
            chin = U(chin, *[sphere(H(0.0095 * s, -0.0830 - cf, -0.1035), 0.0115 * k * cs * self.chin_square)
                             for s in (1, -1)], k=0.008 * k)
        return U(f, chin, k=0.016 * k)

    def _ears(self, f):
        H, k, er, cw = self.H, self.k, self.ear_size, self.cranium_width
        for s in (1, -1):
            C = A(0.075 * cw, 0.012, -0.004)
            P = lambda x, y, z, s=s: H(*(((A(x * cw, y, z) - C) * er + C) * A(s, 1, 1)))
            base = ellipsoid(P(0.074, 0.012, -0.004), A(0.0065, 0.0170 * er, 0.0260 * er) * k, R=rot((0, 0, 1), 14 * s))
            helix = chain([P(0.077, -0.004, 0.018), P(0.0795, 0.004, 0.027), P(0.0815, 0.016, 0.0265),
                           P(0.0830, 0.0255, 0.0145), P(0.0835, 0.0285, -0.0015), P(0.0815, 0.0240, -0.0170),
                           P(0.0785, 0.0140, -0.0275)],
                          [0.0020 * k, 0.0024 * k, 0.0026 * k, 0.0027 * k, 0.0026 * k, 0.0024 * k, 0.0026 * k])
            lobe = ellipsoid(P(0.0770, 0.0070, -0.0310), A(0.0040, 0.0070, 0.0075) * k * er)
            anti = chain([P(0.0800, 0.0200, -0.0120), P(0.0810, 0.0170, 0.0050), P(0.0790, 0.0060, 0.0170)],
                         [0.0017 * k, 0.0019 * k, 0.0015 * k])
            tragus = sphere(P(0.0775, -0.0035, -0.0090), 0.0034 * k * er)
            ear = U(base, helix, lobe, k=0.003 * k)
            ear = SUB(ear, sphere(P(0.0820, 0.0080, -0.0080), 0.0085 * k * er), k=0.002 * k)      # concha bowl
            ear = U(ear, anti, tragus, k=0.0025 * k)
            f = U(f, ear, k=0.005 * k)
        return f

    def _strokes(self, f):
        """Surface detail laid on with brush strokes projected from the front."""
        if not self.lines:
            return f
        H, k = self.H, self.k
        es, nl, ag = self.eye_spacing, self.nasolabial, self.age
        carve = []
        for s in (1, -1):
            # nasolabial fold: from beside the ala, around the mouth corner
            carve.append(stroke(f, [H(0.0195 * s, -0.13, -0.0400), H(0.0245 * s, -0.13, -0.0520),
                                    H(0.0275 * s, -0.13, -0.0630)],
                                [0.0018 * k, 0.0026 * k, 0.0016 * k], 0.0008 * k * nl, FRONT))
            # alar crease around the nostril wing
            carve.append(stroke(f, [H(0.0110 * s, -0.13, -0.0330), H(0.0190 * s, -0.13, -0.0370),
                                    H(0.0215 * s, -0.13, -0.0440), H(0.0170 * s, -0.13, -0.0480)],
                                0.0013 * k, 0.0008 * k, FRONT))
            # upper-lid crease, following the aperture's upper arc ~3.5 mm higher
            ex = 0.032 * s * es
            carve.append(stroke(f, [H(ex - 0.0115 * s, -0.13, 0.0020), H(ex - 0.0050 * s, -0.13, 0.0065),
                                    H(ex + 0.0040 * s, -0.13, 0.0068), H(ex + 0.0120 * s, -0.13, 0.0035)],
                                0.0012 * k, 0.0006 * k * self.lid_crease, FRONT))
            # tear trough / lid-cheek junction
            carve.append(stroke(f, [H(ex - 0.0090 * s, -0.13, -0.0120), H(ex + 0.0010 * s, -0.13, -0.0165),
                                    H(ex + 0.0120 * s, -0.13, -0.0150)], 0.0012 * k, 0.0007 * k * (0.5 + ag), FRONT))
            # glabella "11" lines
            carve.append(stroke(f, [H(0.0040 * s, -0.13, 0.0110), H(0.0050 * s, -0.13, 0.0240)],
                                0.0013 * k, 0.0004 * k * self.brow_furrow, FRONT))
            # crow's feet
            for dz in (-0.004, 0.0, 0.004):
                carve.append(stroke(f, [H(ex + 0.0165 * s, -0.13, -0.0030 + dz * 0.4), H(ex + 0.0225 * s, -0.13, -0.0030 + dz)],
                                    0.0011 * k, 0.0003 * k * ag, FRONT))
        # mentolabial sulcus under the lower lip
        carve.append(stroke(f, [H(-0.0120, -0.13, -0.0790), H(0, -0.13, -0.0810), H(0.0120, -0.13, -0.0790)],
                            [0.0024 * k, 0.0030 * k, 0.0024 * k], 0.0011 * k, FRONT))
        # forehead lines
        for z, w in ((0.044, 0.034), (0.054, 0.030)):
            carve.append(stroke(f, [H(-w, -0.13, z - 0.0015), H(0, -0.13, z), H(w, -0.13, z - 0.0015)],
                                0.0016 * k, 0.0004 * k * ag, FRONT))
        f = SUB(f, U(*carve), k=0.0022 * k)
        add = []
        for s in (1, -1):   # philtrum columns
            add.append(stroke(f, [H(0.0035 * s, -0.13, -0.0470), H(0.0048 * s, -0.13, -0.0575)],
                              [0.0013 * k, 0.0017 * k], 0.0007 * k, FRONT, mode='add'))
        return U(f, *add, k=0.0015 * k)

    def sdf(self):
        if getattr(self, '_sdf', None) is None:
            f = self._skull()
            for layer in (self._brow, self._cheeks, self._nose, self._mouth, self._jaw, self._ears, self._eyes,
                          self._strokes):
                f = layer(f)
            self._sdf = f
        return self._sdf
