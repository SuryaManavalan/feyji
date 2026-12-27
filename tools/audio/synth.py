"""Instruments made from numpy: every game sound is rendered from code (no samples, nothing to license).
A voice returns a float array (n,) mono or (n, 2) stereo at SR. Pitches are semitones above Sa = D4 (NOTE).
Times in seconds. Random parts take a seed, so a rebuild gives the same files."""
import numpy as np

SR = 44100
SA = 293.66
SCALE = [0, 2, 4, 7, 11]                                  # Hamsadhwani: Sa Ri Ga Pa Ni


def note(semi): return SA * 2 ** (semi / 12)
def step(k): return SCALE[k % 5] + 12 * (k // 5)          # k-th step of the raga, in semitones
def T(dur): return np.arange(int(dur * SR)) / SR
def rng(seed): return np.random.default_rng(seed)
def sweep(freq): return 2 * np.pi * np.cumsum(freq) / SR  # phase of a changing frequency
def attack(x, ms=1.0):
    n = max(2, int(ms * SR / 1000)); x = x.copy()
    x[:n] = (x[:n].T * np.linspace(0, 1, n)).T
    return x
def fade(x, ms=8.0):
    n = min(len(x), int(ms * SR / 1000)); x = x.copy()
    x[-n:] = (x[-n:].T * np.linspace(1, 0, n) ** 2).T
    return x


def band(x, lo, hi, soft=0.25):
    """Zero-phase band pass by FFT, soft edges."""
    n = len(x); m = 1 << int(np.ceil(np.log2(n + 4096))); f = np.fft.rfftfreq(m, 1 / SR)
    lf = np.log2(np.maximum(f, 1)); w = np.clip((lf - np.log2(max(lo, 1))) / soft + 0.5, 0, 1) * np.clip((np.log2(hi) - lf) / soft + 0.5, 0, 1)
    return np.fft.irfft((np.fft.rfft(x, m, axis=0).T * w).T, m, axis=0)[:n]


def stereo(x, pan=0.0):
    if x.ndim == 2: return x
    a = (pan + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)], 1) * 1.2


def mix(*parts, dur=None):
    """parts: (at, gain, voice[, pan]); returns stereo."""
    P = [(int(p[0] * SR), p[1], stereo(p[2], p[3] if len(p) > 3 else 0.0)) for p in parts]
    n = int(dur * SR) if dur else max(a + len(v) for a, _, v in P)
    out = np.zeros((n, 2))
    for a, g, v in P:
        v = v[:max(0, n - a)]; out[a:a + len(v)] += g * v
    return out


def room(x, wet=0.2, dur=0.7, seed=5, lo=300, hi=7000):
    """Small bright room: convolution with decaying noise."""
    x = stereo(x); t = T(dur)
    ir = band(rng(seed).normal(size=(len(t), 2)) * np.exp(-t * 6.9 / dur)[:, None], lo, hi)
    ir[:int(0.006 * SR)] = 0; ir /= np.sqrt((ir ** 2).sum(0))
    n = len(x) + len(ir); m = 1 << int(np.ceil(np.log2(n)))
    y = np.fft.irfft(np.fft.rfft(x, m, axis=0) * np.fft.rfft(ir, m, axis=0), m, axis=0)[:n]
    y[:len(x)] += x / max(wet, 1e-6)
    return y * wet


def finish(x, peak=0.89, drive=0.0):
    x = x - x.mean(0) if len(x) > SR // 5 else x
    if drive: x = np.tanh(x / np.abs(x).max() * drive)
    return fade(x / np.abs(x).max() * peak)


# --- the parts of a satisfying hit
def click(seed=0, ms=4, lo=1800, hi=9000):
    t = T(0.03); return band(rng(seed).normal(size=len(t)) * np.exp(-t * 1000 / ms), lo, hi) * 1.6
