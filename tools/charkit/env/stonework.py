"""Rocks and early temple masonry (first centuries CE: laterite and sandstone blocks laid dry, corbelled openings,
lathe-turned and octagonal columns). Builders return SDFs or Members; specs put them together."""
import numpy as np
from ..sdf import *
from ..humanoid import nrm, align_z
from .shapes import *

Z = (0, 0, 1)


# ------------------------------------------------------------------ rocks
def boulder(size=(0.8, 0.7, 0.55), c=(0, 0, 0.35), facets=22, seed=1, lump=0.07, grain=0.018, strata=0.0, cut=(0.80, 1.0)):
    """Weathered rock: an ellipsoid cut by irregular facets, then eroded. strata adds bedding ledges."""
    rng = np.random.default_rng(seed)
    i = np.arange(facets) + 0.5
    ph, th = np.arccos(1 - 2 * i / facets), np.pi * (1 + 5 ** 0.5) * i
    N = np.stack([np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)], 1) + rng.normal(0, 0.22, (facets, 3))
    N /= np.linalg.norm(N, axis=1, keepdims=True)
    r, c = np.asarray(size, float), np.asarray(c, float)
    h = np.linalg.norm(N * r, axis=1) * rng.uniform(*cut, facets)
    s = float(np.mean(size))

    def f(p):
        q = p - c
        d = np.sort(q @ N.T - h, axis=1)[:, -2:]
        k = 0.10 * s                                              # rounded edges between facets
        e = np.maximum(k - (d[:, 1] - d[:, 0]), 0) / k
        out = d[:, 1] + e * e * k * 0.25
        out = out + lump * s * fbm(p * (1.9 / s), 3, seed=seed) + grain * fbm(p * 11.0, 2, seed=seed + 5)
        if strata:
            z = q[:, 2] / (0.30 * s) + 0.5 * fbm(p * (0.8 / s), 2, seed=seed + 9)
            out = out + strata * s * np.abs((z % 1.0) - 0.5)
        return out
    return f


def karst(height=6.0, r=1.1, seed=1):
    """Limestone pinnacle: fluted, undercut, sharp-topped (tropical karst)."""
    rng = np.random.default_rng(seed)
    rows = [(0, 0, -0.4, r * 1.15), (0.1, 0, height * 0.18, r * 0.90), (0.05, 0.1, height * 0.42, r * 0.95),
            (-0.1, 0.05, height * 0.70, r * 0.55), (0.0, 0.0, height * 0.93, r * 0.16)]
    main = tube(rows, 5)
    side = [tube([(np.cos(a) * r * 0.75, np.sin(a) * r * 0.75, -0.4, r * 0.62),
                  (np.cos(a) * r * 0.80, np.sin(a) * r * 0.80, h * 0.55, r * 0.42),
                  (np.cos(a) * r * 0.66, np.sin(a) * r * 0.66, h, r * 0.10)], 4)
            for a, h in ((rng.uniform(0, 6.3) + k * 2.1, height * rng.uniform(0.35, 0.68)) for k in range(4))]
    f = U(main, *side, k=0.25 * r)

    def g(p):
        flutes = fbm(p * np.array([2.6, 2.6, 0.45]) / r, 3, seed=seed)
        return f(p) + 0.16 * r * (0.6 - 1.6 * np.abs(flutes)) + 0.05 * fbm(p * 5.0, 3, seed=seed + 3)
    return g


# ------------------------------------------------------------------ masonry
def course_wall(length=3.0, height=2.2, depth=0.55, course=0.32, block=0.62, top=None, seed=1, y0=0.0, x0=0.0, z0=-0.12,
                hole=None):
    """Dry-laid running bond. top(x) -> height of the ruined edge; hole(x, z) -> True leaves a stone out."""
    M, rng = Members(seed), np.random.default_rng(seed)
    top = top or (lambda x: height)
    z, row = z0, 0
    while z < height - 0.02:
        h = course * rng.uniform(0.90, 1.10)
        x = -length / 2 - (block * 0.5 if row % 2 else 0.0)
        while x < length / 2 - 0.02:
            w = block * rng.uniform(0.75, 1.25)
            a, b = max(x, -length / 2), min(x + w, length / 2)
            if length / 2 - b < 0.15:
                b = length / 2
            if b - a > 0.10 and z + h * 0.6 < top((a + b) / 2) and not (hole and hole((a + b) / 2, z + h / 2)):
                M.block((x0 + (a + b) / 2, y0 + rng.normal(0, 0.012), z + h / 2),
                        ((b - a) / 2 - 0.004, depth / 2 * rng.uniform(0.96, 1.03), h / 2 - 0.004),
                        R=rot(Z, rng.normal(0, 0.8)), r=0.028)
            x = b if b >= length / 2 else x + w
        z += h
        row += 1
    return M


