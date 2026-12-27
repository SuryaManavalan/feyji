"""Reusable prop SDFs: curved sword in scabbard, round shield, conch, spear."""
import numpy as np
from .sdf import *
from .humanoid import A, nrm, align_z
from .garments import tag, rope_twist


def sheathed_sword(path, radii, flatten=1.8, hilt_dir=(-0.02, -0.55, 0.83), grip_len=0.088, grip_r=0.0125,
                   guard=(0.016, 0.040, 0.010), pommel_r=0.016, flat_axis=(1, 0, 0), hilt=True):
    """Scabbard along `path` (thin across `flat_axis`), brass throat/chape and, with hilt=True, the sword's
    guard, wrapped grip and pommel sticking out of the throat along `hilt_dir`."""
    pts = [A(*p) for p in path]
    fa = nrm(A(*flat_axis))
    c0 = np.mean(pts, axis=0)
    squash = lambda q, f: q + np.outer((q - c0) @ fa, fa) * (f - 1)
    warp_fn = lambda p: squash(p, flatten)
    pts_w = [squash(q[None], flatten)[0] for q in pts]
    scab = warp(chain(pts_w, radii), warp_fn)
    throat = tag('brass', INT(offset(scab, 0.0025), slab(pts[0] * 0.85 + pts[1] * 0.15, pts[1] - pts[0], 0.018), k=0.002))
    chape = tag('brass', INT(offset(scab, 0.0025), slab(pts[-1] * 0.8 + pts[-2] * 0.2, pts[-1] - pts[-2], 0.03), k=0.002))
    if not hilt:
        mouth = cone(pts[0] - (pts[1] - pts[0]) * 0.05, pts[0] * 0.7 + pts[1] * 0.3, radii[0] * 0.55, radii[0] * 0.5)
        return SUB(U(scab, throat, chape), warp(mouth, warp_fn), k=0.002)
    hd = nrm(A(*hilt_dir))
    return U(scab, throat, chape, sword_hilt(pts[0] + hd * 0.008, hd, grip_len, grip_r, guard, pommel_r))


def sword_hilt(g0, hd, grip_len=0.088, grip_r=0.0125, guard=(0.016, 0.040, 0.010), pommel_r=0.016, cross=None):
    """Guard at g0, wrapped grip and pommel along hd. cross: direction the crossguard spans (default:
    perpendicular to hd, as before)."""
    R = align_z(hd) @ rot((0, 0, 1), 90) if cross is None else np.stack([nrm(np.cross(cross, hd)), nrm(A(*cross)), hd], 1)
    gd = tag('brass', U(ellipsoid(g0, guard, R=R),
                        ellipsoid(g0 + hd * 0.004, (guard[1] * 0.55, guard[1] * 0.55, guard[2] * 0.6), R=align_z(hd)),
                        k=0.004))
    grip = cone(g0 + hd * 0.010, g0 + hd * (0.010 + grip_len), grip_r, grip_r * 0.92)
    grip = tag('grip', displace(grip, lambda p: 0.0009 * np.sin(((p - g0) @ hd) * 900)))
    pe = g0 + hd * (0.020 + grip_len)
    pommel = tag('brass', U(sphere(pe, pommel_r), cone(g0 + hd * (0.010 + grip_len), pe + hd * 0.01, grip_r, 0.007),
                            k=0.004))
    return U(gd, grip, pommel)


