// Cutscenes, headless: the data is sound, speech fits its shot, the clock runs, holds everyone back, and can be skipped.
import * as THREE from 'three';
import fs from 'node:fs';
import { Game } from '../src/core/Game.js';
import { CutsceneSystem, shipPoint } from '../src/gameplay/systems/CutsceneSystem.js';
import { CUTSCENES } from '../src/content/cutscenes.js';
import { CRIES, VOICES } from '../src/content/voices.js';
import { HUNTS } from '../src/content/hunts.js';
import { crew } from '../src/content/crew.js';
import { score } from '../src/audio/voice/speak.js';
import { Intent } from '../src/gameplay/components.js';

let bad = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name.padEnd(70)} ${ok ? '' : info}`); };
const meta = (who) => JSON.parse(fs.readFileSync(new URL(`../public/models/${who}.json`, import.meta.url)));
const people = crew();
for (const [name, S] of Object.entries(CUTSCENES)) {
  const who = (x) => x === 'player' || S.cast.includes(x), cues = S.shots.flatMap((s, i) => s.cues.map((c) => ({ ...c, s, i })));
  check(`${name}: the cast is on the ship`, S.cast.every((w) => people.some((p) => p.who === w) || w === 'cannibal_king'));
  check(`${name}: everyone named is in the cast`, cues.every((c) => who((c.say ?? c.act ?? c.face ?? { who: 'player' }).who)));
  const late = [];
  for (const { say, t, s, i } of cues.filter((c) => c.say)) {
    const end = t + score(say.text, VOICES[say.who]).duration, next = s.cues.find((c) => c.say && c.t > t)?.t ?? s.dur;
    if (end > next) late.push(`shot ${i} "${say.text}" ends ${end.toFixed(1)} of ${next}`);
  }
  check(`${name}: every line is over before the next, or the cut`, !late.length, late.join(' | '));
  check(`${name}: their clips are in the models`, cues.filter((c) => c.act).every((c) => meta(c.act.who).anims.includes(c.act.clip)));
  check(`${name}: cries exist`, cues.filter((c) => c.cry).every((c) => CRIES[c.cry.mood] && VOICES[c.cry.voice]));
  check(`${name}: cues in order, inside their shot`, S.shots.every((s) => s.cues.every((c, i) => c.t < s.dur && (!i || c.t >= s.cues[i - 1].t))));
  check(`${name}: not too long`, S.shots.reduce((a, s) => a + s.dur, 0) < (name === 'evening3' ? 105 : 62));       // the third evening is the one that tells it all
}
check('hunts open with scenes that exist', Object.values(HUNTS).every((h) => !h.intro || CUTSCENES[h.intro]));

const world = (cast = true) => {
  const g = new Game(), seen = []; g.addSystem(new CutsceneSystem()); g.provide('hunt', { startedAt: 0 });
  for (const e of ['cutscene.start', 'cutscene.cue', 'cutscene.end']) g.events.on(e, (x) => seen.push([e, x]));
  const add = (id, position, facing, tags) => { const e = g.world.create(); for (const [k, v] of Object.entries({ archetype: { id }, body: { position: new THREE.Vector3(...position), height: 1.7 }, mover: { facing }, intent: Intent(), ...tags })) g.world.add(e, k, v); return e; };
  const me = add('chola_warrior', [26, 0, -24], -0.2, { localPlayer: {} });
  const join = () => people.forEach((p) => add(p.who, p.position, p.facing)); if (cast) join();
  return { g, seen, me, join, run: (s) => { for (let i = 0; i < Math.round(s * 60); i++) g.fixed(1 / 60); } };
};
{ const { g, seen, me, run } = world(), S = g.services.cutscene, total = CUTSCENES.arrival.shots.reduce((a, s) => a + s.dur, 0), I = g.world.get(me, 'intent');
  S.play('arrival'); I.move.set(0, 1); I.pressed.add('fire'); run(0.1);
  check('the player is held still', I.move.lengthSq() === 0 && !I.pressed.size && !!S.active);
  run(total - 1); check('it runs its length', !!S.active && S.active.i === CUTSCENES.arrival.shots.length - 1);
  run(2); check('and ends by itself', !S.active && seen.at(-1)[0] === 'cutscene.end' && !seen.at(-1)[1].skipped);
  check('every cue was given once', seen.filter(([e]) => e === 'cutscene.cue').length === CUTSCENES.arrival.shots.flatMap((s) => s.cues).length);
  check("the hunt's clock starts after it", Math.abs(g.services.hunt.startedAt - total) < 0.2, g.services.hunt.startedAt); }
{ const { g, seen, me, run } = world(), S = g.services.cutscene; S.play('arrival'); run(3); g.world.get(me, 'intent').skip = true; run(0.05);
  check('it can be skipped', !S.active && seen.at(-1)[1].skipped === true); }
{ const { g, seen, join, run } = world(false), S = g.services.cutscene; S.play('arrival'); run(2); const waits = S.active.t === null; join(); run(0.1); check('it waits for the cast', waits && seen[0]?.[0] === 'cutscene.start'); }
{ const { g, run } = world(false), S = g.services.cutscene; S.play('arrival'); run(13); check('and gives up without them', !S.active); }
{ const p = people.find((x) => x.who === 'ship_master').position, q = shipPoint([1.35, 1.65, 1.0]); check('ship points land where the crew stand', Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 0.01, `${p} ${q}`); }
console.log(`\n${bad} failures of ${n}`); process.exit(bad ? 1 : 0);