def bloop(f, up=1.9, dur=0.12, rise=0.010, decay=30):
    """The pop itself: a bubble, a sine whose pitch jumps up to f as it closes."""
    t = T(dur); fr = f * (1 / up + (1 - 1 / up) * (1 - np.exp(-t / rise)))
    p = sweep(fr); return attack((np.sin(p) + 0.18 * np.sin(2 * p) + 0.06 * np.sin(3 * p)) * np.exp(-t * decay), 0.8)
def thump(f=58, drop=3.2, dur=0.22, decay=17):
    t = T(dur); return attack(np.tanh(1.8 * np.sin(sweep(f * (1 + (drop - 1) * np.exp(-t * 55))))) * np.exp(-t * decay), 0.8)
def bell(f, dur=1.1, bright=1.0, decay=4.0):
    """Small brass temple bell: inharmonic partials, the pairs beating slowly."""
    t = T(dur); x = 0
    for r, a, d in [(1, 1, 1), (2.0, .55, 1.3), (2.76, .5 * bright, 1.9), (4.07, .28 * bright, 2.7), (5.4, .2 * bright, 3.6), (8.93, .08 * bright, 6)]:
        if f * r < 17000: x = x + a * (np.sin(2 * np.pi * f * r * t) + 0.6 * np.sin(2 * np.pi * (f * r + 1.7) * t)) * np.exp(-t * decay * d)
    return attack(x * 0.5, 0.7)
def ghungroo(seed=0, dur=0.35, n=14, spread=0.12):
    """Ankle bells: a shake of tiny jingles."""
    r = rng(seed); t = T(dur); x = np.zeros(len(t))
    for _ in range(n):
        a = int(r.uniform(0, spread) * SR); s = t[:len(t) - a]
        for f in r.uniform(3800, 11000, 3): x[a:] += r.uniform(.3, 1) * np.sin(2 * np.pi * f * s + r.uniform(0, 6)) * np.exp(-s * r.uniform(22, 60))
    return attack(x / n, 0.5)
def riser(f0, f1, dur, seed=0):
    t = T(dur); u = t / dur
    trem = 0.55 + 0.45 * np.sign(np.sin(sweep(9 + 22 * u ** 2)))
    trem = np.convolve(trem, np.ones(90) / 90, 'same')
    x = np.sin(sweep(f0 * (f1 / f0) ** (u ** 1.4)))
    return (x * 0.5 * trem + band(rng(seed).normal(size=len(t)), 2500, 12000) * 0.14 * u) * u ** 1.5


# --- instruments
def pluck(f, dur=1.6, buzz=0.6, decay=2.2, bend=0.0, glide=0.09, seed=0):
    """Veena / tanpura string: harmonics whose brightness slides down over time (jivari buzz).
    bend: starts this many semitones off and slides in (gamaka)."""
    t = T(dur); fr = f * 2 ** (bend / 12 * np.exp(-t / glide)); p = sweep(fr); x = 0; r = rng(seed)
    N = int(min(28, 9000 / f)); centre = 3 + 15 * np.exp(-t * 2.4)
    for k in range(1, N + 1):
        a = abs(np.sin(np.pi * k * 0.13)) / k ** 0.9
        g = np.exp(-t * decay * (0.75 + 0.07 * k)) * (1 + buzz * 3.5 * np.exp(-((k - centre) / 2.6) ** 2))
        x = x + a * g * np.sin(k * p * (1 + 0.00012 * k * k) + r.uniform(0, 6.28))
    return attack(x * 0.55, 1.5)
def drum(modes, dur, glide=0.0, gt=0.03, noise=0.0, nlo=500, nhi=5000, nd=90, seed=0):
    """Tuned skin: modes [(freq, amp, decay)], glide = extra pitch at the start (fraction)."""
    t = T(dur); g = np.cumsum(1 + glide * np.exp(-t / gt)) / SR; x = 0
    for f, a, d in modes: x = x + a * np.sin(2 * np.pi * f * g) * np.exp(-t * d)
    if noise: x = x + noise * band(rng(seed).normal(size=len(t)) * np.exp(-t * nd), nlo, nhi)
    return attack(x, 0.6)