def sword(blade_len=0.66, width=0.036, thick=0.0055, curve=0.045, grip_len=0.088, edge=(1, 0, 0)):
    """Drawn sword in socket space: grip centred on the origin along +Y, crossguard just above the hand,
    single-edged blade gently curving toward -edge (edge faces +edge, flats face +-Z).
    Tags: 'blade' (steel), 'brass' (guard/pommel), 'grip'."""
    Y, E = A(0, 1, 0), nrm(A(*edge))
    g0 = Y * (grip_len * 0.5 + 0.012)                  # guard sits above the fist
    hilt = sword_hilt(g0, -Y, grip_len, cross=E)       # grip runs back down through the hand
    n = 10
    ts = np.linspace(0, 1, n)
    spine = [g0 + Y * (0.006 + t * blade_len) - E * curve * t * t for t in ts]
    widths = [width * (1.0 - 0.25 * t) for t in ts]
    def blade(p):
        # distance to a tapered flat ribbon along the spine polyline
        best = np.full(len(p), 1e9)
        for a, b, wa, wb in zip(spine[:-1], spine[1:], widths[:-1], widths[1:]):
            ab = b - a
            t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
            q = a + t[:, None] * ab
            w = wa + (wb - wa) * t
            d = p - q
            e = nrm(np.cross(ab, A(0, 0, 1)))
            if e @ E < 0:
                e = -e
            de = d @ e                                   # across the blade (toward the edge)
            dz = np.abs(d @ A(0, 0, 1))
            hw = w / 2
            th = thick * (0.5 + 0.5 * np.clip(1 - (de + hw) / (2 * hw), 0, 1))  # thick spine, thin edge
            L = np.sqrt(ab @ ab)
            sa = (p - a) @ (ab / L)
            dd = np.maximum(np.maximum(np.abs(de) - hw, dz - th / 2), np.maximum(-sa, sa - L))   # capped segment
            best = np.minimum(best, dd)
        return best
    d_end = nrm(spine[-1] - spine[-2])
    m = nrm(d_end * 0.6 + E)                           # clipped point: cut back from the edge to the spine tip
    point = INT(blade, lambda p: (p - spine[-1]) @ m)
    return U(tag('blade', point), hilt, k=0.003)


def round_shield(centre, normal, radius=0.24, dome=0.075, thick=0.010, rim_r=0.012, boss_r=0.05, studs=12,
                 stud_ring=0.83, stud_r=0.006):
    """Convex round shield; `normal` points out of the dome."""
    C, n = A(*centre), nrm(A(*normal))
    Rm = align_z(n)
    # sphere through the rim circle with the requested dome height
    R = (radius ** 2 + dome ** 2) / (2 * dome)
    cap = INT(sphere(C - n * (R - dome), R), above(C, n), k=0.003)
    d = INT(shell(cap, -thick, thick), above(C + n * 0.002, n))
    rim = tag('brass_hi', torus(C + n * 0.003, radius - 0.004, rim_r, R=Rm))
    boss = INT(sphere(C + n * (dome - 0.045), boss_r), above(C + n * (dome - 0.007), n), k=0.004)
    boss = tag('brass_hi', U(boss, sphere(C + n * (dome + 0.02), 0.012), k=0.006))
    parts = [d, rim, boss]
    for a in np.linspace(0, 2 * np.pi, studs + 1)[:-1]:
        rr = radius * stud_ring
        h = np.sqrt(R * R - rr * rr) - (R - dome)
        parts.append(tag('brass_hi', sphere(C + Rm @ A(np.cos(a) * rr, np.sin(a) * rr, 0) + n * h, stud_r)))
    return U(*parts, k=0.004)


def conch(top, axis=(-0.10, -0.25, -1.0), length=0.115, girth=0.034):
    top, axis = A(*top), nrm(A(*axis))
    tip = top + axis * length
    body = U(cone(top + axis * 0.012, tip, girth * 0.94, 0.006),
             ellipsoid(top + axis * 0.035, (girth, girth * 0.88, girth * 1.18), R=align_z(axis)), k=0.012)
    c = U(body, cone(top, top - axis * 0.028, girth * 0.6, 0.004), k=0.01)
    def ridges(p):
        q = p - top
        t = q @ axis
        r = q - t[:, None] * axis
        return -0.0022 * np.maximum(0, np.sin(np.arctan2(r[:, 1], r[:, 0]) + t * 150))
    c = displace(c, ridges)
    lip = tag('lip', ellipsoid(top + axis * 0.05 + A(0.020, -0.010, 0), (0.010, 0.022, 0.040), R=align_z(axis)))
    c = U(c, lip, k=0.006)
    return SUB(c, ellipsoid(top + axis * 0.05 + A(0.012, -0.016, 0), (0.006, 0.012, 0.030), R=align_z(axis)), k=0.004)


