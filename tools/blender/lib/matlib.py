"""Material class library for baking: vertex paint (attributes pc / prm) + procedural surface detail.
Add a class: write builder(nb, pos) -> dict(color, rough, metal, height, bump, bump_dist) and register it in BUILDERS."""
import shade

def _base(nb):
    col = nb.attr('pc')
    prm = nb.sep(nb.attr('prm', 'Vector'))
    return col, prm[0], prm[1], prm[2]


def skin(nb, pos):
    col, rough, metal, aux = _base(nb)
    var = nb.noise(pos, 40.0, 6, 0.6)
    col = nb.mix(col, nb.mix(col, (0.25, 0.10, 0.06, 1), 0.5, 'MULTIPLY'), nb.math('MULTIPLY', var, 0.35))
    # ash stripe breakup (painted by finger)
    brk = nb.noise(pos, 160.0, 3, 0.6)
    ashm = nb.math('MULTIPLY', aux, nb.math('GREATER_THAN', brk, 0.42))
    col = nb.mix(nb.mix(col, (0.40, 0.24, 0.15, 1), aux), (0.86, 0.83, 0.77, 1), ashm)
    pores = nb.noise(pos, 900.0, 2, 0.5)
    return dict(color=col, rough=rough, metal=metal, height=pores, bump=0.12, bump_dist=0.0006)


def skin_pale(nb, pos):
    """Depigmented, thin skin: blood showing through in rosy clouds, faint blue veins, pores."""
    col, rough, metal, aux = _base(nb)
    blood = nb.noise(pos, 26.0, 5, 0.6)
    col = nb.mix(col, nb.mix(col, (0.62, 0.22, 0.18, 1), 0.6, 'MULTIPLY'), nb.math('MULTIPLY', blood, 0.32))
    v = nb.noise(pos, 17.0, 3, 0.55)
    vein = nb.math('LESS_THAN', nb.math('ABSOLUTE', nb.math('SUBTRACT', v, 0.5)), 0.008)
    col = nb.mix(col, (0.30, 0.28, 0.36, 1), nb.math('MULTIPLY', vein, 0.28))
    pores = nb.noise(pos, 700.0, 2, 0.5)
    return dict(color=col, rough=rough, metal=metal, height=pores, bump=0.14, bump_dist=0.0006)


def hair_pale(nb, pos):
    """Light, unwashed hair: strands separated by darker gaps rather than by highlights."""
    col, rough, metal, aux = _base(nb)
    strands = nb.noise(nb.mapping(pos, scale=(330, 330, 14)), 1.0, 3, 0.55)
    gap = nb.math('MULTIPLY', nb.math('SUBTRACT', 0.62, strands, clamp=True), 2.2, clamp=True)
    col = nb.mix(col, (0.22, 0.17, 0.09, 1), nb.math('MULTIPLY', gap, 0.75))
    return dict(color=col, rough=rough, metal=metal, height=strands, bump=0.7, bump_dist=0.0014)


def rag(nb, pos):
    """Coarse, filthy plant-fibre cloth: open weave, broad stains, bleached threads."""
    col, rough, metal, aux = _base(nb)
    stain = nb.noise(pos, 13.0, 5, 0.65)
    col = nb.mix(col, (0.035, 0.028, 0.018, 1), nb.math('MULTIPLY', stain, 0.75))
    thr = nb.noise(nb.mapping(pos, scale=(420, 420, 22)), 1.0, 2, 0.5)
    col = nb.mix(col, (0.27, 0.20, 0.11, 1), nb.math('MULTIPLY', nb.math('GREATER_THAN', thr, 0.60), 0.45))
    weave = nb.math('ADD', nb.wave(pos, 520.0, 'BANDS', 'X'), nb.wave(pos, 520.0, 'BANDS', 'Z'))
    return dict(color=col, rough=rough, metal=metal, height=weave, bump=0.45, bump_dist=0.001)


