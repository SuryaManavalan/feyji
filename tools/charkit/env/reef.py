"""What the sea leaves on stone: barnacles, corals, a tide line."""
import numpy as np
from ..sdf import *
from .shapes import *
from .paint import _mask


def _cells(p, size, seed):
    """Distance to the nearest scattered point (one per cell), in cell units, and that point's own random number."""
    q = p / size
    i0 = np.floor(q)
    best, who = np.full(len(p), 9.0), np.zeros(len(p))
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for dz in (-1, 0, 1):
                i = i0 + (dx, dy, dz)
                h = np.stack([np.sin(i @ k + seed) * 43758.5453 for k in ((127.1, 311.7, 74.7), (269.5, 183.3, 246.1), (113.5, 271.9, 124.6))], 1)
                h -= np.floor(h)
                d = np.linalg.norm(i + 0.2 + 0.6 * h - q, axis=1)
                w = d < best
                best[w], who[w] = d[w], h[w, 0]
    return best, who


def _where(p, top, cover, seed):
    n = fbm(p * 1.5, 3, seed=seed + 31) * 0.5 + 0.5
    return n < cover * np.clip((top - p[:, 2]) / 0.35, 0, 1)


def barnacles(top=0.7, cover=0.5, size=0.11, amp=0.035, seed=0):
    """Relief: crusts of small cones with a hole, thinning out toward height `top`."""
    def g(p):
        out = np.zeros(len(p))
        w = np.flatnonzero(p[:, 2] < top)
        w = w[_where(p[w], top, cover, seed)] if len(w) else w
        if len(w):
            d, r = _cells(p[w], size, seed)
            out[w] = -amp * (0.5 + 0.5 * r) * np.where(d < 0.14, 0.45, np.clip(1.15 - d * 1.9, 0, 1))
        return out
    return g


def tide(top=0.7, cover=0.5, size=0.11, seed=0, crust='pearl', weed='weed'):
    """Paint for the same stones: green weed under the tide line, a pale salt band above it, barnacles in pearl with dark mouths."""
    def g(pt):
        z = pt.v[:, 2] + 0.10 * fbm(pt.v * 2.2, 3, seed=seed)
        pt.blend(np.clip((top * 0.95 - z) / 0.25, 0, 1) * 0.62, weed)
        pt.blend(np.exp(-((z - top * 1.05) / 0.09) ** 2) * 0.55, crust)
        w = np.flatnonzero(pt.v[:, 2] < top)
        w = w[_where(pt.v[w], top, cover, seed)] if len(w) else w
        if len(w):
            d, r = _cells(pt.v[w], size, seed)
            m = np.zeros(len(pt.v)); m[w] = np.clip(1.4 - d * 1.9, 0, 1)
            pt.blend(m * 0.9, crust)
            m[w] = (d < 0.13) * 0.8
            pt.blend(m, 'grime')
    return g


def coral_tree(base, h=0.5, n=5, r=0.05, seed=0, spread=0.6):
    """Branching staghorn coral."""
    rng, b, parts = np.random.default_rng(seed), np.asarray(base, float), []
    for i in range(n):
        a = 2 * np.pi * i / n + rng.uniform(-0.4, 0.4)
        o = np.array([np.cos(a), np.sin(a), 0]) * spread * h
        L = h * rng.uniform(0.7, 1.1)
        mid, tip = b + o * 0.45 + (0, 0, L * 0.5), b + o * rng.uniform(0.8, 1.1) + (0, 0, L)
        parts.append(tube([(*(b - (0, 0, 0.06)), r * 1.5), (*mid, r * 1.1), (*tip, r * 0.8)], 4))
        for _ in range(2):
            q = mid + (tip - mid) * rng.uniform(0.1, 0.6)
            d = rng.normal(0, 1, 3); d[2] = abs(d[2]) + 0.8
            parts.append(capsule(q, q + d / np.linalg.norm(d) * h * rng.uniform(0.22, 0.36), r * 0.72))
    return U(*parts, k=r * 0.6)


def coral_head(c, r=0.3, seed=0):
    """Brain coral: a dome with winding grooves."""
    c = np.asarray(c, float)
    f = ellipsoid(c, (r, r * 0.94, r * 0.74))
    return displace(f, lambda p: 0.05 * r * (1 - 2 * np.abs(np.sin(fbm(p * (2.0 / r), 2, seed=seed) * 9))))


def coral_shelf(c, r=0.35, n=3, seed=0):
    """Table coral: thin plates one over another."""
    rng, c = np.random.default_rng(seed), np.asarray(c, float)
    P = []
    for i in range(n):
        q = c + (rng.uniform(-0.3, 0.3) * r, rng.uniform(-0.3, 0.3) * r, i * r * 0.42)
        k = r * (1 - 0.18 * i) * rng.uniform(0.85, 1.1)
        P += [ellipsoid(q + (0, 0, 0.05), (k, k * 0.9, 0.055)), cone(q - (0, 0, r * 0.45), q, 0.08 * r / 0.35, 0.14 * r / 0.35)]
    return displace(U(*P, k=0.03), lambda p: 0.012 * vnoise(p * 14, seed=seed))
