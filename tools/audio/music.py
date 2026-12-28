"""The score. Clips are all 8 bars (132 bpm) plus a tail that rings into the next one; src/audio/Music.js strings them together,
so any clip of one part must work over any clip of another: one raga (Hamsadhwani), one tala (Adi), bass on Sa / Pa.
A motif is 2 bars of 32 steps: (step, raga degree, slide-in in semitones); degree 5 = Sa. A clip is four motifs ('.' rests)."""
import numpy as np
from synth import *

BPM, BARS, TAIL = 132, 8, 2.2
S16 = 60 / BPM / 4
N = int(round(BARS * 16 * S16 * SR)); FULL = N + int(TAIL * SR)
M = {
    'A': [(0, 5, 0), (3, 6, 0), (6, 7, -2), (10, 6, 0), (12, 5, 2), (16, 4, -1), (19, 5, 0), (22, 3, 2), (26, 4, 0), (28, 5, -3)],          # the tune
    'a': [(0, 5, 0), (3, 6, 0), (6, 7, -2), (10, 6, 0), (12, 5, 2), (16, 6, -1), (19, 7, 0), (22, 8, -3), (28, 7, 0)],                       # ...left open, high
    'B': [(0, 8, -1), (3, 7, 0), (6, 6, 0), (8, 7, -2), (12, 6, 0), (14, 5, 0), (16, 6, -2), (20, 5, 0), (22, 4, 0), (24, 3, 2), (28, 5, -3)],   # falls
    'C': [(0, 3, 0), (2, 4, 0), (4, 5, 0), (8, 5, 0), (10, 6, 0), (12, 7, -2), (16, 8, -3), (22, 7, 0), (24, 6, 0), (28, 7, -2)],             # climbs
    'D': [(0, 7, -2), (4, 7, 0), (6, 8, 0), (8, 7, 0), (10, 6, 0), (12, 5, 0), (16, 6, -2), (20, 6, 0), (22, 7, 0), (24, 6, 0), (26, 5, 0), (28, 4, 0), (30, 5, 0)],
    'F': [(0, 5, 0), (1, 6, 0), (2, 7, 0), (4, 5, 0), (5, 6, 0), (6, 7, 0), (8, 8, -1), (12, 7, 0), (14, 6, 0), (16, 5, 0), (17, 6, 0), (18, 7, 0), (20, 6, 0), (21, 5, 0), (22, 4, 0), (24, 5, -1)],   # quick
    'R': [(0, 5, 0), (2, 6, 0), (3, 5, 0), (4, 7, -2), (8, 7, 0), (10, 6, 0), (11, 5, 0), (12, 6, 0), (16, 4, 0), (18, 5, 0), (19, 6, 0), (20, 5, 0), (24, 3, 0), (25, 4, 0), (26, 5, 0), (28, 5, 0)],   # the pipe's riff
    'e': [(0, 5, -3), (8, 4, 0), (12, 3, 1), (22, 4, 0), (24, 5, -1)],                                                                      # calm ones
    'f': [(0, 3, 0), (6, 4, 0), (8, 5, -1), (18, 7, -2), (26, 6, 0)],
    'g': [(0, 8, -2), (10, 7, 0), (14, 6, 0), (18, 5, 0), (26, 3, 1)],
    'h': [(0, 6, -2), (4, 7, 0), (12, 6, 0), (16, 5, 2), (24, 4, 0), (28, 5, 0)],
    'i': [(4, 10, 0), (6, 9, 0), (8, 8, 0), (14, 7, 0), (16, 8, 0), (22, 6, 0)],
}
TUNES = {     # clip: (instrument, octave, motifs)
    'veena1': ('veena', -12, 'AABA'), 'veena2': ('veena', -12, 'CAaB'), 'veena3': ('veena', -12, 'DADB'), 'veena4': ('veena', -12, 'F.FA'),
    'calm1': ('soft', -12, 'e.f.'), 'calm2': ('soft', -12, '.g.e'), 'calm3': ('soft', -12, 'h..f'), 'calm4': ('soft', -12, 'eh..'),
    'flute1': ('flute', 0, 'f.h.'), 'flute2': ('flute', 0, '.eg.'), 'flute3': ('flute', 0, 'g..e'), 'flute4': ('flute', 0, 'AB..'),
    'bowls1': ('bowl', 0, 'i.e.'), 'bowls2': ('bowl', 0, '.i.i'), 'bowls3': ('bowl', 0, 'F..i'),
    'pipe1': ('pipe', -12, 'R.RA'), 'pipe2': ('pipe', -12, 'AABA'), 'pipe3': ('pipe', -12, 'C.DB'), 'pipe4': ('pipe', -12, '..Fa'), 'pipe5': ('pipe', -12, 'RCRB'),
}
# The later islands: the same motifs (degrees) in another raga, so the tunes are known and yet not the same. All keep Sa and Pa, so the drone, drums and
# bass of the first island fit under them (not drone2 or low2: those have its major Ni and Ga). Clip name: <clip>_<island>.
RAGAS = {'second': [0, 3, 5, 7, 10], 'third': [0, 2, 3, 7, 9], 'king': [0, 1, 3, 7, 8]}          # Suddha Dhanyasi: earthy; Sivaranjani: grief; Bhupalam: dread before dawn
FORMS = {
    'second': {'veena1': ('veena', -12, 'DADB'), 'veena2': ('veena', -12, 'RCRa'), 'calm1': ('soft', -12, 'h.e.'), 'flute1': ('flute', 0, 'A.h.'), 'flute4': ('flute', 0, '.CB.'), 'bowls1': ('bowl', 0, 'F.i.'), 'pipe1': ('pipe', -12, 'RCRB'), 'pipe3': ('pipe', -12, 'DADB')},
    'third': {'veena1': ('veena', -12, 'e.gB'), 'veena2': ('veena', -12, 'AhBe'), 'calm1': ('soft', -12, 'e.f.'), 'flute1': ('flute', 0, 'g.e.'), 'flute4': ('flute', 0, 'f..h'), 'bowls1': ('bowl', 0, 'i..i'), 'pipe1': ('pipe', -12, 'AaAB'), 'pipe3': ('pipe', -12, 'C.gB')},
    'king': {'veena1': ('veena', -24, 'A.AB'), 'veena2': ('veena', -12, 'CaCB'), 'calm1': ('soft', -24, 'e..e'), 'flute1': ('flute', -12, 'e.f.'), 'flute4': ('flute', 0, 'A..B'), 'bowls1': ('bowl', -12, '.i..'), 'pipe1': ('pipe', -12, 'RRCB'), 'pipe3': ('pipe', -12, 'CDCB')},
}
TUNES.update({f'{k}_{isle}': v for isle, F in FORMS.items() for k, v in F.items()})
RAGA_OF = lambda name: RAGAS.get(name.partition('_')[2])
def above(s): return next(x for x in range(s + 1, s + 13) if (x % 12) in SCALE) - s                  # semitones up to the next note of the raga
HAND = {      # mridangam, a bar per string
    'hand1': ['o.t.n.tko.tkn.t.', 'o.tkn.t.g.tnn.tk'], 'hand2': ['o..tn.t.g..tn.tk', 'o.t.nnt.o.tkntkn'], 'hand3': ['g.n.t.n.o.tkn.n.', 'o.tktkn.g.n.tktk'],
    'hand4': ['o.......n.......', 'g.....t.n...t...'],
}
KUTHU = {     # parai: the "dan-da-na-ka" street beat and its relatives
    'kuthu1': ['D.xxD.xxD.D.Dxxx', 'D.xxD.xxDdD.D.xx'], 'kuthu2': ['D.xdD.xxdDxxD.xd', 'D.xxDdxxD.DxD.D.'], 'kuthu3': ['DxxDxxDxD.xxD.xx', 'DxxDxxDxDdDxD.xx'],
    'kuthu4': ['D.....x.D...x...', 'D.....x.D.xxD.xx'],                                                                                 # a breath: half time
}
BASS = {'low1': ([0, 0, -5, 0], (0, 7, 10)), 'low2': ([0, 4, -5, -5], (0, 6, 10, 14)), 'low3': ([0, 0, 0, -5], (0, 3, 6, 12)), 'low4': ([0, 0, -5, -5], (0,))}
BIT = {'n': 'n', 't': 't'}


