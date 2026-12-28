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


def hall_rises(a, b):
    """The stone is seated and the world is drawn up: one blow far down, strings pulled taut until they whine, a tone that climbs for ever, then a
    space with no walls: low breath, voices from every side saying the same thing at different speeds."""
    P = [(a, 1.6, thump(36, 4, 2.4, 1.6)), (a, .8, bell(note(-29), 5, .8, .7)), (a + .1, .8, twang(note(-24), 4, -5, 71)), (a + .5, .5, twang(note(-18), 4, -7, 72), .6), (a + 1.1, .5, twang(note(-13), 3.6, -9, 73), -.6)]
    D = b - a; n = int(D * SR); t = np.arange(n) / SR; env = np.clip(t / 7, 0, 1) ** 1.3 * np.clip((D - t) / .5, 0, 1); x = np.zeros(n)
    for k in range(8):
        o = (k + t / 5) % 8; x += np.exp(-((o - 3.6) / 1.4) ** 2) * np.sin(2 * np.pi * np.cumsum(41 * 2 ** o) / SR + k)          # climbing, never arriving
    P.append((a, .30, x * env)); P.append((a, .5, np.sin(2 * np.pi * 36.7 * t) * env * (1 + .4 * np.sin(2 * np.pi * .7 * t))))
    r = rng(31)
    for i in range(9):
        d = r.uniform(3, 5); at = a + 4.5 + i * .95; v = choir(note([-12, -11, -6, -1, 0, 1, 6, 11, 13][i]), min(d, b - at), 500 + i, rise=.8, fall=1.0, glide=r.choice([-1, 1])); u = np.arange(len(v)) / SR
        P.append((at, .30, v * (.3 + .7 * np.interp(u * r.uniform(3, 15), np.arange(90), r.uniform(0, 1, 90) ** 1.5)), (-1) ** i * r.uniform(.3, 1)))
    P.append((b - 1.6, .5, bell(note(-12), 1.7, .8, 1.5)[::-1])); return P


