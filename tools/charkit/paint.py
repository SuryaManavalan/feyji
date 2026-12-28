"""Paint-rule helpers: build per-vertex colour / roughness / metallic / aux masks for bake sources.

    pt = Paint(v, tags)
    pt.fill('leather', rough=0.6)
    pt.where(pt.tag('brass'), 'brass', rough=0.3, metal=1)
    pt.where(pt.zbelow(0.59), 'gold', aux=1)
    return pt.out()
Colours are sRGB triples or names in the active palette."""
import numpy as np

PALETTE = {}


def use_palette(p):
    PALETTE.clear()
    PALETTE.update(p)


def _c(col):
    return np.array(PALETTE[col] if isinstance(col, str) else col, dtype=np.float64)


def _hash(v, scale):
    """Deterministic per-position noise in [0,1) (for speckle such as stubble)."""
    q = np.floor(np.asarray(v) * scale)
    h = np.sin(q @ np.array([12.9898, 78.233, 37.719])) * 43758.5453
    return h - np.floor(h)


def _segments_dist(p, pts):
    """Distance from points p to a polyline pts."""
    d = np.full(len(p), np.inf)
    for a, b in zip(pts[:-1], pts[1:]):
        ab = b - a
        t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
        d = np.minimum(d, np.linalg.norm(p - (a + t[:, None] * ab), axis=1))
    return d