S1 = SA / 2                                               # the mridangam's right head is tuned to Sa
MRIDANGAM = {
    'n': lambda s=0: drum([(S1 * 2, .8, 13), (S1 * 3, .7, 15), (S1 * 4, .45, 19), (S1 * 5, .25, 25)], .4, noise=.5, nlo=1500, nhi=7000, seed=s),        # nam: rim, rings
    'd': lambda s=0: drum([(S1, .9, 9), (S1 * 2, .5, 14), (S1 * 3, .15, 20)], .5, noise=.25, seed=s),                                                    # dhin: open
    't': lambda s=0: drum([(S1 * 2.3, .5, 60), (S1 * 3.7, .35, 75)], .12, noise=1.0, nlo=700, nhi=5200, nd=75, seed=s),                                # ta: closed
    'k': lambda s=0: drum([(S1 * 1.6, .4, 70)], .1, noise=.7, nlo=400, nhi=3000, nd=90, seed=s),                                                       # ki: soft
    'o': lambda s=0: drum([(74, 1.2, 8), (148, .35, 14)], .55, glide=.35, noise=.18, nlo=150, nhi=1200, seed=s),                                       # thom: bass head
    'g': lambda s=0: drum([(82, 1.2, 6.5), (164, .3, 11)], .6, glide=-.32, gt=.09, noise=.12, nlo=150, nhi=900, seed=s),                               # gumki: bass, sliding up
}
def eight(f, dur, drop=1.6):
    """808-style bass."""
    t = T(dur); x = np.tanh(2.4 * np.sin(sweep(f * (1 + drop * np.exp(-t * 45)))) * np.exp(-t * 2.2 / dur))
    return fade(attack(x, 1), 25)
def cowbell(f, dur=.32):
    t = T(dur); p = sweep(np.full(len(t), f)); sq = lambda q: np.tanh(5 * np.sin(q))
    return attack(np.tanh(1.5 * band((sq(p) + .8 * sq(p * 1.504)) * (np.exp(-t * 16) + .35 * np.exp(-t * 6)), f * .8, 7500)), .7)
def clap(seed=0):
    t = T(.22); n = rng(seed).normal(size=len(t)); e = sum(np.where(t >= a, np.exp(-(t - a) * d), 0) for a, d in [(0, 190), (.011, 190), (.023, 24)])
    return band(n * e, 900, 7000)
def hat(seed=0, d=70):
    t = T(.12); return band(rng(seed).normal(size=len(t)) * np.exp(-t * d), 6500, 15000)
def parai(kind, seed=0):
    """Tamil frame drum played with two sticks: D open hit, d softer, x thin stick on the edge (a dry crack)."""
    if kind == 'x': return drum([(620, .4, 60), (1130, .35, 70), (1890, .2, 90)], .12, noise=1.3, nlo=1800, nhi=9000, nd=95, seed=seed)
    g = 1 if kind == 'D' else .6
    return g * np.tanh(1.6 * drum([(168, 1, 13), (268, .7, 17), (392, .5, 22), (540, .3, 28), (760, .2, 38)], .35, glide=.22, noise=.9, nlo=500, nhi=5000, nd=48, seed=seed))
def nadaswaram(notes, total, vib=5.6):
    """Temple reed pipe, one breath-long line. notes: [(at, dur, semitones)] in seconds; slides between notes, shakes held ones."""
    n = int(total * SR); t = np.arange(n) / SR; semi = np.zeros(n); amp = np.zeros(n); last = notes[0][2]
    for a, d, s in notes:
        i, j = int(a * SR), min(n, int((a + d) * SR)); u = t[i:j] - a
        semi[i:] = s; semi[i:j] = s + (last - s) * np.exp(-u / .022) + .35 * np.sin(2 * np.pi * vib * u) * np.clip((u - .12) / .2, 0, 1)
        amp[i:j] = np.clip(u / .012, 0, 1) * np.clip((d - u) / .03, 0, 1) * (.82 + .18 * np.exp(-u * 14)); last = s
    p = sweep(SA * 2 ** (semi / 12)); x = 0; f0 = SA * 2 ** (np.median(semi) / 12)
    for k in range(1, int(9500 / f0) + 1):                 # double reed: strong upper harmonics round 1.2 and 2.8 kHz
        f = k * f0; x = x + (np.exp(-((f - 1200) / 700) ** 2) + .55 * np.exp(-((f - 2800) / 900) ** 2) + .15 / k) * np.sin(k * p)
    breath = band(rng(3).normal(size=n), 1500, 6000) * .05
    return np.tanh((x + breath) * .6) * amp


