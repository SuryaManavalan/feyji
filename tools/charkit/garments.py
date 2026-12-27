"""Reusable garment / accessory SDF primitives that wrap a Humanoid.
Every function returns an SDF. Sub-parts registered with tag() get per-vertex labels (e.g. 'brass')
so paint rules can colour fittings differently. Head-local offsets use body.face.H(x, y, z)."""
import numpy as np
from .sdf import *
from .humanoid import A, nrm, side, align_z

_TAGS = []


def tag(name, f):
    _TAGS.append((name, f))
    return f


def take_tags():
    t = list(_TAGS)
    _TAGS.clear()
    return t


from .sdf import folds as _sdf_folds


def zband(z0, z1, k=0.0):
    """Region between heights z0..z1."""
    return INT(plane((0, 0, -1), -z0), plane((0, 0, 1), z1), k=k)


def ang(p, cx=0.0, cy=0.0):
    return np.arctan2(p[:, 1] - cy, p[:, 0] - cx)


# ================================================================== generic cloth/leather builders
def shell_garment(base, out=0.004, thick=0.012, region=None, cuts=(), folds=None, k=0.004, hem=None, surface=None):
    """Garment = shell offset from `base` (displaced by `folds`), clipped to `region`, minus `cuts`.
    hem=(width, height): a rolled hem / edge binding, thicker by `height` within `width` of every edge.
    surface: extra displacement of the finished shell (e.g. quilting), applied to both faces."""
    b = base if folds is None else displace(base, folds)
    g = shell(b, out, thick)
    edges = ([region] if region is not None else []) + list(cuts)
    if hem is not None and edges:
        w, h = hem
        rim = shell(b, out - h * 0.5, thick + h)
        near = lambda p: np.min(np.stack([np.abs(e(p)) for e in edges]), axis=0) - w
        g = U(g, INT(rim, near, k=w * 0.5), k=h)
    if region is not None:
        g = INT(g, region, k=k)
    for c in cuts:
        g = SUB(g, c, k=k * 1.5)
    return g if surface is None else displace(g, surface)


def strap(base, a, b, width, out=0.014, thick=0.0055, region=None, perp=(0, 1, 0)):
    """Flat strap wrapping `base` along the plane through a->b (and `perp`): crosses front and back."""
    s = INT(shell(base, out, thick), slab_line(a, b, perp, width * 0.5), k=0.002)
    return INT(s, region, k=0.002) if region is not None else s


def tapered_drape(base, a, b, widths, zs, out=0.022, thick=0.010, zmin=None, folds=0.0050, fray=0.008, seed=11):
    """Wide cloth band (shawl/sash-over-shoulder) from a to b, width varying with height: irregular folds
    running along the band, slightly ragged edges and a frayed lower end."""
    e = nrm(np.asarray(b) - np.asarray(a))
    n = nrm(np.cross(e, A(0, 1, 0)))
    a = np.asarray(a, dtype=np.float64)
    rag = lambda p: 0.003 * fbm(p * 45.0, 2, seed=seed)
    band = lambda p: np.abs((p - a) @ n) - np.interp(p[:, 2], zs, widths) - rag(p)
    surf = displace(base, _sdf_folds(26.0, folds, along=e, stretch=4.0, seed=seed))
    s = INT(shell(surf, out, thick), band, k=0.004)
    if zmin is not None:
        s = INT(s, lambda p: (zmin + fray * fbm(p * 60.0, 2, seed=seed + 1)) - p[:, 2], k=0.002)
    return s


def wrap_band(base, z0, z1, out=0.006, thick=0.02, folds=0.0024, seed=5):
    """Wrapped cloth band (sash, waistcloth): horizontal compression folds plus twisted bunching."""
    comp = _sdf_folds(70.0, folds, across=(0, 0, 1), stretch=4.0, seed=seed)
    bunch = _sdf_folds(18.0, folds * 1.3, along=(0, 0, 1), stretch=1.6, sharp=False, seed=seed + 1)
    s = INT(shell(base, out, thick), zband(z0, z1), k=0.006)
    return displace(s, lambda p: comp(p) + bunch(p))


def belt(base, z0, z1, out=0.024, thick=0.008, buckle=True, studs=16, stud_r=0.0045):
    b = INT(shell(base, out, thick), zband(z0, z1), k=0.002)
    zc = 0.5 * (z0 + z1)
    parts = [b]
    front = surface_along(base, (0, -0.4, zc), (0, 1, 0))
    if buckle:
        h = (z1 - z0) * 0.6
        parts.append(tag('brass', SUB(box(front + A(0, -out - 0.01, 0), (0.026, 0.004, h), r=0.003),
                                      box(front + A(0, -out - 0.01, 0), (0.017, 0.01, h * 0.6), r=0.002), k=0.001)))
        parts.append(tag('brass', box(front + A(0, -out - 0.014, 0), (0.003, 0.003, h * 0.72), r=0.0015)))
    for i in range(studs):
        a = -np.pi / 2 + (i + 0.5) * 2 * np.pi / studs
        if buckle and abs(np.cos(a + np.pi / 2)) > 0.97:
            continue
        d = A(np.cos(a), np.sin(a), 0)
        pt = surface_along(base, A(0, 0, zc) + d * 0.4, -d)
        parts.append(tag('brass', sphere(pt + d * (out + thick), stud_r)))
    return U(*parts)


