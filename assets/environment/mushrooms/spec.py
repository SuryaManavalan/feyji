"""Forest fungi: ground clusters, a tall parasol, funnels, bells and shelf fungus on deadwood."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "tools"))
from charkit.env import *
use_palette(ENV_PALETTE)

ENV_PALETTE.update(cap_red=(0.68, 0.22, 0.13), cap_red_dk=(0.42, 0.11, 0.08), cap_tan=(0.72, 0.52, 0.31), cap_tan_dk=(0.47, 0.30, 0.17), cap_cream=(0.86, 0.79, 0.62),
                   cap_blue=(0.40, 0.52, 0.55), cap_blue_dk=(0.22, 0.31, 0.38), stem=(0.84, 0.77, 0.63), gill=(0.62, 0.47, 0.33), wart=(0.92, 0.86, 0.70), shelf=(0.78, 0.45, 0.18), shelf_dk=(0.45, 0.22, 0.10))
use_palette(ENV_PALETTE)


def fungus(col, dark, caps, warts=0.0, rim=None):
    """Cap paint: dark centre, pale rim, optional warts; gills as radial lines. caps: [(centre, radius)]."""
    C, R = np.array([c for c, _ in caps]), np.array([r for _, r in caps])
    def rule(v, tags, faces=None):
        pt = Paint(v, tags, faces).fill('stem', rough=0.8)
        d2 = np.stack([np.hypot(v[:, 0] - c[0], v[:, 1] - c[1]) / r + np.abs(v[:, 2] - c[2]) / r * 0.6 for c, r in zip(C, R)])
        i = d2.argmin(0)
        q = v - C[i]
        rr = np.hypot(q[:, 0], q[:, 1]) / R[i]
        cap = pt.tag('cap')
        pt.where(cap, col, rough=0.55)
        pt.blend(cap * np.clip(0.75 - rr, 0, 1) * 1.1, dark)
        pt.blend(cap * np.clip((rr - 0.80) / 0.15, 0, 1) * 0.6, rim or 'cap_cream')
        if warts:
            pt.blend(cap * (fbm(v * (2.6 / R[i])[:, None], 2, seed=4) > 0.62 - warts), 'wart')
        g = pt.tag('gill')
        pt.where(g, 'gill', rough=0.9)
        pt.blend(g * (np.sin(np.arctan2(q[:, 1], q[:, 0]) * 26) > 0.1) * 0.55, 'cap_cream')
        pt.blend((~cap & ~g & (fbm(v * np.array([60, 60, 9]), 2) > 0.1)) * 0.35, 'gill')
        pt.blend(np.clip(1 - v[:, 2] / 0.05, 0, 1) * 0.6, 'soil')
        return wear(pt, edge=0.25, cavity=0.5, radius=0.006, mottle=0.06)
    return rule


def cluster(specs, col, dark, budget, step=0.0045, style='dome', warts=0.0, skirt=False, rim=None):
    """specs: [(x, y, height, cap radius, cap height, stem radius, lean)]"""
    def sdf():
        return U(*[mushroom((x, y, 0), h, r, ch, sr, (np.cos(i * 2.1) * l, np.sin(i * 2.1) * l), style, i, skirt) for i, (x, y, h, r, ch, sr, l) in enumerate(specs)])
    caps = [((x + np.cos(i * 2.1) * l, y + np.sin(i * 2.1) * l, h), r) for i, (x, y, h, r, ch, sr, l) in enumerate(specs)]
    return Model({'fungus': EnvPiece(sdf=sdf, budget=budget, lo_step=step, mat='env_fungus', paint=fungus(col, dark, caps, warts, rim), cage=0.014)})


def shelves():
    """Shelf fungus on a standing dead trunk."""
    rng = np.random.default_rng(3)
    return U(*[bracket((np.cos(a) * 0.17, np.sin(a) * 0.17, z), (np.cos(a), np.sin(a), 0), r, r * 0.26, i)
               for i, (a, z, r) in enumerate([(0.2, 0.45, 0.19), (0.5, 0.70, 0.16), (-0.1, 0.95, 0.13), (2.4, 0.62, 0.17), (2.7, 0.90, 0.12), (4.4, 0.38, 0.15), (4.1, 1.10, 0.13), (0.4, 1.22, 0.09)])], k=0.01)


def shelf_paint(v, tags, faces=None):
    pt = Paint(v, tags, faces).fill('shelf', rough=0.8)
    r = np.hypot(v[:, 0], v[:, 1])
    pt.blend((np.sin(r * 95) > 0.2) * 0.55, 'shelf_dk').blend(np.clip((r - 0.29) / 0.06, 0, 1) * 0.6, 'cap_cream')
    pt.where(pt.tag('gill'), 'cap_cream', rough=0.95)
    return wear(pt, edge=0.2, cavity=0.5, radius=0.01)


snag = lambda: broken_above(ribbed(tube([(0, 0, -0.2, 0.26), (0, 0, 0.4, 0.19), (0.03, 0, 1.9, 0.15)], 5), 0.016, 10), (0, 0, 1.55), (0.5, 0.2, 1), 0.12, 6.0, 2)
rng = np.random.default_rng(2)
troop = [(np.cos(i * 2.4) * 0.085 * np.sqrt(i), np.sin(i * 2.4) * 0.085 * np.sqrt(i), 0.20 - 0.010 * i + rng.uniform(-0.02, 0.02), 0.050 - 0.0022 * i, 0.050, 0.009, 0.02 + 0.004 * i) for i in range(11)]

KIT = Kit('mushrooms', palette=ENV_PALETTE, texture_res=2048, style={
    'tone': dict(steps=3, strength=0.14, warm=0.04, light=(0, 0, 1), top=0.0), 'pixel': dict(res=512, colors=48, contrast=1.08, saturation=1.12),
    'outline': dict(width=0.006, color=(0.05, 0.04, 0.03))}, models={
    'red_cluster': cluster([(0, 0, 0.34, 0.17, 0.12, 0.032, 0.03), (0.21, 0.08, 0.20, 0.11, 0.09, 0.024, 0.03), (-0.16, 0.15, 0.13, 0.075, 0.07, 0.020, 0.02), (0.05, -0.21, 0.09, 0.050, 0.055, 0.016, 0.01)], 'cap_red', 'cap_red_dk', 620, warts=0.30, skirt=True),
    'parasol': cluster([(0, 0, 0.72, 0.30, 0.15, 0.034, 0.05), (0.26, 0.14, 0.44, 0.17, 0.12, 0.024, 0.04)], 'cap_tan', 'cap_tan_dk', 460, 0.0065, 'parasol', warts=0.22, skirt=True),
    'funnels': cluster([(0, 0, 0.26, 0.16, 0.13, 0.026, 0.03), (0.23, -0.05, 0.18, 0.11, 0.10, 0.020, 0.03), (-0.12, 0.19, 0.15, 0.10, 0.09, 0.018, 0.02), (-0.14, -0.15, 0.10, 0.065, 0.06, 0.014, 0.01)], 'cap_tan', 'cap_tan_dk', 640, style='funnel', rim='shelf'),
    'blue_troop': cluster(troop, 'cap_blue', 'cap_blue_dk', 1000, 0.0030, 'bell'),
    'giant': cluster([(0, 0, 1.45, 0.72, 0.42, 0.13, 0.10), (0.75, 0.30, 0.80, 0.40, 0.26, 0.085, 0.08), (-0.45, 0.55, 0.42, 0.24, 0.18, 0.06, 0.04)], 'cap_red', 'cap_red_dk', 760, 0.014, warts=0.24, skirt=True),
    'shelf_snag': Model({'wood': EnvPiece(sdf=snag, budget=170, lo_step=0.013, mat='env_bark', paint=bark('bark', (12, 12, 1.6), 0.45, seed=6)),
                         'fungus': EnvPiece(sdf=shelves, budget=420, lo_step=0.008, mat='env_fungus', paint=shelf_paint, cage=0.02)}, colliders=[cyl_col((0, 0, 0.7), 0.20, 0.85)]),
})
KIT.models['giant'].colliders = [cyl_col((0.05, 0.02, 0.6), 0.15, 0.8), cyl_col((0.1, 0.06, 1.58), 0.62, 0.16)]
