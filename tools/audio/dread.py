"""The dread's own music and sounds (src/content/dread.js; tone: docs/lore/themes/cosmic-horror.md). Same clock and Sa as music.py, so
Music.js strings the clips together like any others, but no raga: diminished sevenths, minor with a major seventh, tones a hair apart.
Not tied to a beat. under: the ground; chord: a choir that isn't quite one; twang: strings let go; sour: the game's tunes gone wrong."""
import numpy as np
from synth import *
import music
from music import FULL, N, S16

DUR = FULL / SR
SOUR = [0, 2, 3, 6, 11]                                    # the raga with its third and fifth lowered: the same tunes spell a diminished chord
DIM, MINMAJ, DIM2, CLUSTER = [0, 3, 6, 9], [0, 3, 7, 11], [-1, 2, 5, 8], [0, 1, 6, 11]
CHORDS = {'chord1': (DIM, MINMAJ), 'chord2': (MINMAJ, DIM2), 'chord3': (CLUSTER, DIM), 'chord4': (DIM2, CLUSTER)}
SOURS = {'sour1': ('A', 'e'), 'sour2': ('e', 'f'), 'sour3': ('g', 'B')}


def seedof(name): return sum(map(ord, name)) * 13
def sour(k): return SOUR[k % 5] + 12 * (k // 5)
def seam(x):
    """Endless sounds: in over the last clip's tail, out over the next one's head."""
    x = stereo(x).copy(); t = len(x) - N; r = np.sin(np.linspace(0, np.pi / 2, t))[:, None]
    x[:t] *= r; x[-t:] *= r[::-1]
    return x


def choir(f, dur, seed, formants=((560, 110, 1), (1020, 130, .55), (2450, 220, .2)), glide=0.0, rise=1.7, fall=2.0):
    """Voices with nobody in them: harmonics through a mouth that slowly changes shape."""
    n = int(dur * SR); t = np.arange(n) / SR; p = sweep(f * drift(n, seed, 11, 1.3) * 2 ** (glide * (t / dur) ** 2 / 12)); x = np.zeros(n)
    r = rng(seed + 1); lean = 1 + .16 * np.sin(2 * np.pi * t / dur * r.uniform(.6, 1.6) + r.uniform(0, 6))
    for k in range(1, int(min(48, 4200 / f)) + 1):
        a = sum(g * np.exp(-((k * f - c * lean) / (w * 1.6)) ** 2) for c, w, g in formants) + .05 / k
        x += a * np.sin(k * p + r.uniform(0, 6.28))
    x = x / (np.abs(x).max() + 1e-9) + .035 * air(n, seed + 2, 900, 5200)
    return x * np.clip(t / rise, 0, 1) ** 1.6 * np.clip((dur - t) / fall, 0, 1) ** 1.3


def twang(f, dur, fall, seed, buzz=1.5):
    """A slack string: plucked hard, buzzing, its pitch giving way by `fall` semitones."""
    t = T(dur); r = rng(seed); fr = f * 2 ** ((1.1 * np.exp(-t / .035) - fall * (t / dur) ** 1.6 + .12 * np.sin(2 * np.pi * 5.1 * t) * np.clip(t - .3, 0, 1)) / 12); p = sweep(fr); x = 0
    centre = 4 + 20 * np.exp(-t * 1.5)
    for k in range(1, int(min(30, 8000 / f)) + 1):
        g = np.exp(-t * 1.5 * (.7 + .05 * k)) * (1 + buzz * 3.5 * np.exp(-((k - centre) / 2.4) ** 2))
        x = x + abs(np.sin(np.pi * k * .11)) / k ** .8 * g * np.sin(k * p * (1 + .0005 * k * k) + r.uniform(0, 6.28))
    return fade(attack(x * .5, 1), 120)


def under(name):
    s = seedof(name); n = FULL; t = np.arange(n) / SR; x = np.zeros((n, 2))
    for i, (semi, g) in enumerate([(-24, 1), (-23.86, .8), (-18, .5), (-18.13, .4)] + ([(-15, .3)] if name == 'under1' else [(-11, .22), (-10.9, .2)])):
        f = note(semi); v = sum(np.sin(k * sweep(f * drift(n, s + i, 6, .5)) + i) / k ** 1.25 for k in range(1, 9))       # pairs a few cents apart: slow beating
        x += stereo(v * g * (1 + .35 * np.sin(2 * np.pi * t * (.07 + .023 * i) + i)), (-1) ** i * .6)
    # a tone that falls for ever: octaves gliding down one octave per clip, fading in at the top and out at the bottom
    P = N / SR
    for k in range(7):
        o = k - (t / P) % 1; f = 55 * 2 ** o; a = np.exp(-((o - 3.1) / 1.25) ** 2); x += stereo(a * np.sin(2 * np.pi * np.cumsum(f) / SR + k), .3 * (-1) ** k) * .55
    throb = np.sin(2 * np.pi * 41 * t) * np.exp(-((t * .62) % 1) * 5) * 1.3                                                # felt more than heard
    return seam(x * .3 + stereo(throb) * .6)


def chord(name):
    s = seedof(name); half = N / SR / 2; P = []
    for h, notes in enumerate(CHORDS[name]):
        for i, semi in enumerate(notes):
            for q in (0, 1):                                 # each voice has a double that drifts off it
                P.append((h * half + .25 * i, (.8, .7, .75, .5)[i], choir(note(semi - 12 - (12 if i == 0 else 0)) * 2 ** ((-1) ** q * (7 + 4 * i) / 1200), half + 1.6, s + 31 * i + 7 * q + 101 * h, glide=(-.5 if i % 2 else .3) * q), (-1) ** (i + q) * (.25 + .2 * i)))
    return mix(*P, dur=DUR)


def twangs(name):
    s = seedof(name); r = rng(s); P = []; at = r.uniform(.4, 1.6); pool = [-24, -21, -18, -15, -12, -11, -9, -6, -3, 0, 1]
    while at < N / SR - .8:
        semi = pool[r.integers(0, len(pool))]; d = r.uniform(2.2, 3.8); g = r.uniform(.55, 1); pan = r.uniform(-.8, .8); v = twang(note(semi), d, r.choice([.4, 1, 1, 3, 6]), int(s + at * 100))
        P.append((at, g, v, pan))
        if r.random() < .45: P.append((at + r.uniform(.07, .16), g * .7, twang(note(semi + r.choice([1, 6, 11])), d, r.choice([1, 2]), int(s + at * 100) + 1), -pan))     # answered, wrongly
        for e in (1, 2, 3): P.append((at + e * .41, g * .34 ** e * 1.4, v, pan * (-1) ** e))                                       # echoes crossing over
        at += r.uniform(1.5, 3.4)
    return mix(*P, dur=DUR)


def sours(name):
    """A tune of the game at half speed, every note breathed in backwards before it rings."""
    s = seedof(name); P = []
    for h, m in enumerate(SOURS[name]):
        for a, k, _ in music.M[m]:
            if a % 4 and m in 'AB': continue
            at = (h * 64 + a * 2) * S16; f = note(sour(k)) * 2 ** (rng(s + a).normal(0, 14) / 1200); b = bell(f, 2.6, .5, 1.5)
            rev = b[::-1][-int(.9 * SR):]
            if at > .9: P.append((at - .9, .55, rev, .5 * (-1) ** (a // 4)))
            P.append((at, .8, b, .5 * (-1) ** (a // 4 + 1)))
    return mix(*P, dur=DUR)


PARTS = {**{k: (under, (-22, .12)) for k in ('under1', 'under2')}, **{k: (chord, (-23.5, .5)) for k in CHORDS}, **{k: (twangs, (-21.5, .45)) for k in ('twang1', 'twang2', 'twang3')},
         **{k: (sours, (-26, .55)) for k in SOURS}}


def vision(k):
    """Something tells you everything at once: breath drawn in, a blow without a drum, too many voices, too many legs. The picture opens 0.35 s in."""
    r = rng(900 + k); hit = .38; P = []; D = 3.4
    for i, semi in enumerate([[0, 1, 6, 11, 15], [-1, 3, 6, 9, 14], [0, 3, 6, 13, 18]][k]):
        v = choir(note(semi - 12), D - .3, 700 + 17 * i + k, rise=.4, fall=1.6, glide=[-2, 1, -1, 2, -3][i]); t = np.arange(len(v)) / SR
        rate = r.uniform(9, 16); syl = .3 + .7 * np.interp(t * rate, np.arange(80), r.uniform(0, 1, 80) ** 1.5)             # talking, far too fast
        P.append((0, .5, v * syl, (-1) ** i * .8))
    b = bell(note(-24 + k), 1.4, 1.2, 2)[::-1][-int(hit * SR):]; P.append((0, 1.1, b))
    P.append((hit, 1.6, thump(38, 3.2, 1.3, 2.6))); P.append((hit, .7, twang(note(-24), 2.6, 5, 40 + k)))
    at = hit
    while at < D - .7:                                        # legs
        for j in range(r.integers(3, 9)): P.append((at + j * r.uniform(.012, .022), r.uniform(.12, .4), click(int(at * 999) + j, 2.2, 2200, 9500), r.uniform(-1, 1)))
        at += r.uniform(.12, .4)
    return finish(room(mix(*P, dur=D), .3, 1.6), peak=.8, drive=1.2)


EFFECTS = {f'vision{k}': (lambda k=k: vision(k)) for k in range(3)}