def rope_loop(around, z, tilt=0.025, r=0.0075, gap=0.010, phase=0.4, twist=0.0009, n=40):
    """Rope slung around a body volume at height z (tilted), following its surface."""
    pts = []
    for i in range(n + 1):
        a = 2 * np.pi * i / n
        zz = z + tilt * np.sin(a + phase)
        d = A(np.cos(a), np.sin(a), 0)
        pts.append(surface_along(around, A(0, 0, zz) + d * 0.4, -d) + d * gap)
    loop = chain(pts, [r] * len(pts))
    return rope_twist(loop, twist)


def rope_twist(f, amp=0.0009, freq=700):
    return displace(f, lambda p: amp * np.sin((p[:, 0] + p[:, 1] + p[:, 2]) * freq))


def hanging_cords(knot, cords, tassel=True, knot_r=(0.014, 0.012, 0.012)):
    """cords: list of (offsets list, radii list) relative to the knot. Tassels flare at the ends."""
    parts = [ellipsoid(knot, knot_r)]
    for offs, radii in cords:
        pts = [np.asarray(knot) + np.asarray(o) for o in offs]
        parts.append(chain(pts, radii))
        if tassel:
            end, prev = pts[-1], pts[-2]
            d = nrm(end - prev)
            parts.append(tag('tassel', cone(end, end + d * 0.055, radii[-1], radii[-1] * 2.2)))
    return rope_twist(U(*parts, k=0.004))


def bead_ring(base, centre, radius, count=34, bead_r=0.0062, drop=0.045, ry=1.05):
    """Bead necklace hugging `base` around `centre`, dropping lower at the front."""
    beads = []
    c = np.asarray(centre, dtype=np.float64)
    for i in range(count):
        a = 2 * np.pi * i / count
        d = A(np.cos(a), np.sin(a), 0)
        pt = c + A(np.cos(a) * radius, np.sin(a) * radius * ry, -drop * max(0.0, -np.sin(a)) ** 2)
        pt = surface_along(base, pt + d * 0.08, -d) + d * (bead_r * 0.9)
        beads.append(sphere(pt, bead_r))
    return U(*beads)


def pendant(base, z, size=0.0095, depth=0.003, tilt=45, gap=0.006):
    front = surface_along(base, (0, -0.4, z), (0, 1, 0))
    return tag('brass', box(front + A(0, -gap, 0), (size, depth, size), r=0.0015, R=rot((0, 1, 0), tilt)))


def plate_on(base, z, size=0.022, gap=0.02, tilt=45):
    front = surface_along(base, (0, -0.4, z), (0, 1, 0))
    return tag('brass', box(front + A(0, -gap, 0), (size, 0.004, size), r=0.003, R=rot((0, 1, 0), tilt)))


def side_buckles(base, zs, gap=0.017, size=(0.004, 0.022, 0.010)):
    out = []
    for s in (1, -1):
        for z in zs:
            pt = surface_along(base, side((0.4, 0.0, z), s), (-s, 0, 0)) + A(gap * s, 0, 0)
            out.append(tag('brass', box(pt, size, r=0.002)))
    return U(*out)


def limb_cuff(limb, a, b, t0, t1, out=0.003, thick=0.010, rings=(), ring_out=0.011, ring_thick=0.004, ring_w=0.0075):
    """Cuff (bracer/anklet) on a limb between fractions t0..t1 of segment a->b, with raised rings."""
    a, b = np.asarray(a, dtype=np.float64), np.asarray(b, dtype=np.float64)
    d = nrm(b - a)
    L = np.linalg.norm(b - a)
    mid = a + d * L * (t0 + t1) / 2
    crease = _sdf_folds(90.0, 0.0009, across=d, stretch=3.0, seed=21)
    c = INT(shell(displace(limb, crease), out, thick), slab(mid, d, L * (t1 - t0) / 2), k=0.003)
    parts = [c]
    for t in rings:
        parts.append(INT(shell(limb, ring_out, ring_thick), slab(a + d * L * t, d, ring_w), k=0.001))
    return U(*parts)


