// Coins, collectibles and the purse, headless (npm run test:pickups): what drops, what is taken and kept, buying and wearing; then the
// data: every thing on the first island lies on dry, free ground, every page is somewhere, everything for sale can be had.
import * as THREE from 'three';
import { Game } from '../src/core/Game.js';
import { PickupSystem } from '../src/gameplay/systems/PickupSystem.js';
import { COLLECTIBLES, KINDS, PAGES, COINS, FOOD } from '../src/content/collectibles.js';
import { COSMETICS } from '../src/content/cosmetics.js';
import * as purse from '../src/platform/purse.js';
import * as progress from '../src/platform/progress.js';
import { groundHeight, SEA } from '../src/world/island/terrain.js';

const results = [], check = (n, ok, i = '') => results.push([ok ? 'PASS' : 'FAIL', n, i]);
const disk = () => { const m = {}; return { getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; };
const TABLE = { island: [{ id: 'a.bead', kind: 'bead', at: [5, 0] }, { id: 'a.coins', kind: 'coin', at: [-6, 0], n: 6 }, { id: 'a.far', kind: 'bell', at: [40, 0] }] };
function rig(d = disk(), table = TABLE) {
  const game = new Game(), W = game.world, me = W.create(), seen = [];
  game.provide('hunt', { spec: { id: 'island' } }); game.provide('scenery', { ground: () => 0 });
  W.add(me, 'localPlayer'); W.add(me, 'health', { dead: false }); const body = W.add(me, 'body', { position: new THREE.Vector3(0, 0, 0) });
  const S = new PickupSystem({ table, store: { read: () => purse.read(d), write: (p) => purse.write(p, d), fed: (i) => purse.fed(i, d) }, random: () => 0.3 }); game.addSystem(S);
  game.events.on('pickup', (e) => seen.push(e)); const run = (s) => { for (let i = 0; i < s * 60; i++) game.fixed(1 / 60); }; run(0.1);
  return { d, game, W, me, body, S, seen, run, purse: game.services.purse, things: game.services.pickups.things };
}
{ const R = rig(); check('the island has its things', R.things.size === 3);
  R.body.position.set(4.5, 0, 0); R.run(0.1); check('a collectible is taken by walking to it, and kept', R.seen[0]?.id === 'a.bead' && R.purse.found.includes('a.bead'));
  R.body.position.set(-3.6, 0, 0); R.run(1.5); check('coins come to you', R.purse.coins === 6, String(R.purse.coins));
  const again = rig(R.d); check('next time they are gone, and the money is there', again.things.size === 1 && again.purse.coins === 6);
  const e = R.W.create(); R.W.add(e, 'quarry'); R.W.add(e, 'body', { position: new THREE.Vector3(20, 0, 0) }); R.game.events.emit('death', { id: e }); const n = R.things.size - 1; check('the dead drop coins', n >= COINS.dead[0] && n <= COINS.dead[1], String(n));
  const f = R.W.create(); R.W.add(f, 'body', { position: new THREE.Vector3(20, 0, 9) }); R.game.events.emit('death', { id: f }); check('nobody else does', R.things.size - 1 === n);
  const jar = { id: 'camp/jar' }, at = new THREE.Vector3(0, 0, 30); R.game.events.emit('scenery.burst', { thing: jar, point: at }); const m = R.things.size; R.game.events.emit('scenery.burst', { thing: jar, point: at }); R.game.events.emit('scenery.burst', { thing: { id: 'camp/jar', gen: 1 }, point: at });
  check('a jar pays once, its pieces not at all', m > n + 1 && R.things.size === m); }
{ const T = { island: [{ id: 'a.food', kind: 'food', at: [5, 0], ...FOOD.pepper }] }, R = rig(undefined, T); R.body.position.set(4.5, 0, 0); R.run(0.1);
  check('food is found, and there again until it has been cooked', R.seen[0]?.kind === 'food' && rig(R.d, T).things.size === 1);
  progress.save(progress.feed(progress.load(R.d), 'island', 25), R.d); R.purse.earn(3); check('then it is gone, and the purse leaves that alone', rig(R.d, T).things.size === 0 && progress.load(R.d).fed.island === 25); }
{ const R = rig(); R.game.services.cutscene = { active: {} }; R.body.position.set(5, 0, 0); R.run(0.5); check('nothing is taken during a scene', !R.seen.length); }
{ const R = rig(), id = 'garland_marigold', c = COSMETICS.find((x) => x.id === id); check('too poor: no', !R.purse.buy(id) && !R.purse.wear(id)); R.purse.earn(c.price + 3);
  check('bought once, paid once', R.purse.buy(id) && !R.purse.buy(id) && R.purse.coins === 3); check('on, and off again', R.purse.wear(id) && R.purse.worn.neck === id && R.purse.wear(id) && !R.purse.worn.neck); }
{ const d = disk(); progress.save({ islands: { island: { cleared: true } }, last: 'island' }, d); const R = rig(d); R.purse.earn(5); check('the rest of the progress is left alone', progress.load(d).islands.island.cleared && progress.load(d).purse.coins === 5);
  R.game.events.emit('hunt.won', {}); progress.save(progress.record(progress.load(d), 'island', {}), d); await null; check('a finished island pays, and doesn\'t cost you the purse', progress.load(d).purse?.coins === 5 + COINS.finish && progress.load(d).last === 'island'); }
{ const all = Object.values(COLLECTIBLES).flat(), ids = all.map((c) => c.id); check('ids are unique, kinds known', new Set(ids).size === ids.length && all.every((c) => KINDS[c.kind]));
  const wet = COLLECTIBLES.island.filter((c) => groundHeight(...c.at) < SEA + 0.25).map((c) => c.id); check('all of it on dry ground', !wet.length, wet.join(' '));
  const full = COLLECTIBLES.second.length && COLLECTIBLES.third.length && COLLECTIBLES.king.length, pages = all.filter((c) => c.kind === 'page').map((c) => c.page);
  check('pages in order, none twice', new Set(pages).size === pages.length && pages.every((p) => PAGES[p]) && (!full || pages.length === PAGES.length)); check('pages fit their panel', PAGES.every((p) => p.text.length < 230), String(Math.max(...PAGES.map((p) => p.text.length))));
  if (full) for (const c of COSMETICS.filter((x) => x.need)) check(`${c.id} can be had`, purse.total(c.need.kind) >= c.need.n); check('cosmetics: a price or a need', COSMETICS.every((c) => (c.price > 0) !== !!c.need && c.slot && c.look)); }
for (const [s, n, i] of results) console.log(s, n, i ? `(${i})` : '');
const bad = results.filter((r) => r[0] === 'FAIL').length; console.log(`${bad} failures of ${results.length}`); process.exit(bad ? 1 : 0);
