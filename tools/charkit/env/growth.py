"""Woody and fungal growth: trunks, buttress roots, fallen logs, mushrooms."""
import numpy as np
from ..sdf import *
from ..humanoid import nrm, align_z
from ..garments import tag
from .shapes import *


def buttresses(n=6, height=2.6, length=1.9, thick=0.13, r0=0.4, seed=1, curve=0.22):
    """Plank roots flaring from the base of a big rainforest tree."""
    rng = np.random.default_rng(seed)
    fins = [(2 * np.pi * i / n + rng.uniform(-0.22, 0.22), height * rng.uniform(0.65, 1.1), length * rng.uniform(0.72, 1.12),
             rng.uniform(-1, 1) * curve, rng.uniform(0, 6)) for i in range(n)]

    def f(p):
        best = np.full(len(p), 1e3)
        for a, H, L, cv, ph in fins:
            ca, sa = np.cos(a), np.sin(a)
            r, s = p[:, 0] * ca + p[:, 1] * sa, -p[:, 0] * sa + p[:, 1] * ca
            s = s - cv * np.clip(r, 0, None) ** 1.6 - 0.05 * np.sin(r * 3.5 + ph)
            u = np.clip((r - r0 * 0.4) / L, 0, 1)
            top = H * (1 - u) ** 2.1 + 0.16 * (1 - u ** 3) - 0.22 * u ** 2
            th = thick * (1.15 - 0.45 * u) * (1.15 - 0.4 * np.clip(p[:, 2] / H, 0, 1))
            d = np.maximum(np.maximum(np.abs(s) - th, (p[:, 2] - top) / 2.0), np.maximum(-r, r - L - r0 * 0.4))
            best = _smin2(best, np.maximum(d, -p[:, 2] - 0.35), 0.10)
        return best
    return f


