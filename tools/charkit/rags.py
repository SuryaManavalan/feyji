"""Torn cloth: skirts and flaps with ragged hems, holes and frayed waistbands."""
import numpy as np
from .sdf import *
from .humanoid import A
from .garments import smooth_interp


def skirt_volume(body, profile=((1.03, 0.126, 0.092), (0.92, 0.166, 0.122), (0.76, 0.186, 0.136), (0.45, 0.200, 0.150)),
                 clearance=0.010):
    """One closed tube around the hips and both legs: (height, half-width, half-depth) keys, never tighter
    than `clearance` over the body."""
    T, k = body.T, body.k
    keys = sorted(profile)
    zs = [T(0, 0, z)[2] for z, _, _ in keys]
    lower = offset(U(body.torso_sdf(with_neck=False), body.leg_sdf(1), body.leg_sdf(-1), k=0.03 * k), clearance * k)
    def tube(p):
        rx, ry = (smooth_interp(p[:, 2], zs, [q[i] * k for q in keys]) for i in (1, 2))
        x, y = p[:, 0], p[:, 1] - 0.004 * k
        k0 = np.hypot(x / rx, y / ry)
        k1 = np.maximum(np.hypot(x / rx ** 2, y / ry ** 2), 1e-6)
        return k0 * (k0 - 1) / k1
    return U(tube, lower, k=0.03 * k)


def torn(p_along, base, depth, teeth, seed):
    """Ragged edge height along a coordinate: slow wander plus uneven triangular tatters."""
    P = lambda f, o: np.stack([p_along * f, np.full_like(p_along, o), np.zeros_like(p_along)], 1)
    u = p_along * teeth + 0.9 * vnoise(P(teeth * 0.45, 3.3), seed)
    tooth = np.abs((u % 1.0) - 0.5) * 2
    size = 0.35 + 0.65 * (vnoise(P(teeth * 0.6, 7.7), seed + 1) * 0.5 + 0.5)
    return base + depth * (0.45 * vnoise(P(teeth * 0.25, 1.1), seed + 2) + tooth * size)


def ragged_cloth(body, top, hem, centre=0.0, half=None, out=0.0, thick=0.0055, depth=0.05, teeth=5.0, holes=0.0,
                 folds_amp=0.0045, frill=0.0, volume=None, seed=0):
    """Torn wrap or flap cut from skirt_volume. hem: [(angle, height)] keys over |angle from the front| in degrees
    (0 front .. 180 back). half: (top, bottom) half-width in metres makes it a flap centred on `centre` degrees.
    frill: flare of the folded-over waist edge. holes: 0..1."""
    T, k = body.T, body.k
    vol = volume or skirt_volume(body)
    zt = T(0, 0, top)[2]
    ha, hz = zip(*hem)
    zmin = T(0, 0, min(hz))[2]
    drop = lambda p: np.clip((zt - p[:, 2]) / max(zt - zmin, 1e-6), 0, 1)
    pipe = folds(24.0 / k, folds_amp * k, along=(0, 0, 1), stretch=5.0, seed=seed, mask=lambda p: 0.35 + 0.65 * drop(p))
    lip = lambda p: -frill * k * smooth01((p[:, 2] - (zt - 0.035 * k)) / (0.035 * k))
    base = displace(vol, lambda p: pipe(p) + lip(p))
    ang = lambda p: np.degrees(np.arctan2(p[:, 0], -p[:, 1]))
    def f(p):
        a = ang(p)
        d = shell(base, out * k, thick * k)(p)
        arc = np.radians(a) * 0.17                                    # ~metres along the cloth
        hemz = torn(arc * 6.0, smooth_interp(np.abs(a), ha, [T(0, 0, z)[2] for z in hz]), depth * k, teeth, seed + 3)
        topz = torn(arc * 6.0, zt, -0.022 * k, teeth * 0.55, seed + 9)
        cut = np.maximum(hemz - p[:, 2], p[:, 2] - topz) * 0.6
        if half is not None:
            da = (a - centre + 180) % 360 - 180
            w = half[0] + (half[1] - half[0]) * drop(p)
            edge = np.abs(np.radians(da)) * np.hypot(p[:, 0], p[:, 1]) - w * k
            cut = np.maximum(cut, edge + 0.010 * k * vnoise(p * (45.0 / k), seed + 5))
        d = np.maximum(d, cut)
        if holes:
            n = fbm(p * (17.0 / k) * A(1, 1, 0.6), 2, seed=seed + 21)
            d = np.maximum(d, (n - (0.78 - 0.4 * holes) - 0.5 * (1 - smooth01(drop(p) * 2.5))) * 0.05 * k)
        return d
    return f