def baggy_shorts(body, hem_z, waist_z=1.02, flare=1.0, seat_pad=0.022, folds=1.0, thick=0.0065,
                 hem_roll=(0.010, 0.0030), hem_wave=0.006, clearance=0.022, seed=3):
    """Dhoti / baggy shorts: gathered at the waist (dense short folds), heavy irregular pipe folds that
    grow below the waist, diagonal drag folds toward the crotch, a rolled and slightly uneven hem."""
    k = body.k
    vol = baggy_volume(body, waist_z, flare, seat_pad)
    fall = lambda p: smooth01((waist_z - p[:, 2]) / (0.12 * k))
    gath = lambda p: smooth01(1 - (waist_z - p[:, 2]) / (0.08 * k)) * (p[:, 2] < waist_z)
    pipe = _sdf_folds(20.0 / k, 0.0048 * k * folds, along=(0, 0, 1), stretch=4.5, mask=fall, seed=seed)
    gather = _sdf_folds(70.0 / k, 0.0022 * k * folds, along=(0, 0, 1), stretch=2.5, mask=gath, seed=seed + 1)
    drags = [_sdf_folds(28.0 / k, 0.0030 * k * folds, along=(0.45 * s, 0, 1), stretch=3.5, seed=seed + 2 + i,
                        mask=lambda p, s=s: (p[:, 0] * s > 0) * smooth01(1 - np.abs(p[:, 0]) / (0.12 * k)) * fall(p))
             for i, s in enumerate((1, -1))]
    # no deep folds in the crotch gap (they would cut into the thighs), and keep a minimum clearance
    # over the legs so skinned thighs don't poke through when they swing
    inner = lambda p: 0.25 + 0.75 * smooth01((np.abs(p[:, 0]) - 0.025 * k) / (0.07 * k))
    base = displace(vol, lambda p: (pipe(p) + gather(p) + drags[0](p) + drags[1](p)) * inner(p))

    hz = lambda p: hem_z + hem_wave * k * fbm(p * (14.0 / k), 2, seed=seed + 7)
    region = lambda p: np.maximum(hz(p) - p[:, 2], p[:, 2] - (waist_z - 0.02))
    return shell_garment(base, 0.0, thick, region=region, hem=(hem_roll[0] * k, hem_roll[1] * k))


def smooth_interp(x, xp, fp):
    """Piecewise interpolation with smoothstep easing between keys (no slope kinks at the keys)."""
    x = np.asarray(x, dtype=np.float64)
    out = np.full(x.shape, float(fp[0]))
    for i in range(len(xp) - 1):
        t = smooth01((x - xp[i]) / (xp[i + 1] - xp[i]))
        out = np.where(x >= xp[i], fp[i] + (fp[i + 1] - fp[i]) * t, out)
    return out


def baggy_volume(body, waist_z=1.02, flare=1.0, seat_pad=0.022, ease=(0.010, 0.030, 0.060, 0.014), inner_ease=0.15):
    """Body-following volume for loose lower garments (dhoti, shorts, skirts' inner layer).
    The cloth stands off the actual hips/legs by an ease profile: waist (ease[0]), hips (ease[1]), fullest
    at mid-thigh (ease[2]), gathered at the knee (ease[3]): a balloon that reads as draped cloth; the silhouette keeps the body's shape (narrow waist, round
    seat, two legs) instead of a box. Between the legs the ease shrinks (inner_ease) so the legs stay
    separate tubes below the crotch. seat_pad adds fullness at the back of the hips."""
    k = body.k
    torso = body.torso_sdf(with_neck=False)
    legs = [body.leg_sdf(s) for s in (1, -1)]
    lower = U(INT(torso, plane((0, 0, 1), waist_z + 0.03 * k)), *legs, k=0.03 * k)
    zh, zk = body.L('hip', 1)[2], body.L('knee', 1)[2]
    crotch = zh - 0.03 * k
    e0, e1, e2, e3 = (e * k * flare for e in ease)
    zm = zk * 0.55 + zh * 0.45
    def f(p):
        z = p[:, 2]
        c = smooth_interp(z, [zk - 0.04 * k, zm, zh, waist_z], [e3, e2, e1, e0])
        below = smooth01((crotch - z) / (0.08 * k))
        inner = 1 - below * (1 - inner_ease) * (1 - smooth01((np.abs(p[:, 0]) - 0.015 * k) / (0.08 * k)))
        seat = seat_pad * k * smooth01(p[:, 1] / (0.06 * k)) * smooth01(1 - np.abs(z - (zh - 0.02 * k)) / (0.16 * k))
        return lower(p) - c * inner - seat
    return f


