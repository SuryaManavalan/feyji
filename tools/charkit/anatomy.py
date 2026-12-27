"""Bony anatomy layers for Humanoid.details: each builder returns layer(body, f) -> f, raising (or carving)
skeletal landmarks on the finished body. Emaciated, aged and monstrous bodies are parameter changes: counts and
heights are free, so "one bone too many" is just a bigger number. Reference-height coordinates (body.T)."""
import numpy as np
from .sdf import *
from .humanoid import A, nrm, side, align_z


def near_box(f, pts, pad):
    """Bound f to the box around pts (+pad): points outside get a cheap lower bound instead of an evaluation."""
    P = np.atleast_2d(pts)
    lo, hi = P.min(0) - pad, P.max(0) + pad
    def g(p):
        d = np.linalg.norm(np.maximum(np.maximum(lo - p, p - hi), 0), axis=1) + pad * 0.5
        m = np.all((p >= lo) & (p <= hi), axis=1)
        if m.any():
            d[m] = f(p[m])
        return d
    return g


def tube(C, r, pad=0.03):
    """chain() with every segment evaluated only near itself (cheap for the many short strokes of a rib cage)."""
    if len(C) < 2:
        return sphere(C[0], r[0])
    segs = [near_box(cone(C[i], C[i + 1], r[i], r[i + 1]), C[i:i + 2], pad) for i in range(len(C) - 1)]
    def f(p):
        d = segs[0](p)
        for g in segs[1:]:
            np.minimum(d, g(p), out=d)
        return d
    return f


def _layer(f, items, k, mode='add'):
    """items: [(sdf, points)] merged and blended into f."""
    g = [near_box(s, pts, 0.05) for s, pts in items]
    g = U(*g, k=k * 0.5)
    return U(f, g, k=k) if mode == 'add' else SUB(f, g, k=k)


def _on(base, pts, direction, radii, height, mode='add'):
    P = np.atleast_2d(np.asarray(pts, dtype=np.float64))
    d = np.broadcast_to(np.asarray(direction, dtype=np.float64), P.shape)
    d = d / np.linalg.norm(d, axis=1, keepdims=True)
    S = project(base, P, d)
    miss = np.linalg.norm(S - P, axis=1) < 1e-9           # ray passed the body: drop to the nearest surface instead
    if miss.any():
        q, e = S[miss], np.eye(3) * 1e-3
        for _ in range(12):
            g = np.stack([base(q + e[i]) - base(q - e[i]) for i in range(3)], 1)
            q = q - g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9) * base(q)[:, None]
        S[miss] = q
    r = np.broadcast_to(np.asarray(radii, dtype=np.float64), (len(S),))
    C = S + d * ((height - r) if mode == 'carve' else (r - height))[:, None]      # as sdf.stroke
    return tube(C, r), S


def _around(body, theta, z, s, r=0.20):
    """Point beside the torso axis at angle theta (deg, 0 = front, 180 = back) on side s, and its inward dir."""
    t = np.radians(theta)
    d = A(s * np.sin(t), -np.cos(t), 0)
    return body.T(0, 0.005, z) + d * r * body.k, -d


