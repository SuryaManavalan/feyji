"""Paint rules for environment pieces: stone (masonry aware), bark, wood members, hides. Each factory returns a rule
(v, tags, faces) -> (colour, rough, metal, aux), like charkit.paint.solid."""
import numpy as np
from ..paint import Paint, vertex_normals, use_palette
from ..sdf import fbm, smooth01

ENV_PALETTE = {
    # stone
    'sandstone': (0.55, 0.50, 0.41), 'sandstone_lt': (0.70, 0.65, 0.53), 'sandstone_dk': (0.36, 0.33, 0.28),
    'laterite': (0.46, 0.315, 0.235), 'laterite_lt': (0.58, 0.42, 0.31), 'laterite_dk': (0.29, 0.195, 0.155),
    'basalt': (0.36, 0.37, 0.35), 'basalt_lt': (0.52, 0.53, 0.48), 'basalt_dk': (0.22, 0.23, 0.23),
    'karst': (0.60, 0.59, 0.53), 'karst_lt': (0.75, 0.73, 0.65), 'karst_dk': (0.38, 0.38, 0.36),
    # growth and dirt
    'moss': (0.25, 0.33, 0.15), 'moss_lt': (0.36, 0.43, 0.19), 'lichen': (0.66, 0.68, 0.55), 'soot': (0.10, 0.09, 0.08),
    'soil': (0.27, 0.19, 0.13), 'grime': (0.11, 0.09, 0.07), 'dust': (0.45, 0.36, 0.26),
    # wood
    'bark': (0.38, 0.30, 0.22), 'bark_lt': (0.54, 0.46, 0.35), 'bark_dk': (0.20, 0.15, 0.11),
    'bark_pale': (0.55, 0.52, 0.44), 'palm': (0.50, 0.43, 0.33), 'palm_lt': (0.64, 0.57, 0.45), 'palm_dk': (0.29, 0.23, 0.17),
    'wood': (0.48, 0.34, 0.20), 'wood_lt': (0.66, 0.51, 0.33), 'wood_dk': (0.27, 0.18, 0.11),
    'grey_wood': (0.48, 0.43, 0.36), 'heart': (0.70, 0.52, 0.32), 'rot': (0.22, 0.14, 0.09),
    'bamboo': (0.50, 0.56, 0.22), 'bamboo_lt': (0.68, 0.70, 0.34), 'bamboo_dk': (0.27, 0.33, 0.13),
    # camp
    'hide': (0.58, 0.42, 0.27), 'hide_lt': (0.76, 0.62, 0.44), 'hide_dk': (0.31, 0.20, 0.13), 'hide_in': (0.70, 0.56, 0.40),
    'rope': (0.62, 0.52, 0.34), 'clay': (0.60, 0.34, 0.21), 'clay_dk': (0.33, 0.18, 0.12), 'bone': (0.82, 0.76, 0.62),
    'ash': (0.50, 0.48, 0.45), 'char': (0.09, 0.075, 0.07),
}


def _mask(n, cover, soft=0.12):
    """Noise n in [-1, 1] -> 0..1 patches covering roughly `cover` of the surface."""
    return smooth01((n * 0.8 + 0.5 - (1 - cover)) / soft + 0.5)


def moss(pt, amount, seed=0, ground=0.6, scale=2.2):
    """Moss settles on upward faces, in joints and near the ground."""
    if amount <= 0:
        return pt
    up = np.clip(vertex_normals(pt.v, pt.faces)[:, 2], 0, 1)
    n = fbm(pt.v * scale, 4, seed=seed + 50)
    low = np.clip(1 - pt.z / ground, 0, 1)
    w = smooth01((up * 0.75 + pt.cavity(0.05) * 0.35 + low * 0.45 + n * 0.75 - (1.25 - amount)) / 0.22)
    pt.blend(w * 0.9, 'moss')
    pt.blend(w * _mask(fbm(pt.v * 9.0, 2, seed=seed + 51), 0.35) * 0.8, 'moss_lt')
    pt.rough = pt.rough * (1 - w) + 0.96 * w
    return pt