def spear(base, tip, shaft_r=0.012, head_len=0.20, head_w=0.028, lashing=True, ferrule=0.05, midrib=True):
    """Spear from butt `base` to point `tip`. Tags: 'blade' (iron head), 'brass' (socket, butt ferrule),
    'rope' (lashing); the rest is the wooden shaft."""
    base, tip = A(*base), A(*tip)
    d = nrm(tip - base)
    hb = tip - d * head_len
    shaft = cone(base, hb + d * 0.02, shaft_r * 0.95, shaft_r * 0.9)
    flat = align_z(d)[:, 1]
    leaf = INT(ellipsoid(hb + d * head_len * 0.42, A(head_w, head_w, head_len * 0.62), R=align_z(d)),
               slab(hb, flat, 0.0045), k=0.002)
    leaf = INT(leaf, plane(-d, -(hb @ -d)), k=0.003)
    head = U(leaf, cone(hb + d * head_len * 0.8, tip, head_w * 0.45, 0.0008), k=0.01)
    if midrib:
        head = U(head, cone(hb, tip - d * 0.01, 0.0055, 0.0015), k=0.004)
    parts = [shaft, tag('blade', head), tag('brass', cone(hb - d * 0.03, hb + d * 0.01, shaft_r * 1.25, shaft_r * 1.1))]
    if ferrule:
        parts.append(tag('brass', cone(base, base + d * ferrule, shaft_r * 1.1, shaft_r * 1.15)))
    if lashing:
        parts.append(tag('rope', rope_twist(cone(hb - d * 0.09, hb - d * 0.035, shaft_r * 1.2, shaft_r * 1.2))))
    return U(*parts)


# ------------------------------------------------------------------ swappable props (socket space)
# Socket space: origin = grip centre, +Y = business end, +Z = palm normal (see charkit.spec.Socket).
Y_AXIS = A(0, 1, 0)

# shared palette for props (characters may override per prop spec)
PROP_PALETTE = {
    'wood': (0.42, 0.29, 0.16), 'wood_dk': (0.27, 0.18, 0.10), 'iron': (0.40, 0.39, 0.37),
    'brass': (0.80, 0.62, 0.30), 'brass_dk': (0.62, 0.46, 0.21), 'rope': (0.60, 0.50, 0.34),
    'leather_dk': (0.17, 0.11, 0.075), 'grime': (0.10, 0.07, 0.05), 'dust': (0.45, 0.33, 0.24),
}
PROP_WEATHER = dict(dust_amt=0.0, cavity=0.5, edge=0.35)


def mace(butt=-0.10, top=0.47, shaft_r=0.0135, head_r=0.050, head_len=0.105, flanges=8, flange_t=0.0045,
         grip=(-0.065, 0.070)):
    """Flanged mace along +Y: brass pommel, leather-wrapped grip, wooden haft, brass collar, iron head
    with `flanges` radial blades. Tags: 'brass', 'grip', 'blade' (iron head)."""
    b, t = A(0, butt, 0), A(0, top, 0)
    hc = A(0, top - head_len * 0.5, 0)
    shaft = cone(b, hc, shaft_r, shaft_r * 0.92)
    g0, g1 = grip
    wrap = INT(offset(shaft, 0.0018), slab(A(0, (g0 + g1) / 2, 0), Y_AXIS, (g1 - g0) / 2), k=0.001)
    wrap = tag('grip', displace(wrap, lambda p: 0.0008 * np.sin(p[:, 1] * 520 + np.arctan2(p[:, 2], p[:, 0]))))
    pommel = tag('brass', U(sphere(b, shaft_r * 1.55), cone(b, b + Y_AXIS * 0.025, shaft_r * 1.2, shaft_r), k=0.004))
    collar = tag('brass', cone(hc - Y_AXIS * (head_len * 0.5 + 0.03), hc - Y_AXIS * head_len * 0.42,
                               shaft_r * 1.15, shaft_r * 1.45))
    core = ellipsoid(hc, A(head_r * 0.55, head_len * 0.5, head_r * 0.55))
    env = ellipsoid(hc, A(head_r, head_len * 0.58, head_r))
    blades = []
    for i in range(flanges):
        a = 2 * np.pi * i / flanges
        r = A(np.cos(a), 0, np.sin(a))
        tg = np.cross(Y_AXIS, r)
        R = np.stack([r, Y_AXIS, tg], 1)
        blades.append(INT(box(hc + r * head_r * 0.5, A(head_r * 0.5, head_len * 0.5, flange_t), r=0.0015, R=R),
                          env, k=0.003))
    head = tag('blade', U(core, *blades, cone(hc + Y_AXIS * head_len * 0.45, t + Y_AXIS * 0.012, head_r * 0.3, 0.004),
                          k=0.004))
    return U(shaft, wrap, pommel, collar, head)


