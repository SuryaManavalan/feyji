"""Leaf geometry: alpha-cut cards textured from the shared sprite atlas (leafart). A Cards object collects quads and
curved strips with their own normals (soft crown shading), tint and sway weight (wind, applied by the game)."""
import numpy as np
from .leafart import uv as _cell, CELLS
from ..humanoid import nrm

V = lambda *a: np.asarray(a if len(a) > 1 else a[0], float)
UP = V(0, 0, 1)


class Cards:
    def __init__(self, seed=0):
        self.v, self.f, self.uv, self.n, self.tint, self.sway, self.count = [], [], [], [], [], [], 0
        self.rng, self.atlases = np.random.default_rng(seed), set()

    def _uv(self, sprite, x, y):
        self.atlases.add(CELLS[sprite][4])
        return _cell(sprite, x, y)

    def _add(self, v, f, uv, n, tint, sway):
        k = len(v)
        n = np.broadcast_to(n, (k, 3))
        self.v.append(v); self.f.append(np.asarray(f) + self.count); self.uv.append(uv)
        self.n.append(n / np.linalg.norm(n, axis=1, keepdims=True))
        t = np.broadcast_to(np.asarray(tint, float), (k, 3)) if np.ndim(tint) else np.full((k, 3), float(tint))
        self.tint.append(t); self.sway.append(np.broadcast_to(np.asarray(sway, float), (k,)))
        self.count += k

    def arrays(self):
        c = np.concatenate
        return dict(verts=c(self.v).astype(np.float32), faces=c(self.f).astype(np.int32), uv=c(self.uv).astype(np.float32),
                    normals=c(self.n).astype(np.float32), tint=c(self.tint).astype(np.float32), sway=c(self.sway).astype(np.float32))

    # ---- single cards
    def card(self, c, right, up, w, h, sprite, normal=None, tint=1.0, sway=(0.0, 0.0), flip=None):
        """Quad with its attachment edge centred at c, growing along `up`."""
        c, r, u = V(c), nrm(V(right)), nrm(V(up))
        flip = self.rng.random() < 0.5 if flip is None else flip
        v = np.stack([c - r * w / 2, c + r * w / 2, c + r * w / 2 + u * h, c - r * w / 2 + u * h])
        x = V(1, 0, 0, 1) if flip else V(0, 1, 1, 0)
        self._add(v, [(0, 1, 2), (0, 2, 3)], self._uv(sprite, x, V(0, 0, 1, 1)), np.cross(r, u) if normal is None else V(normal),
                  tint, V(sway[0], sway[0], sway[1], sway[1]))

    def strip(self, pts, sides, width, sprite, fold=0.0, normal=None, tint=1.0, sway=(0, 0.1), rev=False, up_bias=0.8):
        """Curved leaf along pts (n, 3): two quads across, folded into a V along the midrib. rev: the sprite's
        attachment is at y = 1 (hanging vines)."""
        P = np.asarray(pts, float); n = len(P)
        S = np.asarray(sides, float)
        S = np.broadcast_to(S, (n, 3)) / np.linalg.norm(np.broadcast_to(S, (n, 3)), axis=1, keepdims=True)
        T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
        N = np.cross(S, T); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
        t = np.linspace(0, 1, n)
        w = np.broadcast_to(np.asarray(width, float), (n,))[:, None] / 2
        c, s = np.cos(np.radians(fold)), np.sin(np.radians(fold))
        L, R = P - S * w * c - N * w * s, P + S * w * c - N * w * s
        v = np.concatenate([L, P, R])
        yy = 1 - t if rev else t
        uv = np.concatenate([self._uv(sprite, np.full(n, x), yy) for x in (0.0, 0.5, 1.0)])
        f = []
        for i in range(n - 1):
            for a in (0, n):
                f += [(a + i, a + n + i, a + n + i + 1), (a + i, a + n + i + 1, a + i + 1)]
        if normal is None:
            sg = np.where(N[:, 2:] < 0, -1, 1)
            nn = N * sg + UP * up_bias
            nn = np.concatenate([nn - S * 0.35 * sg, nn, nn + S * 0.35 * sg])
        else:
            nn = V(normal)
        self._add(v, f, uv, nn, tint, np.concatenate([sway[0] + (sway[1] - sway[0]) * t ** 1.5] * 3))

    # ---- plant parts
    def frond(self, base, yaw, length, width, sprite, rise=50, droop=95, segs=5, fold=16, tint=1.0, sway=0.12, start=0.0):
        """Arching frond: leaves the base at `rise` deg above horizontal and bends down by `droop` deg to its tip."""
        t = np.linspace(0, 1, segs + 1)
        a = np.radians(rise - droop * t ** 1.25)
        h = V(np.cos(np.radians(yaw)), np.sin(np.radians(yaw)), 0)
        step = length / segs
        am = (a[1:] + a[:-1]) / 2
        r = np.concatenate([[0], np.cumsum(np.cos(am) * step)]) + start
        z = np.concatenate([[0], np.cumsum(np.sin(am) * step)])
        P = V(base) + r[:, None] * h + z[:, None] * UP
        self.strip(P, np.cross(h, UP), width, sprite, fold=fold, tint=tint, sway=(0, sway))
        return P

    def rosette(self, base, n, length, width, sprite, rise=(35, 70), droop=(70, 110), segs=4, fold=16, sway=0.08, tint=(0.8, 1.1),
                start=0.0, yaw0=0.0, sprites=None):
        """Fronds all round a point; golden-angle spacing, inner ones steeper."""
        for i in range(n):
            t = i / max(n - 1, 1)
            k = self.rng.uniform(0.85, 1.12)
            self.frond(base, yaw0 + i * 137.5 + self.rng.uniform(-9, 9), length * k, width * k,
                       sprites[i % len(sprites)] if sprites else sprite,
                       rise=rise[0] + (rise[1] - rise[0]) * t + self.rng.uniform(-6, 6),
                       droop=droop[0] + (droop[1] - droop[0]) * (1 - t) + self.rng.uniform(-8, 8),
                       segs=segs, fold=fold, sway=sway, tint=tint[0] + (tint[1] - tint[0]) * t, start=start)

    def crown(self, centre, radii, n, size, sprites, core=None, sway=0.10, under=0.55, seed_tint=0.10, squash_under=0.5):
        """Leaf mass: cards over an ellipsoid shell, facing outward with some tilt. Normals point away from the
        crown's core, so the whole mass shades like one soft form; undersides are tinted dark."""
        C, R = V(centre), V(radii)
        core = C - V(0, 0, R[2] * 0.5) if core is None else V(core)
        for i in range(n):
            z = 1 - 2 * (i + 0.5) / n
            a = i * 2.399963 + self.rng.uniform(-0.25, 0.25)
            d = V(np.sqrt(1 - z * z) * np.cos(a), np.sqrt(1 - z * z) * np.sin(a), z)
            p = C + d * R * self.rng.uniform(0.72, 1.0) * V(1, 1, squash_under if z < 0 else 1)
            out = nrm(d / R)
            face = nrm(out + self.rng.normal(0, 0.38, 3))
            r = np.cross(face, UP + self.rng.normal(0, 0.25, 3)); r = nrm(r)
            u = np.cross(r, face)
            u = u if u[2] > -0.2 else -u
            s = size * self.rng.uniform(0.80, 1.20)
            hh = (p[2] - (C[2] - R[2] * squash_under)) / (R[2] * (1 + squash_under))
            tint = (under + (1.10 - under) * np.clip(hh, 0, 1) ** 0.8) * (1 + self.rng.uniform(-seed_tint, seed_tint))
            self.card(p - u * s / 2, r, u, s, s, sprites[self.rng.integers(len(sprites))], normal=nrm(p - core) + UP * 0.25,
                      tint=tint, sway=(sway * 0.7, sway))

    def tuft(self, c, w, h, sprite, planes=3, tint=1.0, sway=0.10, lean=0.12, yaw=0.0):
        """Crossed upright cards (grass, reeds), shaded like the ground they stand on."""
        for i in range(planes):
            a = np.radians(yaw + 180 * i / planes + self.rng.uniform(-8, 8))
            r = V(np.cos(a), np.sin(a), 0)
            side = np.cross(r, UP) * self.rng.uniform(-lean, lean) * 2
            self.card(V(c) + np.cross(r, UP) * self.rng.uniform(-0.1, 0.1) * w, r, UP + side, w, h, sprite, normal=UP + side * 0.3,
                      tint=tint, sway=(0, sway))

    def hanging(self, top, length, width, sprite='vine', yaw=None, tint=1.0, sway=0.10, segs=3, out=(0, 0, 0)):
        """Strand hanging from `top`, swinging freely at the bottom."""
        yaw = self.rng.uniform(0, 180) if yaw is None else yaw
        r = V(np.cos(np.radians(yaw)), np.sin(np.radians(yaw)), 0)
        t = np.linspace(0, 1, segs + 1)
        P = V(top) - t[:, None] * UP * length + np.sin(t * np.pi)[:, None] * V(out)
        self.strip(P, r, width, sprite, fold=18, tint=tint, sway=(0, sway), rev=True, normal=np.cross(r, UP) * 0.5 + UP * 0.8)

    def drape(self, pts, width, sprite='vine', side=None, tint=1.0, sway=0.03):
        """Strand laid along given points (over a wall top, round a pillar)."""
        P = np.asarray(pts, float)
        self.strip(P, V(1, 0, 0) if side is None else side, width, sprite, fold=8, tint=tint, sway=(0, sway), rev=True)

    def patch(self, c, size, sprite, tint=1.0, yaw=None, z=0.03, curl=0.06):
        """Flat ground cover, corners lifted a little so it doesn't look like a decal."""
        yaw = self.rng.uniform(0, 360) if yaw is None else yaw
        a = np.radians(yaw)
        X, Y = V(np.cos(a), np.sin(a), 0) * size / 2, V(-np.sin(a), np.cos(a), 0) * size / 2
        g = [(-1, -1), (0, -1), (1, -1), (-1, 0), (0, 0), (1, 0), (-1, 1), (0, 1), (1, 1)]
        v = np.stack([V(c) + X * i + Y * j + UP * (z + curl * (self.rng.uniform(-0.3, 1) if (i or j) else 0.6)) for i, j in g])
        f = [t for q in ((0, 1, 4, 3), (1, 2, 5, 4), (3, 4, 7, 6), (4, 5, 8, 7)) for t in ((q[0], q[1], q[2]), (q[0], q[2], q[3]))]
        uv = self._uv(sprite, V([(i + 1) / 2 for i, _ in g]), V([(j + 1) / 2 for _, j in g]))
        self._add(v, f, uv, UP, tint, 0.0)