def corbel_arch(opening=1.5, spring=1.75, pier=0.75, depth=0.95, course=0.26, step=0.17, seed=3, broken=False):
    """Corbelled gateway: two piers whose courses step inward until a capstone closes the gap (no true arch: the
    voussoir arch was not used here in this period). broken: the right side and cap have fallen."""
    M, rng = Members(seed), np.random.default_rng(seed)
    n = int(np.ceil((opening / 2) / step))
    for s in (-1, 1):
        z, over, k = -0.15, 0.0, 0
        while True:
            h = course * rng.uniform(0.95, 1.05)
            if z > spring:
                over += step
                k += 1
            if k >= n or (broken and s > 0 and z > spring * 0.72 + rng.uniform(-0.1, 0.1)):
                break
            inner = opening / 2 - over
            outer = opening / 2 + pier
            M.block((s * (inner + outer) / 2, rng.normal(0, 0.012), z + h / 2),
                    ((outer - inner) / 2 - 0.004, depth / 2 * rng.uniform(0.97, 1.03), h / 2 - 0.004),
                    R=rot(Z, rng.normal(0, 0.7)), r=0.03)
            z += h
        if s < 0:
            top = z
    if not broken:
        M.block((0, 0, top + 0.14), (opening * 0.52, depth * 0.53, 0.15), r=0.035)                     # capstone
        M.block((0, 0, top + 0.40), (opening / 2 + pier * 0.75, depth * 0.44, 0.115), r=0.03)
    M.top = top
    return M


def stairs(width=2.2, steps=5, rise=0.20, run=0.34, seed=4):
    M, rng = Members(seed), np.random.default_rng(seed)
    for i in range(steps):
        cuts = np.concatenate([[-width / 2], np.sort(rng.uniform(-0.28, 0.28, 2) * width + [-width * 0.1, width * 0.1]), [width / 2]])
        for a, b in zip(cuts[:-1], cuts[1:]):
            if b - a < 0.12:
                continue
            y = i * run
            deep = (steps - i) * run
            M.block(((a + b) / 2, y + deep / 2 - steps * run / 2, (i + 0.5) * rise - 0.04 + rng.normal(0, 0.008)),
                    ((b - a) / 2 - 0.005, deep / 2, rise / 2 + 0.03), r=0.025)
    for s in (-1, 1):                                                                                  # side curbs
        M.block((s * (width / 2 + 0.17), 0, steps * rise * 0.42), (0.16, steps * run / 2 + 0.05, steps * rise * 0.5 + 0.08), r=0.035)
    return M


def paving(nx=4, ny=4, size=0.62, seed=5, gone=0.18, thick=0.10):
    M, rng = Members(seed), np.random.default_rng(seed)
    for i in range(nx):
        for j in range(ny):
            if rng.random() < gone and (i in (0, nx - 1) or j in (0, ny - 1)):
                continue
            tilt = rot((rng.normal(), rng.normal(), 0.01), rng.normal(0, 2.2)) @ rot(Z, rng.normal(0, 1.5))
            M.block(((i - (nx - 1) / 2) * size, (j - (ny - 1) / 2) * size, rng.uniform(-0.03, 0.015)),
                    (size / 2 - 0.012, size / 2 - 0.012, thick), R=tilt, r=0.03)
    return M


# ------------------------------------------------------------------ dressed stone
def petals(n, z0, z1, amp=0.03):
    """Lotus petal relief (displacement) around the Z axis between two heights."""
    def g(p):
        t = np.clip((p[:, 2] - z0) / (z1 - z0), 0, 1)
        a = np.abs(((np.arctan2(p[:, 1], p[:, 0]) / (2 * np.pi) * n) % 1.0) - 0.5) * 2       # 0 petal centre .. 1 gap
        leaf = np.sqrt(np.clip(1 - t, 0, 1)) - a
        m = (p[:, 2] > z0) & (p[:, 2] < z1)
        return -amp * m * np.clip(leaf / 0.35, 0, 1)
    return g


def column_shaft(r=0.24, z0=0.5, z1=2.7, sides=8, bands=3):
    """Octagonal (or round) shaft with ring mouldings at regular heights."""
    rows = [(r * 1.06, z0)]
    for i in range(1, bands + 1):
        z = z0 + (z1 - z0) * i / (bands + 1)
        k = r * (1.0 - 0.05 * i / bands)
        rows += [(k, z - 0.075), (k * 1.13, z - 0.055), (k * 1.13, z - 0.022), (k * 1.03, z - 0.012), (k * 1.03, z + 0.012),
                 (k * 1.13, z + 0.022), (k * 1.13, z + 0.055), (k, z + 0.075)]
    rows += [(r * 0.94, z1)]
    return turned(rows, sides)


