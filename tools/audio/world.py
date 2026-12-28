"""Sounds of the world (npm run audio -- world loops): footsteps per ground, blows and breaking per material, jungle calls -> fx/;
ambience beds -> loops/. Several takes of each, so nothing repeats exactly. Which is used where: src/content/audio.js."""
import numpy as np
from synth import *

LOOP, EDGE = 16.0, .5                       # a bed is periodic over LOOP s; the file carries EDGE s more on both sides (mp3 smears its ends)
env = lambda t, d, a=.002: np.clip(t / a, 0, 1) * np.exp(-t * d)
hit = lambda dur, seed, lo, hi, d, a=.0008: air(int(dur * SR), seed, lo, hi, .3) * env(T(dur), d, a)
def modes(M, dur, r, spread=.03):
    t = T(dur); return sum(a * r.uniform(.7, 1.25) * np.sin(2 * np.pi * f * r.uniform(1 - spread, 1 + spread) * t + r.uniform(0, 6.28)) * np.exp(-t * d * r.uniform(.85, 1.2)) for f, a, d in M)
def grains(dur, seed, n, lo, hi, when, size=(.002, .008)):
    """A crunch: many tiny clicks. when(u in 0..1) -> second."""
    r = rng(seed); x = np.zeros(int(dur * SR))
    for i in range(n):
        d = r.uniform(*size); m = int(d * 5 * SR); a = int(np.clip(when(r.random()), 0, dur - .001) * SR); c = np.exp(r.uniform(np.log(lo), np.log(hi)))
        g = (np.sin(2 * np.pi * c * np.arange(m) / SR + r.uniform(0, 6)) + .6 * r.normal(size=m)) * np.exp(-np.arange(m) / SR / d) * r.uniform(.15, 1) ** 2
        g = g[:len(x) - a]; x[a:a + len(g)] += g
    return x / (np.abs(x).max() + 1e-9)

# --- footsteps: heel, then the ball of a bare foot rolling on
def step_on(ground, seed):
    r = rng(seed * 13 + sum(map(ord, ground))); D = .32; t = T(D); roll = r.uniform(.055, .085); s = seed * 97 + len(ground)
    heel = np.sin(sweep(r.uniform(78, 96) * (1 + .5 * np.exp(-t * 50)))) * env(t, 38, .003); two = lambda x: x + np.pad(x, (int(roll * SR), 0))[:len(x)] * r.uniform(.4, .65)
    if ground == 'dirt': return .8 * two(heel) + .35 * two(hit(D, s, 180, 1500, 55)) + .12 * grains(D, s, 26, 900, 4200, lambda u: .01 + .12 * u)
    if ground == 'grass': return .6 * two(heel) + .30 * hit(D, s, 1100, 5200, 20, .018) + .22 * hit(D, s + 1, 300, 1500, 32, .008) + .10 * grains(D, s, 24, 1500, 5000, lambda u: .02 + .16 * u)
    if ground == 'leaves': return .5 * two(heel) + .50 * grains(D, s, 80, 1100, 6500, lambda u: .005 + .20 * u ** 1.4) + .16 * hit(D, s, 1500, 6000, 17, .012)
    if ground == 'sand': return .55 * two(heel) + .42 * hit(D, s, 500, 3400, 19, .022) + .18 * hit(D, s + 1, 250, 900, 22, .03)
    if ground == 'stone': return .45 * two(heel) + .55 * two(hit(D, s, 500, 3200, 110)) + .22 * two(modes([(620, 1, 70), (1180, .6, 90), (2050, .3, 120)], D, r, .06)) + .06 * grains(D, s, 14, 2500, 6500, lambda u: .02 + .1 * u)
    if ground == 'wood': return .6 * two(heel) + .60 * two(modes([(138, 1, 24), (262, .8, 32), (455, .45, 45), (790, .2, 70)], D, r, .06)) + .22 * two(hit(D, s, 500, 2600, 95))
    x = .45 * two(heel) + .5 * hit(D, s, 350, 3800, 13, .012)                                                                      # water
    for _ in range(9): x += .22 * r.uniform(.3, 1) * np.pad(drip(r.uniform(500, 1500), r), (int(r.uniform(.02, .2) * SR), 0))[:len(x)]
    return x
