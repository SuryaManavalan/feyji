"""Builds the game's sounds from code (npm run audio; or only some: npm run audio -- flute kuthu fx world loops dread goals): reward sounds -> public/audio/fx/, music -> music/, ambience -> loops/.
Checks them too: instant start, in tune, loudness, clean loops. Listen: npm run dev, then http://localhost:5173/tools/audio/lab.html
The score: music.py. Footsteps, materials, jungle: world.py. What plays when: src/content/audio.js."""
import os, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
os.environ.setdefault('OMP_NUM_THREADS', '1')
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).parent))
from synth import *
import music, world, dread, goals

OUT = Path(__file__).resolve().parents[2] / 'public/audio'
STEPS = 13                                                 # rungs of the ladder


def pop(k):      # a light hit; one rung higher each time, with more sparkle near the top
    f = note(step(k)); u = k / (STEPS - 1)
    return finish(room(mix((0, .55, click(k)), (0, 1, bloop(f)), (.004, .30 + .25 * u, bell(f * 2, .45, 1, 9)), (0, .55, thump(66, 2.6, .12, 30)), (.02, .5 * u, ghungroo(k, .25, 8, .05))), .10, .35))
def juicy(k):    # a heavy hit: double bubble and a real thump
    f = note(step(k))
    return finish(room(mix((0, .8, click(40 + k, 6, 900)), (0, 1, bloop(f * .5, 2.4, .16, .03, 24)), (.045, .75, bloop(f, 1.8, .14, .010, 26)), (0, 1.15, thump()), (.05, .35, bell(f * 2, .6, 1, 7))), .12, .4), drive=1.5)
def crit(k):     # head shot: crack, breath of nothing, bright fifth
    f = note(step(k) + 12)
    return finish(room(mix((0, 1.1, click(70, 7, 1200, 12000)), (0, 1.1, thump(52, 4, .25, 15)), (.055, .8, bell(f, 1.0, 1.3, 5)), (.055, .8, bloop(f)), (.115, .75, bell(f * 1.5, 1.1, 1.2, 4.5)), (.115, .5, ghungroo(3, .5, 18, .16))), .16, .8), drive=1.3)
def cascade():   # a kill: bells tumble up the raga, a jingle under each
    P = [(0, 1, thump()), (0, .8, click(9, 6, 900))]; at = 0
    for i in range(9):
        P += [(at, .55 + .04 * i, bell(note(step(i + 2) + 12), .7, 1, 6), .5 * (-1) ** i), (at, .55, bloop(note(step(i + 2)))), (at, .28, ghungroo(20 + i, .3, 8, .05), -.5 * (-1) ** i)]
        at += .062 - .003 * i
    return finish(room(mix(*P), .16, .9), drive=1.2)
def jackpot():   # a phrase three times (tihai) under a rise, silence, then everything
    P = [(0, .8, riser(note(-12), note(24), 1.42, 2))]; q = .105
    for rep in range(3):
        for j, s in enumerate('n.tno'):
            if s != '.': P.append((rep * q * 4.5 + j * q * .8, .5 + .12 * rep, MRIDANGAM[s](rep * 5 + j), .25 * (-1) ** j))
        P.append((rep * q * 4.5, .5, bloop(note(step(rep * 2)))))
    hit = 1.52
    P += [(hit, 1.5, thump(46, 4.5, .7, 5)), (hit, .9, click(5, 9, 700)), (hit, .9, bell(note(-12), 3.0, .8, 1.3)), (hit, .6, bell(note(0), 2.6, 1, 1.8)), (hit, .5, bell(note(7), 2.4, 1, 2)), (hit, .5, eight(note(-36), 1.4))]
    r = rng(8); at = hit + .05
    for i in range(34):
        k = int(5 + i * .28 + r.integers(0, 5)); P += [(at, .34 * (1 - i / 60), bell(note(step(k)), .6, 1, 7), r.uniform(-.9, .9)), (at, .2, ghungroo(60 + i, .25, 6, .04), r.uniform(-.9, .9))]
        at += .036 + .0016 * i
    return finish(room(mix(*P), .2, 1.3), drive=1.4)


