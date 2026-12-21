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


def zband(z0, z1, k=0.0):
    """Region between heights z0..z1."""
    return INT(plane((0, 0, -1), -z0), plane((0, 0, 1), z1), k=k)


def ang(p, cx=0.0, cy=0.0):
    return np.arctan2(p[:, 1] - cy, p[:, 0] - cx)


# ================================================================== generic cloth/leather builders
def shell_garment(base, out=0.004, thick=0.012, region=None, cuts=(), folds=None, k=0.004):
    """Garment = shell offset from `base`, clipped to `region`, minus `cuts`, with optional fold displacement."""
    g = shell(base if folds is None else displace(base, folds), out, thick)
    if region is not None:
        g = INT(g, region, k=k)
    for c in cuts:
        g = SUB(g, c, k=k * 1.5)
    return g


def strap(base, a, b, width, out=0.014, thick=0.0055, region=None, perp=(0, 1, 0)):
    """Flat strap wrapping `base` along the plane through a->b (and `perp`): crosses front and back."""
    s = INT(shell(base, out, thick), slab_line(a, b, perp, width * 0.5), k=0.002)
    return INT(s, region, k=0.002) if region is not None else s


def tapered_drape(base, a, b, widths, zs, out=0.022, thick=0.010, zmin=None, folds=0.0022):
    """Wide cloth band (shawl/sash-over-shoulder) from a to b, width varying with height."""
    n = nrm(np.cross(np.asarray(b) - np.asarray(a), A(0, 1, 0)))
    a = np.asarray(a, dtype=np.float64)
    band = lambda p: np.abs((p - a) @ n) - np.interp(p[:, 2], zs, widths)
    s = INT(shell(base, out, thick), band, k=0.004)
    if zmin is not None:
        s = INT(s, plane((0, 0, -1), -zmin), k=0.004)
    return displace(s, lambda p: folds * np.sin(((p - a) @ n) * 260) + 0.5 * folds * np.sin(p[:, 2] * 70))


def wrap_band(base, z0, z1, out=0.006, thick=0.02, folds=0.0016):
    """Wrapped cloth band (sash, waistcloth)."""
    s = INT(shell(base, out, thick), zband(z0, z1), k=0.006)
    return displace(s, lambda p: folds * np.sin(p[:, 2] * 190) + 0.6 * folds * np.sin(ang(p) * 11 + p[:, 2] * 40))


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
    c = INT(shell(limb, out, thick), slab(mid, d, L * (t1 - t0) / 2), k=0.003)
    parts = [c]
    for t in rings:
        parts.append(INT(shell(limb, ring_out, ring_thick), slab(a + d * L * t, d, ring_w), k=0.001))
    return U(*parts)


def baggy_shorts(body, hem_z, waist_z=1.02, flare=1.0, seat_pad=0.022, folds=1.0, thick=0.0065):
    """Dhoti / baggy shorts: gathered at the waist, two flared legs, vertical folds, open hem."""
    vol = baggy_volume(body, waist_z, flare, seat_pad)
    def fold(p):
        s = np.sign(p[:, 0])
        a = np.arctan2(p[:, 1], p[:, 0] - s * body.P['hip'][0])
        t = np.clip((waist_z - p[:, 2]) / 0.4, 0, 1)
        return folds * (0.0055 * np.sin(a * 7 + p[:, 2] * 9) + 0.003 * np.sin(a * 15 - p[:, 2] * 25)) * t
    d = shell(displace(vol, fold), 0.0, thick)
    return INT(d, zband(hem_z, waist_z - 0.02), k=0.004)


def baggy_volume(body, waist_z=1.02, flare=1.0, seat_pad=0.022):
    k = body.k
    legs = []
    for s in (1, -1):
        hip, kn = body.L('hip', s), body.L('knee', s)
        legs.append(cone(hip + A(0.016 * s, 0.0, 0.03) * k, kn + A(0.034 * s, -0.004, 0.10) * k,
                         0.120 * k * flare, 0.090 * k * flare))
    pelv = ellipsoid(body.T(0, 0.010, 0.930), A(0.165, 0.122, 0.100) * k * flare)
    hips = INT(offset(body.torso_sdf(), seat_pad), plane((0, 0, 1), waist_z))
    return U(pelv, *legs, hips, k=0.035 * k)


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
        dy = np.abs(q[:, 1] + pleats * np.sin(q[:, 0] * pleat_freq)) - thick
        dz = np.abs(q[:, 2]) - length / 2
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
    cap = displace(cap, lambda p: strand_amp * np.sin(ang(p) * 60 + (p[:, 2] - body.face.c[2]) * 40))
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
    band = displace(band, lambda p: 0.0012 * np.sin((p - body.face.c) @ n * 520))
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
def cuirass(body, bottom=1.005, armhole=(0.215, 0.010, 1.330, 0.070, 0.115, 0.125), neck_r=0.074,
            neckline=(0, -0.10, 1.475, 0.070, 0.07, 0.050), out=0.003, thick=0.013):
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
    return shell_garment(base, out * k, thick * k, region=plane((0, 0, -1), -body.T(0, 0, bottom)[2]), cuts=cuts)