def column_base(w=0.40, z0=-0.15, h=0.5):
    """Square stepped plinth with a lotus cushion."""
    sq = turned([(w, z0), (w, h * 0.34), (w * 0.90, h * 0.38), (w * 0.90, h * 0.52), (w * 0.80, h * 0.56), (w * 0.80, h * 0.62)], 4)
    cushion = turned([(w * 0.60, h * 0.55), (w * 0.86, h * 0.66), (w * 0.86, h * 0.78), (w * 0.64, h * 1.02)])
    return U(sq, displace(cushion, petals(12, h * 0.62, h * 1.0, 0.02)), k=0.01)


def column_capital(w=0.40, z=2.7, h=0.42):
    """Lotus bell under a square abacus."""
    bell = turned([(w * 0.58, z - 0.03), (w * 0.62, z + h * 0.10), (w * 0.90, z + h * 0.52), (w * 0.86, z + h * 0.62), (w * 0.60, z + h * 0.66)])
    ab = turned([(w * 0.86, z + h * 0.60), (w, z + h * 0.70), (w, z + h), (w * 0.94, z + h + 0.02)], 4)
    return U(displace(bell, petals(12, z + h * 0.08, z + h * 0.56, 0.024)), ab, k=0.01)


def scroll_relief(z0, z1, amp=0.022, wave=0.46, axis=0):
    """Running vine scroll carved along X on faces looking along Y (lintels, friezes)."""
    def g(p):
        w = (z1 - z0) / 2
        x, z = p[:, axis], (p[:, 2] - (z0 + z1) / 2) / w
        c = (np.floor(x / wave) + 0.5) * wave
        s = np.where(np.floor(x / wave) % 2 == 0, 1, -1)
        r = np.hypot((x - c) / (wave * 0.46), z * 0.98)
        a = np.arctan2(z * s, (x - c) / (wave * 0.46))
        spiral = np.sin(r * 9.0 - a)                             # a curl in every cell, turning alternately
        m = (np.abs(z) < 1) * np.clip((1.02 - r) / 0.10, 0, 1)
        rim = (np.abs(np.abs(z) - 1.08) < 0.10) * 1.0
        return -amp * (m * np.clip(spiral * 1.6, -0.6, 1) + rim)
    return g


def inscription(x_half, z0, z1, y_face, rows=7, depth=0.012, seed=2):
    """Rows of small carved strokes, like an early Brahmi-derived script seen from a few steps away (not real text)."""
    rng = np.random.default_rng(seed)
    cw = 0.075
    n = int(2 * x_half / cw)
    K = rng.integers(0, 5, (rows, n + 1))

    def g(p):
        rh = (z1 - z0) / rows
        i = np.floor((p[:, 2] - z0) / rh).astype(int)
        j = np.floor((p[:, 0] + x_half) / cw).astype(int)
        ok = (i >= 0) & (i < rows) & (j >= 0) & (j < n) & (p[:, 1] < y_face)
        u = ((p[:, 0] + x_half) / cw) % 1.0 - 0.5
        w = ((p[:, 2] - z0) / rh) % 1.0 - 0.5
        k = K[np.clip(i, 0, rows - 1), np.clip(j, 0, n)]
        v = (np.abs(u) < 0.09) & (np.abs(w) < 0.30)
        h = (np.abs(w - 0.26) < 0.08) & (np.abs(u) < 0.34)
        lo = (np.abs(w + 0.24) < 0.08) & (np.abs(u) < 0.34)
        ring = np.abs(np.hypot(u, w * 1.1) - 0.26) < 0.09
        side = (np.abs(u - 0.26) < 0.09) & (np.abs(w) < 0.28)
        ink = np.select([k == 0, k == 1, k == 2, k == 3], [v | h, ring, v | lo | side, h | side], v & (w > 0))
        return depth * (ink & ok)
    return g


def stele(w=0.42, h=1.75, t=0.13):
    """Inscribed slab with an ogee top, set in a socket stone."""
    slab_ = box((0, 0, h * 0.42), (w, t, h * 0.42 + 0.15), 0.02)
    head = INT(U(cylinder((0, 0, h * 0.80), w, t, R=rot((1, 0, 0), 90)), box((0, 0, h * 0.97), (0.07, t, 0.14), 0.02, R=None), k=0.18),
               slab((0, 0, 0), (0, 1, 0), t), k=0.02)
    return U(displace(U(slab_, head, k=0.02), inscription(w * 0.80, h * 0.22, h * 0.80, -t * 0.6)),
             box((0, 0, 0.05), (w * 1.35, t * 2.4, 0.17), 0.035), k=0.015)