# --- played by people: the music's instruments. Every note takes a seed and differs a little in pitch, tone and touch.
def drift(n, seed, cents, hz=5):
    """Slow random wander of the pitch, as a factor."""
    k = max(4, int(n / SR * hz) + 3); y = rng(seed).normal(size=k) * cents
    return 2 ** (np.interp(np.linspace(0, k - 1, n), np.arange(k), y) / 1200)
def air(n, seed, lo, hi, rough=0.5):
    """Breath / skin noise whose strength flutters."""
    x = band(rng(seed).normal(size=n), lo, hi); x /= x.std() + 1e-9
    k = max(4, int(n / SR * 24) + 3); return x * np.interp(np.linspace(0, k - 1, n), np.arange(k), 1 + rough * rng(seed + 1).uniform(-1, 1, k))
def body(x, modes, wet=0.5):
    """A wooden or clay shell round the sound: a few broad resonances [(Hz, gain, decay)]."""
    t = T(.09); ir = sum(g * np.sin(2 * np.pi * f * t) * np.exp(-t * d) for f, g, d in modes); ir /= np.sqrt((ir ** 2).sum())
    m = 1 << int(np.ceil(np.log2(len(x) + len(ir)))); y = np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(ir, m), m)[:len(x)]
    return x + wet * y * (x.std() / (y.std() + 1e-9))
def hall(x, wet=0.2, dur=1.1, seed=5):
    """A stone court: early echoes off the walls, then a tail whose highs die first."""
    x = stereo(x); t = T(dur); r = rng(seed); ir = np.zeros((len(t), 2))
    for lo, hi, d, g in [(120, 700, 1.0, .9), (700, 2600, .75, 1.0), (2600, 8000, .4, .55)]: ir += g * band(r.normal(size=(len(t), 2)), lo, hi) * np.exp(-t * 6.9 / (dur * d))[:, None]
    ir[:int(.018 * SR)] = 0; ir /= np.sqrt((ir ** 2).sum(0))
    for _ in range(9): ir[int(r.uniform(.007, .05) * SR), r.integers(0, 2)] += r.uniform(.12, .3) * r.choice([-1, 1])
    m = 1 << int(np.ceil(np.log2(len(x) + len(ir)))); y = np.fft.irfft(np.fft.rfft(x, m, axis=0) * np.fft.rfft(ir, m, axis=0), m, axis=0)[:len(x)]
    return x + wet * y
def tape(x, drive=1.0):
    """Warm glue: soft saturation, highs rounded off."""
    n = len(x); m = 1 << int(np.ceil(np.log2(n))); f = np.fft.rfftfreq(m, 1 / SR); y = np.tanh(x * drive + .04) - np.tanh(.04)
    return np.fft.irfft((np.fft.rfft(y, m, axis=0).T * (1 / np.sqrt(1 + (f / 9500) ** 4))).T, m, axis=0)[:n]

