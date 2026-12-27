"""Undergrowth: all leaf cards, drawn from the shared sprite atlas. No baked pieces, no colliders."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit.env import *
use_palette(ENV_PALETTE)


def plant(fn, seed):
    def f():
        C = Cards(seed)
        fn(C)
        return C
    return Model(foliage=f)


def taro(n, h, w, lit=0.3):
    """Elephant ears: a stalk, then a blade hanging from its tip."""
    def f(C):
        for i in range(n):
            a = np.radians(i * 137.5 + C.rng.uniform(-10, 10))
            k = C.rng.uniform(0.75, 1.15) * (0.75 + 0.35 * (i / n))
            d = np.array([np.cos(a), np.sin(a), 0])
            top = d * h * 0.42 * k * (1.2 - 0.7 * i / n) + np.array([0, 0, h * k])
            r = np.cross(d, (0, 0, 1))
            C.strip([d * 0.03, top * [0.45, 0.45, 0.6], top], r, 0.035, 'banana', tint=(0.75, 0.9, 0.55), sway=(0, 0.05))
            t = np.linspace(0, 1, 4)[:, None]
            P = top - d * w * 0.18 + d * t * w * 1.15 + np.array([0, 0, 1]) * (0.10 * t - 0.62 * t ** 2) * w
            C.strip(P, r, w * k, 'taro_lit' if C.rng.random() < lit else 'taro', fold=14, tint=0.85 + 0.3 * i / n, sway=(0.05, 0.09))
    return f


def fern(C):
    C.rosette((0, 0, 0.02), 13, 0.95, 0.30, 'fern', rise=(22, 74), droop=(80, 95), segs=4)


def fern_tree(C):
    C.rosette((0, 0, 0.05), 16, 1.6, 0.46, 'fern', rise=(30, 78), droop=(85, 100), segs=5, sway=0.14)


def nest_fern(C):
    C.rosette((0, 0, 0.0), 14, 0.95, 0.20, 'banana', rise=(35, 78), droop=(50, 70), segs=4, tint=(0.85, 1.15))


def bush(sprites, r=0.62):
    def f(C):
        C.crown((0, 0, r * 0.55), (r, r, r * 0.80), 24, r * 1.35, sprites, sway=0.06, under=0.5)
    return f


def fan_bush(C):
    for i in range(9):
        t, a = i / 8, np.radians(i * 137.5)
        el = np.radians(18 + 60 * t)
        d = np.array([np.cos(a) * np.cos(el), np.sin(a) * np.cos(el), np.sin(el)])
        s = 1.15 * C.rng.uniform(0.85, 1.1)
        q = np.linspace(0, 1, 4)
        C.strip(np.outer(q, d) * s - np.outer(q ** 2.2, (0, 0, 1)) * s * 0.25 + [0, 0, 0.03], np.cross(d, (0, 0, 1)), s * 0.95, 'fan', fold=20, tint=0.85 + 0.25 * t, sway=(0, 0.09))


def flowers(sprite, h, w, leaf):
    def f(C):
        C.rosette((0, 0, 0), 9, h * 0.95, h * 0.26, leaf, rise=(45, 82), droop=(45, 80), segs=4, sway=0.07)
        for i in range(4):
            a = np.radians(i * 97)
            C.card((np.cos(a) * 0.10, np.sin(a) * 0.10, 0.05), (-np.sin(a), np.cos(a), 0), (np.cos(a) * 0.2, np.sin(a) * 0.2, 1), w, h * C.rng.uniform(0.85, 1.1), sprite, normal=(0, 0, 1), sway=(0, 0.07))
    return f


def tufts(sprite, n, w, h, spread):
    def f(C):
        for i in range(n):
            a, d = i * 2.4, spread * np.sqrt(i / max(n, 1))
            k = C.rng.uniform(0.75, 1.2)
            C.tuft((np.cos(a) * d, np.sin(a) * d, -0.03), w * k, h * k, sprite, planes=2, tint=C.rng.uniform(0.85, 1.12), yaw=C.rng.uniform(0, 180))
    return f


def ground(sprite, n, size, spread):
    def f(C):
        for i in range(n):
            a, d = i * 2.4, spread * np.sqrt(i / max(n, 1))
            C.patch((np.cos(a) * d, np.sin(a) * d, 0), size * C.rng.uniform(0.8, 1.2), sprite, z=0.02 + 0.012 * i, tint=C.rng.uniform(0.85, 1.1))
    return f


def vines(n, length, spread):
    """Hang this under a branch, lintel or cliff edge: the origin is the attachment."""
    def f(C):
        for i in range(n):
            C.hanging((C.rng.uniform(-spread, spread), C.rng.uniform(-0.08, 0.08), 0), length * C.rng.uniform(0.5, 1.0), 0.42, C.rng.choice(['vine', 'vine', 'roots']), sway=0.14)
    return f


KIT = Kit('plants', palette=ENV_PALETTE, models={
    'fern': plant(fern, 1), 'fern_big': plant(fern_tree, 2), 'nest_fern': plant(nest_fern, 3),
    'taro': plant(taro(9, 0.75, 0.55), 4), 'taro_giant': plant(taro(8, 1.55, 1.0, 0.6), 5),
    'bush': plant(bush(['canopy_deep', 'canopy_lit']), 6), 'bush_fine': plant(bush(['canopy_fine'], 0.5), 7), 'fan_bush': plant(fan_bush, 8),
    'heliconia': plant(flowers('heliconia', 1.35, 0.42, 'banana'), 9), 'orchid': plant(flowers('orchid', 0.62, 0.22, 'banana'), 10),
    'grass': plant(tufts('grass', 5, 0.60, 0.40, 0.42), 11), 'reeds': plant(tufts('reed', 5, 0.75, 1.15, 0.38), 12),
    'creeper': plant(ground('creeper', 4, 1.0, 0.7), 13), 'litter': plant(ground('litter', 4, 0.8, 0.8), 14),
    'vines': plant(vines(7, 2.2, 0.8), 15),
})