def hanging_panel(surface, x, top_z, length, width_top, width_bottom, side_sign=-1, gap=0.012,
                  pleats=0.0035, pleat_freq=160, curve=0.35, thick=0.0035):
    """Cloth panel hanging from the waist on the front (side_sign=-1) or back (+1), pleated."""
    top = surface_along(surface, (x, 0.4 * side_sign, top_z), (0, -side_sign, 0))
    c = A(x, top[1] + side_sign * gap, top_z - length / 2)
    def f(p):
        q = (p - c).copy()
        q[:, 1] = q[:, 1] * -side_sign
        q[:, 1] += curve * q[:, 0] ** 2 / 0.05 - 0.04 * (q[:, 2] + length / 2 + 0.01)
        width = width_top + (width_bottom - width_top) * np.clip((length / 2 - q[:, 2]) / length, 0, 1)
        dx = np.abs(q[:, 0]) - width
        pl = pleats * (np.sin(q[:, 0] * pleat_freq + 2.0 * fbm(p * 30.0, 2, seed=9)) +
                       0.5 * fbm(p * np.array([90.0, 90.0, 18.0]), 2, seed=10))
        dy = np.abs(q[:, 1] + pl) - thick
        dz = np.abs(q[:, 2] + 0.005 * fbm(p * 35.0, 2, seed=12) * (q[:, 2] < 0)) - length / 2
        dd = np.stack([dx, dy, dz], 1)
        return np.linalg.norm(np.maximum(dd, 0), axis=1) + np.minimum(dd.max(1), 0)
    return f


# ================================================================== head
def hairline(body, front=0.022, slope=0.50, nape=0.95, nape_start=0.015):
    """Inside above the hairline (head-local): high at the front, low at the nape."""
    c, k = body.face.c, body.k
    def f(p):
        q = (p - c) / k
        zh = front - slope * q[:, 1] - nape * np.maximum(0, q[:, 1] - nape_start)
        return (zh - q[:, 2]) * k
    return f


def hair_cap(body, thick=0.012, strand_amp=0.0005, back_volume=(0.062, 0.040, 0.045), **line):
    head = body.face.sdf()
    H, k = body.face.H, body.k
    cap = INT(shell(head, -0.002 * k, thick * k), hairline(body, **line), k=0.004)
    cap = displace(cap, _sdf_folds(110.0, max(strand_amp, 0.0009), along=(0, 0.8, 0.6), stretch=6.0, seed=41))
    parts = [cap]
    if back_volume:
        back = INT(ellipsoid(H(0, 0.070, -0.070), A(*back_volume) * k), offset(head, (thick + 0.001) * k), k=0.005)
        parts.append(SUB(back, offset(head, -0.002 * k), k=0.003))
    return U(*parts, k=0.006)


def hair_bun(body, pos=(0, 0.040, 0.118), size=(0.034, 0.033, 0.030), tie=True, tie_pos=(0, 0.030, 0.096),
             tie_tilt=-35):
    H, k = body.face.H, body.k
    c = H(*pos)
    bun = ellipsoid(c, A(*size) * k)
    bun = displace(bun, lambda p: 0.0015 * np.sin(np.arctan2(p[:, 2] - c[2], p[:, 0]) * 9 + (p[:, 1] - c[1]) * 120))
    parts = [bun]
    if tie:
        parts.append(tag('tie', torus(H(*tie_pos), 0.022 * k, 0.0045 * k, R=rot((1, 0, 0), tie_tilt))))
    return U(*parts, k=0.006)


def headband(body, front=(0, -0.09, 0.060), normal=(0, 0.254, 0.967), width=0.038, out=0.007, thick=0.0095,
             knot=(0, 0.110, 0.012), tails=0.085):
    head = body.face.sdf()
    H, k = body.face.H, body.k
    n = nrm(A(*normal))
    band = INT(shell(head, out * k, thick * k), slab(H(*front), n, width * k / 2), k=0.003)
    band = displace(band, _sdf_folds(120.0, 0.0013, across=n, stretch=4.0, seed=31))
    parts = [band]
    if knot is not None:
        kc = H(*knot)
        parts += [ellipsoid(kc, A(0.020, 0.014, 0.017) * k),
                  ellipsoid(kc + A(0.016, 0.004, 0.002) * k, A(0.015, 0.011, 0.012) * k),
                  ellipsoid(kc + A(-0.016, 0.004, 0.002) * k, A(0.015, 0.011, 0.012) * k)]
        for s in (1, -1):
            if tails:
                a = kc + A(0.006 * s, 0.010, -0.010) * k
                b = kc + A(0.030 * s, 0.020, -tails) * k
                parts.append(box((a + b) * 0.5, A(0.016, 0.0028, np.linalg.norm(b - a) / 2 / k) * k, r=0.0025 * k,
                                 R=align_z(nrm(b - a))))
    return U(*parts, k=0.005)