def stone(nb, pos):
    col, rough, metal, aux = _base(nb)
    g = nb.noise(pos, 60.0, 6, 0.7)
    col = nb.mix(col, (0.05, 0.055, 0.045, 1), nb.math('MULTIPLY', g, 0.55))
    col = nb.mix(col, (0.36, 0.36, 0.31, 1), nb.math('MULTIPLY', nb.math('GREATER_THAN', nb.noise(pos, 210.0, 2, 0.5), 0.64), 0.4))
    return dict(color=col, rough=rough, metal=metal, height=g, bump=0.5, bump_dist=0.0015)


def hair(nb, pos):
    col, rough, metal, aux = _base(nb)
    strands = nb.noise(nb.mapping(pos, scale=(420, 420, 40)), 1.0, 3, 0.5)
    col = nb.mix(col, (0.16, 0.12, 0.10, 1), nb.math('MULTIPLY', strands, 0.5))
    return dict(color=col, rough=rough, metal=metal, height=strands, bump=0.6, bump_dist=0.0012)


def eye(nb, pos):
    col, rough, metal, aux = _base(nb)
    return dict(color=col, rough=rough, metal=metal)


def cloth(nb, pos):
    col, rough, metal, aux = _base(nb)
    fade = nb.noise(pos, 9.0, 4, 0.6)
    col = nb.mix(col, (0.55, 0.58, 0.62, 1), nb.math('MULTIPLY', nb.math('SUBTRACT', nb.math('MULTIPLY', fade, 0.6), 0.15, clamp=True), 0.5), 'SCREEN')
    grime = nb.noise(pos, 30.0, 5, 0.6)
    col = nb.mix(col, (0.30, 0.26, 0.20, 1), nb.math('MULTIPLY', nb.math('GREATER_THAN', grime, 0.62), 0.25))
    weave = nb.math('ADD', nb.wave(pos, 1100.0, 'BANDS', 'X'), nb.wave(pos, 1100.0, 'BANDS', 'Z'))
    return dict(color=col, rough=rough, metal=metal, height=weave, bump=0.18, bump_dist=0.0005)


def linen(nb, pos):
    return cloth(nb, pos)


def leather(nb, pos, grid=False, studs=False):
    col, rough, metal, aux = _base(nb)
    var = nb.noise(pos, 25.0, 6, 0.65)
    col = nb.mix(col, (0.15, 0.08, 0.04, 1), nb.math('MULTIPLY', var, 0.45))
    scratches = nb.noise(nb.mapping(pos, scale=(600, 600, 30)), 1.0, 2, 0.5)
    col = nb.mix(col, (0.52, 0.36, 0.22, 1), nb.math('MULTIPLY', nb.math('GREATER_THAN', scratches, 0.66), 0.35))
    height = nb.math('MULTIPLY', nb.noise(pos, 220.0, 4, 0.6), 0.3)
    if grid:
        tc = nb.node('ShaderNodeTexCoord')
        nrm = nb.sep(tc.outputs['Normal'])
        p = nb.sep(pos)
        selx = nb.math('GREATER_THAN', nb.math('ABSOLUTE', nrm[0]), nb.math('ABSOLUTE', nrm[1]))
        u = nb.mixf(p[0], p[1], selx)
        cell = 0.030
        fu = nb.math('PINGPONG', nb.math('DIVIDE', u, cell), 0.5)       # 0..0.5 distance to line
        fz = nb.math('PINGPONG', nb.math('DIVIDE', p[2], cell), 0.5)
        groove = nb.math('MAXIMUM', nb.math('LESS_THAN', fu, 0.05), nb.math('LESS_THAN', fz, 0.05))
        # studs at plate corners
        du = nb.math('SUBTRACT', 0.5, fu)
        dz = nb.math('SUBTRACT', 0.5, fz)
        dc = nb.math('SQRT', nb.math('ADD', nb.math('MULTIPLY', fu, fu), nb.math('MULTIPLY', fz, fz)))
        stud = nb.math('LESS_THAN', nb.math('ABSOLUTE', nb.math('SUBTRACT', dc, 0.0)), 0.13)
        stud2 = nb.math('LESS_THAN', nb.math('SQRT', nb.math('ADD', nb.math('MULTIPLY', du, du), nb.math('MULTIPLY', fz, fz))), 0.10)
        st = nb.math('MAXIMUM', stud, stud2)
        col = nb.mix(col, (0.12, 0.06, 0.03, 1), nb.math('MULTIPLY', groove, 0.7))
        col = nb.mix(col, (0.78, 0.60, 0.30, 1), st)
        metal = nb.mixf(metal, 1.0, st)
        rough = nb.mixf(rough, 0.3, st)
        height = nb.math('ADD', nb.math('SUBTRACT', height, nb.math('MULTIPLY', groove, 0.8)), nb.math('MULTIPLY', st, 1.2))
        return dict(color=col, rough=rough, metal=metal, height=height, bump=1.0, bump_dist=0.0018)
    return dict(color=col, rough=rough, metal=metal, height=height, bump=0.35, bump_dist=0.001)