class Clip:
    def __init__(self, seed): self.x = np.zeros((FULL, 2)); self.r = rng(seed); self.seed = seed; self.i = 0
    def put(self, at16, v, g=1.0, pan=0.0, loose=1.0):
        """Humans: a few ms off, never the same strength twice, leaning into the first beat."""
        self.i += 1; at = at16 * S16 + np.clip(self.r.normal(0, .0055), -.012, .012) * loose + (.004 if at16 % 4 == 2 else 0)
        g *= self.r.uniform(.84, 1.08) * (1.06 if at16 % 16 == 0 else 1)
        i = max(0, int(at * SR)); v = stereo(v, pan)[:max(0, FULL - i)]; self.x[i:i + len(v)] += g * v
    def s(self): return self.seed * 1000 + self.i


def tune(name):
    ins, octave, form = TUNES[name]; c = Clip(sum(map(ord, name)) * 3 + len(name)); line = []
    for m, ch in enumerate(form):
        if ch == '.': continue
        mot = M[ch]; up = 12 if ins in ('veena', 'pipe') and m == 2 and form[0] == form[2] and ch not in 'F' else 0          # the third time round, higher
        for (a, k, b), nxt in zip(mot, mot[1:] + [(32 if m == 3 or form[(m + 1) % 4] == '.' else 32, 0, 0)]):
            d = nxt[0] - a; s = step(k) + octave + up; at = m * 32 + a
            if ins in ('veena', 'soft'):
                c.put(at, veena(note(s), min(3.2, d * S16 + 1.1), 0 if ins == 'veena' else .75, b, seed=c.s()), .9, -.12)
                if d >= 6 and c.r.random() < .5: c.put(at + d - 2, veena(note(step(k - 1) + octave + up), .5, .6, 0, seed=c.s()), .38, -.05)     # a passing touch
                if a in (0, 16): c.put(at, veena(note(-24 if c.r.random() < .7 else -17), 2.4, .6, 0, seed=c.s()), .32, .2)                        # thumb on the side strings
            elif ins == 'bowl': c.put(at, bowl(note(s), c.s()), .8, .45 * (-1) ** c.i)
            else: line.append((max(0, at * S16 + c.r.normal(0, .006)), d * S16 * (.97 if d > 2 else .9), s))
    if ins == 'flute':
        # ornaments: a quick upper note before some long ones
        out = []
        for a, d, s in line:
            if d > .55 and c.r.random() < .6: out += [(a, .07, s + (above(s) if RAGA_OF(name) else 2 if s % 12 in (0, 2) else 3)), (a + .07, d - .07, s)]
            else: out.append((a, d, s))
        c.x += stereo(flute(out, FULL / SR, c.seed), .22)
    if ins == 'pipe':        # two players, the second a little behind and to the side
        for q, (off, g, pan) in enumerate([(0, 1, -.1), (.014, .5, .5)]): c.x += stereo(pipe([(a + off, d, s) for a, d, s in line], FULL / SR, c.seed + q), pan) * g
    return c.x


