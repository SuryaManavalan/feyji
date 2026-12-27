// The voices, headless (npm run test:voices): text to sounds, what each accent does to them, the text's timing, the samples
// themselves (measured: pitch, resonances, consonants that are not clicks), and who speaks up in the game.
import { HealthSystem } from '../src/gameplay/systems/HealthSystem.js';
import { Game } from '../src/core/Game.js';
import { words } from '../src/audio/voice/text.js';
import { ACCENTS } from '../src/audio/voice/accents.js';
import { CONS, VOWELS } from '../src/audio/voice/phones.js';
import { speak, score, shown } from '../src/audio/voice/speak.js';
import { RATE, FRAME, render } from '../src/audio/voice/synth.js';
import { Voices } from '../src/audio/voice/Voices.js';
import { VoiceSystem, callFor } from '../src/audio/voice/VoiceSystem.js';
import { cry, CRY } from '../src/audio/voice/cries.js';
import { VOICES, CALLS, REMARKS, CRIES, PAIN } from '../src/content/voices.js';
const results = [], check = (n, ok, i = '') => results.push([ok ? 'PASS' : 'FAIL', n, i]);
const spell = (t) => words(t).map((w) => w.phones.map((x) => x.p + (x.long ? ':' : '')).join(' ')).join(' | ');
const say = (t, v) => score(t, v).phones.map((x) => x.p).join(' '), clear = (accent, o) => ({ accent, clear: 1, ...o });

// --- text
check('words become sounds', spell('The ship is ready') === 'dh @ | S I p | I s | r i: d i' || /^dh @ \| S I p \| I [sz] \| r /.test(spell('The ship is ready')), spell('The ship is ready'));
check('every sound the text can make is known', words('quick thin the church shape vision jump king singing knight box yellow zhu rough cage city azure').every((w) => w.phones.every((x) => x.p in VOWELS || x.p in CONS)));
const all = Object.keys(ACCENTS).flatMap((a) => [...'abcdefghijklmnopqrstuvwxyz'].map((c) => score(`ta${c}a ${c}ot a${c}`, clear(a))));
check('every letter can be said in every accent', all.every((s) => s.phones.length && s.phones.every((x) => x.p in VOWELS || x.p in CONS)));
check('nothing but signs is silence, not a crash', speak('... ?!', VOICES.warrior).samples.every((x) => x === 0) && speak('', VOICES.warrior).marks.at(-1)[1] === 0);

// --- accents
check('tamil: t and d curl back, th goes to the teeth', /T/.test(say('two tin', clear('tamil'))) && /t-/.test(say('thin', clear('tamil'))) && !/\bt\b/.test(say('two tin', clear('tamil'))), say('two thin', clear('tamil')));
check('tamil: a stop between vowels softens, a doubled one is held', /a g a/.test(say('maka', clear('tamil'))) && / k /.test(say('pakka', clear('tamil'))), `${say('maka', clear('tamil'))} / ${say('pakka', clear('tamil'))}`);
{ const g = (t) => { const p = score(t, clear('tamil')).phones.find((x) => 'kg'.includes(x.p)); return p.t1 - p.t0; }; check('  and lasts about twice as long', g('pakka') / g('maka') > 1.7, (g('pakka') / g('maka')).toFixed(2)); }
check('tamil: v and w are one sound', say('vine', clear('tamil')).split(' ')[0] === 'vv' && say('wine', clear('tamil')).split(' ')[0] === 'vv');
check('islander: no f, v, th or clusters', !/\b(f|v|th|dh)\b/.test(say('five thin brave strong', clear('islander'))), say('five thin brave strong', clear('islander')));
check('islander: a stop at the end is swallowed', say('bat', clear('islander')).endsWith('?'), say('bat', clear('islander')));
{ // how much the melody moves inside a phrase, before its last word
  const move = (a) => { const s = score('maka nala mala nama', { accent: a, pitch: 100 }), e = s.phones.at(-4).t0, f = [...s.tracks.f0].slice(8, Math.floor(e / FRAME)); return 12 * Math.log2(Math.max(...f) / Math.min(...f)); };
  check('melody: tamil words rise and dip, the islanders stay level until the end', move('tamil') > 1.8 * move('islander'), `${move('tamil').toFixed(1)} and ${move('islander').toFixed(1)} semitones`);
  const last = (t, a) => { const s = score(t, { accent: a, pitch: 100 }), x = s.phones.at(-1), y = s.tracks.f0; return y[Math.floor(x.t1 / FRAME) - 1]; };
  check('a question ends high, a statement low', Object.keys(ACCENTS).every((a) => last('mala nama?', a) > 125 && last('mala nama.', a) < 90));
}