def wear(pt, edge=0.4, cavity=0.6, radius=0.03, mottle=0.10):
    """Joints go dark, edges go pale, nothing is a flat fill."""
    return pt.weather(cavity=cavity, edge=edge, radius=radius, mottle=mottle, dust_amt=0.0).out()


def stone(base='sandstone', members=None, mossy=0.5, lichen=0.25, streaks=0.4, pores=0.0, edge=0.45, seed=0,
          ground=0.6, extra=None):
    """Weathered stone. members: Members of the masonry, so each block takes its own tone. pores: laterite pitting."""
    def rule(v, tags, faces=None):
        pt = Paint(v, tags, faces).fill(base, rough=0.92)
        if members is not None:
            idx = members.coords(v)[0]
            rng = np.random.default_rng(seed + 9)
            t = rng.uniform(-1, 1, len(members.m))[idx]
            pt.blend(np.clip(t, 0, 1) * 0.55, base + '_lt').blend(np.clip(-t, 0, 1) * 0.55, base + '_dk')
        pt.blend(_mask(fbm(v * 1.4, 4, seed=seed), 0.42) * 0.45, base + '_dk')
        pt.blend(_mask(fbm(v * 3.1, 3, seed=seed + 3), 0.35) * 0.45, base + '_lt')
        if pores:
            pt.blend(_mask(fbm(v * 26, 2, seed=seed + 6), 0.30, 0.08) * pores, base + '_dk')
        if streaks:     # rain streaks down the faces
            side = 1 - np.abs(vertex_normals(v, faces)[:, 2])
            n = fbm(v * np.array([7.0, 7.0, 0.7]), 3, seed=seed + 11)
            pt.blend(_mask(n, 0.36) * side * streaks, 'soot')
        if lichen:
            pt.blend(_mask(fbm(v * 5.5, 4, seed=seed + 21), lichen, 0.05) * 0.7, 'lichen')
        if extra:
            extra(pt)
        moss(pt, mossy, seed, ground)
        return wear(pt, edge=edge)
    return rule


def bark(base='bark', stretch=(9, 9, 1.1), mossy=0.35, rings=None, seed=0, ground=1.5, pale=0.0):
    """Bark with long vertical streaks; rings=spacing (m) gives palm leaf scars. Tags: 'cut' (heartwood), 'rot'."""
    def rule(v, tags, faces=None):
        pt = Paint(v, tags, faces).fill(base, rough=0.95)
        n = fbm(v * np.array(stretch), 3, seed=seed)
        pt.blend(_mask(n, 0.40) * 0.7, base + '_dk').blend(_mask(-n, 0.30) * 0.6, base + '_lt')
        if pale:
            pt.blend(_mask(fbm(v * 1.7, 3, seed=seed + 4), pale, 0.08) * 0.7, 'bark_pale')
        if rings:
            r = np.abs(((v[:, 2] + 0.02 * n) / rings) % 1.0 - 0.5) * 2
            pt.blend((r > 0.78) * 0.65, base + '_dk').blend(((r > 0.5) & (r < 0.7)) * 0.35, base + '_lt')
        pt.where(pt.tag('cut'), 'heart', rough=0.85).where(pt.tag('rot'), 'rot', rough=0.98)
        if pt.tag('cut').any():
            d = np.linalg.norm(v[:, [0, 1]], axis=1)
            pt.blend(pt.tag('cut') * (np.sin(d * 130 + 3 * n) > 0.2) * 0.45, 'wood_dk')
        moss(pt, mossy, seed, ground, scale=1.8)
        return wear(pt, edge=0.35, cavity=0.7, radius=0.04)
    return rule