def binding(last=False):
    """The stone goes in (content/binding.js, same times + LEAD): the diminished choir fights three blows, is dragged down into the stone, and the
    chord it never was opens out: Sa, Pa, Ga. One blow lands, and then nothing is played against the voice of the bell.
    last: on the king's island it is drawn up instead: the same voices climb out of the stone, thin out and are gone, and a bell is struck for each island."""
    H = 15; LEAD, B1, B2, B3, TURN, END = 1.75, 1.75 + H, 4.15 + H, 6.95 + H, 8.05 + H, (30 if last else 21.5) + H; P = hall_rises(1.75, 1.75 + H); r = rng(77)
    for i, semi in enumerate([-24, -21, -18, -15, -12, -6]):                                   # it comes, it strains upward, it is pulled down
        D = 8.35 + H; n = int(D * SR); t = np.arange(n) / SR; base = choir(note(semi), D, 800 + 9 * i, rise=1.4, fall=.35)
        bend = np.interp(t, [0, 1.75, 1.95, 10, B1, B1 + .3, B2 - .1, B2 + .3, B3 - .1, B3 + .15, TURN + .15], [0, 0, -3, 1.2 * i, 0, -1.6, .4, -2.4, 3 + .4 * i, 1, 9 if last else -26])
        pos = np.cumsum(2 ** (bend / 12)); loud = np.interp(t, [0, 1.75, 2.0, 10, B1, B1 + .25, B2 - .1, B2 + .25, B3 - .1, B3 + .3, TURN, D], [.2, .7, .3, 1.1, .8, .35, .8, .3, 1.15, .9, .7, 0])
        P.append((0, .55, np.interp(pos, np.arange(n), base, right=0) * loud, (-1) ** i * (.2 + .12 * i)))
    for at in np.arange(.4, TURN - .1, .23):                                                  # its legs
        for j in range(r.integers(3, 8)): P.append((at + j * .017, r.uniform(.08, .26), click(int(at * 999) + j, 2.2, 2200, 9500), r.uniform(-1, 1)))
    P.append((B1 - 1.3, .9, bell(note(-24), 1.6, 1.2, 2)[::-1][-int(1.3 * SR):]))
    for k, b in enumerate((B1, B2, B3)):                                                     # stone on stone, the big drum, the bell struck through
        P += [(b, 1.5 + .3 * k, thump(44 - 3 * k, 4, 1.2, 3.4)), (b, .9, click(300 + k, 12, 300, 5000)), (b, .8, body(click(310 + k, 30, 120, 2600), [(168, 9, 1), (301, 12, .6), (532, 16, .4)], .9)),
              (b, .7 + .15 * k, bell(note(-24), 3.4, .9, 1.2)), (b, .4 + .1 * k, bell(note(-12), 2.8, 1, 1.6)), (b + .02, .6, thavil(note(-36), 1.2, 60 + k))]
    for rep in range(3):                                                                     # the drums run up to the third: a phrase three times
        for j in range(5): P.append((B3 - 1.6 + rep * .5 + j * .085, .32 + .13 * rep, thavil(note([-24, -17, -24, -12, -24][j]), .3, 90 + rep * 5 + j), .35 * (-1) ** j))
    P.append((TURN - .95, .8, riser(note(-12), note(19), .95, 4)))
    # it is in the stone. Everything opens
    P += [(TURN, 1.7, thump(38, 3.5, 2.6, 1.8)), (TURN, 1.1, bell(note(-24), 8, .7, .55)), (TURN, .8, bell(note(-12), 7, .9, .7)), (TURN, .5, bell(note(-5), 6, 1, .8)), (TURN, .4, bell(note(4), 5, 1, 1))]
    OPEN = ((500, 120, 1), (850, 130, .7), (2600, 260, .25))
    for i, semi in enumerate([-24, -12, -5, 0, 4, 7]):
        P.append((TURN + .08 * i, (.62, .6, .55, .5, .42, .3)[i], choir(note(semi), END - TURN - .5, 900 + 11 * i, formants=OPEN, rise=1.0 + .2 * i, fall=5), (-1) ** i * (.15 + .1 * i)))
    for a, s in ((TURN, 0), (TURN + 2.6, 3), (TURN + 5.2, 7)): P.append((a, .5, tanpura(note(-24), 5, s), -.3)); P.append((a + .35, .4, tanpura(note(-17), 5, s + 1), .3))
    for i in range(70):                                                                      # the light runs out over the leaves: small bells, wider and fainter
        at = TURN + .15 + 5.5 * (i / 70) ** 1.25; P.append((at, .26 * (1 - i / 95), bell(note(step(int(6 + r.integers(0, 9)))), .8, 1, 6), np.clip((-1) ** i * (.2 + i / 60), -1, 1)))
    P += [(TURN + 5.6, .5, bell(note(-12), 5, .8, .8)), (TURN + 8.4, .4, bell(note(-5), 4, .8, 1))]
    P.append((TURN + 1.7, .34, flute([(0, 1.3, 7), (1.3, .5, 11), (1.8, 1.5, 12), (3.4, .45, 11), (3.85, .5, 7), (4.35, 2.6, 4)], 7.2, 5), .12))
    if last:
        for i, semi in enumerate([-12, -9, -6, -3, 0, 6]):                                   # up and out: the diminished chord rising an octave and a half, each voice letting go in turn
            D = 7.2 + .55 * i; n = int(D * SR); t = np.arange(n) / SR; up = np.cumsum(2 ** (np.interp(t, [0, D], [0, 19 + i]) / 12)); v = choir(note(semi), D * 2.6, 950 + 7 * i, rise=.5, fall=1.0)
            P.append((TURN + .3, .34, np.interp(up, np.arange(len(v)), v, right=0) * np.interp(t, [0, .8, D * .55, D], [0, 1, .7, 0]), (-1) ** i * (.3 + .1 * i)))
        G = TURN + 10.7                                                                      # gone (binding.js LAST.gone): nothing at all for a breath, then the four bells
        for i, semi in enumerate([-24, -17, -12, -8]): P += [(G + .5 + i * 1.15, .75, bell(note(semi), 6.5 - .6 * i, .7, .7), (-1) ** i * .25), (G + .5 + i * 1.15, .3, bell(note(semi + 12), 5, .9, 1), (-1) ** i * -.2)]
        for i, semi in enumerate([-24, -12, -5, 0, 4, 7, 12]): P.append((G + 4.6 + .1 * i, (.6, .6, .55, .5, .45, .35, .22)[i], choir(note(semi), END - G - 5.0, 980 + 11 * i, formants=OPEN, rise=1.6 + .2 * i, fall=3.5), (-1) ** i * (.15 + .1 * i)))
        P.append((G + 5.4, .36, flute([(0, 1.0, 7), (1.0, .45, 11), (1.45, 1.1, 12), (2.55, .45, 14), (3.0, 3.0, 16)], 6.6, 5), .1))
    x = room(mix(*P, dur=END), .26, 2.4); k = int(1.5 * SR); x = stereo(x)[:int(END * SR)].copy(); x[-k:] *= np.linspace(1, 0, k)[:, None] ** 1.5
    return finish(x, peak=.88, drive=1.3)


EFFECTS = {'binding': binding, 'binding_last': lambda: binding(True), **{f'vision{k}': (lambda k=k: vision(k)) for k in range(3)}}
