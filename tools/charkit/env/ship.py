"""Plank-sewn, double-ended ships in the South Indian manner: a parametric hull that everything else is fitted to.
Ship space: x forward, z = 0 at the waterline, metres. A bigger ship is a Hull with other numbers."""
import numpy as np
from .patches import *
from .patches import _paint
from .shapes import Members
from .kit import box_col
from ..sdf import smooth01, fbm, rot


class Hull:
    """decks: [(x from, x to, z)] aft to fore. gate: (side, x from, x to), an opening in the bulwark down to the deck.
    holds: [(x from, x to, floor z)] rooms below a deck: floor, lined sides, bulkheads at the ends, the deck's underside;
    the deck above is a thin slab there. hatches: [(x from, x to, y from, y to)] openings in the decks (into a hold)."""

    def __init__(self, L=22.0, B=3.1, side=2.9, draft=1.15, bow=2.3, stern=1.9, castle=0.7, fore=0.35, keel=0.73, decks=(), gate=None, wall=0.14, strakes=13,
                 holds=(), hatches=(), slab=0.1):
        self.__dict__.update(L=L, B=B, side=side, draft=draft, bow=bow, stern=stern, castle=castle, fore=fore, keel=keel, decks=decks, gate=gate, wall=wall, strakes=strakes,
                             holds=holds, hatches=hatches, slab=slab)

    def _strips(self, a, b):
        """The deck from x a to b cut around the hatches: [(x from, x to, y from or None, y to or None)] (None: the side)."""
        cuts = sorted(h for h in self.hatches if h[1] > a and h[0] < b)
        out, x = [], a
        for h in cuts:
            if h[0] > x:
                out.append((x, h[0], None, None))
            out += [(max(h[0], a), min(h[1], b), None, h[2]), (max(h[0], a), min(h[1], b), h[3], None)]
            x = min(h[1], b)
        if x < b:
            out.append((x, b, None, None))
        return out

    def _over(self, a, b):
        """[a, b] cut at the holds' ends: [(x from, x to, the hold below or None)]."""
        out, x = [], a
        for h in sorted(self.holds):
            lo, hi = max(h[0], a), min(h[1], b)
            if hi <= lo:
                continue
            if lo > x:
                out.append((x, lo, None))
            out.append((lo, hi, h)); x = hi
        if x < b:
            out.append((x, b, None))
        return out

    # ---- the form
    def sheer(self, x):
        """Height of the top of the side at x."""
        u, k = np.clip(np.asarray(x, float) / (self.L / 2), -1, 1), 1.0
        a, f = self.decks[0][1], self.decks[-1][0]
        return self.side + np.where(u > 0, self.bow * np.abs(u) ** 2.4, self.stern * np.abs(u) ** 1.8) + self.castle * smooth01((a + 1.0 - x) / 0.9) + self.fore * smooth01((x - f + 1.0) / 0.9)

    def _uv(self, u, q):
        au = np.abs(u)
        X = u * self.L / 2 * (self.keel + (1 - self.keel) * q ** 0.9)
        K = -self.draft + (self.draft - 0.15) * au ** 4
        S = self.sheer(u * self.L / 2)
        B = self.B * np.maximum(np.where(u > 0, np.clip(1 - au ** 2.5, 0, 1) ** 0.75, np.clip(1 - au ** 3.6, 0, 1) ** 0.70), 0.04)
        return X, B * np.sin(np.pi / 2 * q) ** (0.55 + 0.75 * au ** 2), K + (S - K) * q ** (1.7 - 0.6 * au ** 2)

    def find(self, x, z):
        """(u, q) of the point of the side at x, z (clamped to the sheer)."""
        x, z = np.broadcast_arrays(np.asarray(x, float), np.asarray(z, float))
        q = np.full(x.shape, 0.7)
        for _ in range(24):
            u = np.clip(x / (self.L / 2 * (self.keel + (1 - self.keel) * q ** 0.9)), -1, 1)
            au = np.abs(u)
            K = -self.draft + (self.draft - 0.15) * au ** 4
            q = 0.5 * q + 0.5 * np.clip((z - K) / (self.sheer(u * self.L / 2) - K), 0, 1) ** (1 / (1.7 - 0.6 * au ** 2))
        return u, q

    def half(self, x, z):
        """Half breadth at x, z."""
        return self._uv(*self.find(x, z))[1]

    def deck(self, x):
        z = np.full(np.shape(x), self.decks[0][2], float)
        for a, b, h in self.decks:
            z = np.where(np.asarray(x) >= a, h, z)
        return z

    def _open(self, x, side):
        g = self.gate
        return (x > g[1]) & (x < g[2]) if g and g[0] == side else np.zeros(np.shape(x), bool)

    def _breaks(self, side, n=40):
        """Lengthwise breakpoints 0..1, doubled where something steps."""
        b = list(0.5 - 0.5 * np.cos(np.pi * (0.06 + 0.88 * np.linspace(0, 1, n + 1))) / np.cos(np.pi * 0.06))
        steps = [d[0] for d in self.decks[1:]] + ([self.gate[1], self.gate[2]] if self.gate and self.gate[0] == side else [])
        for x in steps:
            t = x / self.L + 0.5
            b = [q for q in b if abs(q - t) > 0.006] + [t - 0.0004, t + 0.0004]
        return np.array(sorted(b))

    # ---- surfaces
    def build(self, S, art_side=None):
        """Adds outer sides, bulwarks, rail, decks and the walls between decks to the Patches S."""
        for side in (-1, 1):
            U0 = self._breaks(side)

            def outer(U, V, side=side):
                u = U * 2 - 1
                xs = u * self.L / 2
                _, qg = self.find(xs, self.deck(xs) + 0.03)
                x, y, z = self._uv(u, V * np.where(self._open(xs, side), qg, 1.0))
                return np.stack([x, side * y, z], 1)
            S.add(outer, (U0, [0, .10, .22, .35, .48, .60, .72, .84, .93, 1]), (720, 210), (0, side, 0), art_side or self.planking)

            def rail(U, V, side=side):
                xs = (U * 2 - 1) * self.L / 2
                top = np.where(self._open(xs, side), self.deck(xs) + 0.0, self.sheer(xs))
                y = self.half(xs, top)
                w = np.interp(V, [0, .2, .4, .6, .8, 1], [.02, .09, .07, -.21, -.23, -.15])
                h = np.interp(V, [0, .2, .4, .6, .8, 1], [-.12, -.06, .08, .08, -.06, -.12])
                return np.stack([xs, side * np.maximum(y + w, 0), top + h * np.where(self._open(xs, side), 0.45, 1)], 1)
            def off_rail(P, side=side):
                top = np.where(self._open(P[:, 0], side), self.deck(P[:, 0]), self.sheer(P[:, 0]))
                return P - np.stack([P[:, 0], side * np.maximum(self.half(P[:, 0], top) - 0.07, 0), top - 0.04], 1)
            S.add(rail, (U0, 5), (900, 30), off_rail, self._rail_art)

            def inner(U, V, side=side):
                xs = (U * 2 - 1) * self.L / 2
                d = self.deck(xs)
                top = np.where(self._open(xs, side), d, self.sheer(xs))
                z = d - 0.1 + V * (top - d + 0.1)
                return np.stack([xs, side * np.maximum(self.half(xs, z) - self.wall, 0), z], 1)
            S.add(inner, (U0, 2), (560, 50), (0, -side, 0), self._lining)
        def sheet(a, b, z, y0, y1, inset=0.10, up=1):
            """A level sheet from x a to b at height z, across from y0 to y1 (None: the side)."""
            def fn(U, V):
                x = a + (b - a) * U
                w = np.maximum(self.half(x, z) - inset, 0.02)
                lo = -w if y0 is None else np.maximum(np.full(len(x), y0), -w)
                hi = w if y1 is None else np.minimum(np.full(len(x), y1), w)
                return np.stack([x, lo + (hi - lo) * V, np.full(len(x), z)], 1)
            frac_ = 1.0 if y0 is None and y1 is None else 0.5
            S.add(fn, (max(4, int((b - a) * 1.2)), 2), (max(8, int((b - a) / 0.035)), max(16, int(170 * frac_))), (0, 0, up), self.boards, base='teak')
        for a, b, z in self.decks:
            a, b = max(a, -self.L / 2 + 1.0), min(b, self.L / 2 - 1.4)
            for p, q, y0, y1 in self._strips(a, b):
                sheet(p, q, z, y0, y1)
                for p_, q_, hold in self._over(p, q):
                    if hold:
                        sheet(p_, q_, z - self.slab, y0, y1, up=-1)                                  # its underside, seen from the hold
        for x0, x1, zf in self.holds:
            z1 = float(self.deck((x0 + x1) / 2)) - self.slab
            sheet(x0, x1, zf, None, None, inset=self.wall)
            for side in (-1, 1):
                def lining(U, V, side=side, x0=x0, x1=x1, zf=zf, z1=z1):
                    x = x0 + (x1 - x0) * U
                    z = zf - 0.02 + V * (z1 - zf + 0.04)
                    return np.stack([x, side * np.maximum(self.half(x, z) - self.wall, 0.02), z], 1)
                S.add(lining, (max(4, int(x1 - x0)), 4), (int((x1 - x0) / 0.03), int((z1 - zf) / 0.03)), (0, -side, 0), self._lining)
            for x, n in ((x0, 1), (x1, -1)):
                def bulk(U, V, x=x, zf=zf, z1=z1):
                    z = zf + (z1 - zf) * V
                    return np.stack([np.full(len(U), x), (2 * U - 1) * np.maximum(self.half(x, z) - self.wall + 0.07, 0.02), z], 1)   # into the planking: no slivers at the lining
                S.add(bulk, (6, 2), (190, int((z1 - zf) / 0.03)), (n, 0, 0), self._lining)
        for (_, x, z0), (_, _, z1) in zip(self.decks[:-1], self.decks[1:]):
            lo, hi = min(z0, z1), max(z0, z1)

            def wall(U, V, x=x, lo=lo, hi=hi):
                z = lo + (hi - lo) * V
                return np.stack([np.full(len(U), x), (2 * U - 1) * (self.half(x, z) - 0.10), z], 1)
            S.add(wall, (6, 1), (190, int((hi - lo) / 0.03)), (1 if z0 > z1 else -1, 0, 0), self._screen)
        return S

    # ---- their decoration (a plain working ship overrides these: assets/environment/longboat/spec.py)
    def _rail_art(self, U, V, P, pt):
        return ropework(P[:, 0], np.clip(V / 0.4, 0, 1), pt, V < 0.4, 0.22, deep=0.018) + self._top(U, V, P, pt)

    def planking(self, U, V, P, pt):
        """Sewn strakes, tarred below the water; under the rail a petal frieze, a gilt moulding and a jewelled band."""
        x, z = P[:, 0], P[:, 2]
        u, q = self.find(x, z)
        d = self.sheer(u * self.L / 2) - z                                              # below the rail
        au = np.abs(u)                                                                  # strakes run fair, whatever steps the rail takes
        K, fair = -self.draft + (self.draft - 0.15) * au ** 4, self.side + np.where(u > 0, self.bow * au ** 2.4, self.stern * au ** 1.8)
        k = np.clip((z - K) / (fair - K), 0, 2) ** (1 / (1.7 - 0.6 * au ** 2)) * self.strakes
        f, row = frac(k), np.floor(k)
        a = u * self.L / 2
        H = 0.016 * (1 - f) - 0.022 * (np.minimum(f, 1 - f) < 0.07)
        butt = frac(a / 3.4 + row * 0.37) < 0.006
        sewn = (np.minimum(f, 1 - f) < 0.17) & (frac(a / 0.17) < 0.34)
        H = H - 0.012 * butt + 0.012 * sewn
        if pt is not None:
            pt.fill('teak', rough=0.8)
            t = np.random.default_rng(3).uniform(-1, 1, 999)[(row * 7 + np.floor(a / 3.4 + row * 0.37) * 31).astype(int) % 999]
            pt.blend(np.clip(t, 0, 1) * 0.4, 'teak_lt').blend(np.clip(-t, 0, 1) * 0.45, 'teak_dk')
            pt.blend((fbm(np.stack([a * 1.6, z * 26, 0 * a], 1), 3) > 0.12) * 0.35, 'teak_dk')
            pt.blend(sewn * 0.75, 'rope')
            wet = smooth01((0.30 + 0.10 * fbm(P * 1.5, 2) - z) / 0.12)
            pt.blend(wet * 0.92, 'tar').blend(wet * (z > 0.02) * (fbm(P * 9, 2) > 0.25) * 0.7, 'weed')
            pt.blend(np.exp(-((z - 0.34) / 0.07) ** 2) * 0.5, (0.80, 0.76, 0.66))              # salt line
        band = lambda lo, hi: ((d >= lo) & (d < hi), np.clip((hi - d) / (hi - lo), 0, 1))
        for (lo, hi), put in (((-0.1, 0.52), lambda b, m: petals(a, b, pt, m, 0.46)), ((0.52, 0.64), lambda b, m: ropework(a, b, pt, m)),
                              ((0.64, 1.12), lambda b, m: jewels(a, b, pt, m, 0.68)), ((1.12, 1.26), lambda b, m: ropework(a, b, pt, m, col='gold_dk'))):
            m, b = band(lo, hi)
            H = np.where(m, put(b, m) + 0.02, H)
        return H

    def _top(self, U, V, P, pt):
        m = V >= 0.4
        if pt is not None:
            pt.where(m, 'teak', rough=0.6)
            pt.blend(m * (fbm(P * np.array([2, 40, 40]), 2) > 0.1) * 0.4, 'teak_dk')
        return m * 0.0

    def _lining(self, U, V, P, pt):
        x, d = P[:, 0], self.sheer(P[:, 0]) - P[:, 2]
        rib = np.abs(frac(x / 0.95) - 0.5) * 0.95 < 0.075
        seam = frac(P[:, 2] / 0.23) < 0.08
        if pt is not None:
            pt.fill('teak', rough=0.8).where(rib, 'teak_dk')
            pt.blend((fbm(P * np.array([1.6, 26, 26]), 3) > 0.12) * 0.3, 'teak_dk')
        m = (d < 0.22) & (d > 0.02)
        return np.where(m, petals(x, np.clip((0.22 - d) / 0.2, 0, 1), pt, m, 0.34, deep=0.012) + 0.03, 0.045 * rib - 0.014 * seam * ~rib)

    def boards(self, U, V, P, pt):
        """Deck planking, worn pale down the middle."""
        x, y = P[:, 0], P[:, 1]
        k = y / 0.23
        row, f = np.floor(k), frac(k)
        cell = np.floor(x / 2.7 + row * 0.41)
        gap = (np.minimum(f, 1 - f) < 0.055) | (frac(x / 2.7 + row * 0.41) < 0.010)
        peg = np.hypot((frac(x / 2.7 + row * 0.41) - 0.03) * 2.7, (np.abs(f - 0.5) - 0.24) * 0.23) < 0.022
        if pt is not None:
            t = np.random.default_rng(4).uniform(-1, 1, 997)[(row * 13 + cell * 41).astype(int) % 997]
            pt.blend(np.clip(t, 0, 1) * 0.45, 'teak_lt').blend(np.clip(-t, 0, 1) * 0.40, 'teak_dk')
            pt.blend((fbm(np.stack([x * 1.5, y * 34, row], 1), 3) > 0.1) * 0.30, 'teak_dk')
            pt.blend(np.exp(-(y / 1.3) ** 2) * 0.28, 'teak_lt').where(peg, 'teak_dk')
        return -0.016 * gap + 0.004 * peg

    def _screen(self, U, V, P, pt):
        """The carved wall under a raised deck: lotus roundels between pilasters."""
        y, h = P[:, 1], np.ptp(P[:, 2])
        z = P[:, 2] - P[:, 2].min()
        w = 0.92
        c = (frac(y / w + 0.5) - 0.5) * w
        r, th = np.hypot(c, z - h * 0.47), np.arctan2(z - h * 0.47, c)
        R = min(0.36, h * 0.36)
        post, rim = np.abs(np.abs(c) - w / 2) < 0.07, (z > h - 0.13) | (z < 0.10)
        leaf = r < R * (0.80 + 0.20 * np.abs(np.cos(4 * th)))
        if pt is not None:
            pt.fill('crimson', rough=0.75)
        _g = (r < R * 1.12) & ~(r < R * 1.0)
        gold(pt, leaf & (r > R * 0.34)); _paint(pt, leaf & (np.abs(np.sin(4 * th)) > 0.88), 'rose'); _paint(pt, r < R * 0.34, 'pea_blue'); gold(pt, r < R * 0.16); gold(pt, _g, 'gold_dk')
        _paint(pt, post, 'teak_dk'); gold(pt, rim)
        return 0.03 * leaf * (1 - r / R * 0.5) + 0.012 * _g + 0.035 * post + 0.04 * rim + 0.02 * (r < R * 0.16)

    # ---- walking on it
    def colliders(self, n=11, thick=0.13):
        out = []
        for a, b, z in self.decks:
            a, b = max(a, -self.L / 2 + 1.2), min(b, self.L / 2 - 1.6)
            for p0, q0, hold in self._over(a, b):
                m = max(1, int(round((q0 - p0) / 1.0)))                                     # short: each as wide as the hull at its wider end
                e = np.linspace(p0, q0, m + 1)
                e = sorted(set(list(e) + [x for h in self.hatches for x in h[:2] if p0 < x < q0]))
                for p, q in zip(e[:-1], e[1:]):
                    w = float(max(self.half(p, z), self.half(q, z)))
                    deep = self.slab / 2 if hold else 0.6                                             # over a hold: a slab, else solid down
                    for _, _, y0, y1 in self._strips(p, q):
                        lo, hi = (-w if y0 is None else y0), (w if y1 is None else y1)
                        if hi - lo > 0.02:
                            out.append(box_col(((p + q) / 2, (lo + hi) / 2, z - deep), ((q - p) / 2, (hi - lo) / 2, deep), climb=False))   # its edges are the hull's side
        for x0, x1, zf in self.holds:                                                                  # a hold: floor, sides, ends
            z1 = float(self.deck((x0 + x1) / 2)) - self.slab
            e = np.linspace(x0, x1, max(2, int(round((x1 - x0) / 0.5))) + 1)
            for p, q in zip(e[:-1], e[1:]):
                w = float(min(self.half(p, zf + 0.15), self.half(q, zf + 0.15))) - self.wall
                out.append(box_col(((p + q) / 2, 0, zf - 0.15), ((q - p) / 2, w + 0.2, 0.15), climb=False))
                for side in (-1, 1):
                    out.append(box_col(((p + q) / 2, side * (w + 0.08), (zf + z1) / 2), ((q - p) / 2 + 0.02, 0.08, (z1 - zf) / 2), climb=False))
            for x, sg in ((x0, -1), (x1, 1)):
                w = float(self.half(x, z1))
                out.append(box_col((x + sg * 0.06, 0, (zf + z1) / 2), (0.06, w, (z1 - zf) / 2 + 0.05), climb=False))
        # the ends, past the decks: solid to the sheer, so nobody walks in at the stem or climbs in over it
        for a, b in ((self.decks[-1][1] if self.decks[-1][1] < self.L / 2 - 1.6 else self.L / 2 - 1.6, self.L / 2 - 0.05),
                     (-self.L / 2 + 0.05, max(self.decks[0][0], -self.L / 2 + 1.2))):
            e = np.linspace(a, b, max(2, int(round((b - a) / 0.5))) + 1)
            for p, q in zip(e[:-1], e[1:]):
                inner = p if abs(p) < abs(q) else q
                top = float(max(self.sheer(p), self.sheer(q)))
                w = float(self.half(inner, top * 0.5))
                out.append(box_col(((p + q) / 2, 0, (top - self.draft) / 2), ((q - p) / 2, max(w, 0.05), (top + self.draft) / 2), climb=False))
        for side in (-1, 1):
            e = list(np.linspace(-self.L / 2 + 0.3, self.L / 2 - 0.4, n * 2 + 1))
            if self.gate and self.gate[0] == side:
                e = sorted([x for x in e if min(abs(x - self.gate[1]), abs(x - self.gate[2])) > 0.4] + [self.gate[1], self.gate[2]])
            for a, b, z in self.decks[:-1]:                                                    # the rail steps with the decks: a box each side of the step
                u, v = (b, b + 1.1) if z > self.deck(b + 0.5) else (b - 1.1, b)
                e = sorted([x for x in e if not u - 0.35 < x < v + 0.35] + [u, v])
            for p, q in zip(e[:-1], e[1:]):
                mid = (p + q) / 2
                top = float(self.deck(mid) if self._open(np.array(mid), side) else self.sheer(mid) + 0.08)
                for lo, hi, zz in ((-self.draft, 0.6, 0.0), (0.6, top, None)):                     # below the turn of the bilge the hull draws in
                    zz = min((lo + hi) / 2, float(self.deck(mid)) + 0.4) if zz is None else zz        # where it flares: as wide as at a walker's hips
                    yp, yq = float(self.half(p, zz)) - thick, float(self.half(q, zz)) - thick
                    out.append(box_col((mid, side * (yp + yq) / 2, (lo + hi) / 2), (np.hypot(q - p, yq - yp) / 2 + 0.03, thick, (hi - lo) / 2), side * np.degrees(np.arctan2(yq - yp, q - p)), climb=False))
        return out


def stairs(M, x0, z0, x1, z1, y, w, n):
    """Open flight from (x0, z0) up to (x1, z1) added to the Members M. -> its ramp collider."""
    for i in range(n):
        t = (i + 0.5) / n
        M.block((x0 + (x1 - x0) * t, y, z0 + (z1 - z0) * (i + 1) / n - 0.03), (abs(x1 - x0) / n / 2 + 0.03, w / 2 - 0.05, 0.028), r=0.008)
    a = np.degrees(np.arctan2(z1 - z0, abs(x1 - x0)))
    s = np.sign(x1 - x0)
    for e in (-1, 1):
        M.block(((x0 + x1) / 2, y + e * w / 2, (z0 + z1) / 2 - 0.04), (np.hypot(x1 - x0, z1 - z0) / 2 + 0.04, 0.035, 0.12), R=rot((0, 1, 0), -s * a), r=0.01)
    n_ = np.array([-s * np.sin(np.radians(a)), 0, np.cos(np.radians(a))])
    c = box_col(tuple(np.array([(x0 + x1) / 2, y, (z0 + z1) / 2]) - n_ * 0.08), (np.hypot(x1 - x0, z1 - z0) / 2 + 0.05, w / 2, 0.10))
    c['roll'] = -s * a
    return c