def drip(f, r):
    t = T(.32); return np.sin(sweep(f * (1 + r.uniform(2, 6) * t))) * env(t, r.uniform(45, 80), .003)

# --- materials: (ring modes, ring length, attack noise, crumbs)
MAT = {
    'stone': ([(310, .8, 34), (540, 1, 42), (985, .7, 55), (1720, .4, 75), (2900, .2, 100)], (700, 6500, 90), (26, 900, 5000)),
    'wood': ([(165, 1, 19), (298, .9, 26), (510, .6, 38), (870, .35, 55), (1430, .15, 80)], (500, 4200, 100), (16, 500, 3000)),
    'bamboo': ([(415, 1, 20), (842, .7, 27), (1290, .45, 36), (2240, .2, 60)], (900, 5500, 130), (18, 900, 5000)),
    'clay': ([(690, .9, 22), (1130, 1, 26), (1890, .7, 33), (3050, .5, 44), (4700, .25, 60)], (1500, 8000, 160), (30, 1800, 7000)),
    'bone': ([(880, 1, 40), (1460, .8, 48), (2380, .5, 62), (3700, .2, 85)], (1200, 6000, 150), (18, 1200, 5500)),
    'hide': ([(92, 1, 20), (151, .7, 26), (236, .4, 36)], (250, 2200, 42), (6, 400, 1800)),
    'wicker': ([(240, .4, 55), (460, .3, 70)], (900, 5500, 48), (46, 800, 4500)),
    'plant': ([(120, .12, 60)], (1300, 6500, 26), (50, 1200, 6500)),
    'fungus': ([(105, 1, 28), (190, .5, 40)], (200, 1500, 45), (12, 300, 1600)),
}
def strike(mat, seed):
    M, (lo, hi, d), (n, a, b) = MAT[mat]; r = rng(seed * 31 + sum(map(ord, mat))); D = .5; s = seed * 53 + len(mat)
    return modes(M, D, r) * .55 + hit(D, s, lo, hi, d) * .4 + .7 * thump(r.uniform(68, 84), 2.2, D, 26)[:int(D * SR)] * (.35 if mat in ('plant', 'wicker', 'clay') else 1) + .14 * grains(D, s, n, a, b, lambda u: .015 + .2 * u ** 1.5)
def smash(mat, seed):
    """It gives: a crack, then its pieces come down."""
    M, (lo, hi, d), (n, a, b) = MAT[mat]; r = rng(seed * 37 + sum(map(ord, mat))); D = 1.25; s = seed * 59 + len(mat); L = int(D * SR); x = np.zeros(L)
    soft = mat in ('plant', 'hide', 'fungus', 'wicker')
    x += np.pad(strike(mat, seed + 20), (0, L - int(.5 * SR))) * 1.1 + .7 * hit(D, s, lo * .6, hi, d * .22) + (0 if soft else .8) * thump(52, 3, D, 11)[:L]
    x += (.5 if not soft else .75) * grains(D, s, n * 5, a, b, lambda u: .02 + (.5 if soft else .85) * u ** 1.8, (.002, .012))
    if not soft:
        for i in range(9):                                            # pieces landing, smaller and later
            at = .10 + .85 * r.random() ** 1.3; q = r.uniform(1.15, 2.1); g = r.uniform(.12, .4) * (1.1 - at * .7)
            p = modes([(f * q, m, k * 1.4) for f, m, k in M], .2, r, .08) * np.exp(-T(.2) * 8); i0 = int(at * SR); p = p[:L - i0]; x[i0:i0 + len(p)] += g * p
    return fade(x, 80)