def ribs(count=12, top=1.420, spacing=0.0225, radius=0.0095, height=0.0052, true_ribs=8, sag=0.030, sag_step=0.0035,
         rise=0.075, shoulder_ribs=3, k=0.017):
    """Rib cage showing through the skin. True ribs leave the sternum, sag to the flank and climb to the spine;
    the rest start on the costal margin, an inverted V under the sternum."""
    def layer(body, f):
        base, items = body.torso_sdf(), []
        zs = lambda i: top - spacing * i
        for s in (1, -1):
            for i in range(count):
                j = max(0, i - true_ribs + 1)
                t0 = 9 + 11 * j
                z0 = zs(min(i, true_ribs - 1)) - 0.021 * j
                low = zs(i) - sag - sag_step * i
                t1 = 62 if i < shoulder_ribs else 168
                th = np.linspace(t0, t1, 7 if i < shoulder_ribs else 13)
                u = np.clip((th - t0) / max(70 - t0, 12), 0, 1)
                z = z0 + (low - z0) * u * u * (3 - 2 * u)
                b = np.clip((th - 70) / 98, 0, 1)
                z = z + rise * b * b * (3 - 2 * b)
                P, D = map(np.array, zip(*[_around(body, a, zz, s) for a, zz in zip(th, z)]))
                r = np.full(len(th), radius) * (1 - 0.35 * np.clip((th - 120) / 48, 0, 1))
                r[0] *= 1.25                                            # costochondral knob at the sternum
                items.append(_on(base, P, D, r * body.k, height * body.k * (1 - 0.35 * i / count)))
            # costal margin
            P, D = map(np.array, zip(*[_around(body, a, z, s) for a, z in
                                       zip((6, 16, 30, 45, 62), zs(true_ribs - 1) - 0.012 - np.array([0, .022, .052, .082, .105]))]))
            items.append(_on(base, P, D, radius * body.k, height * 0.8 * body.k))
        return _layer(f, items, k * body.k)
    return layer


def sternum(top=1.425, bottom=1.225, beads=7, radius=0.0065, height=0.0035, k=0.008):
    """Beaded breastbone."""
    def layer(body, f):
        base = body.torso_sdf()
        items = [_on(base, [body.T(0, -0.13, z)], (0, 1, 0), radius * body.k, height * body.k)
                 for z in np.linspace(top, bottom, beads)]
        return _layer(f, items, k * body.k)
    return layer


def spine_beads(count=17, top=1.465, bottom=0.985, radius=0.0100, height=0.0062, k=0.014):
    """Vertebrae standing proud down the back, in a shallow furrow."""
    def layer(body, f):
        base = body.torso_sdf()
        zs = np.linspace(top, bottom, count)
        P = [body.T(0, 0.13, z) for z in zs]
        g = _on(base, P[::2], (0, -1, 0), 0.020 * body.k, 0.004 * body.k, 'carve')
        f = _layer(f, [g], 0.020 * body.k, 'carve')
        items = [_on(base, [p], (0, -1, 0), radius * body.k * (0.85 + 0.3 * np.sin(np.pi * i / count)), height * body.k)
                 for i, p in enumerate(P)]
        return _layer(f, items, k * body.k)
    return layer


def scapulae(radius=0.0115, height=0.0125, k=0.018):
    """Winged shoulder blades: spine of the scapula out to the acromion, medial and lateral borders."""
    def layer(body, f):
        T, w = body.T, body.shoulder_width
        base = U(body.torso_sdf(), body.arm_sdf(1), body.arm_sdf(-1), k=0.03 * body.k)
        items = []
        for s in (1, -1):
            for pts, h in (([(0.056, 1.408), (0.095, 1.412), (0.140 * w, 1.428), (0.182 * w, 1.442)], 1.0),
                           ([(0.056, 1.408), (0.060, 1.360), (0.070, 1.310), (0.088, 1.268)], 1.0),
                           ([(0.088, 1.268), (0.112, 1.310), (0.138 * w, 1.360)], 0.75)):
                P = [side(T(x, 0.13, z), s) for x, z in pts]
                items.append(_on(base, P, (0, -1, 0), radius * body.k, height * h * body.k))
        return _layer(f, items, k * body.k)
    return layer


def collarbones(radius=0.0075, height=0.0085, knob=0.0135, horn=0.0165, k=0.010):
    """Clavicles as bare struts with a knob at the breastbone and doubled horns at the shoulder point."""
    def layer(body, f):
        T, w, kk = body.T, body.shoulder_width, body.k
        base, items = U(body.torso_sdf(), body.arm_sdf(1), body.arm_sdf(-1), k=0.03 * kk), []
        for s in (1, -1):
            P = [side(T(x, -0.13, z), s) for x, z in ((0.026, 1.432), (0.065, 1.441), (0.105 * w, 1.445), (0.140 * w, 1.452))]
            items.append(_on(base, P, (0, 1, 0), radius * kk, height * kk))
            items.append(_on(base, P[:1], (0, 1, 0), knob * kk, height * kk))
            sh = body.L('shoulder', s)
            strut = project(base, P[-1:], (0, 1, 0))[0]
            a, b = sh + A(-0.022 * s, -0.012, 0.050) * kk, sh + A(0.022 * s, 0.006, 0.046) * kk
            items.append((U(cone(strut, a, radius * kk, horn * 0.75 * kk), sphere(a, horn * 0.85 * kk), sphere(b, horn * kk),
                            k=0.006 * kk), np.stack([strut, a, b])))
        return _layer(f, items, k * kk)
    return layer