MOUSTACHES = {
    # pad: (x, z) head-local points laid on the upper lip (+X half) with radii and height above the skin;
    # tip: (x, z, lift) free-standing points continuing from the pad (lift = metres forward off the skin)
    'handlebar': dict(pad=[(0.0015, -0.0500), (0.0100, -0.0530), (0.0190, -0.0585), (0.0255, -0.0640)],
                      pad_r=[0.0052, 0.0072, 0.0070, 0.0058], height=0.0044,
                      tip=[(0.0315, -0.0648, 0.0036), (0.0385, -0.0615, 0.0040), (0.0435, -0.0545, 0.0036),
                           (0.0445, -0.0475, 0.0030), (0.0420, -0.0440, 0.0026)],
                      tip_r=[0.0050, 0.0038, 0.0027, 0.0017, 0.0010]),
    'walrus': dict(pad=[(0.0015, -0.0500), (0.0110, -0.0540), (0.0210, -0.0610), (0.0265, -0.0690)],
                   pad_r=[0.0050, 0.0064, 0.0060, 0.0042], height=0.0038,
                   tip=[(0.0290, -0.0750, 0.0030)], tip_r=[0.0030]),
    'thin': dict(pad=[(0.0015, -0.0510), (0.0110, -0.0545), (0.0215, -0.0600)], pad_r=[0.0024, 0.0030, 0.0018],
                 height=0.0016, tip=[], tip_r=[]),
}


def moustache(body, style='handlebar', scale=1.0):
    """Moustache from a style: a hair pad laid on the upper lip (stroke on the face surface) that continues
    into free-standing tips. Strand detail comes from the hair material, not the shape."""
    st = MOUSTACHES[style] if isinstance(style, str) else style
    face, H, k = body.face, body.face.H, body.k
    f = face.sdf()
    parts = []
    for s in (1, -1):
        pad = [H(x * s, -0.13, z) for x, z in st['pad']]
        parts.append(stroke(f, pad, np.array(st['pad_r']) * k * scale, st['height'] * k * scale, (0, 1, 0), mode='add'))
        if st['tip']:
            surf = project(f, [H(x * s, -0.13, z) for x, z, _ in st['tip']], (0, 1, 0))
            tip = [p - np.array([0, lift * k, 0]) for p, (_, _, lift) in zip(surf, st['tip'])]
            end = project(f, [pad[-1]], (0, 1, 0))[0] - np.array([0, st['height'] * k * 0.4, 0])
            parts.append(chain([end] + tip, [st['pad_r'][-1] * k * scale] + [r * k * scale for r in st['tip_r']]))
    m = U(*parts, k=0.003 * k)
    m = SUB(m, capsule(H(0, -0.13, -0.046), H(0, -0.08, -0.046), 0.0007 * k), k=0.001 * k)   # centre part
    return SUB(m, offset(f, -0.0003 * k))


def brows(body, thickness=1.0, height=1.0):
    """Eyebrow hair pads laid on the face surface along face.brow_path (same path the skin paint uses):
    thick at the inner end, tapering to the tail. Only the part above the skin is kept."""
    face, k = body.face, body.k
    f = face.sdf()
    parts = []
    for s in (1, -1):
        r = np.array([0.0040, 0.0046, 0.0043, 0.0034, 0.0020]) * k * thickness
        parts.append(stroke(f, face.brow_path(s), r, 0.0016 * k * height, (0, 1, 0), mode='add'))
    return SUB(U(*parts), offset(f, -0.0003 * k))


# ================================================================== torso armour
def plate_grid(centre_y=0.0, radius=0.16, cell=0.030, groove=(0.0022, 0.0013), stud=(0.0042, 0.0022), z0=0.0):
    """Studded plate grid for armour (displacement + a stud SDF for tagging): grid lines in
    (arc length around the torso, height); grooves sink, studs rise at the line crossings."""
    def uv(p):
        u = np.arctan2(p[:, 0], -(p[:, 1] - centre_y)) * radius
        return u, p[:, 2] - z0
    def lines(p):
        u, z = uv(p)
        gu = np.abs((u / cell) % 1.0 - 0.5) * cell
        gz = np.abs((z / cell) % 1.0 - 0.5) * cell
        return gu, gz
    def disp(p):
        gu, gz = lines(p)
        gl = np.minimum(cell / 2 - gu, cell / 2 - gz)
        d = groove[1] * smooth01(1 - gl / groove[0])
        dc = np.hypot(cell / 2 - gu, cell / 2 - gz)
        bump = stud[1] * np.sqrt(np.clip(1 - (dc / stud[0]) ** 2, 0, 1))
        return d - bump - 0.0004 * fbm(p * 140.0, 2, seed=51)
    def studs(p):
        gu, gz = lines(p)
        return np.hypot(cell / 2 - gu, cell / 2 - gz) - stud[0] * 0.7     # tag only the stud crowns
    return disp, studs