# --- calls. Their whistles sit on the music's raga, so they never sour it
def whistle(notes, dur, seed, breath=.03):
    """[(at, dur, from Hz, to Hz, level)]"""
    x = np.zeros(int(dur * SR)); r = rng(seed)
    for a, d, f0, f1, g in notes:
        t = T(d); u = t / d; f = f0 * (f1 / f0) ** (u ** .8) * drift(len(t), int(r.integers(1e6)), 9, 20); p = sweep(f); e = np.sin(np.pi * np.clip(u, 0, 1) ** .7) ** .8
        y = g * e * (np.sin(p) + .16 * np.sin(2 * p) + .05 * np.sin(3 * p)); i = int(a * SR); x[i:i + len(y)] += y[:len(x) - i]
    return x + breath * air(len(x), seed + 1, 1500, 6000) * np.minimum(1, np.abs(x))
def koel(s):
    r = rng(s); P, at = [], 0
    for i in range(5 + s): f = note(step(9)) * 1.045 ** i; P += [(at, .16, f * .8, f * .84, .35 + .1 * i), (at + .17, .36, f * .92, f * 1.32, .5 + .1 * i)]; at += .78 - .03 * i + r.uniform(0, .05)
    return whistle(P, at + .3, s)
def bulbul(s):
    r = rng(s + 40); P, at = [], 0
    for k in [(10, 12, 11, 13), (13, 11, 12, 10, 11), (11, 13, 14, 12)][s % 3]: d = r.uniform(.07, .15); f = note(step(k)); P.append((at, d, f * r.uniform(.94, 1.07), f, r.uniform(.6, 1))); at += d + r.uniform(.015, .06)
    return whistle(P, at + .1, s)
def barbet(s): f = note(step(5) + (0 if s else 2)) * 1.5; return whistle([(i * (.36 - .06 * s), .10, f * 1.05, f, .8) for i in range(9 + 3 * s)], 3.9, s, .01)
def gecko(s):
    r = rng(s + 70); x = np.zeros(int(3.6 * SR))
    for i in range(4 + s):
        for at, f, d in ((0, 640, .10), (.20, 430, .19)):
            t = T(d); p = sweep(f * (1 + .15 * np.sin(np.pi * t / d))); y = np.tanh(1.8 * sum(np.sin(k * p) / k for k in (1, 2, 3, 5))) * np.sin(np.pi * t / d) ** .6 * (.75 + .25 * np.sin(2 * np.pi * 62 * t)); a = int((i * .66 + at) * SR); x[a:a + len(y)] += y[:len(x) - a] * (1 - .13 * i)
    return x
def frog(s):
    x = np.zeros(int(1.6 * SR)); r = rng(s + 90)
    for i in range(3 + s):
        t = T(.17); p = sweep(np.full(len(t), 205 + 45 * s)); y = (np.sin(3 * p) + .6 * np.sin(5 * p) + .4 * np.sin(p)) * (.5 + .5 * np.sign(np.sin(2 * np.pi * 48 * t))) * np.sin(np.pi * t / .17); a = int((i * .3 + r.uniform(0, .03)) * SR); x[a:a + len(y)] += y[:len(x) - a]
    return x
def hornbill(s):
    r = rng(s + 110); x = np.zeros(int(2.6 * SR))
    for i in range(3 + s):
        d = .26; t = T(d); u = t / d; p = sweep(330 * (1 + .28 * np.sin(np.pi * u)) * drift(len(t), s * 9 + i, 25, 30)); y = np.tanh(2 * sum(np.sin(k * p) * np.exp(-((k * 350 - 1150) / 800) ** 2) for k in range(1, 9))) * np.sin(np.pi * u) ** .5; a = int((i * .52 + r.uniform(0, .05)) * SR); x[a:a + len(y)] += y[:len(x) - a] * r.uniform(.7, 1)
    return x
def rustle(s): D = 1.3; t = T(D); return air(len(t), s + 130, 900, 5500, .95) * np.sin(np.pi * t / D) ** 2 * .3 + .35 * grains(D, s, 40, 1200, 5500, lambda u: .1 + 1.0 * u)
CALLS = {'koel': koel, 'bulbul': bulbul, 'barbet': barbet, 'gecko': gecko, 'frog': frog, 'hornbill': hornbill, 'rustle': rustle}
TAKES = {'koel': 2, 'bulbul': 3, 'barbet': 2, 'gecko': 2, 'frog': 2, 'hornbill': 2, 'rustle': 2}
GROUND, STEPS, HITS, BREAKS = ('dirt', 'grass', 'leaves', 'sand', 'stone', 'wood', 'water'), 5, 3, 2

