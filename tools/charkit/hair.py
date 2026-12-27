"""Long loose hair: locks that leave a centre part, follow the skull, then hang and drape clear of the body."""
import numpy as np
from .sdf import *
from .humanoid import A, nrm


def _push_out(f, q, gap, it=4):
    """Move q out along the gradient of f until it is `gap` clear."""
    e = 0.002
    for _ in range(it):
        d = f(q[None])[0]
        if d >= gap:
            break
        g = f(q + np.eye(3) * e) - f(q - np.eye(3) * e)
        q = q + g / max(np.linalg.norm(g), 1e-9) * (gap - d)
    return q


def lock_path(body, head, obstacle, az, length, s, gap=0.006, leave=-12, wave=0.006, drift=0.0, phase=0.0, start=82,
              part=0.0, lift=0.0):
    """Centreline of one lock. az: degrees around the head (0 = face, 90 = ear, 180 = nape), on side s.
    leave: elevation (deg) where it lets go of the skull; drift: metres it swings outward per metre of fall;
    part: metres in front of the crown where it leaves the centre part; lift: extra body over the ear line."""
    k, c = body.face.k, body.face.H(0, 0.008 - part, 0.030)
    a = np.radians(az)
    out = A(s * np.sin(a), -np.cos(a), 0)
    dirs = np.array([out * np.cos(e) + A(0, 0, np.sin(e)) for e in np.radians(np.linspace(start, leave, 7))])
    P = project(head, c + dirs * 0.13 * k, -dirs, back=0.05 * k, tmax=0.17 * k)
    pts = list(P + dirs * (gap + lift * np.linspace(0, 1, 7) ** 1.5)[:, None] * k)
    side_v = np.cross(out, A(0, 0, 1))
    n = max(3, int(round(length / 0.030)))
    q = pts[-1].copy()
    for i in range(1, n + 1):
        q = q + A(0, 0, -length / n) + out * drift * length / n + side_v * wave * np.cos(phase + i * 1.5) * 0.8
        q = _push_out(obstacle, q, gap * k)
        pts.append(q.copy())
    return np.array(pts)


def ribbon(P, rad, out, flat):
    """chain() squashed to `flat` of its thickness along `out`: a flat lock lying against the head."""
    M = np.eye(3) + (1 / flat - 1) * np.outer(out, out)
    f = chain(list(P @ M), list(rad))
    return lambda p: f(p @ M) * (0.35 + 0.65 * flat)          # rescaled so it never overestimates much


def long_hair(body, locks, radius=0.0165, tip=0.0030, flat=0.42, k=0.009, seed=1, strand=0.0022, gap=0.005):
    """Union of locks. locks: [(side, azimuth, length[, options])]; options override lock_path kwargs and
    `radius`. Thickness swells after the root and tapers to the tip."""
    rng = np.random.default_rng(seed)
    head, parts, kk = body.face.sdf(), [], body.face.k
    obstacle = U(body.torso_sdf(), body.arm_sdf(1), body.arm_sdf(-1), head, k=0.03 * body.k)
    for lk in locks:
        s, az, ln = lk[:3]
        o = dict(lk[3]) if len(lk) > 3 else {}
        r = o.pop('radius', radius) * rng.uniform(0.85, 1.12)
        o.setdefault('phase', rng.uniform(0, 6.28))
        o.setdefault('gap', gap)
        P = lock_path(body, head, obstacle, az, ln * body.k, s, **o)
        t = np.linspace(0, 1, len(P))
        rad = (r * np.interp(t, [0, 0.25, 0.6, 1.0], [0.55, 1.0, 0.85, 0.0]) + tip * np.interp(t, [0, 0.6, 1], [0, 0.2, 1])) * kk
        a = np.radians(az)
        parts.append(ribbon(P, rad, A(s * np.sin(a), -np.cos(a), 0), flat))
    g = U(*parts, k=k * kk)
    return displace(g, folds(120.0, strand, along=(0, 0, 1), stretch=12.0, seed=seed + 40))