def cuirass(body, bottom=1.005, armhole=(0.215, 0.010, 1.330, 0.070, 0.115, 0.125), neck_r=0.074,
            neckline=(0, -0.10, 1.475, 0.070, 0.07, 0.050), out=0.003, thick=0.013, grid=True,
            binding=(0.010, 0.0035)):
    """Sleeveless torso armour / vest (reference-height coordinates mapped through body.T)."""
    base = body.torso_sdf()
    T, k = body.T, body.k
    cuts = []
    ax, ay, az, rx, ry, rz = armhole
    for s in (1, -1):
        cuts.append(ellipsoid(side(T(ax * body.shoulder_width, ay, az), s), A(rx, ry, rz) * k))
    cuts.append(cylinder(T(0, 0.020, 1.56), neck_r * k * body.neck_girth, 0.09 * k))
    nx, ny, nz, nrx, nry, nrz = neckline
    cuts.append(ellipsoid(T(nx, ny, nz), A(nrx, nry, nrz) * k))
    surf = None
    if grid:
        disp, studs = plate_grid(centre_y=0.01 * k, radius=0.16 * k, cell=0.030 * k, z0=body.T(0, 0, bottom)[2])
        tag('brass', studs)
        surf = disp
    wr = _sdf_folds(50.0, 0.0012, across=(0, 0, 1), stretch=3.0, seed=55,
                    mask=lambda p: smooth01(1 - (p[:, 2] - body.T(0, 0, bottom)[2]) / (0.08 * k)))
    return shell_garment(base, out * k, thick * k, region=plane((0, 0, -1), -body.T(0, 0, bottom)[2]), cuts=cuts,
                         hem=(binding[0] * k, binding[1] * k), surface=(lambda p: surf(p) + wr(p)) if surf else wr)


# ================================================================== wrapped clothes: veshti, headcloth, shoulder cloth
def veshti_volume(body, hem, waist=1.00, width=1.0, clearance=0.012):
    """The hang of a wrapped waistcloth: snug at the waist (over whatever belly is there), falling straight."""
    from .rags import skirt_volume
    w = width
    return skirt_volume(body, ((waist + 0.02, 0.112 * w, 0.084 * w), (0.92, 0.148 * w, 0.108 * w), (0.70, 0.158 * w, 0.118 * w),
                               (min(hem, 0.60), 0.146 * w, 0.122 * w)), clearance)


def veshti(body, hem=0.13, waist=1.00, width=1.0, fold=None, lap=0.030, folds=1.0, thick=0.006, volume=None, seed=4):
    """A veshti: one long cloth wound round the waist, its free edge lapped down the front.
    hem, waist, fold: reference heights. fold: the cloth is doubled up for work and its turned-up edge hangs at this
    height (hem at the knee, fold at mid-thigh). lap: how far to the wearer's right the free edge falls."""
    T, k = body.T, body.k
    vol = memo(volume or veshti_volume(body, hem, waist, width))
    zh, zw = T(0, 0, hem)[2], T(0, 0, waist)[2]
    drop = lambda p: smooth01((zw - p[:, 2]) / (0.16 * k))
    pipe = _sdf_folds(17.0 / k, 0.0085 * k * folds, along=(0, 0, 1), stretch=6.0, mask=drop, seed=seed)
    # folds that run from the knot at the front of the waist out across the thighs
    drags = [_sdf_folds(24.0 / k, 0.0062 * k * folds, along=(0.55 * s, 0, 1), stretch=4.0, seed=seed + 1 + i,
                        mask=lambda p, s=s: (p[:, 0] * s > -0.02) * (p[:, 1] < 0) * smooth01(1 - (zw - p[:, 2]) / (0.42 * k)))
             for i, s in enumerate((1, -1))]
    gather = _sdf_folds(64.0 / k, 0.0022 * k * folds, along=(0, 0, 1), stretch=2.5, mask=lambda p: 1 - drop(p), seed=seed + 3)
    base = memo(displace(vol, lambda p: pipe(p) + drags[0](p) + drags[1](p) + gather(p)))
    wave = lambda p: 0.006 * k * fbm(p * (11.0 / k), 2, seed=seed + 5)
    band = lambda z0: lambda p: np.maximum(z0 + wave(p) - p[:, 2], p[:, 2] - zw)
    parts = [shell_garment(base, 0.0, thick * k, region=band(zh), hem=(0.008 * k, 0.0025 * k))]
    # solid above the hem: an inner wall is never seen, costs triangles, and pokes through the outer one once decimated
    parts.append(lambda p: np.maximum(base(p) - 0.002 * k, np.maximum(zh + 0.07 * k - p[:, 2], p[:, 2] - zw + 0.004 * k)))
    edge = lambda p: -lap * k - 0.10 * (zw - p[:, 2]) + 0.006 * k * np.sin(p[:, 2] * 26 / k)          # the free edge, slanting
    over = lambda p: np.maximum(edge(p) - p[:, 0], np.maximum(p[:, 1], p[:, 0] - 0.16 * k))
    parts.append(INT(shell(base, 0.0045 * k, thick * k), INT(over, band(zh + 0.012 * k)), k=0.004))
    if fold is not None:
        parts.append(tag('fold', shell_garment(displace(base, _sdf_folds(30.0 / k, 0.004 * k, along=(0, 0, 1), stretch=3.0, seed=seed + 8)), 0.008 * k, thick * k,
                                   region=band(T(0, 0, fold)[2]), hem=(0.010 * k, 0.003 * k))))
    return U(*parts, k=0.003)