def _smin2(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def ribbed(f, amp=0.03, freq=7.0, stretch=8.0, seed=0):
    """Bark relief: long vertical furrows."""
    return displace(f, folds(freq, amp, along=(0, 0, 1), stretch=stretch, seed=seed))


def ringed(f, amp=0.012, spacing=0.14):
    """Palm trunk: leaf-scar rings."""
    return displace(f, lambda p: -amp * np.clip(np.sin(p[:, 2] / spacing * 2 * np.pi) * 1.6, -0.4, 1))


def strangler(trunk_rows, n=9, r=0.07, seed=2, spread=1.35, twist=1.6):
    """Fig roots running down and round a host (a trunk or a pillar), knotting together."""
    rng = np.random.default_rng(seed)
    S = spline(trunk_rows, 6)
    zmin, zmax = S[0, 2], S[-1, 2]
    parts = []
    for i in range(n):
        a0, tw = 2 * np.pi * i / n + rng.uniform(-0.3, 0.3), rng.uniform(-twist, twist)
        ztop = zmin + (zmax - zmin) * rng.uniform(0.55, 1.0)
        rows = []
        for t in np.linspace(0, 1, 9):
            z = zmin + (ztop - zmin) * t
            c = np.array([np.interp(z, S[:, 2], S[:, k]) for k in range(4)])
            flare = 1 + (spread - 1) * (1 - t) ** 4 * 1.9
            a = a0 + tw * t + 0.25 * np.sin(t * 7 + i)
            rr = c[3] * flare + r * 0.25
            rows.append((c[0] + np.cos(a) * rr, c[1] + np.sin(a) * rr, z, r * (1.25 - 0.75 * t) * rng.uniform(0.85, 1.15)))
        parts.append(tube(rows, 3))
    return U(*parts, k=0.06)


def hollow_log(length=3.0, r=0.36, wall=0.09, seed=3):
    """Fallen trunk along X, lying in the ground a little, rotted out at both ends. Tags: 'cut' end grain, 'rot' inside."""
    body = tube([(-length / 2, 0, r * 0.80, r * 1.06), (0, 0.06, r * 0.84, r), (length / 2, 0, r * 0.80, r * 0.90)], 5)
    body = INT(body, slab((0, 0, 0), (1, 0.12, 0), length / 2 - 0.05), k=0.02)
    stub = cone((0.45, -r * 0.4, r * 1.3), (0.72, -r * 1.35, r * 2.3), 0.11, 0.07)
    body = INT(U(body, stub, k=0.12), above((0.72, -r * 1.35, r * 2.2), (-0.25, 0.6, -0.8)), k=0.01)
    body = displace(body, folds(8.0, 0.03, along=(1, 0, 0), stretch=8.0, seed=seed))
    core = tube([(-length / 2 - 0.2, 0, r * 0.80, r - wall), (0, 0.06, r * 0.84, r - wall * 1.3), (length / 2 + 0.2, 0, r * 0.80, r * 0.9 - wall)], 5)
    tag('rot', offset(core, 0.012))
    tag('cut', lambda p: np.maximum(np.abs(np.abs(p @ nrm(np.array([1, 0.12, 0.0]))) - (length / 2 - 0.05)) - 0.018, body(p)))
    return SUB(body, weathered(core, 0.03, 5.0, seed), k=0.02)


def stump(r=0.42, h=0.65, seed=4):
    body = U(tube([(0, 0, -0.3, r * 1.25), (0, 0, 0.15, r * 1.02), (0, 0, h + 0.4, r * 0.92)], 5),
             buttresses(5, h * 0.8, r * 1.9, 0.10, r, seed, 0.3), k=0.12)
    body = ribbed(body, 0.03, 7.0, seed=seed)
    cut = broken_above(body, (0, 0, h), (0.18, 0.1, 1), 0.07, 6.0, seed)
    tag('cut', lambda p: np.maximum(np.abs((p - np.array([0, 0, h])) @ nrm(np.array([0.18, 0.1, 1.0]))) - 0.10, np.hypot(p[:, 0], p[:, 1]) - r * 0.86))
    return cut


def mushroom(base, height=0.30, cap_r=0.13, cap_h=0.09, stem_r=0.022, lean=(0.03, 0.0), style='dome', seed=0, skirt=False):
    """One mushroom. style: 'dome', 'parasol' (wide, with a knob), 'bell', 'funnel'. Tags: 'cap', 'gill', 'stem'."""
    b = np.asarray(base, float)
    top = b + np.array([lean[0], lean[1], height])
    ax = nrm(np.array([lean[0] * 1.6, lean[1] * 1.6, height]))
    R = align_z(ax)
    st = tag('stem', tube([(*(b - [0, 0, 0.03]), stem_r * 1.5), (*(b + (top - b) * 0.5 - np.array([lean[0], lean[1], 0]) * 0.15), stem_r),
                           (*top, stem_r * 0.85)], 5))
    r, h = cap_r, cap_h
    prof = {'dome':    [(r * 0.93, -h * 0.16), (r, h * 0.02), (r * 0.94, h * 0.34), (r * 0.70, h * 0.74), (r * 0.36, h * 0.95), (0.001, h)],
            'parasol': [(r * 0.97, -h * 0.10), (r, h * 0.02), (r * 0.80, h * 0.30), (r * 0.42, h * 0.55), (r * 0.18, h * 0.72), (r * 0.12, h * 0.96), (0.001, h)],
            'bell':    [(r, -h * 0.55), (r * 1.02, -h * 0.42), (r * 0.86, h * 0.1), (r * 0.62, h * 0.60), (r * 0.30, h * 0.92), (0.001, h)],
            'funnel':  [(r * 0.25, -h * 0.9), (r * 0.62, -h * 0.25), (r * 0.97, h * 0.38), (r, h * 0.52), (r * 0.86, h * 0.50), (r * 0.35, h * 0.12), (0.001, 0.0)]}[style]
    cap = turned(prof, 0, c=top, R=R)
    if style != 'funnel':
        under = ellipsoid(top + ax * (prof[0][1] - 0.02 * h), (r * 0.86, r * 0.86, h * 0.36), R=R)
        cap = SUB(cap, under, k=0.004)
        tag('gill', offset(under, 0.004))
    cap = displace(cap, lambda p: 0.05 * r * vnoise(p * (2.2 / r), seed=seed))
    tag('cap', cap)
    parts = [st, cap]
    if skirt:
        c = b + (top - b) * 0.72
        parts.append(tag('stem', turned([(stem_r * 2.3, -0.012), (stem_r * 2.3, -0.006), (stem_r, 0.014)], 0, c=c, R=R)))
    return U(*parts, k=0.004)


def bracket(c, out, r=0.14, t=0.035, seed=0):
    """Shelf fungus growing from a surface at c toward `out`."""
    o = nrm(np.asarray(out, float))
    c = np.asarray(c, float)
    disc = ellipsoid(c + o * r * 0.25, (r, r, t), R=None)
    top = displace(disc, lambda p: 0.10 * t * np.sin(np.linalg.norm(p - c, axis=1) / r * 16) + 0.05 * r * vnoise(p * (2 / r), seed=seed))
    tag('gill', INT(offset(disc, 0.004), plane((0, 0, 1), c[2] - t * 0.25)))
    return top