def leather_grid(nb, pos):
    return leather(nb, pos, grid=True)


def leather_studs(nb, pos):
    return leather(nb, pos)


def rope(nb, pos):
    col, rough, metal, aux = _base(nb)
    tw = nb.wave(nb.mapping(pos, scale=(1, 1, 1)), 260.0, 'BANDS', 'DIAGONAL', 2.0)
    col = nb.mix(col, (0.32, 0.25, 0.16, 1), nb.math('MULTIPLY', tw, 0.45))
    return dict(color=col, rough=rough, metal=metal, height=tw, bump=0.8, bump_dist=0.0015)


def bead(nb, pos):
    col, rough, metal, aux = _base(nb)
    v = nb.voronoi(pos, 700.0)
    col = nb.mix(col, (0.18, 0.06, 0.03, 1), nb.math('MULTIPLY', v, 0.6))
    return dict(color=col, rough=rough, metal=metal, height=v, bump=0.7, bump_dist=0.0008)


def conch(nb, pos):
    col, rough, metal, aux = _base(nb)
    bands = nb.wave(pos, 120.0, 'RINGS', 'Z', 3.0)
    col = nb.mix(col, (0.78, 0.66, 0.52, 1), nb.math('MULTIPLY', bands, 0.3))
    return dict(color=col, rough=rough, metal=metal, height=bands, bump=0.2, bump_dist=0.0008)


def brass(nb, pos):
    col, rough, metal, aux = _base(nb)
    pat = nb.noise(pos, 18.0, 6, 0.65)
    col = nb.mix(col, (0.30, 0.24, 0.12, 1), nb.math('MULTIPLY', nb.math('GREATER_THAN', pat, 0.58), 0.55))
    hammer = nb.voronoi(pos, 140.0)
    rough = nb.math('ADD', rough, nb.math('MULTIPLY', pat, 0.25))
    return dict(color=col, rough=rough, metal=metal, height=hammer, bump=0.25, bump_dist=0.001)


def wood(nb, pos):
    """Wood (spear shafts, handles): long low-frequency streaks plus fine grain, matte."""
    col, rough, metal, aux = _base(nb)
    streak = nb.noise(nb.mapping(pos, scale=(160, 6, 160)), 1.0, 3, 0.6)
    col = nb.mix(col, (0.16, 0.10, 0.05, 1), nb.math('MULTIPLY', streak, 0.55))
    knots = nb.math('GREATER_THAN', nb.noise(pos, 30.0, 2, 0.5), 0.68)
    col = nb.mix(col, (0.12, 0.07, 0.04, 1), nb.math('MULTIPLY', knots, 0.5))
    height = nb.math('MULTIPLY', streak, 0.4)
    return dict(color=col, rough=rough, metal=metal, height=height, bump=0.4, bump_dist=0.001)


BUILDERS = dict(skin_pale=skin_pale, hair_pale=hair_pale, rag=rag, stone=stone, wood=wood, skin=skin, hair=hair, eye=eye, cloth=cloth, linen=linen, leather=leather,
                leather_grid=leather_grid, leather_studs=leather_studs, rope=rope, bead=bead,
                conch=conch, brass=brass)
_cache = {}


def get(cls):
    if cls not in _cache:
        _cache[cls] = shade.bake_material("bk_" + cls, BUILDERS[cls])
    return _cache[cls]