JACKWOOD = [(112, 1, 38), (205, .9, 45), (390, .7, 60), (640, .45, 80), (1150, .3, 110)]
def veena(f, dur=1.6, soft=0.0, bend=0.0, glide=0.08, seed=0):
    """Fretted lute with a jackwood body: a nail on brass strings, two strings a hair apart, a slide into the note."""
    t = T(dur); n = len(t); r = rng(seed); out = np.zeros(n); bright = (15 - 8 * soft) * r.uniform(.85, 1.15); at = r.uniform(.11, .17); dec = r.uniform(1.7, 2.3)
    held = np.clip((t - .28) / .3, 0, 1) * .16 * np.sin(2 * np.pi * r.uniform(4.6, 5.6) * t)                  # a shake on held notes
    base = f * 2 ** ((bend * np.exp(-t / glide) + held) / 12) * drift(n, seed, 3)
    for det, g in ((1, 1), (1 + r.uniform(.0006, .0016), .45)):
        p = sweep(base * det); centre = 2.5 + bright * np.exp(-t * r.uniform(2.2, 3.4))
        for k in range(1, int(min(26, 8200 / f)) + 1):
            a = abs(np.sin(np.pi * k * at)) / k ** (1.0 + .35 * soft) * r.uniform(.75, 1.25)
            out += g * a * np.exp(-t * dec * (.7 + .085 * k)) * (1 + 2.0 * np.exp(-((k - centre) / 2.8) ** 2)) * np.sin(k * p * (1 + .00016 * k * k) + r.uniform(0, 6.28))
    nail = air(n, seed + 7, 900, 6500) * np.exp(-t * 170) * (.30 - .16 * soft) + air(n, seed + 9, 180, 900) * np.exp(-t * 60) * .12
    slide = air(n, seed + 11, 1800, 5200) * np.exp(-((t - glide) / .035) ** 2) * .035 * min(1, abs(bend))      # finger along the string
    return attack(body(out * .5 + nail + slide, JACKWOOD, .55), 1.2)
def tanpura(f, dur=4.0, seed=0): return veena(f, dur, .15, 0, seed=seed) * .8 + pluck(f * 1.0007, dur, .7, .9, seed=seed) * .45
def flute(notes, total, seed=0):
    """Bamboo venu, one breath per phrase. notes: [(at, dur, semitones)]: chiff at the start of a breath, slides, wind noise all along."""
    n = int(total * SR); t = np.arange(n) / SR; semi = np.zeros(n); amp = np.zeros(n); chiff = np.zeros(n); last, end = notes[0][2] - .6, -9; r = rng(seed)
    for a, d, s in notes:
        i, j = max(0, int(a * SR)), min(n, int((a + d) * SR)); u = t[i:j] - a; new = a - end > .06
        semi[i:] = s; semi[i:j] = s + ((s - .5 if new else last) - s) * np.exp(-u / (.03 if new else .055)) + np.clip((u - .3) / .5, 0, 1) * .22 * np.sin(2 * np.pi * r.uniform(4.6, 5.4) * u)
        amp[i:j] = np.maximum(amp[i:j], np.clip(u / (.07 if new else .015), 0, 1) * np.clip((d - u) / .09, 0, 1) * (.86 + .14 * np.sin(np.pi * np.clip(u / d, 0, 1))) * r.uniform(.85, 1))
        if new: chiff[i:j] += np.exp(-u * 42)
        last, end = s, a + d
    p = sweep(SA * 2 ** (semi / 12) * drift(n, seed, 6, 7)); k1 = amp * np.interp(t, np.linspace(0, total, 60), r.uniform(.88, 1.08, 60))
    tone = np.sin(p) + .32 * k1 * np.sin(2 * p + .4) + .13 * k1 ** 2 * np.sin(3 * p) + .035 * np.sin(4 * p)
    f0 = SA * 2 ** (np.median(semi) / 12); wind = air(n, seed + 3, f0 * .8, f0 * 5, .7) * .028 + air(n, seed + 5, 2500, 9000, .8) * .012
    return tone * k1 * .5 + wind * amp ** .7 + chiff * air(n, seed + 8, f0, f0 * 7) * .055
