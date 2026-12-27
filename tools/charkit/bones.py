"""Bones and teeth as SDF parts: long bones, ribs, skulls, animal jaws. Used by weapons, jewellery and camp props.
Everything is placed in the caller's space; sizes are metres."""
import numpy as np
from .sdf import *
from .humanoid import A, nrm, align_z
from .garments import tag


def long_bone(a, b, r=0.012, knob=1.9, bow=0.03):
    """Shaft from a to b with double-knuckled ends."""
    a, b = A(*a), A(*b)
    d = nrm(b - a)
    R = align_z(d)
    side_, L = R[:, 0], np.linalg.norm(b - a)
    m = (a + b) / 2 + R[:, 1] * L * bow
    ends = [ellipsoid(e + side_ * s * r * 0.75, A(r, r, r * 1.15) * knob * 0.62, R=R) for e in (a, b) for s in (1, -1)]
    return U(chain([a, a * 0.75 + m * 0.25, m, b * 0.75 + m * 0.25, b], [r * 1.35, r, r * 0.88, r, r * 1.35]), *ends, k=r * 0.9)


def snapped(f, at, d, r=0.012, seed=0):
    """Break a bone off at a point: jagged end facing along d."""
    at, d = A(*at), nrm(A(*d))
    return INT(f, lambda p: (p - at) @ d + 0.9 * r * fbm(p * (0.9 / r), 2, seed=seed))


def rib(c, w=0.12, h=0.10, r=0.007, sweep=150, R=None, start=0):
    """Curved rib: an elliptic arc of `sweep` degrees in the local XZ plane."""
    t = np.radians(np.linspace(start, start + sweep, 9))
    P = np.stack([np.cos(t) * w, 0 * t, np.sin(t) * h], 1)
    P = P if R is None else P @ np.asarray(R).T
    return chain([A(*c) + q for q in P], list(np.linspace(r * 1.15, r * 0.65, 9)))


def human_skull(c, s=1.0, R=None, jaw=False, seed=0):
    """Skull with sockets, nose hole and upper teeth, front along local -Y. s = 1: life size. Tags 'socket', 'tooth'."""
    c, Rm = A(*c), np.eye(3) if R is None else np.asarray(R)
    P = lambda *v: c + Rm @ (A(*v) * s)
    e = lambda q, r: ellipsoid(P(*q), A(*r) * s, R=Rm)
    f = U(e((0, 0.012, 0.030), (0.074, 0.090, 0.072)), e((0, -0.050, -0.010), (0.054, 0.040, 0.052)), e((0, -0.062, -0.050), (0.033, 0.030, 0.024)), k=0.024 * s)
    f = U(f, *[capsule(P(0.052 * x, -0.058, -0.022), P(0.068 * x, 0.000, -0.020), 0.0065 * s) for x in (1, -1)],
          capsule(P(-0.044, -0.083, 0.024), P(0.044, -0.083, 0.024), 0.008 * s), k=0.009 * s)
    f = SUB(f, U(*[e((0.067 * x, -0.030, 0.012), (0.012, 0.030, 0.026)) for x in (1, -1)]), k=0.012 * s)
    holes = U(*[e((0.030 * x, -0.092, 0.000), (0.0185, 0.034, 0.0165)) for x in (1, -1)], e((0, -0.098, -0.028), (0.0095, 0.022, 0.0145)))
    f = SUB(f, holes, k=0.003 * s)
    tag('socket', offset(holes, 0.004 * s))
    parts = [f]
    row = lambda z, y: [ellipsoid(P(x, y + 9.0 * x * x, z), A(0.0036, 0.0040, 0.0070) * s, R=Rm) for x in np.linspace(-0.027, 0.027, 9)]
    parts.append(tag('tooth', U(*row(-0.073, -0.090))))
    if jaw:
        drop = 0.016
        parts.append(U(*[chain([P(0.052 * x, -0.005, -0.045 - drop * 0.3), P(0.047 * x, -0.022, -0.085 - drop), P(0.018 * x, -0.082, -0.103 - drop), P(0, -0.088, -0.103 - drop)],
                               [0.008 * s, 0.010 * s, 0.011 * s, 0.012 * s]) for x in (1, -1)], k=0.006 * s))
        parts.append(tag('tooth', U(*row(-0.086 - drop, -0.086))))
    return U(*parts, k=0.002 * s)


def beast_jaw(a, b, out, size=1.0, molars=6, tusks=2):
    """Half a big grazer's or boar's lower jaw lying from a (hinge) to b (chin), teeth standing along `out`.
    Tags 'tooth', 'tusk'."""
    a, b, o = A(*a), A(*b), nrm(A(*out))
    d = nrm(b - a)
    o = nrm(o - d * (o @ d))
    L, s = np.linalg.norm(b - a), size
    at = lambda t, h: a + d * L * t + o * h * s
    bone = chain([at(0.10, 0.006), at(0.32, -0.004), at(0.62, 0.0), at(0.88, 0.006), at(1.0, 0.014)], [0.026 * s, 0.023 * s, 0.019 * s, 0.015 * s, 0.011 * s])
    ramus = U(chain([at(0.10, 0.006), at(0.02, 0.045), at(-0.02, 0.082)], [0.024 * s, 0.017 * s, 0.011 * s]),
              chain([at(0.13, 0.010), at(0.13, 0.055), at(0.10, 0.092)], [0.020 * s, 0.013 * s, 0.006 * s]), k=0.014 * s)
    n = np.cross(d, o)
    c = (a + b) / 2
    flat = warp(U(bone, ramus, k=0.016 * s), lambda p: p + np.outer((p - c) @ n, n) * 0.55)     # jaws are thin plates
    teeth = []
    for i in range(molars):
        t = 0.27 + 0.42 * i / max(molars - 1, 1)
        q = at(t, 0.026 - 0.004 * i / molars)
        teeth.append(cone(q - o * 0.012 * s, q + o * (0.017 - 0.001 * i) * s + d * 0.003 * s * (-1) ** i, 0.0085 * s, 0.0042 * s))
    tk = []
    for i in range(tusks):
        q = at(0.84 + 0.11 * i, 0.012)
        tk.append(chain([q, q + o * 0.030 * s + d * 0.004 * s, q + o * (0.056 - 0.014 * i) * s - d * 0.012 * s], [0.0085 * s, 0.0065 * s, 0.0012 * s]))
    return U(flat, tag('tooth', U(*teeth)), tag('tusk', U(*tk)) if tk else flat, k=0.0025 * s)
