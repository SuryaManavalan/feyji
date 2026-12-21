"""Reusable prop SDFs: curved sword in scabbard, round shield, conch, spear."""
import numpy as np
from .sdf import *
from .humanoid import A, nrm, align_z
from .garments import tag, rope_twist


def sheathed_sword(path, radii, flatten=1.8, hilt_dir=(-0.02, -0.55, 0.83), grip_len=0.088, grip_r=0.0125,
                   guard=(0.016, 0.040, 0.010), pommel_r=0.016):
    """Scabbard along `path` (flattened across X), brass throat/chape, guard, wrapped grip, pommel."""
    pts = [A(*p) for p in path]
    x0 = float(np.mean([p[0] for p in pts]))
    warp_fn = lambda p: np.column_stack([x0 + (p[:, 0] - x0) * flatten, p[:, 1], p[:, 2]])
    pts_w = [A(x0 + (q[0] - x0) * flatten, q[1], q[2]) for q in pts]
    scab = warp(chain(pts_w, radii), warp_fn)
    throat = tag('brass', INT(offset(scab, 0.0025), slab(pts[0] * 0.85 + pts[1] * 0.15, pts[1] - pts[0], 0.018), k=0.002))
    chape = tag('brass', INT(offset(scab, 0.0025), slab(pts[-1] * 0.8 + pts[-2] * 0.2, pts[-1] - pts[-2], 0.03), k=0.002))
    hd = nrm(A(*hilt_dir))
    g0 = pts[0] + hd * 0.008
    gd = tag('brass', U(ellipsoid(g0, guard, R=align_z(hd) @ rot((0, 0, 1), 90)),
                        ellipsoid(g0 + hd * 0.004, (guard[1] * 0.55, guard[1] * 0.55, guard[2] * 0.6), R=align_z(hd)),
                        k=0.004))
    grip = cone(g0 + hd * 0.010, g0 + hd * (0.010 + grip_len), grip_r, grip_r * 0.92)
    grip = tag('grip', displace(grip, lambda p: 0.0009 * np.sin(((p - g0) @ hd) * 900)))
    pe = g0 + hd * (0.020 + grip_len)
    pommel = tag('brass', U(sphere(pe, pommel_r), cone(g0 + hd * (0.010 + grip_len), pe + hd * 0.01, grip_r, 0.007),
                            k=0.004))
    return U(scab, throat, chape, gd, grip, pommel)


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