def waist_roll(body, z=0.995, r=0.013, volume=None, knot=(-0.03, 0.020), seed=6):
    """The rolled and tucked top edge that holds a veshti up, with the tuck standing out beside the navel."""
    T, k = body.T, body.k
    vol = volume or veshti_volume(body, 0.5, z)
    zz = T(0, 0, z)[2]
    ring = rope_loop(vol, zz, tilt=0.010 * k, r=r * k, gap=r * 0.55 * k, twist=0.0)
    ring = displace(ring, _sdf_folds(75.0 / k, 0.0030 * k, along=(0.6, 0.6, 0.35), stretch=3.0, seed=seed))
    if knot is None:
        return ring
    c = surface_along(vol, (knot[0] * k, -0.6, zz - 0.004 * k), (0, 1, 0), tmax=1.0) + A(0, -0.012, 0) * k
    return U(ring, ellipsoid(c, A(knot[1] * 1.3, knot[1] * 0.75, knot[1]) * k), k=0.012 * k)


def head_ring(body, z, out, tilt=(0.0, 0.0), n=30, centre_y=0.006):
    """Points of a loop round the skull at head-local height z, lifted `out` off it. tilt: rise toward (left, back)."""
    head, H, k = body.face.sdf(), body.face.H, body.face.k
    pts = []
    crown = (surface_along(head, H(0, centre_y, 0.30), (0, 0, -1))[2] - H(0, centre_y, 0)[2]) / k - 0.016      # higher, and a ray misses the skull
    for i in range(n + 1):
        a = 2 * np.pi * i / n
        d = A(np.cos(a), np.sin(a), 0)
        o = H(0, centre_y, min(z + tilt[0] * d[0] + tilt[1] * d[1], crown))
        pts.append(surface_along(head, o + d * 0.22 * k, -d) + d * out * k)
    return np.array(pts)


def turban(body, wraps=5, r=0.0135, z=0.040, rise=0.013, cap=True, tail=0.10, seed=7):
    """Cloth wound round the head: `wraps` rolls that climb and cross. Few wraps, no cap = a worker's sweat cloth.
    tail: length of the loose end behind the left ear (0 = tucked in)."""
    from .anatomy import tube
    H, k, head = body.face.H, body.face.k, body.face.sdf()
    parts = []
    for i in range(wraps):
        s = 1 if i % 2 else -1
        P = head_ring(body, z + rise * i, (r * 0.55 + 0.003 * (i % 2)), tilt=(0.012 * s, -0.022 + 0.006 * i))
        parts.append(tube(P, np.array([r * k * (0.86 + 0.20 * np.sin(j * 0.9 + i * 2.1)) for j in range(len(P))])))
    f = U(*parts, k=0.007 * k)
    if cap:
        f = U(f, INT(shell(head, -0.002 * k, 0.016 * k), above(H(0, 0, z + 0.012), (0, 0.10, 1)), k=0.006), k=0.012 * k)
    if tail:
        a = surface_along(head, H(0.060, 0.30, z - 0.010), (0, -1, 0)) + A(0, 0.010, 0) * k
        b = a + A(0.016, 0.018, -tail) * k
        f = U(f, ellipsoid(a, A(0.017, 0.012, 0.016) * k),
              box((a + b) / 2, A(0.017, 0.0032, tail / 2) * k, r=0.003 * k, R=align_z(nrm(b - a))), k=0.006 * k)
    f = displace(f, _sdf_folds(95.0 / k, 0.0026 * k, across=(0.15, 0.1, 1), stretch=5.0, seed=seed))
    return SUB(f, offset(head, -0.002 * k))


def shoulder_cloth(body, s=1, x=0.122, width=0.050, front=1.16, back=1.20, out=0.008, thick=0.009, seed=9):
    """A folded cloth hung over one shoulder (s = +1 left): down the chest to `front`, down the back to `back`."""
    T, k = body.T, body.k
    base = U(body.torso_sdf(with_neck=False), body.arm_sdf(s), k=0.03 * body.k)          # over the shoulder, not up the neck
    zf, zb, cx = T(0, 0, front)[2], T(0, 0, back)[2], x * body.shoulder_width * k * s
    surf = displace(base, _sdf_folds(42.0 / k, 0.0050 * k, along=(0, 0.2, 1), stretch=5.0, seed=seed))
    def region(p):
        lean = 0.012 * k * np.sin(p[:, 2] * 17 / k)
        lo = np.where(p[:, 1] < 0.02 * k, zf, zb) + 0.008 * k * fbm(p * (30.0 / k), 2, seed=seed + 1)
        return np.maximum(np.abs(p[:, 0] - cx - lean) - width * k, lo - p[:, 2])
    return INT(shell(surf, out * k, thick * k), region, k=0.004)


