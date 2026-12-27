"""Environment material classes for baking, registered into matlib.BUILDERS on import. Like matlib, but with surface
detail sized for metres of stone and bark instead of a hand-held prop."""
import matlib
from matlib import _base


def env_stone(nb, pos):
    col, rough, metal, aux = _base(nb)
    g = nb.noise(pos, 9.0, 7, 0.68)
    col = nb.mix(col, (0.06, 0.055, 0.045, 1), nb.math('MULTIPLY', nb.math('SUBTRACT', g, 0.35, clamp=True), 0.75))
    fleck = nb.math('GREATER_THAN', nb.noise(pos, 38.0, 2, 0.5), 0.62)
    col = nb.mix(col, (0.62, 0.60, 0.50, 1), nb.math('MULTIPLY', fleck, 0.20))
    c = nb.noise(pos, 2.6, 5, 0.6)                                          # a few long cracks
    crack = nb.math('LESS_THAN', nb.math('ABSOLUTE', nb.math('SUBTRACT', c, 0.5)), 0.006)
    col = nb.mix(col, (0.035, 0.03, 0.025, 1), nb.math('MULTIPLY', crack, 0.65))
    h = nb.math('SUBTRACT', g, nb.math('MULTIPLY', crack, 0.5))
    return dict(color=col, rough=rough, metal=metal, height=h, bump=0.7, bump_dist=0.02)


def env_bark(nb, pos):
    col, rough, metal, aux = _base(nb)
    f = nb.noise(nb.mapping(pos, scale=(22, 22, 3.0)), 1.0, 5, 0.6)
    gap = nb.math('MULTIPLY', nb.math('SUBTRACT', 0.50, f, clamp=True), 3.5, clamp=True)
    col = nb.mix(col, (0.035, 0.025, 0.018, 1), nb.math('MULTIPLY', gap, 0.55))
    return dict(color=col, rough=rough, metal=metal, height=f, bump=0.8, bump_dist=0.02)


def env_wood(nb, pos):
    """Grain direction comes from the paint rule (members lie every way); this only adds dirt and pitting."""
    col, rough, metal, aux = _base(nb)
    d = nb.noise(pos, 14.0, 5, 0.6)
    col = nb.mix(col, (0.06, 0.04, 0.025, 1), nb.math('MULTIPLY', nb.math('SUBTRACT', d, 0.42, clamp=True), 1.1))
    return dict(color=col, rough=rough, metal=metal, height=d, bump=0.4, bump_dist=0.006)


def env_hide(nb, pos):
    col, rough, metal, aux = _base(nb)
    b = nb.noise(pos, 5.0, 6, 0.65)
    col = nb.mix(col, (0.10, 0.055, 0.03, 1), nb.math('MULTIPLY', nb.math('SUBTRACT', b, 0.40, clamp=True), 1.0))
    wrinkle = nb.noise(pos, 30.0, 4, 0.6)
    return dict(color=col, rough=rough, metal=metal, height=wrinkle, bump=0.5, bump_dist=0.010)


def env_rope(nb, pos):
    col, rough, metal, aux = _base(nb)
    tw = nb.wave(pos, 45.0, 'BANDS', 'DIAGONAL', 2.0)
    col = nb.mix(col, (0.12, 0.08, 0.04, 1), nb.math('MULTIPLY', tw, 0.45))
    return dict(color=col, rough=rough, metal=metal, height=tw, bump=0.6, bump_dist=0.004)


def env_clay(nb, pos):
    col, rough, metal, aux = _base(nb)
    n = nb.noise(pos, 12.0, 5, 0.6)
    col = nb.mix(col, (0.08, 0.04, 0.03, 1), nb.math('MULTIPLY', nb.math('SUBTRACT', n, 0.48, clamp=True), 1.3))
    return dict(color=col, rough=rough, metal=metal, height=n, bump=0.25, bump_dist=0.004)


def env_fungus(nb, pos):
    col, rough, metal, aux = _base(nb)
    return dict(color=col, rough=rough, metal=metal, height=nb.noise(pos, 60.0, 3, 0.5), bump=0.2, bump_dist=0.002)


matlib.BUILDERS.update({k: v for k, v in list(globals().items()) if k.startswith('env_')})