def drums(name):
    c = Clip(sum(map(ord, name)) * 5)
    if name in HAND:
        for bar in range(BARS):
            pat = HAND[name][bar % 2]
            for i, k in enumerate(pat):
                if k == '.' or (bar == 7 and i >= 14 and name != 'hand4'): continue
                if k in 'tk' and i % 4 and c.r.random() < .12: continue                                       # now and then a stroke is left out
                c.put(bar * 16 + i, hand(k, c.s()), (.85 if k in 'og' else .6) * (1 if i % 4 == 0 else .78), .25 if k in 'ntk' else -.05)
        if name != 'hand4':
            for i, k in enumerate('n.tko.' * 3):
                if k != '.' and 110 + i < 128: c.put(110 + i, hand(k, c.s()), .8, .15)
        if name in ('hand2', 'hand3'):
            for bar in range(BARS):
                for i, k in enumerate('B..c..cB..c.cc.c' if bar % 2 else 'B..c..c...c.B.c.'):
                    if k != '.': c.put(bar * 16 + i, ghatam(k, c.s()), .42, -.4)
        return c.x
    for bar in range(BARS):
        pat = KUTHU[name][bar % 2]
        if bar == 3 and name != 'kuthu4': pat = pat[:12] + 'DxDd'
        if bar == 7: pat = {'kuthu1': 'D.xxD.xxDdDdDdDd', 'kuthu2': 'D.dD.dD.dDdDDDDD', 'kuthu3': 'DxxDxxDxxDxxDDDD', 'kuthu4': 'D...d.d.dddddDDD'}[name]
        for i, k in enumerate(pat):
            if k == '.': continue
            g = (.95 if i % 4 == 0 else .74) if k != 'x' else .5
            c.put(bar * 16 + i, frame(k, c.s()), g, -.35 if k == 'x' else .05)
            if k == 'D' and i % 8 == 0: c.put(bar * 16 + i + .12, frame('d', c.s()), .6, .5)                    # the second drummer, late
        for a in ((8,) if name == 'kuthu4' else (4, 12)): c.put(bar * 16 + a, claps(c.s()), .75, -.1)
        for a in range(0, 16, 4 if name in ('kuthu1', 'kuthu4') else 2): c.put(bar * 16 + a, talam(c.s(), 9 if a % 8 else 5), .34 if a % 8 == 0 else .2, .4)
    return c.x