def joint_knobs(elbow=1.0, wrist=1.0, knee=1.0, extra=1.0, k=0.010):
    """Swollen, bare joints. `extra` adds the wrong ones: a second elbow point and a spare knob under the knee."""
    def layer(body, f):
        kk, items = body.k, []
        def add(c, r):
            items.append((sphere(c, r * kk), c[None]))
        for s in (1, -1):
            el, wr, kn, ad = body.L('elbow', s), body.L('wrist', s), body.L('knee', s), body.arm_dir(s)
            lat = nrm(np.cross(ad, A(0, -1, 0)))                    # sideways across the arm
            lat = lat if lat[0] * s > 0 else -lat
            g = body.limb_girth
            if elbow:
                add(el + A(0, 0.030 * g, 0) * kk, 0.0185 * elbow)                        # olecranon
                add(el + lat * 0.031 * g * kk + A(0, 0.006, 0) * kk, 0.0150 * elbow)     # epicondyles
                add(el - lat * 0.031 * g * kk + A(0, 0.004, 0) * kk, 0.0145 * elbow)
                if extra:
                    add(el + ad * 0.034 * kk + lat * 0.024 * g * kk + A(0, 0.022 * g, 0) * kk, 0.0145 * extra)
            if wrist:
                add(wr - ad * 0.006 * kk + lat * 0.021 * kk + A(0, 0.010, 0) * kk, 0.0118 * wrist)
                add(wr - ad * 0.002 * kk - lat * 0.018 * kk + A(0, -0.010, 0) * kk, 0.0100 * wrist)
            if knee:
                add(kn + A(0, -0.040 * g, 0.012) * kk, 0.0270 * knee)                    # patella
                add(kn + A(0.012 * s, -0.036 * g, -0.030) * kk, 0.0170 * knee)           # tibial head
                add(kn + A(-0.034 * s * g, -0.010, 0.004) * kk, 0.0190 * knee)
                add(kn + A(0.036 * s * g, -0.004, 0.006) * kk, 0.0190 * knee)
                if extra:
                    add(kn + A(0.043 * s * g, -0.010, -0.040) * kk, 0.0165 * extra)
        return _layer(f, items, k * kk)
    return layer