def save(kind, name, x):
    """Effects: FLAC (no delay). Music: MP3 (its constant delay is the same for every clip, so they stay in step)."""
    x = stereo(x) if x.ndim == 1 else x; ext, codec = ('flac', ['-sample_fmt', 's16']) if kind == 'fx' else ('mp3', ['-c:a', 'libmp3lame', '-b:a', '160k'])
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', *codec, str(OUT / kind / f'{name}.{ext}')], input=x.astype('<f4').tobytes(), check=True)


def effects():
    S = {'cascade': cascade(), 'jackpot': jackpot()}; bad = []
    for k in range(STEPS): S[f'pop{k}'] = pop(k); S[f'juicy{k}'] = juicy(k); S[f'crit{k}'] = crit(k)
    for n, x in S.items():
        save('fx', n, x); m = np.abs(x).max(1); on = np.argmax(m > .1 * m.max()) / SR * 1000
        if n != 'jackpot' and on > 4: bad.append(f'{n} starts late {on:.1f} ms')
        if m.max() > .95: bad.append(n + ' too loud')
    for kind, a, b in (('pop', .03, .11), ('juicy', .08, .15)):                                    # the ladder climbs, in tune
        for k in range(STEPS):
            x = S[f'{kind}{k}'].mean(1)[int(a * SR):int(b * SR)]; F = np.abs(np.fft.rfft(x * np.hanning(len(x)), 1 << 17)); f = np.fft.rfftfreq(1 << 17, 1 / SR)
            t = note(step(k)); w = (f > t * .9) & (f < t * 1.12); c = 1200 * np.log2(f[w][F[w].argmax()] / t)
            if abs(c) > 45: bad.append(f'{kind}{k} off by {c:.0f} cents')
    return f'{len(S)} effects', bad


def clip(name):
    x = music.render(name, dread.PARTS if name in dread.PARTS else None); save('music', name, x); p = np.abs(x).max(); bad = []
    if p > .98: bad.append(f'{name} clips ({p:.2f})')
    if not np.isfinite(x).all() or p < .02: bad.append(name + ' is empty')
    if name != 'fill' and len(x) != music.FULL: bad.append(name + ' has the wrong length')
    return f'{name} {20 * np.log10(np.sqrt((x ** 2).mean())):.0f}/{p:.2f}', bad


def visions(effects=dread.EFFECTS, what='visions'):
    bad = []
    for n, f in effects.items():
        x = f(); save('fx', n, x)
        if not np.isfinite(x).all() or not .3 < np.abs(x).max() < .97: bad.append(n + ' level')
    return f'{len(effects)} {what}', bad


def side_goals(): return visions(goals.EFFECTS, 'sounds of goals and fires')


def surroundings():
    S = world.one_shots(); bad = []
    for n, x in S.items():
        save('fx', n, x); p = np.abs(x).max()
        if not np.isfinite(x).all() or not .03 < p < .97: bad.append(f'{n} level {p:.2f}')
        if n.startswith(('hit', 'break')) and (np.argmax(np.abs(x).max(1) > .1 * p) / SR) > .006: bad.append(n + ' starts late')
    return f'{len(S)} world sounds', bad


def bed(name):
    x = world.bed(name); save('loops', name, x); n = world.N; a = x[:len(x) - n]; b = x[n:]
    return f'bed {name} {20 * np.log10(np.sqrt((x ** 2).mean())):.0f}/{np.abs(x).max():.2f}', [] if np.allclose(a, b) and np.abs(x).max() < .97 else [name + ' does not loop']


if __name__ == '__main__':
    want = sys.argv[1:]; [(OUT / d).mkdir(parents=True, exist_ok=True) for d in ('fx', 'music', 'loops')]
    jobs = [n for n in [*music.PARTS, *dread.PARTS] if 'dread' in want and n in dread.PARTS or not want or any(n.startswith(w) for w in want)]; R = []
    with ProcessPoolExecutor(3) as P:
        if not want or 'fx' in want: R.append(P.submit(effects))
        if not want or 'dread' in want: R.append(P.submit(visions))
        if not want or 'goals' in want: R.append(P.submit(side_goals))
        if not want or 'world' in want: R.append(P.submit(surroundings))
        if not want or 'loops' in want: R += [P.submit(bed, n) for n in world.BEDS]
        R += [P.submit(clip, n) for n in jobs]
    R = [r.result() for r in R]; bad = [b for _, B in R for b in B]
    print(' '.join(t for t, _ in R)); print('problems: ' + '; '.join(bad) if bad else 'all checks passed'); sys.exit(bool(bad))