// --- the text follows the voice
const T = 'The ship is ready, captain. Did you hear the drums?', S = score(T, VOICES.warrior);
check('letters only ever appear', S.marks.every((m, i) => !i || (m[0] >= S.marks[i - 1][0] && m[1] >= S.marks[i - 1][1])) && shown(S.marks, 0) === 0 && shown(S.marks, S.duration) === T.length);
check('each sound comes with its own letter', S.phones.every((p) => Math.abs(shown(S.marks, p.t0 + 0.001) - p.letter) <= 2), Math.max(...S.phones.map((p) => Math.abs(shown(S.marks, p.t0 + 0.001) - p.letter))));
{ const gap = (c) => { const s = score(`mala${c} nama`, VOICES.warrior).phones, k = s.findIndex((x) => x.letter >= 6); return s[k].t0 - s[k - 1].t1; }; check('a comma waits, a full stop waits longer', gap(',') > 0.12 && gap('.') > 1.7 * gap(','), `${gap(',').toFixed(2)} ${gap('.').toFixed(2)} s`); }
check('it reads at a talking pace', T.length / S.duration > 9 && T.length / S.duration < 22, `${(T.length / S.duration).toFixed(1)} letters/s`);

// --- the sound
const rms = (x, a, b) => { let s = 0; const i = Math.max(0, Math.floor(a * RATE)), j = Math.min(x.length, Math.floor(b * RATE)); for (let k = i; k < j; k++) s += x[k] ** 2; return Math.sqrt(s / Math.max(1, j - i)); };
const power = (x, a, b, f) => { let re = 0, im = 0; const i = Math.floor(a * RATE), n = Math.floor((b - a) * RATE); for (let k = 0; k < n; k++) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * k / n), p = 2 * Math.PI * f * k / RATE; re += x[i + k] * w * Math.cos(p); im += x[i + k] * w * Math.sin(p); } return re * re + im * im; };
const band = (x, a, b, lo, hi) => { let s = 0; for (let f = lo; f < hi; f += 50) s += power(x, a, b, f); return s; };
const R = Object.fromEntries(Object.entries(VOICES).map(([n, v]) => [n, speak(T, v)]));
check('every voice is clean and equally loud', Object.values(R).every((r) => r.samples.every((x) => Number.isFinite(x) && Math.abs(x) < 0.95)) && (() => { const l = Object.values(R).map((r) => rms(r.samples, 0, r.duration)); return Math.max(...l) / Math.min(...l) < 1.6; })(), Object.values(R).map((r) => rms(r.samples, 0, r.duration).toFixed(3)).join(' '));
check('the same line sounds the same every time', speak(T, VOICES.elder).samples.every((x, i) => x === R.elder.samples[i]));
{ const v = { accent: 'plain', pitch: 110, clear: 1, mouth: 1 }, peak = (t, lo, hi, o) => { const r = speak(t, { ...v, ...o }), p = r.phones.find((x) => x.p in VOWELS), m = (p.t0 + p.t1) / 2; let best = 0, at = 0; for (let f = lo; f < hi; f += 60) { const e = band(r.samples, m - 0.03, m + 0.03, f, f + 200); if (e > best) { best = e; at = f + 100; } } return at; };
  const ii = peak('mii', 1000, 2900), aa = peak('maa', 1000, 2900), uu = peak('muu', 500, 2900);
  check('ee, aa and oo are different mouths', ii > 1800 && aa < 1500 && uu < 1200, `second resonance ${ii} ${aa} ${uu} Hz`);
  check('a smaller throat rings higher', peak('mii', 1000, 3400, { tract: 1.3 }) > ii * 1.15, `${peak('mii', 1000, 3400, { tract: 1.3 })} Hz`); }
{ // a click is a burst standing alone, louder than the voice; a consonant leans on its vowel
  const bad = []; for (const a of Object.keys(ACCENTS)) for (const c of 'ptkbdg') { const r = speak(`ma${c}${c}a`, { accent: a, clear: 1 }), i = r.phones.findIndex((x) => CONS[x.p]?.kind === 'stop'), p = r.phones[i], q = r.phones[i + 1]; const k = rms(r.samples, p.t1 - 0.004, p.t1 + 0.012) / rms(r.samples, q.t0 + 0.03, q.t1 - 0.02); if (k > 0.9) bad.push(`${a} ${c} ${k.toFixed(2)}`); }
  check('no consonant is louder than its vowel', !bad.length, bad.join(', '));
  const hiss = speak('masa', { accent: 'plain', clear: 1, seed: 2 }), z = hiss.phones.find((x) => 'sz'.includes(x.p)), r = speak('mama', { accent: 'plain', clear: 1 }), m = r.phones[2];
  check('s hisses high, m hums low', band(hiss.samples, z.t0 + 0.01, z.t1 - 0.01, 4000, 8000) > band(hiss.samples, z.t0 + 0.01, z.t1 - 0.01, 1000, 3000) && band(r.samples, m.t0, m.t1, 100, 600) > 5 * band(r.samples, m.t0, m.t1, 1000, 4000)); }
{ const t = performance.now(); speak(T, VOICES.captain); const ms = performance.now() - t; check('a line renders much faster than it is spoken', ms < S.duration * 1000 / 5, `${ms.toFixed(0)} ms for ${S.duration.toFixed(1)} s`); }

