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


class Paint:
    def __init__(self, v, tags=None):
        self.v = np.asarray(v, dtype=np.float64)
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

    def out(self):
        return self.col, self.rough, self.metal, self.aux