def timber(members, base='wood', mossy=0.0, char=None, seed=0, ends='heart', bamboo=False):
    """Poles and planks: every member has its own tone, grain runs along it, sawn ends show heartwood.
    char: pt -> 0..1 burnt mask."""
    def rule(v, tags, faces=None):
        pt = Paint(v, tags, faces).fill(base, rough=0.85)
        idx, along, across, end = members.coords(v)
        rng = np.random.default_rng(seed + 5)
        t = rng.uniform(-1, 1, len(members.m))[idx]
        lt, dk = ('wood_lt', 'wood_dk') if base not in ('bamboo',) else ('bamboo_lt', 'bamboo_dk')
        pt.blend(np.clip(t, 0, 1) * 0.45, lt).blend(np.clip(-t, 0, 1) * 0.40, dk)
        g = fbm(np.stack([across[:, 0] * 45 + idx * 7.3, across[:, 1] * 45, along * 2.2], 1), 3, seed=seed)
        pt.blend(_mask(g, 0.40) * 0.55, dk).blend(_mask(-g, 0.28) * 0.45, lt)
        pt.blend(_mask(fbm(v * 2.0, 3, seed=seed + 2), 0.35) * 0.4, 'grey_wood')
        if bamboo:
            r = np.abs((along / 0.38) % 1.0 - 0.5)
            pt.blend((r < 0.05) * 0.8, dk).blend(((r > 0.05) & (r < 0.10)) * 0.5, lt)
        else:
            pt.blend((end < 0.012) * 0.75, ends)
        if char is not None:
            m = np.clip(char(pt), 0, 1)
            pt.blend(m, 'char')
        moss(pt, mossy, seed)
        return wear(pt, edge=0.45, cavity=0.55, radius=0.012)
    return rule


def hide(seams=(), base='hide', seed=0, smoke_z=None, spots=0.0):
    """Tanned animal skin: blotchy, darker along the spine and edges, pale raw side inside, stitched seams.
    seams: polylines (n, 3) drawn as dark thread with pale stitches. smoke_z: height above which soot gathers."""
    def rule(v, tags, faces=None):
        pt = Paint(v, tags, faces).fill(base, rough=0.88)
        pt.blend(_mask(fbm(v * 1.6, 4, seed=seed), 0.45) * 0.65, 'hide_dk')
        pt.blend(_mask(fbm(v * 2.3, 3, seed=seed + 7), 0.38) * 0.65, 'hide_lt')
        if spots:
            pt.blend(_mask(fbm(v * 7.0, 2, seed=seed + 8), spots, 0.06) * 0.75, 'hide_dk')
        ins = pt.tag('inside')
        pt.blend(ins * 0.55, 'hide_in')
        for s in seams:
            s = np.asarray(s)
            d = 1 - pt.near_line(s, 0.07)
            pt.blend((d < 0.95) * (1 - d) * 0.8, 'hide_dk')
            run = v @ ((s[-1] - s[0]) / np.linalg.norm(s[-1] - s[0]))
            pt.blend((d < 0.45) * ((run / 0.09) % 1.0 < 0.45), 'rope')
        if smoke_z is not None:
            pt.blend(np.clip((v[:, 2] - smoke_z) / 0.6, 0, 1) * 0.65, 'soot')
        pt.blend(np.clip(1 - v[:, 2] / 0.30, 0, 1) * 0.55 * (v[:, 2] > -1), 'soil')
        return wear(pt, edge=0.35, cavity=0.7, radius=0.03, mottle=0.08)
    return rule


def plain(col, dark, rough=0.9, seed=0, scale=6.0, tagged=None, mossy=0.0, after=None):
    """One material with blotches; tagged: {tag: (colour, rough)}; after(pt) adds a pattern."""
    def rule(v, tags, faces=None):
        pt = Paint(v, tags, faces).fill(col, rough=rough)
        for t, (c, r) in (tagged or {}).items():
            pt.where(pt.tag(t), c, rough=r)
        pt.blend(_mask(fbm(v * scale, 3, seed=seed), 0.4) * 0.45, dark)
        if after:
            after(pt)
        moss(pt, mossy, seed)
        return wear(pt, edge=0.35, radius=0.012)
    return rule