def pipe(notes, total, seed=0):
    """Nadaswaram: long double-reed temple pipe. Reed buzz, breath, a wandering pitch."""
    n = int(total * SR); t = np.arange(n) / SR; semi = np.zeros(n); amp = np.zeros(n); tongue = np.zeros(n); last = notes[0][2] - .8; r = rng(seed)
    for a, d, s in notes:
        i, j = max(0, int(a * SR)), min(n, int((a + d) * SR)); u = t[i:j] - a
        semi[i:] = s; semi[i:j] = s + (last - s) * np.exp(-u / r.uniform(.02, .034)) + r.uniform(.22, .42) * np.sin(2 * np.pi * r.uniform(5, 6.1) * u) * np.clip((u - .14) / .2, 0, 1)
        amp[i:j] = np.clip(u / .016, 0, 1) * np.clip((d - u) / .035, 0, 1) * (.8 + .2 * np.exp(-u * 12)) * r.uniform(.86, 1); tongue[i:j] += np.exp(-u * 60); last = s
    f = SA * 2 ** (semi / 12) * drift(n, seed, 9, 9); p = sweep(f); f0 = SA * 2 ** (np.median(semi) / 12); x = np.zeros(n)
    shim = np.interp(t, np.linspace(0, total, int(total * 30)), r.uniform(.8, 1.15, int(total * 30)))
    for k in range(1, int(7000 / f0) + 1):
        h = k * f0; x += (np.exp(-((h - 1050) / 620) ** 2) + .4 * np.exp(-((h - 2600) / 800) ** 2) + .22 / k) * (shim if k > 3 else 1) * np.sin(k * p + r.uniform(0, 6.28))
    return np.tanh(x * .55) * amp + (air(n, seed + 2, 1200, 6500, .8) * .045 + tongue * air(n, seed + 4, 800, 5000) * .06) * amp ** .6
def bowl(f, seed=0, dur=1.6):
    """Jalatharangam: a china bowl of water tapped with a cane."""
    t = T(dur); r = rng(seed); x = 0
    for q, a, d in [(1, 1, 4.2), (2.71, .33, 8), (5.15, .14, 15), (8.3, .05, 28)]: x = x + a * r.uniform(.8, 1.2) * np.sin(2 * np.pi * np.cumsum(f * q * (1 + .004 * np.sin(2 * np.pi * 6 * t) * np.exp(-t * 3))) / SR + r.uniform(0, 6)) * np.exp(-t * d * r.uniform(.9, 1.1))
    return attack(x * .6 + air(len(t), seed + 1, 2200, 8000) * np.exp(-t * 260) * .13, .8)
def talam(seed=0, ring=5.0):
    """Hand cymbals."""
    t = T(.9); r = rng(seed); x = sum(r.uniform(.4, 1) * np.sin(2 * np.pi * f * r.uniform(.998, 1.002) * t + r.uniform(0, 6)) * np.exp(-t * ring * (f / 2400) ** .6) for f in (2140, 2166, 3320, 4415, 5230, 6870, 8110))
    return attack(x * .2 + air(len(t), seed, 4000, 11000) * np.exp(-t * 45) * .1, .5)

SHELL = [(95, 1, 30), (180, .9, 40), (330, .6, 55), (720, .35, 80)]
def hand(kind, seed=0, hard=1.0):
    """Mridangam under a hand: no two strokes alike, skin and wood audible."""
    r = rng(seed * 7 + ord(kind)); b = S1 * r.uniform(.993, 1.007); q = lambda M: [(f * r.uniform(.994, 1.006), a * r.uniform(.7, 1.25), d * r.uniform(.85, 1.2)) for f, a, d in M]
    M, dur, gl, gt, nz, lo, hi, nd = {
        'n': ([(b * 2, .8, 13), (b * 3.01, .65, 15), (b * 4.03, .4, 20), (b * 5.06, .2, 27), (b * 7.2, .08, 40)], .45, .01, .03, .5, 1400, 6500, 120),
        'd': ([(b, .9, 8.5), (b * 2.01, .5, 13), (b * 3.02, .18, 20), (b * 4.6, .06, 30)], .55, .015, .04, .3, 500, 4000, 100),
        't': ([(b * 2.3, .45, 55), (b * 3.7, .3, 70), (b * 5.9, .12, 90)], .16, .03, .02, 1.0, 600, 5000, 75),
        'k': ([(b * 1.6, .4, 65), (b * 2.9, .15, 80)], .13, .02, .02, .75, 350, 2800, 85),
        'o': ([(74, 1.2, 8), (121, .35, 13), (163, .25, 18), (240, .12, 25)], .6, .35, .03, .4, 120, 1100, 55),
        'g': ([(82, 1.2, 6.5), (134, .3, 11), (181, .2, 15)], .65, -.32, .09, .3, 120, 800, 40)}[kind]
    x = drum(q(M), dur, gl * r.uniform(.7, 1.3), gt) + nz * hard * air(int(dur * SR), seed, lo, hi) * np.exp(-T(dur) * nd * r.uniform(.8, 1.2)) * .32
    return attack(body(x, SHELL, .4), .7)