class Paint:
    def __init__(self, v, tags=None, faces=None):
        self.v = np.asarray(v, dtype=np.float64)
        self.faces = None if faces is None else np.asarray(faces)
        self._curv = None
        n = len(self.v)
        self.tags = np.asarray(tags) if tags is not None else np.array(['base'] * n)
        self.col = np.zeros((n, 3))
        self.rough = np.full(n, 0.6)
        self.metal = np.zeros(n)
        self.aux = np.zeros(n)

    x = property(lambda s: s.v[:, 0])
    y = property(lambda s: s.v[:, 1])
    z = property(lambda s: s.v[:, 2])

    def fill(self, col, rough=None, metal=None, aux=None):
        return self.where(np.ones(len(self.v), bool), col, rough, metal, aux)

    def where(self, m, col=None, rough=None, metal=None, aux=None):
        if col is not None: self.col[m] = _c(col)
        if rough is not None: self.rough[m] = rough
        if metal is not None: self.metal[m] = metal
        if aux is not None: self.aux[m] = aux
        return self

    def blend(self, w, col):
        """Soft blend toward col with per-vertex weight w (0..1)."""
        w = np.clip(w, 0, 1)[:, None]
        self.col = self.col * (1 - w) + _c(col) * w
        return self

    # ---- masks
    def tag(self, name):
        return self.tags == name

    def zbelow(self, z):
        return self.z < z

    def zband(self, z0, z1):
        return (self.z >= z0) & (self.z < z1)

    def ellipsoid(self, c, r):
        q = (self.v - np.asarray(c)) / np.asarray(r)
        return np.einsum('ij,ij->i', q, q) < 1

    def falloff(self, c, radius):
        return np.clip(1 - np.linalg.norm(self.v - np.asarray(c), axis=1) / radius, 0, 1)

    def limb_stripes(self, a, direction, ts, half_width, outward):
        """Bands around a limb at distances ts along `direction` from `a`, only on the `outward` side."""
        d = np.asarray(direction) / np.linalg.norm(direction)
        t = (self.v - a) @ d
        radial = (self.v - a) - t[:, None] * d
        m = np.zeros(len(self.v), bool)
        for t0 in ts:
            m |= (np.abs(t - t0) < half_width)
        return m & (radial @ np.asarray(outward) > 0)

    # ---- surface-shape masks (need faces)
    def curvature(self, smooth=4):
        """Mean-curvature estimate per vertex (1/m): > 0 concave (creases), < 0 convex (ridges)."""
        if self._curv is None:
            v, f = self.v, self.faces
            e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]])
            e = np.concatenate([e, e[:, ::-1]])
            n = len(v)
            cnt = np.bincount(e[:, 0], minlength=n).astype(np.float64)
            cnt[cnt == 0] = 1
            nb = np.zeros_like(v)
            np.add.at(nb, e[:, 0], v[e[:, 1]])
            L = nb / cnt[:, None] - v
            fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
            vn = np.zeros_like(v)
            for i in range(3):
                np.add.at(vn, f[:, i], fn)
            vn /= np.maximum(np.linalg.norm(vn, axis=1), 1e-12)[:, None]
            el2 = np.zeros(n)
            np.add.at(el2, e[:, 0], np.einsum('ij,ij->i', v[e[:, 1]] - v[e[:, 0]], v[e[:, 1]] - v[e[:, 0]]))
            el2 = el2 / cnt
            c = 2 * np.einsum('ij,ij->i', L, vn) / np.maximum(el2, 1e-12)
            for _ in range(smooth):
                acc = np.zeros(n)
                np.add.at(acc, e[:, 0], c[e[:, 1]])
                c = 0.5 * c + 0.5 * acc / cnt
            self._curv = c
        return self._curv

    def cavity(self, radius=0.004):
        """0..1 mask of creases tighter than ~radius metres."""
        return np.clip(self.curvature() * radius, 0, 1) if self.faces is not None else np.zeros(len(self.v))

    def ridge(self, radius=0.012):
        return np.clip(-self.curvature() * radius, 0, 1) if self.faces is not None else np.zeros(len(self.v))

    def noise(self, scale):
        return _hash(self.v, scale)

    def near_line(self, pts, radius):
        """0..1 falloff around a polyline."""
        return np.clip(1 - _segments_dist(self.v, np.asarray(pts)) / radius, 0, 1)

    def patches(self, col, scale=12.0, cover=0.4, soft=0.18, amount=0.5, seed=0, mask=1.0):
        """Irregular soft-edged pigment patches (vitiligo, blotches, bruising, stains).
        scale: patches per metre; cover: 0..1 share of the surface; mask: extra per-vertex weight."""
        from .sdf import fbm
        n = fbm(self.v * scale, 3, seed=seed) * 1.6 * 0.5 + 0.5
        return self.blend(np.clip((n - (1 - cover)) / soft + 0.5, 0, 1) * amount * mask, col)

    def lesion(self, c, radius, core='scab', rim='sore', seed=0, amount=1.0):
        """Ragged sore around c: inflamed speckled halo, dark crusted core, rough and dry."""
        from .sdf import fbm
        d = np.linalg.norm(self.v - np.asarray(c), axis=1) / radius
        near = d < 2.2
        n = np.zeros(len(d))
        n[near] = fbm(self.v[near] * (2.2 / radius), 4, seed=seed)
        halo = np.clip(1.55 - d + 0.9 * n, 0, 1) * near
        self.blend(halo * 0.75 * amount, rim)
        hard = np.clip((0.62 - d + 1.0 * n) / 0.15, 0, 1) * near
        speck = np.clip((n - 0.25 - 0.25 * np.maximum(d - 0.8, 0)) / 0.1, 0, 1) * (d < 1.4)
        m = np.maximum(hard, speck * 0.8) * amount
        self.blend(m, core)
        self.rough = self.rough * (1 - m) + 0.9 * m
        return self

    # ---- painterly face (reusable across characters; colours are palette names)
    def face(self, face, base='skin', red='skin_red', gold='skin_gold', cool='skin_cool', crease='skin_crease',
             light='skin_light', lips='lips', brow='hair', lash='lash', lid='skin_dark', duct='duct',
             stubble=0.45, zones=1.0, creases=1.0, brows=True, form=1.0):
        """Era-MMO hand-painted face: colour zones (gold forehead, ruddy middle third, cool stubbled lower third),
        curvature shading, eyelids/lash line/tear duct, painted brows and lip shading. Head-local masks."""
        k = face.k
        q = (self.v - face.c) / k
        sm = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1)
        front = q[:, 1] < 0.02
        face_w = sm(0.030, -0.015, q[:, 1]) * sm(-0.140, -0.115, q[:, 2])      # soft "face" weight
        face_m = face_w > 0.5
        # --- zones
        self.blend(face_w * sm(0.010, 0.045, q[:, 2]) * sm(0.075, 0.03, q[:, 2]) * 0.35 * zones, gold)
        cheek = np.clip(1 - np.hypot((np.abs(q[:, 0]) - 0.036) / 0.024, (q[:, 2] + 0.028) / 0.022), 0, 1) * (q[:, 1] < -0.05)
        nose = np.clip(1 - np.linalg.norm(q - np.array([0, -0.108, -0.034]), axis=1) / 0.018, 0, 1)
        ear = (np.abs(q[:, 0]) > 0.068) & (np.abs(q[:, 1] - 0.012) < 0.032) & (np.abs(q[:, 2]) < 0.036)
        self.blend((cheek * 0.40 + nose * 0.35 + ear * 0.35) * zones, red)
        zb = -0.045 + 0.020 * sm(-0.05, 0.0, q[:, 1])
        lipzone = (np.hypot(q[:, 0] / 0.0235 / face.mouth_width, (q[:, 2] + 0.0665) / 0.0105) < 1) & (q[:, 1] < -0.086)
        noseb = (q[:, 2] > -0.049) & (np.abs(q[:, 0]) < 0.022) & (q[:, 1] < -0.092)
        beard_w = face_w * sm(zb + 0.008, zb - 0.008, q[:, 2]) * ~lipzone * ~noseb
        beard = beard_w > 0.5
        self.blend(beard_w * 0.30 * zones, cool)
        self.blend((self.noise(2600.0 / k) > 0.6) * beard_w * stubble * 0.5, brow)
        # --- painted light: the head's planes as a soft key from above and in front (the front plane bright, the
        # sides, the underside of brow, nose, lip and jaw darker and warmer), because the runtime lights skin softly
        # and the form has to be in the paint (era-MMO hand painting; docs/wiki/concepts/faces.md)
        if self.faces is not None and form:
            nv = vertex_normals(self.v, self.faces)
            L = np.array([0.22, -0.74, 0.64]); L /= np.linalg.norm(L)
            head = sm(0.165, 0.125, np.linalg.norm(q * np.array([1.0, 1.0, 0.85]), axis=1))
            lit = sm(-0.35, 0.85, nv @ L)
            under = sm(-0.25, -0.75, nv[:, 2]) * sm(-0.06, -0.10, q[:, 2])                  # under the jaw: the neck in its shadow
            sock = sum(np.clip(1 - np.linalg.norm(self.v - face.eye_centre(s), axis=1) / (0.024 * k), 0, 1) for s in (1, -1))
            val = (0.80 + 0.28 * lit) * (1 - 0.30 * under) * (1 - 0.16 * np.clip(sock, 0, 1))
            val = 1 + (val - 1) * head * form
            warm = np.stack([np.ones_like(val), 0.985 - 0.06 * (1 - val), 0.97 - 0.10 * (1 - val)], 1)
            self.col = np.clip(self.col * val[:, None] * warm, 0, 1)
        # --- curvature shading
        if self.faces is not None:
            self.blend(self.cavity(0.0045) * 0.65 * creases, crease)
            self.blend(self.ridge(0.010) * 0.30 * creases * face_w, light)
        # --- eyes
        for s in (1, -1):
            E = face.eye_centre(s)
            rq = np.linalg.norm(self.v - E, axis=1) / k
            ap = face.aperture(self.v, s) / k
            infront = (self.v[:, 1] - E[1]) / k < 0.002
            near = infront & (rq < face.EYE_R + 0.0060)
            upper = (self.v[:, 2] - E[2]) / k > -0.001
            self.blend((near & upper) * np.clip(1 - ap / 0.0060, 0, 1) * 0.55, lid)              # lid shadow
            self.blend((near & ~upper) * np.clip(1 - ap / 0.0045, 0, 1) * 0.30, lid)
            self.where(near & upper & (ap > -0.0004) & (ap < 0.0011), lash)                     # upper lash line
            self.blend((near & ~upper & (ap > -0.0002) & (ap < 0.0006)) * 0.6, lash)
            inner = E + np.array([-0.0135 * s * face.eye_width, -0.006, -0.0012]) * k
            self.blend(np.clip(1 - np.linalg.norm(self.v - inner, axis=1) / (0.0028 * k), 0, 1), duct)
        # --- brows (under the brow mesh; soft halo where hairs thin out)
        if brows:
            for s in (1, -1):
                bp = face.brow_path(s)
                d = _segments_dist(self.v[:, [0, 2]], bp[:, [0, 2]])
                m = front & (q[:, 1] < -0.06) & (q[:, 2] > 0.005)
                self.blend(m * np.clip(1 - d / (0.0052 * k), 0, 1) ** 0.7 * 0.85, brow)
        # --- lips
        self.blend(lipzone * 0.75, lips)
        ml = face.mouth_line()
        dl = _segments_dist(self.v[:, [0, 2]], ml[:, [0, 2]])
        self.blend(lipzone * np.clip(1 - dl / (0.0018 * k), 0, 1) * 0.7, crease)
        lowc = np.clip(1 - np.hypot(q[:, 0] / 0.009, (q[:, 2] + 0.0712) / 0.0035), 0, 1) * lipzone
        self.blend(lowc * 0.30, light)
        # --- roughness: oily T-zone and lips sheen, matte stubble
        tz = face_m & (((q[:, 2] > 0.02) & (np.abs(q[:, 0]) < 0.03)) | (nose > 0.1))
        self.rough[face_m] = 0.62
        self.rough[tz] = 0.44
        self.rough[lipzone] = 0.36
        self.rough[beard] = 0.70
        return self

    def eyes(self, face, sclera='sclera', iris='iris', iris_light='iris_light', limbus='pupil', pupil='pupil',
             vein='sclera_red', iris_r=0.0058, pupil_r=0.0024):
        """Eyeballs: warm sclera reddening toward the corners, dark limbal ring, streaked iris with a lighter
        inner ring, glossy cornea."""
        k = face.k
        self.fill(sclera, rough=0.06)
        for s in (1, -1):
            q = (self.v - face.eye_centre(s)) / k
            mine = (self.x * s > 0) & (q[:, 1] < 0)
            r = np.hypot(q[:, 0], q[:, 2])
            side = np.clip((np.abs(q[:, 0]) - 0.006) / 0.006, 0, 1) * mine
            self.blend(side * 0.45, vein)
            ang = np.arctan2(q[:, 2], q[:, 0])
            streak = 0.5 + 0.5 * np.sin(ang * 23 + 3 * np.sin(ang * 7))
            ir = mine & (r < iris_r)
            self.where(ir, iris, rough=0.03)
            self.blend(ir * np.clip(1 - np.abs(r - 0.0036) / 0.0014, 0, 1) * (0.5 + 0.4 * streak), iris_light)
            self.blend(ir * np.clip((r - (iris_r - 0.0011)) / 0.0011, 0, 1) * 0.85, limbus)
            self.where(mine & (r < pupil_r), pupil)
        return self

    def weather(self, grime='grime', wear=None, dust='dust', cavity=0.6, edge=0.35, dust_amt=0.35,
                dust_z=(0.0, 0.45), radius=0.006, mottle=0.18, seed_scale=38.0, metal_keep=True):
        """Generic use-and-age pass for any piece: grime in creases, worn/lightened ridges, dust that
        thickens toward the ground, plus large-scale colour mottling so no surface is a flat fill.
        wear: colour for worn edges (default: the current colour lightened)."""
        n = len(self.v)
        cav = self.cavity(radius) if self.faces is not None else np.zeros(n)
        rid = self.ridge(radius * 2.0) if self.faces is not None else np.zeros(n)
        mot = self.noise(seed_scale) * 0.6 + self.noise(seed_scale * 3.1) * 0.4      # ~[-1, 1]
        self.col = self.col * (1.0 + mottle * mot[:, None])
        self.col = self.col * (1 - cavity * cav[:, None]) + _c(grime) * (cavity * cav[:, None])
        wc = np.clip(self.col * 1.35 + 0.04, 0, 1) if wear is None else _c(wear)
        we = (edge * rid * (0.6 + 0.4 * (mot > -0.2)))[:, None]
        if metal_keep:
            we = we * (1 - 0.5 * self.metal[:, None])
        self.col = self.col * (1 - we) + wc * we
        self.rough = np.clip(self.rough + 0.15 * cav - 0.12 * rid * (self.metal > 0.5), 0.03, 1)
        z0, z1 = dust_z
        dz = np.clip((z1 - self.z) / max(z1 - z0, 1e-6), 0, 1) ** 1.5
        dm = (dust_amt * dz * np.clip(0.6 + 0.6 * self.noise(90.0), 0, 1))[:, None]
        self.col = self.col * (1 - dm) + _c(dust) * dm
        self.col = np.clip(self.col, 0, 1)
        return self

    def tone(self, **kw):
        """Megabonk-style painted value steps (see tone_colors)."""
        if self.faces is not None:
            self.col = tone_colors(self.col, self.v, self.faces, **kw)
        return self

    def out(self):
        return self.col, self.rough, self.metal, self.aux