def tendons(neck=1.0, forearm=1.0, shin=1.0, hand=1.0, k=0.006):
    """Neck cords, forearm sinews, hand-back tendons and the bare edge of the shin."""
    def layer(body, f):
        T, kk, items = body.T, body.k, []
        for s in (1, -1):
            if neck:
                base = body.torso_sdf()
                P = [side(T(x, -0.10, z), s) for x, z in ((0.014, 1.442), (0.024, 1.475), (0.036, 1.515))]
                items.append(_on(base, P, (0, 1, 0), 0.0065 * kk, 0.0060 * neck * kk))
            el, wr, ad = body.L('elbow', s), body.L('wrist', s), body.arm_dir(s)
            if forearm:
                arm = body.forearm_sdf(s)
                lat = nrm(np.cross(ad, A(0, -1, 0)))
                for off, a, b in ((A(0, -1, 0), 0.25, 0.97), (nrm(lat + A(0, -0.5, 0)), 0.35, 0.95), (nrm(lat + A(0, 0.9, 0)), 0.2, 0.97),
                                  (nrm(-lat + A(0, -0.7, 0)), 0.3, 0.9)):
                    P = [el + (wr - el) * t + off * (0.035 + 0.004 * np.sin(t * 9)) * kk for t in np.linspace(a, b, 5)]
                    items.append((limb_stroke(arm, P, 0.0038 * kk, 0.0030 * forearm * kk, el, wr, 'add'), np.array(P)))
            if hand:
                _, _, palm = body.hand_frame(s)
                hd, hs = body.hand_dir(s), kk * body.hand_size
                for o in (-0.028, -0.0095, 0.0095, 0.027):
                    a = wr + (hd * 0.030 + A(0, -1, 0) * o * 0.5 - palm * 0.0125) * hs
                    b = wr + (hd * 0.092 + A(0, -1, 0) * o - palm * 0.0125) * hs
                    items.append((U(cone(a, b, 0.0035 * hs, 0.0048 * hs), sphere(b, 0.0088 * hand * hs), k=0.003 * hs), np.stack([a, b])))
            if shin:
                kn, an = body.L('knee', s), body.L('ankle', s)
                P = [kn + (an - kn) * t + A(-0.004 * s, -0.060, 0) * kk for t in (0.15, 0.4, 0.65, 0.88)]
                items.append((limb_stroke(body.shin_sdf(s), P, 0.0075 * kk, 0.0050 * shin * kk, kn, an, 'add'), np.array(P)))
        return _layer(f, items, k * kk)
    return layer


def hollows(belly=1.0, flank=1.0, k=0.035):
    """Starved soft tissue: sunken abdomen under the costal arch and pinched flanks above the hips."""
    def layer(body, f):
        T, kk, items = body.T, body.k, []
        if belly:
            c = T(0, -0.118, 1.130)
            items.append((ellipsoid(c, A(0.070, 0.034 * belly, 0.070) * kk), c[None] + np.array([[-.07, 0, -.07], [.07, 0, .07]]) * kk))
        for s in (1, -1):
            if flank:
                c = side(T(0.150, 0.0, 1.090), s)
                items.append((ellipsoid(c, A(0.034 * flank, 0.07, 0.045) * kk), c[None] + np.array([[-.03, -.07, -.05], [.03, .07, .05]]) * kk))
        return _layer(f, items, k * kk, 'carve')
    return layer


# ================================================================== soft tissue (Humanoid.soft: under the garments too)
def paunch(size=1.0, sag=0.5, flanks=0.6, navel=True):
    """A belly carried in front: round and high (sag 0) to hanging over the waistcloth (1), with love handles."""
    def layer(body, f):
        T, k = body.T, body.k
        dz = -0.035 * sag
        f = U(f, ellipsoid(T(0, -0.050 * size, 1.115 + dz), A(0.135 + 0.022 * size, 0.082 * size + 0.030, 0.125) * k),
              ellipsoid(T(0, -0.058 * size, 1.060 + 1.4 * dz), A(0.128 + 0.020 * size, 0.080 * size + 0.026, 0.080) * k), k=0.05 * k)
        if flanks:
            f = U(f, *[ellipsoid(side(T(0.118, 0.022, 1.050 + dz * 0.5), s), A(0.052, 0.078, 0.052) * k * (0.6 + 0.5 * flanks)) for s in (1, -1)],
                  k=0.035 * k)
        if navel:
            c = project(f, [T(0, -0.45, 1.075 + dz)], (0, 1, 0), tmax=0.6)[0]
            f = SUB(f, ellipsoid(c, A(0.007, 0.012, 0.009) * k), k=0.010 * k)
        return f
    return layer


def soft_chest(size=1.0, sag=0.5):
    """Loose, untrained chest: two soft pads resting on the ribs instead of a muscle plate."""
    def layer(body, f):
        T, k = body.T, body.k
        return U(f, *[ellipsoid(side(T(0.070 * body.chest, -0.066 * body.chest, 1.300 - 0.022 * sag), s),
                                A(0.062, 0.030 + 0.022 * size, 0.050 + 0.008 * sag) * k) for s in (1, -1)], k=0.022 * k)
    return layer