def rock(size=(0.052, 0.062, 0.048), centre=(0, 0.012, 0.030), facets=34, seed=3, chip=0.0025):
    """Hand-sized knapped stone: an ellipsoid cut by irregular flat facets. Sits against the palm (+Z)."""
    rng = np.random.default_rng(seed)
    i = np.arange(facets) + 0.5
    ph, th = np.arccos(1 - 2 * i / facets), np.pi * (1 + 5 ** 0.5) * i
    N = np.stack([np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)], 1) + rng.normal(0, 0.16, (facets, 3))
    N /= np.linalg.norm(N, axis=1, keepdims=True)
    r, c = A(*size), A(*centre)
    h = np.linalg.norm(N * r, axis=1) * rng.uniform(0.86, 1.0, facets)      # support distance of each facet
    return lambda p: ((p - c) @ N.T - h).max(1) + chip * fbm(p * 55.0, 2, seed=seed)


def slingshot_fork(tip=(0.0, 0.158, 0.060), crotch=0.050, butt=-0.082, handle_r=0.0135, arm_r=0.0115, tip_r=0.0085,
                   grip=(-0.058, 0.036), bend=0.007, seed=5):
    """Forked branch, arms mirrored across Z with tips at (x, y, +-z): hide-wrapped grip, brass butt cap, red cord
    binding under the crotch and sinew whipping round notched tips.
    Tags: 'grip' (hide), 'brass', 'cord' (red binding), 'sinew', 'cut' (sawn tip faces)."""
    T, b, c = A(*tip), A(0, butt, 0), A(0, crotch, 0)
    handle = chain([b, A(0, butt * 0.5, 0), A(0, 0, 0), c], [handle_r * 1.12, handle_r * 0.95, handle_r, handle_r * 1.18])
    arms, whip, cut = [], [], []
    for s in (1, -1):
        t = T * A(1, 1, s)
        side = 1.0 + 0.10 * s                                      # a real branch: one arm a little heavier
        pts = [c, A(0, crotch + (T[1] - crotch) * 0.30, s * T[2] * 0.62), A(0, crotch + (T[1] - crotch) * 0.66, s * (T[2] + bend)), t]
        rad = [handle_r * 0.95, arm_r * side, arm_r * 0.95 * side, tip_r * side]
        d = nrm(pts[3] - pts[2])
        arm = SUB(chain(pts, rad), torus(t - d * 0.012, tip_r * 1.25, 0.0022, R=align_z(d)), k=0.001)
        end = t + d * 0.006
        arms.append(INT(arm, lambda p, e=end, n=d: (p - e) @ n, k=0.0015))
        whip.append(rope_twist(cone(t - d * 0.021, t - d * 0.004, tip_r * 1.42 * side, tip_r * 1.32 * side), amp=0.0008, freq=1100))
        cut.append(INT(sphere(end, tip_r * 0.95), slab(end, d, 0.0012)))
    wood = U(handle, *arms, k=0.010)
    wood = displace(wood, lambda p: 0.0016 * fbm(p * A(70, 22, 70), 2, seed=seed))
    g0, g1 = grip
    wrap = INT(offset(handle, 0.0030), slab(A(0, (g0 + g1) / 2, 0), Y_AXIS, (g1 - g0) / 2), k=0.002)
    wrap = displace(wrap, lambda p: 0.0008 * np.sin(p[:, 1] * 480 + np.arctan2(p[:, 2], p[:, 0])))       # a strip wound upward
    cord = rope_twist(cone(A(0, g1 - 0.001, 0), A(0, g1 + 0.012, 0), handle_r * 1.42, handle_r * 1.50), amp=0.0010, freq=900)
    cap = U(ellipsoid(b, A(handle_r * 1.32, handle_r * 0.85, handle_r * 1.32)),
            torus(b + Y_AXIS * 0.011, handle_r * 1.12, 0.0026, R=align_z(Y_AXIS)), k=0.003)
    return U(wood, tag('grip', wrap), tag('brass', cap), tag('cord', cord), *[tag('sinew', w) for w in whip],
             *[tag('cut', x) for x in cut], k=0.0012)