// --- the service, without sound
{ const V = new Voices(null, { worker: false }); let t = 0; const L = V.say(T, 'warrior', { id: 1 }); L.clock = () => t; await L.ready;
  const a = L.letters(); t = 1; const b = L.letters(); L.finish(); check('a line types itself out, and can be skipped', a === 0 && b > 5 && b < T.length && L.letters() === T.length && L.done(), `${a} ${b}`);
  const M = V.say('Mala', 'warrior', { id: 1 }), N = V.say('Nama', 'warrior', { id: 1 }); check('one mouth, one line at a time', M.cut && !N.done() && [...V.speaking()].length === 1); }

// --- rasp and cries
{ // a held "aa": how alike one pulse is to the next (1 = a clean tone)
  const n = 120, k = (v) => new Float32Array(n).fill(v), steady = (v) => {
    const x = render({ n, f0: k(v.pitch), av: k(1), ah: k(0), af: k(0), shut: k(0), nose: k(0), f1: k(730), f2: k(1240), f3: k(2550), h2: k(0), h3: k(0), h4: k(0), h5: k(0), h6: k(0), hb: k(0) }, v), P = RATE / v.pitch, w = Math.floor(P * 3); let sum = 0, m = 0;
    for (let i = 2200; i + 5 * P < x.length; i += w) { let best = 0; for (let L = Math.floor(P * 0.8); L < P * 1.2; L++) { let c = 0, a = 0, b = 0; for (let q = 0; q < w; q++) { c += x[i + q] * x[i + q + L]; a += x[i + q] ** 2; b += x[i + q + L] ** 2; } best = Math.max(best, c / Math.sqrt(a * b)); } sum += best; m++; } return sum / m; };
  const clean = ['warrior', 'captain', 'islander_man', 'islander_woman'].map((n) => steady(VOICES[n])), hoarse = Object.keys(VOICES).filter((n) => VOICES[n].rasp).map((n) => steady(VOICES[n]));
  check('cannibals are hoarse, the others are not', Math.min(...clean) > Math.max(...hoarse) + 0.08, `${clean.map((x) => x.toFixed(2)).join(' ')} against ${hoarse.map((x) => x.toFixed(2)).join(' ')}`); }
const cans = Object.keys(VOICES).filter((n) => VOICES[n].accent === 'cannibal'), kinds = Object.keys(CRY);
check('every cry a mood asks for exists, and every kind is used', Object.values(CRIES).every((m) => Object.keys(m).length >= 3 && Object.keys(m).every((k) => CRY[k])) && kinds.every((k) => Object.values(CRIES).some((m) => m[k])));
{ const bad = [], len = []; for (const k of kinds) for (const v of cans) for (let s = 1; s <= 4; s++) { const r = cry(k, VOICES[v], s), l = rms(r.samples, 0, r.duration); len.push(r.duration); if (!r.samples.every((x) => Number.isFinite(x) && Math.abs(x) < 0.95) || l < 0.03 || rms(r.samples, r.duration - 0.004, r.duration) > 0.05) bad.push(`${k} ${v} ${s}`); }
  check('all of them are clean, loud and die away', !bad.length, bad.join(', ') || `${len.length} cries, ${Math.min(...len).toFixed(1)}-${Math.max(...len).toFixed(1)} s`); }
{ // variety: length and highest and mean pitch, ten of a kind; none within a hair of another
  const same = kinds.flatMap((k) => { const F = Array.from({ length: 10 }, (_, s) => { const r = cry(k, VOICES.cannibal_islander, s * 37 + 5), f = [...r.f0]; return [r.duration * 6, 12 * Math.log2(Math.max(...f) / 100), 12 * Math.log2(f.reduce((a, b) => a + b) / f.length / 100)]; }); let near = 0; F.forEach((a, i) => F.slice(0, i).forEach((b) => { if (Math.hypot(...a.map((x, q) => x - b[q])) < 0.25) near++; })); return near > 1 ? [`${k} ${near}`] : []; });
  check('no two are alike', !same.length, same.join(', ')); }