def slide(seed=0): D = .8; t = T(D); return (air(len(t), 5, 350, 3600, .8) * .5 + air(len(t), 6, 120, 500) * .4) * np.clip(t / .03, 0, 1) * (1 - t / D) ** 1.3 + .18 * grains(D, 7, 60, 800, 4500, lambda u: .7 * u)
def dig(): return .8 * thump(80, 2, .4, 24)[:int(.4 * SR)] + .5 * hit(.4, 3, 250, 2400, 26, .003) + .35 * grains(.4, 4, 50, 500, 3500, lambda u: .02 + .3 * u)
def found(): return room(mix((0, .5, click(3)), (0, .9, bloop(note(step(5)))), (.075, .9, bloop(note(step(7)))), (.075, .4, bell(note(step(7)) * 2, .7, 1, 6)), (.085, .3, ghungroo(5, .3, 9, .06))), .12, .5)

def one_shots():
    """name -> (sound, peak level). Takes of a kind share a loudness, so none jumps out."""
    S = {}
    def group(name, n, f, rms, wet, dur):
        for i in range(n):
            x = hall(f(i), wet, dur, 5 + i); m = (x ** 2).sum(1); k = np.convolve(m, np.ones(1764) / 1764, 'same').max() / 2          # the loudest 40 ms
            S[f'{name}{i}'] = fade(np.tanh(x * 10 ** (rms / 20) / np.sqrt(k)), 25)
    for g in GROUND: group(f'step_{g}', STEPS, lambda i: step_on(g, i), -17, .05, .35)
    for m in MAT: group(f'hit_{m}', HITS, lambda i: strike(m, i), -12.5, .09, .6); group(f'break_{m}', BREAKS, lambda i: smash(m, i), -10.5, .13, .8)
    for c, f in CALLS.items(): group(c, TAKES[c], lambda i: np.pad(f(i), (0, int(1.2 * SR))), -17, .5, 1.8)                                # far off, among trees
    S['slide'] = fade(slide() * .35, 60); S['dig'] = fade(dig() * .45, 30); S['found'] = finish(found(), .7)
    return S

# --- beds: everything periodic over LOOP seconds
N = int(LOOP * SR)
def ring(seed, shape):
    """Endless noise with the spectrum shape(f)."""
    r = rng(seed); f = np.fft.rfftfreq(N, 1 / SR); a = shape(np.maximum(f, 1)); a[0] = 0; x = np.fft.irfft(a * np.exp(1j * r.uniform(0, 2 * np.pi, len(f))), N); return x / x.std()
hump = lambda c, w: lambda f: np.exp(-(np.log2(f / c) / w) ** 2) / np.sqrt(f)
def sway(seed, lo=.3, hi=1.0, top=5):
    """Slow periodic rise and fall."""
    r = rng(seed); t = np.arange(N) / N; y = sum(np.sin(2 * np.pi * (k * t + r.random())) / k ** .5 for k in range(1, top + 1)); y = (y - y.min()) / (y.max() - y.min()); return lo + (hi - lo) * y