def slingshot_cord(tip, end, r=0.0034):
    """One twisted sinew cord from a fork tip to its pouch end (straight, so it stays straight when drawn)."""
    tip, end = A(*tip), A(*end)
    return rope_twist(cone(tip, end, r, r), amp=0.0007, freq=900)


def slingshot_pouch(centre, half=(0.0050, 0.0165, 0.026), wall=0.0021, cup=0.010):
    """Hide pouch: an oval patch cupped along X by `cup` (signed), folded over the cords at both ends (tag 'sinew')."""
    C, h = A(*centre), A(*half)
    def patch(p):
        q = p - C
        x = q[:, 0] - cup * (1 - np.clip((q[:, 1] / h[1]) ** 2 * 0.55 + (q[:, 2] / h[2]) ** 2, 0, 1.3)) + cup
        rim = (np.sqrt((q[:, 1] / h[1]) ** 2 + (q[:, 2] / h[2]) ** 2) - 1) * h[1]
        return np.maximum(np.abs(x) - wall, rim) * 0.6
    ends = [ellipsoid(C + A(0, 0, s * h[2] * 0.96), (0.0058, 0.0075, 0.0065)) for s in (1, -1)]
    return U(patch, *[tag('sinew', e) for e in ends], k=0.002)


def jawbone_club(butt=-0.13, top=0.40, r=0.0155, jaw=(0.235, 0.545), seed=4):
    """A crooked branch, bark still on, with half a beast's jaw tied to its end, teeth toward +X (the striking edge).
    Tags: 'tooth', 'tusk', 'bone', 'cord' (gut lashing), 'hair' (tuft)."""
    from .bones import beast_jaw
    pts = [A(0.004, butt, 0), A(-0.003, butt * 0.4, 0.002), A(0, 0.04, 0), A(0.007, 0.18, -0.006), A(-0.004, 0.30, 0.004), A(0.002, top, 0)]
    haft = chain(pts, [r * 1.25, r * 0.95, r * 0.92, r * 1.10, r * 1.05, r * 0.80])
    stubs = [cone(A(0.004, 0.155, -0.004), A(-0.026, 0.178, -0.012), r * 0.55, r * 0.34), cone(A(0, butt * 0.55, 0), A(0.008, butt * 0.55 - 0.008, 0.024), r * 0.5, r * 0.30)]
    haft = displace(U(haft, *stubs, k=0.010), lambda p: 0.0022 * fbm(p * A(80, 24, 80), 3, seed=seed))
    haft = snapped_(haft, A(0, butt - 0.004, 0), A(0, -1, 0), r, seed)
    bone = tag('bone', beast_jaw((0.020, jaw[0], 0.002), (0.034, jaw[1], -0.002), (1, 0.10, 0), size=1.28))
    lash = []
    for y, n, w in ((0.268, 5, 0.030), (0.352, 6, 0.030)):
        for i in range(n):
            t = (i - (n - 1) / 2) * 0.0058
            tilt = 9 * (-1) ** i
            lash.append(torus(A(0.013, y + t, 0), w, 0.0027, R=align_z(nrm(A(np.sin(np.radians(tilt)), 1, 0.12 * (-1) ** i)))))
    lash = tag('cord', U(*lash))
    rng = np.random.default_rng(seed)
    hair = [chain([A(-0.012, 0.252, 0.012), A(-0.020 + rng.normal(0, 0.008), 0.215, 0.022 + rng.normal(0, 0.006)), A(-0.016 + rng.normal(0, 0.012), 0.165 + rng.uniform(-0.02, 0.02), 0.018 + rng.normal(0, 0.008))],
                  [0.0045, 0.0035, 0.0012]) for _ in range(6)]
    return U(haft, bone, lash, tag('hair', U(*hair)))