def rope_coil(body, a, b, turns=4, r=0.0085, out=0.006, sag=0.012, seed=3):
    """Rope worn coiled across the trunk from shoulder a to hip b: `turns` loops lying beside and over each other."""
    k, base = body.k, memo(body.torso_sdf())
    a, b = np.asarray(a, float), np.asarray(b, float)
    n = nrm(np.cross(nrm(b - a), A(0, 1, 0)))
    parts = []
    for i in range(turns):
        o = n * (i - (turns - 1) / 2) * r * 1.75 * k
        slack = A(0, 0, -sag * k * (i % 3) / 2)
        c, lift = a + o + slack * 0.5, (out + r + 0.9 * r * (i % 2)) * k
        parts.append(rope_twist(lambda p, c=c, lift=lift: np.hypot(base(p) - lift, (p - c) @ n) - r * k, 0.0008 * k, 420 / k))      # round in section
    return U(*parts, k=0.0015)


# ================================================================== hair and jewellery
def beard(body, length=0.010, thick=0.010, cheeks=0.0, seed=13):
    """Beard along the jaw from ear to ear and under the lip, `length` below the chin. cheeks: raises its upper edge."""
    face, H, k = body.face, body.face.H, body.face.k
    head, c, mw = face.sdf(), face.c, face.mouth_width
    def region(p):
        q = (p - c) / k
        top = -0.026 + 0.36 * np.minimum(q[:, 1], 0) + 0.012 * cheeks                 # ear to mouth corner
        d = q[:, 2] - top
        d = np.maximum(d, q[:, 1] - 0.006 - 0.10 * (q[:, 2] + 0.05))                  # stops before the ear
        d = np.maximum(d, -(q[:, 2] + 0.122))                                       # and above the throat
        mouth = (np.hypot(q[:, 0] / (0.0285 * mw), (q[:, 2] + 0.0645) / 0.0150) - 1) * 0.014
        return np.maximum(d, np.where(q[:, 1] < -0.06, -mouth, -1.0)) * k
    f = INT(shell(head, -0.002 * k, thick * k), region, k=0.006 * k)
    if length > 0:
        f = U(f, SUB(ellipsoid(H(0, -0.078, -0.112 - length * 0.55), A(0.027, 0.020, 0.018 + length * 0.75) * k), offset(head, 0.0), k=0.003), k=0.012 * k)
    return displace(f, _sdf_folds(150.0 / k, 0.0018 * k, along=(0, 0.2, 1), stretch=5.0, seed=seed))


def curls(f, amp=0.0035, freq=120.0, seed=17):
    """Curly or wavy hair: lumps over a hair volume (freq per metre: 60 = waves, 130 = tight curls)."""
    return displace(f, lambda p: amp * fbm(p * freq, 2, seed=seed))


def earrings(body, style='ring', size=1.0, sides=(1, -1)):
    """Gold in the lobes. ring: a hoop; stud: a round plug; drop: a heavy ring hanging from a long lobe."""
    H, k, er, cw = body.face.H, body.face.k, body.face.ear_size, body.face.cranium_width
    parts = []
    for s in sides:
        lobe = H((0.0750 * cw + 0.0025 * er) * s, 0.012 - 0.005 * er, -0.004 - 0.030 * er)
        if style == 'stud':
            parts.append(ellipsoid(lobe + A(0.004 * s, 0, 0) * k, A(0.0050, 0.0085, 0.0085) * k * size))
        else:
            R = (0.0110 if style == 'ring' else 0.0095) * size
            c = lobe + A(0.002 * s, 0, -R - (0.0 if style == 'ring' else 0.006)) * k
            parts.append(torus(c, R * k, (0.0022 if style == 'ring' else 0.0040) * k * size, R=rot((0, 1, 0), 90)))
            if style == 'drop':
                parts.append(capsule(lobe, c + A(0, 0, R) * k, 0.0032 * k))
    return U(*parts)


def arm_ring(limb, a, b, t, r=0.0050, out=0.001):
    """A plain metal band round a limb at fraction t of a -> b (bangle, armlet, anklet)."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    return INT(shell(limb, out, r * 1.3), slab(a + (b - a) * t, nrm(b - a), r), k=r * 0.8)


def ladle(grip, axis, up, length=0.42, back=0.10, r=0.0085, bowl=0.040):
    """A coconut-shell ladle held at `grip`: the handle runs along `axis`, the bowl opens toward `up`."""
    g, d, u = np.asarray(grip, float), nrm(np.asarray(axis, float)), nrm(np.asarray(up, float))
    c = g + d * (length + bowl * 0.8)
    cup = SUB(sphere(c, bowl), sphere(c + u * bowl * 0.16, bowl * 0.90), k=0.002)
    cup = INT(cup, plane(u, c @ u + bowl * 0.30), k=0.002)
    return U(tag('handle', cone(g - d * back, g + d * length, r * 1.1, r * 0.85)), tag('bowl', cup), k=0.004)