check('a scream goes high, a snarl stays low', Math.max(...cry('scream', VOICES.cannibal_islander, 3).f0) > 350 && Math.max(...cry('snarl', VOICES.cannibal_islander, 3).f0) < 250);
{ const V = new Voices(null, { worker: false }), run = Array.from({ length: 60 }, () => V.cry('heavy', 'cannibal_islander').kind); check('the same kind never comes twice running', run.every((k, i) => k !== run[i - 1]) && new Set(run).size === Object.keys(CRIES.heavy).length); }

// --- in the game
check('cannibals, islanders and the hero each have their accent', ['cannibal_islander', 'cannibal_smiler', 'cannibal_infant', 'cannibal_borrowed'].every((n) => VOICES[n]?.accent === 'cannibal') && VOICES.islander_woman.accent === 'islander' && VOICES.warrior.accent === 'tamil');
check('what they shout about', callFor('calm', 'scurry') === 'notice' && callFor('stalk', 'attack') === 'attack' && callFor('hide', 'calm') === 'lost' && callFor(null, 'calm') === null && callFor('scurry', 'hide') === null);
{ const game = new Game({ step: 1 / 60 }), said = []; game.provide('voices', { say: (text, voice, o) => said.push({ text, voice, id: o.id }), cry: (mood, voice, o) => said.push({ mood, voice, id: o.id }), stock() {}, prepare() {}, lines: new Map() });
  const sys = new VoiceSystem(); sys.init(game); const W = game.world, mk = (a, o) => { const id = W.create(); W.add(id, 'archetype', { id: a }); W.add(id, 'body', { position: { x: 0, y: 0, z: 0 }, height: 1.8 }); W.add(id, 'health', { dead: false }); for (const [k, v] of Object.entries(o)) W.add(id, k, v); return id; };
  const a = mk('cannibal_smiler', { brain: {}, npc: {}, health: { hp: 60, max: 60, dead: false } }), b = mk('cannibal_islander', { brain: {}, npc: {} }), me = mk('chola_warrior', { localPlayer: {} });
  game.events.emit('npc.state', { id: a, from: 'calm', to: 'scurry' }); game.events.emit('npc.state', { id: b, from: 'calm', to: 'scurry' });
  check('one calls out when it notices you, not all at once', said.length === 1 && said[0].voice === 'cannibal_smiler' && (said[0].mood === 'notice' || CALLS.notice.lines.includes(said[0].text)));
  sys.later = []; said.length = 0; const hit = (o) => { game.time = (game.time ?? 0) + 1; game.events.emit('health.change', { id: a, hp: 40, amount: 10, zone: 'body', ...o }); return said.at(-1)?.mood; };
  check('every hit gets a cry, a big or a head hit a bigger one', hit({}) === 'light' && hit({ amount: PAIN.heavy }) === 'heavy' && hit({ zone: 'head' }) === 'heavy' && said.length === 3 && (new HealthSystem().init(game), game.events.emit('damage', { id: a, amount: 500 }), said.at(-1).mood === 'death'));
  game.events.emit('health.change', { id: a, hp: 60, amount: 0 }); game.events.emit('health.change', { id: me, hp: 60, amount: 10 }); check('  healing and the hero do not', said.length === 4);
  sys.later = []; said.length = 1; said[0].mood = null;
  W.get(a, 'health').dead = true; sys.last.clear(); sys.any = -99; game.events.emit('npc.state', { id: a, from: 'calm', to: 'scurry' }); check('the dead say nothing', said.length === 1);
  game.events.emit('hunt.start', { total: 1 }); game.events.emit('hunt.build', {}); sys.update(game); const before = said.length; game.time = (game.time ?? 0) + 10; sys.queue.forEach((q) => { q.at = 0; }); sys.update(game);
  check('the hero remarks on the last kill, a moment later, and says nothing at the start', before === 1 && said.at(-1).id === me && said.at(-1).voice === 'warrior' && !REMARKS['hunt.start'] && REMARKS['hunt.build'].lines.includes(said.at(-1).text)); }

for (const r of results) console.log(r[0], r[1].padEnd(70), r[2]);
const bad = results.filter((r) => r[0] === 'FAIL').length; console.log(`${bad} failures of ${results.length}`); process.exit(bad ? 1 : 0);