def snapped_(f, at, d, r, seed):
    from .bones import snapped
    return snapped(f, at, d, r, seed)


def blowpipe(back=-0.42, front=1.02, r=0.0125, seed=6):
    """A long hollow cane, not quite straight, burnt at the joints: bone mouthpiece at -Y, gut bindings, a hank of hair and
    three thorn darts tied alongside. Tags: 'node', 'bone', 'cord', 'hair', 'dart', 'bore', 'fluff'."""
    ys = np.linspace(back, front, 7)
    wob = [0, 0.004, -0.003, 0.005, -0.002, 0.004, 0]
    path = [A(w, y, w * 0.6) for w, y in zip(wob, ys)]
    tube = chain(path, list(np.linspace(r * 1.06, r * 0.88, 7)))
    nodes = [ellipsoid(p, A(r * 1.28, r * 0.34, r * 1.28)) for p in path[1:-1]]
    f = U(tube, tag('node', U(*nodes)), k=0.003)
    f = INT(f, lambda p: p[:, 1] - front + 0.002)
    mouth = tag('bone', U(cone(A(0, back - 0.030, 0), A(0, back + 0.018, 0), r * 1.45, r * 1.18), torus(A(0, back - 0.030, 0), r * 1.25, 0.0035, R=align_z(Y_AXIS)), k=0.003))
    bore = U(cone(A(0, front - 0.03, 0), A(0, front + 0.03, 0), r * 0.55, r * 0.55), cone(A(0, back - 0.07, 0), A(0, back - 0.015, 0), r * 0.85, r * 0.5))
    f = SUB(U(f, mouth), bore)
    tag('bore', offset(bore, 0.0015))
    bind = [rope_twist(cone(A(0, y, 0), A(0, y + h, 0), r * 1.30, r * 1.26), amp=0.0011, freq=800) for y, h in ((-0.055, 0.105), (0.30, 0.030), (0.72, 0.045))]
    darts, fl = [], []
    for i, a in enumerate((-32, 0, 32)):
        d = A(np.sin(np.radians(a)), 0, np.cos(np.radians(a))) * (r + 0.0055)
        darts.append(cone(d + A(0, 0.262, 0), d * 1.05 + A(0, 0.452 + 0.010 * i, 0), 0.0024, 0.0008))
        fl.append(ellipsoid(d + A(0, 0.262, 0), (0.0062, 0.014, 0.0062)))
    rng = np.random.default_rng(seed)
    hair = [chain([A(0, 0.735, -r), A(rng.normal(0, 0.008), 0.700, -r - 0.016), A(rng.normal(0, 0.016), 0.635 + rng.uniform(-0.03, 0.02), -r - 0.014 + rng.normal(0, 0.008))],
                  [0.0045, 0.0036, 0.0012]) for _ in range(7)]
    return U(f, tag('cord', U(*bind)), tag('dart', U(*darts)), tag('fluff', U(*fl)), tag('hair', U(*hair)))


