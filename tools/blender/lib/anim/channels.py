"""Channel evaluation: periodic splines through keyed poses, applied per bone (L/R sides mirrored)."""
from .poser import X


# ------------------------------------------------------------------ periodic spline
def cyc(keys, t, period=1.0):
    """Periodic Catmull-Rom (non-uniform) through (phase, value) keys; phase in [0, period)."""
    ks = sorted(keys)
    if len(ks) == 1:
        return ks[0][1]
    t = t % period
    ts = [k[0] for k in ks]
    n = len(ks)
    i = max(j for j in range(n) if ts[j] <= t) if t >= ts[0] else n - 1
    def key(j):
        q, r = divmod(j, n)
        return ks[r][0] + q * period, ks[r][1]
    j0 = i if t >= ts[0] else i - n
    (t0, v0), (t1, v1) = key(j0), key(j0 + 1)
    (tm, vm), (t2, v2) = key(j0 - 1), key(j0 + 2)
    tt = t if t >= t0 else t + period
    h = t1 - t0
    u = (tt - t0) / h
    m0 = (v1 - vm) / (t1 - tm) * h
    m1 = (v2 - v0) / (t2 - t0) * h
    u2, u3 = u * u, u * u * u
    return (2 * u3 - 3 * u2 + 1) * v0 + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * v1 + (u3 - u2) * m1


def apply_channels(p, spec, t, scale):
    for ch in spec['channels']:
        bone, kind, axis, keys, group, side = ch[:6]
        period = ch[6] if len(ch) > 6 else 1.0
        # side: False = one named bone; True = L/R pair, right half a cycle later; 'both' = L/R in phase
        for s, sd, off in (((1, 'Left', 0.0), (-1, 'Right', 0.5 if side is True else 0.0)) if side else ((1, '', 0.0),)):
            g = scale.get(f"{group}_{sd[:1]}", scale.get(group, 1.0)) if (group and side) else scale.get(group, 1.0) if group else 1.0
            v = cyc(keys, (t + off) % 1.0 if side else t, period) * g
            mirror = -1 if (side and s < 0 and axis != X) else 1
            name = sd + bone
            if kind == 'rot':
                p.r(name, axis, v * mirror)
            else:
                vec = [0.0, 0.0, 0.0]
                vec[axis] = v * (mirror if axis == X else 1)
                p.t(name, vec)