def ghatam(kind, seed=0):
    """Clay pot: B the mouth (a deep puff of air), c the shoulder (hard clay)."""
    r = rng(seed); t = T(.3)
    if kind == 'B': return attack(np.sin(sweep(118 * (1 + .25 * np.exp(-t * 40)))) * np.exp(-t * 15) + air(len(t), seed, 90, 500) * np.exp(-t * 30) * .25, 1)
    return attack(sum(a * np.sin(2 * np.pi * f * r.uniform(.985, 1.015) * t + r.uniform(0, 6)) * np.exp(-t * d) for f, a, d in [(835, .7, 34), (1420, .5, 42), (2260, .35, 55), (3480, .2, 70)]) + air(len(t), seed, 1500, 7000) * np.exp(-t * 200) * .3, .5)
def frame(kind, seed=0):
    """Parai as struck by a person outdoors: skin slap, stick wood, the ring of the frame."""
    r = rng(seed * 11 + ord(kind)); t = T(.12 if kind == 'x' else .42); j = lambda M: [(f * r.uniform(.985, 1.015), a * r.uniform(.7, 1.3), d * r.uniform(.8, 1.25)) for f, a, d in M]
    if kind == 'x': return attack(drum(j([(560, .4, 55), (1080, .35, 65), (1740, .22, 80), (2650, .1, 95)]), .12) + air(len(t), seed, 1500, 8000) * np.exp(-t * r.uniform(75, 110)) * .33, .5)
    x = drum(j([(158, 1, 12), (251, .65, 16), (337, .5, 19), (468, .35, 25), (655, .2, 32), (905, .1, 40)]), .42, .2 * r.uniform(.7, 1.3), .03)
    x = x + air(len(t), seed, 350, 4500) * np.exp(-t * r.uniform(38, 55)) * .3 + air(len(t), seed + 3, 2500, 9000) * np.exp(-t * 180) * .22
    return (1 if kind == 'D' else .55) * attack(np.tanh(1.25 * body(x, [(175, 1, 30), (420, .6, 45), (980, .4, 70)], .35)), .5)
def thavil(f, dur=.7, seed=0):
    """The bass: a barrel drum and a plucked low string sounding as one, tuned."""
    t = T(dur); n = len(t); fr = f * (1 + .9 * np.exp(-t * 42)) * drift(n, seed, 5); p = sweep(fr); e = np.exp(-t * 2.4 / dur)
    x = np.tanh(1.5 * (np.sin(p) + .32 * np.sin(2 * p + .3) * np.exp(-t * 6) + .16 * np.sin(3 * p) * np.exp(-t * 9))) * e + air(n, seed, 90, 900) * np.exp(-t * 45) * .3
    return fade(attack(x, 1.2), 30)
def claps(seed=0):
    """A few people clapping, not quite together."""
    r = rng(seed); t = T(.3); x = np.zeros(len(t))
    for i in range(6):
        a = int(abs(r.normal(0, .009)) * SR); c = r.uniform(900, 1700); x[a:] += (air(len(t), seed * 9 + i, c * .7, c * 3.4) * np.exp(-t * r.uniform(75, 130)))[:len(t) - a] * r.uniform(.5, 1)
    return x * .3