def axe(butt=-0.12, top=0.46, haft=(0.0165, 0.0135), bit=0.150, edge=0.066, poll=0.034, thick=0.0155, wrap=(-0.075, 0.075)):
    """Felling axe along +Y, edge toward +X (the knuckles, like the jawbone club's teeth): curved wooden haft,
    iron head with a flared bit and a hammer-like poll, lashed on with hide. Tags: 'grip', 'blade', 'edge', 'cord'."""
    b, t, hy = A(0, butt, 0), A(0, top, 0), top - 0.045
    mid = A(0, (butt + top) * 0.5, 0.008)
    shaft = U(cone(b, mid, haft[0] * 1.12, haft[1]), cone(mid, t, haft[1], haft[0] * 0.95), k=0.002)
    knob = ellipsoid(b, A(haft[0] * 1.5, 0.016, haft[0] * 1.6))
    g0, g1 = wrap
    grip = INT(offset(shaft, 0.002), slab(A(0, (g0 + g1) / 2, 0), Y_AXIS, (g1 - g0) / 2), k=0.001)
    grip = tag('grip', displace(grip, lambda p: 0.0008 * np.sin(p[:, 1] * 520 + np.arctan2(p[:, 2], p[:, 0]))))

    def head(p):
        # a wedge in x: thick at the eye, sharp at the edge; its height flares toward the edge
        x = p[:, 0]                                         # 0 at the haft, `bit` at the edge
        f = np.clip(x / bit, 0, 1)
        h = 0.026 + (edge - 0.026) * f ** 1.7
        w = thick * (1 - f) ** 0.75 + 0.0012
        arc = bit - 1.5 * (p[:, 1] - hy + 0.006) ** 2 / bit  # the edge is a curve
        d = np.stack([np.abs(p[:, 2]) - w, np.abs(p[:, 1] - hy + 0.012 * f) - h, x - arc, -x - poll], 1)
        return np.linalg.norm(np.maximum(d, 0), axis=1) * 0.8 + np.minimum(d.max(1), 0) * 0.8

    iron = tag('blade', head)
    bright = tag('edge', INT(offset(head, 0.0006), lambda p: bit * 0.80 - p[:, 0], k=0.0005))
    cord = tag('cord', displace(INT(offset(shaft, 0.0045), slab(A(0, hy - 0.045, 0), Y_AXIS, 0.017), k=0.003), lambda p: 0.0012 * np.sin(p[:, 1] * 800)))
    return U(shaft, knob, grip, iron, bright, cord)


def maul(butt=-0.13, top=0.47, haft_r=0.0165, stone=(0.098, 0.058, 0.062), wrap=(-0.08, 0.08), seed=9):
    """Quarryman's maul along +Y: a grooved river stone, long across the haft (X), set in a split branch and
    bound with crossed rawhide. Tags: 'grip', 'stone', 'cord'."""
    b, hy = A(0, butt, 0), top - 0.055
    shaft = U(cone(b, A(0, hy, 0), haft_r * 1.05, haft_r * 0.95), ellipsoid(b, A(haft_r * 1.5, 0.017, haft_r * 1.5)), k=0.008)
    g0, g1 = wrap
    grip = INT(offset(shaft, 0.002), slab(A(0, (g0 + g1) / 2, 0), Y_AXIS, (g1 - g0) / 2), k=0.001)
    grip = tag('grip', displace(grip, lambda p: 0.0008 * np.sin(p[:, 1] * 520 + np.arctan2(p[:, 2], p[:, 0]))))
    body = rock(size=stone, centre=(0, 0, 0), facets=40, seed=seed, chip=0.002)

    def head(p):                                             # waisted where the binding runs
        q = p - A(0, hy, 0)
        return body(q) * 0.8 + 0.007 * np.exp(-(q[:, 0] / 0.018) ** 2)
    band = tag('cord', displace(INT(offset(head, 0.0062), slab(A(0, hy, 0), A(1, 0, 0), 0.017), k=0.002),
                                lambda p: 0.0012 * np.sin(p[:, 0] * 700)))
    arms = tag('cord', U(*[capsule(A(0, hy - 0.115, sx * haft_r * 0.7), A(sz * 0.010, hy - 0.012, sx * stone[2] * 0.95), 0.0062)
                           for sx in (-1, 1) for sz in (-1, 1)], k=0.004))
    collar = tag('cord', displace(INT(offset(shaft, 0.006), slab(A(0, hy - 0.098, 0), Y_AXIS, 0.020), k=0.003), lambda p: 0.0014 * np.sin(p[:, 1] * 700)))
    return U(shaft, grip, tag('stone', head), band, arms, collar)
