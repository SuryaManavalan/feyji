"""Sounds of the side goals and the fires (npm run audio -- goals): cloth snapping in the wind, a cast temple bell, a great war drum, shells on a string, fire catching -> fx/."""
import numpy as np
from synth import *


def flap(seed):
    """Heavy cloth: a few soft claps of air, one with a snap."""
    r = rng(seed); x = np.zeros(int(1.1 * SR)); at = .004
    for i in range(r.integers(3, 5)):
        d = r.uniform(.10, .2); n = int(d * SR); t = np.arange(n) / SR; hard = r.uniform(.4, 1) * (1.3 if i == 0 else 1)
        g = (air(n, seed * 9 + i, 90, 520, .4) + .45 * hard * air(n, seed * 9 + i + 50, 900, 3600, .5) * np.exp(-t * 60)) * np.clip(t / .006, 0, 1) * np.exp(-t * r.uniform(18, 30)) * hard
        a = int(at * SR); g = g[:len(x) - a]; x[a:a + len(g)] += g; at += r.uniform(.12, .26)
    return finish(room(x, .12, .5), .5)
def temple(k):
    """A bell as big as a head: slow beating partials, a wooden knock at the front."""
    f = note(step(k) - 12); t = T(3.2); x = 0
    for r, a, d in [(.5, .5, .7), (1, 1, .9), (1.19, .45, 1.3), (1.5, .3, 1.6), (2.0, .55, 1.7), (2.52, .25, 2.6), (3.01, .22, 3.2), (4.1, .16, 4.5), (5.43, .09, 7)]:
        x = x + a * (np.sin(2 * np.pi * f * r * t) + .7 * np.sin(2 * np.pi * (f * r + .9) * t)) * np.exp(-t * d * 1.35)
    return finish(room(mix((0, .5, click(k, 5, 700, 5000)), (0, .5, attack(x * .5, .8))), .2, 1.4), .8)
def wardrum(seed):
    """A hide the width of a man: the stick, the skin, the hollow trunk."""
    skin = drum([(54, 1, 5.5), (86, .55, 8), (124, .3, 12), (171, .18, 17)], 1.3, glide=.5, gt=.04, noise=.25, nlo=200, nhi=1800, nd=55, seed=seed)
    return finish(room(mix((0, .35, click(seed, 7, 300, 2600)), (0, 1, body(skin, [(110, 1, 25), (190, .5, 35)], .5)), (0, .6, thump(48, 2.6, .4, 9))), .2, 1.1), .9, drive=1.4)
def shells(seed):
    r = rng(seed); P = [(.004 + i * r.uniform(.05, .13), r.uniform(.25, .8), bell(r.uniform(1700, 3300), .35, .7, 16), r.uniform(-.4, .4)) for i in range(7)]
    return finish(room(mix(*P), .15, .6), .35)
def ignite():
    t = T(1.4); n = len(t); w = air(n, 3, 120, 900, .5) * np.clip(t / .10, 0, 1) * np.exp(-t * 3.2) + .4 * air(n, 4, 900, 5000, .8) * np.clip(t / .05, 0, 1) * np.exp(-t * 5)
    P = [(0, .8, w)] + [(float(rng(i).uniform(.15, 1.1)), .5, click(i, 3, 1200, 7000)) for i in range(14)]
    return finish(room(mix(*P), .1, .4), .7)
def douse():
    t = T(.9); return finish(air(len(t), 8, 1500, 9000, .5) * np.clip(t / .02, 0, 1) * np.exp(-t * 5.5), .4)


EFFECTS = {**{f'flap{i}': lambda i=i: flap(i + 3) for i in range(3)}, **{f'temple{i}': lambda i=i: temple(i) for i in range(5)}, **{f'wardrum{i}': lambda i=i: wardrum(i + 1) for i in range(2)}, **{f'shells{i}': lambda i=i: shells(i + 11) for i in range(2)}, 'ignite': ignite, 'douse': douse}
