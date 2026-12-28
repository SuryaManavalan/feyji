"""Whole plants from parts: a tree is Limbs (growth.py) with leaf masses at its tips, a plant is a function that lays Cards. Used by the
flora_* kits; leaves come from the 'flora' atlas (leafart_flora.py)."""
import numpy as np
from ..sdf import *
from ..humanoid import nrm
from .kit import *
from .shapes import *
from .paint import ENV_PALETTE, bark, stone
from .growth import *
from .foliage import Cards

FLORA_STYLE = {'tone': dict(steps=3, strength=0.10, warm=0.04, light=(0, 0, 1), top=0.05), 'pixel': dict(res=1024, colors=64, contrast=1.08, saturation=1.10),
               'outline': dict(width=0.014, color=(0.05, 0.04, 0.03)), 'toon_steps': 3}


def shades(**base):
    """Palette entries with their light and dark: shades(ochre=((..), (..), (..))) -> ochre, ochre_lt, ochre_dk."""
    return {k + s: c for k, cs in base.items() for s, c in zip(('', '_lt', '_dk'), cs)}


def flora_kit(name, models, palette, **style):
    return Kit(name, palette={**ENV_PALETTE, **palette}, texture_res=2048, leaf_atlas='flora', style={**FLORA_STYLE, **style}, models=models)


def leafy(fn, seed=1):
    """() -> Cards from fn(C)."""
    def f():
        C = Cards(seed)
        fn(C)
        return C
    return f


def plant(fn, seed=1, colliders=()):
    return Model(foliage=leafy(fn, seed), colliders=list(colliders))


def crowns(C, tips, r, sprites, n=20, size=1.4, flat=0.42, lift=0.2, sway=0.13, under=0.50, tint=1.0):
    """A leaf mass on every tip of a tree, sizes varied; the lowest are smaller."""
    for q, _ in tips:
        k = C.rng.uniform(0.82, 1.18)
        C.crown((q[0], q[1], q[2] + lift), (r * k, r * k, r * k * flat), n, size * k, sprites, sway=sway, under=under * tint)


def strands(C, points, sprite, length=(1, 2.5), width=0.5, sway=0.2, segs=3, tint=1.0):
    for p in points:
        C.hanging(p, C.rng.uniform(*length), width, sprite, segs=segs, sway=sway, tint=tint)


def tufted(sprite, n, w, h, spread, planes=2):
    def f(C):
        for i in range(n):
            a, d, k = i * 2.4, spread * np.sqrt(i / max(n, 1)), C.rng.uniform(0.75, 1.2)
            C.tuft((np.cos(a) * d, np.sin(a) * d, -0.03), w * k, h * k, sprite, planes=planes, tint=C.rng.uniform(0.85, 1.12), yaw=C.rng.uniform(0, 180))
    return f


def carpeted(sprite, n, size, spread, curl=0.06):
    def f(C):
        for i in range(n):
            a, d = i * 2.4, spread * np.sqrt(i / max(n, 1))
            C.patch((np.cos(a) * d, np.sin(a) * d, 0), size * C.rng.uniform(0.8, 1.2), sprite, z=0.02 + 0.012 * i, tint=C.rng.uniform(0.85, 1.1), curl=curl)
    return f


def bushy(sprites, r, n=24, flat=0.8):
    return lambda C: C.crown((0, 0, r * 0.55), (r, r, r * flat), n, r * 1.35, sprites, sway=0.06, under=0.5)


def trunk_col(L, h, r=None, i=0):
    """Colliders up the first tube of a tree to height h: upright cylinders that follow its lean."""
    S, out, n = spline(L.rows[i], 8), [], max(1, int(round(h / 1.6)))
    for k in range(n):
        z = h * (k + 0.5) / n
        x, y, rr = [np.interp(z, S[:, 2], S[:, j]) for j in (0, 1, 3)]
        out.append(cyl_col((x, y, z), round(float(r or rr * 1.05), 3), h / n / 2 + 0.12))
    return out


def lotus_bed(flower, leaves=9, flowers=4, spread=1.5, h=0.55, pads=5, leaf_tint=1.0):
    """Lotus: round leaves held above the water on stalks, flowers among them, pads lying on it. Origin at the water's surface."""
    def f(C):
        for i in range(leaves + flowers):
            a, d, z = i * 2.4, spread * np.sqrt((i + 0.5) / (leaves + flowers)), h * C.rng.uniform(0.5, 1.25)
            x, y = np.cos(a) * d, np.sin(a) * d
            r = C.rng.uniform(-1, 1, 2) * 0.08
            top = np.array([x + r[0], y + r[1], z])
            C.strip([(x, y, -0.6), (x + r[0] * 0.3, y + r[1] * 0.3, z * 0.4), top], (np.sin(a), np.cos(a), 0), 0.05, 'pandan', tint=(0.6, 0.75, 0.7), sway=(0, 0.04))
            if i % 3 == 1 and i // 3 < flowers:
                for y0 in (0, 90):
                    b = np.radians(y0 + a * 50)
                    C.card(top - [0, 0, 0.06], (np.cos(b), np.sin(b), 0), (r[0], r[1], 1), 0.50, 0.50, flower, normal=(0, 0, 1), sway=(0.04, 0.06))
            else:
                C.patch(top, C.rng.uniform(0.62, 0.95), 'lotus_leaf', z=0, curl=0.13, tint=C.rng.uniform(0.85, 1.12) * leaf_tint)
        for i in range(pads):
            a, d = i * 2.4 + 1, spread * C.rng.uniform(0.7, 1.25)
            C.patch((np.cos(a) * d, np.sin(a) * d, 0), C.rng.uniform(0.45, 0.7), 'lily_pad', z=0.02, curl=0.015, tint=C.rng.uniform(0.85, 1.1))
    return f


__all__ = ['FLORA_STYLE', 'shades', 'flora_kit', 'leafy', 'plant', 'crowns', 'strands', 'tufted', 'carpeted', 'bushy', 'trunk_col', 'lotus_bed']