def bass(name):
    roots, hits = BASS[name]; c = Clip(sum(map(ord, name)) * 11)
    for bar in range(BARS):
        for q, a in enumerate(hits):
            gap = (hits[q + 1] if q + 1 < len(hits) else 16) - a
            c.put(bar * 16 + a, thavil(note(roots[bar % 4] - 36 + (12 if q and q == len(hits) - 1 and bar % 4 == 3 else 0)), min(.95, gap * S16 * 1.15 + .05), c.s()), .85 if a else 1, 0, .5)
    return c.x


def drone(name):
    c = Clip(17 if name == 'drone1' else 29); order = [-5, 0, 0, -12] if name == 'drone1' else [-1, 0, 0, -12]              # Pa, or Ni for colour
    for bar in range(BARS):
        for j, sem in enumerate(order): c.put(bar * 16 + j * 4 + c.r.uniform(-.25, .25), tanpura(note(sem - 12), 3.8, c.s()), .5 * c.r.uniform(.8, 1.1), [-.5, .4, -.3, .1][j], 2)
    return c.x


def pulse(name):
    c = Clip(7)
    for bar in range(BARS):
        for a, g in ((0, 1), (3, .55)): c.put(bar * 16 + a, hand('o', c.s(), .5), g)
        for a in (6, 14): c.put(bar * 16 + a, ghungroo(c.s(), .35, 14, .07), .3, .4)
    return c.x


def fill(name):
    """One bar that brings the drums in (ends on the next downbeat)."""
    c = Clip(23)
    for i, k in enumerate('d...d.d.ddddDDDD'): 
        if k != '.': c.put(i, frame(k, c.s()), .25 + .05 * i, .4 * (-1) ** i)
    c.put(16, talam(4, 3), .8, .2); c.put(16, thavil(note(-36), .9, 3), .9)
    return c.x[:int((16 * S16 + 1.6) * SR)]


PARTS = {**{k: (tune, {'veena': (-20.5, .24), 'soft': (-22.5, .34), 'flute': (-24, .42), 'bowl': (-26, .4), 'pipe': (-21.5, .3)}[v[0]]) for k, v in TUNES.items()},
         **{k: (drums, (-22.5, .2)) for k in HAND}, **{k: (drums, (-18.5, .24)) for k in KUTHU}, **{k: (bass, (-19.5, .04)) for k in BASS},
         'drone1': (drone, (-27.5, .35)), 'drone2': (drone, (-27.5, .35)), 'pulse1': (pulse, (-24, .15)), 'fill': (fill, (-20, .24))}


def render(name, parts=None):
    f, (db, wet) = (parts or PARTS)[name]; home = SCALE[:]
    try: SCALE[:] = RAGA_OF(name) or home; dry = f(name)
    finally: SCALE[:] = home
    x = hall(dry, wet, 2.2 if parts else 1.7 if name[:4] in ('flut', 'calm', 'bowl') else 1.1)
    act = np.sqrt(np.convolve((x ** 2).sum(1), np.ones(4410) / 4410, 'same')[::441]); loud = act[act > act.max() * .12]                 # level while it plays, rests aside
    x = tape(x * 10 ** (db / 20) / (np.sqrt((loud ** 2).mean() / 2) + 1e-9), 1.1)
    x += rng(len(name)).normal(size=x.shape) * 10 ** (-72 / 20)
    x[-int(.25 * SR):] *= np.linspace(1, 0, int(.25 * SR))[:, None]
    return x