def scatter(x, at, y): i = (int(at * SR) + np.arange(len(y))) % N; x[i] += y
def jungle():
    out = np.zeros((N, 2)); t = np.arange(N) / SR; r = rng(4)
    for side in (0, 1): out[:, side] += .55 * ring(10 + side, hump(650, 1.5)) * sway(20 + side, .25) + .16 * ring(12 + side, hump(3200, .8)) * sway(22 + side, .1)      # leaves in the wind
    for i, (f, g, pan) in enumerate([(4300, .10, .2), (4720, .08, .8), (5350, .06, .55)]):                                                      # cicadas: a rasp that swells and dies away
        rate = 46 + 9 * i; y = ring(30 + i, hump(f, .07)) * (.35 + .65 * np.clip(np.sin(2 * np.pi * rate * t), 0, 1)) * sway(40 + i, 0, 1, 3) ** 2.2 * g; out += y[:, None] * [1 - pan, pan]
    for c in range(3):                                                                                                                       # crickets: three chirpers, each at its own beat
        f, n, pan = [3520, 3940, 4400][c], [15, 11, 19][c], [.1, .9, .4][c]
        for k in range(n):
            if r.random() < .25: continue
            for p in range(3): u = T(.022); y = np.sin(2 * np.pi * f * u) * np.sin(np.pi * u / .022) ** 2 * .10; i = (int(((k + .1 * c) * LOOP / n + p * .034) * SR) + np.arange(len(u))) % N; out[i] += y[:, None] * [1 - pan, pan]
    return out
def waves():
    out = np.zeros((N, 2)); t = np.arange(N) / N
    for w, (at, g) in enumerate([(.12, 1), (.45, .7), (.78, .9)]):
        u = (t - at + .3) % 1; rise = np.exp(-((u - .3) / .075) ** 2); wash = np.where(u > .3, np.exp(-(u - .3) * 9), np.exp(-((u - .3) / .05) ** 2))        # it gathers, breaks and draws back
        for side in (0, 1): out[:, side] += g * (rise * ring(60 + w * 4 + side, hump(260, 1.2)) * .9 + wash * ring(61 + w * 4 + side * 2, hump(1500, 1.3)) * .55)
    return out + .15 * np.stack([ring(80, hump(300, 1.4)), ring(81, hump(300, 1.4))], 1)
def fire():
    x = .30 * ring(90, hump(170, .9)) * sway(91, .5, 1, 9) + .10 * ring(92, hump(900, 1.2)) * sway(93, .3, 1, 12); r = rng(94)
    for _ in range(150): d = r.uniform(.0008, .005); m = int(d * 6 * SR); scatter(x, r.uniform(0, LOOP), r.normal(size=m) * np.exp(-np.arange(m) / SR / d) * r.uniform(.15, 1) ** 3 * 3.0)
    return stereo(x)
def drips():
    """The drowned temple: still water lapping on stone, drops falling into it from all sides."""
    r = rng(120); out = np.stack([.30 * ring(121 + s, hump(420, .9)) * sway(123 + s, .15, 1, 7) + .05 * ring(125 + s, hump(1900, .8)) * sway(127 + s, .1, 1, 9) for s in (0, 1)], 1)
    for _ in range(46):
        f, g, pan = r.uniform(620, 1900), r.uniform(.15, 1) ** 2 * 2.2, r.uniform(.1, .9); u = T(.16); y = np.sin(2 * np.pi * np.cumsum(f * (1 + 1.4 * u / .16)) / SR) * np.exp(-u * 34) * np.clip(u / .002, 0, 1)
        at = r.uniform(0, LOOP)
        for k, e in ((0, 1), (.17, .35), (.36, .14)): i = (int((at + k) * SR) + np.arange(len(y))) % N; out[i] += y[:, None] * [1 - pan, pan] * g * e            # and its echo off the walls
    return out
def wind():
    """The king's island: hardly a leaf or an insect, a wind that finds the gaps between stones."""
    out = np.zeros((N, 2))
    for s in (0, 1): out[:, s] += .8 * ring(140 + s, hump(210, 1.1)) * sway(142 + s, .2, 1, 6) + sum(.20 * ring(144 + 3 * k + s, hump(f, .06)) * sway(150 + 3 * k + s, 0, 1, 5) ** 2.5 for k, f in enumerate((293.7, 440, 622)))
    return out
BEDS = {'drips': (drips, -28), 'wind': (wind, -27), 'jungle': (jungle, -27), 'waves': (waves, -25), 'fire': (fire, -25)}
def bed(name):
    f, db = BEDS[name]; x = f(); x = np.tanh(x * 10 ** (db / 20) / np.sqrt((x ** 2).mean())); e = int(EDGE * SR); return np.concatenate([x[-e:], x, x[:e]])