def vertex_normals(v, f):
    fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    vn = np.zeros_like(v)
    for i in range(3):
        np.add.at(vn, f[:, i], fn)
    return vn / np.maximum(np.linalg.norm(vn, axis=1), 1e-12)[:, None]


def tone_colors(col, v, faces, light=(-0.45, -0.55, 0.70), steps=3, strength=0.22, warm=0.06, top=0.10):
    """Painted value steps: a soft key light from above-front-left is quantised into `steps` hard bands and
    multiplied into the albedo (warm lights, cool shadows), plus a little top-down gradient, so forms read
    as blocky hand-shaded pixel art before any real lighting. Character.style['tone'] holds the kwargs."""
    v = np.asarray(v, dtype=np.float64)
    vn = vertex_normals(v, np.asarray(faces))
    L = np.asarray(light, dtype=np.float64)
    L /= np.linalg.norm(L)
    d = np.clip(vn @ L * 0.5 + 0.5, 0, 1)
    q = np.round(d * steps) / steps
    zt = (v[:, 2] - v[:, 2].min()) / max(np.ptp(v[:, 2]), 1e-6)
    g = (1.0 + strength * (q - 0.5) * 2.0) * (1.0 + top * (zt - 0.5) * (np.ptp(v[:, 2]) > 0.5))
    tint = np.stack([1 + warm * (q - 0.5), np.ones_like(q), 1 - warm * (q - 0.5)], 1)
    return np.clip(np.asarray(col) * g[:, None] * tint, 0, 1)


WEATHER = dict(cavity=0.55, edge=0.30, dust_amt=0.40, dust_z=(0.0, 0.50))


def finish(pt, weather=None):
    """Shared end of every paint rule: the weathering pass (per-piece tweaks via `weather`)."""
    return pt.weather(**{**WEATHER, **(weather or {})}).out()


def solid(col, rough, metal=0.0, weather=None, **tagged):
    """Paint rule: one colour, plus tag -> (colour, rough, metal) overrides, then weathering."""
    def f(v, tags, faces=None):
        pt = Paint(v, tags, faces).fill(col, rough=rough, metal=metal)
        for t, (c, r, m) in tagged.items():
            pt.where(pt.tag(t), c, rough=r, metal=m)
        return finish(pt, weather)
    return f