# ================================================================== Humanoid.details for full bodies
def jowls(chin=1.0, cheeks=1.0):
    """Fat of the face: a second chin melting into the neck, and full cheeks."""
    def layer(body, f):
        H, k = body.face.H, body.face.k
        items = []
        if chin:
            items.append((ellipsoid(H(0, -0.034, -0.106), A(0.050, 0.044, 0.026) * k * (0.7 + 0.3 * chin)), H(0, -0.034, -0.106)[None]))
        for s in (1, -1):
            if cheeks:
                c = H(0.040 * s, -0.052, -0.058)
                items.append((ellipsoid(c, A(0.026, 0.028, 0.030) * k * (0.7 + 0.3 * cheeks)), c[None]))
        return _layer(f, items, 0.030 * k)
    return layer


def definition(abs=1.0, chest=1.0, back=1.0, arms=1.0, k=0.016):
    """Cut muscle on a lean body: the grooves between the muscles, carved softly (0 = off, 1 = clear, 1.5 = hard)."""
    def layer(body, f):
        T, kk, base, items = body.T, body.k, body.torso_sdf(), []
        def groove(pts, d, r, h, s=1):
            P = [side(T(*q), s) for q in pts]
            items.append(_on(base, P, side(d, s), r * kk, h * kk, 'carve'))
        if abs:
            groove([(0, -0.16, z) for z in np.linspace(1.265, 1.000, 7)], (0, 1, 0), 0.0075, 0.0038 * abs)
            for s in (1, -1):
                groove([(0.050, -0.16, 1.240), (0.064, -0.16, 1.180), (0.066, -0.16, 1.110), (0.055, -0.16, 1.030)], (0, 1, 0), 0.0100, 0.0040 * abs, s)
                for z in (1.222, 1.170, 1.118):
                    groove([(0.006, -0.16, z), (0.030, -0.16, z + 0.003), (0.054, -0.16, z + 0.001)], (0, 1, 0), 0.0065, 0.0030 * abs, s)
        for s in (1, -1):
            if chest:
                groove([(0.014, -0.16, 1.268), (0.060, -0.16, 1.258), (0.100, -0.16, 1.272), (0.128, -0.16, 1.305)], (0, 1, 0), 0.0095, 0.0052 * chest, s)
                for i, z in enumerate((1.262, 1.232, 1.202)):                          # serratus: fingers of muscle between ribs
                    groove([(0.230, -0.085 + 0.012 * i, z), (0.230, -0.045 + 0.012 * i, z + 0.014)], (-1, 0.25, 0), 0.0070, 0.0034 * chest, s)
            if back:
                groove([(0.030, 0.17, 1.400), (0.062, 0.17, 1.345), (0.075, 0.17, 1.285), (0.062, 0.17, 1.215)], (0, -1, 0), 0.0110, 0.0045 * back, s)
                groove([(0.150, 0.17, 1.375), (0.105, 0.17, 1.350), (0.075, 0.17, 1.300)], (0, -1, 0), 0.0100, 0.0040 * back, s)
            if arms:
                sh, el, ad = body.L('shoulder', s), body.L('elbow', s), body.arm_dir(s)
                lat = nrm(np.cross(ad, A(0, -1, 0)))
                lat = lat if lat[0] * s > 0 else -lat
                arm = body.arm_sdf(s)
                for off, a, b, h in ((lat, 0.34, 0.92, 1.0), (nrm(lat + A(0, -1.4, 0)), 0.24, 0.42, 0.8), (nrm(lat + A(0, 1.4, 0)), 0.24, 0.46, 0.8)):
                    P = [sh + (el - sh) * t + off * 0.075 * kk for t in np.linspace(a, b, 4)]
                    items.append((limb_stroke(arm, P, 0.0085 * kk, 0.0042 * arms * h * kk, sh, el, 'carve'), np.array(P)))
        if back:
            groove([(0, 0.17, z) for z in np.linspace(1.400, 1.000, 7)], (0, -1, 0), 0.0150, 0.0062 * back)
        return _layer(f, items, k * kk, 'carve')
    return layer
