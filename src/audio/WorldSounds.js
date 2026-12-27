// Footsteps, landings and slides on whatever is underfoot, and blows on and breaking of materials (content/audio.js WORLD).
// Reads simulation state, the animators' gait phase and events; changes nothing.
import * as THREE from 'three';
import { MATERIAL_SOUNDS, TAKES, WORLD } from '../content/audio.js';
import { destructible } from '../content/destructibles.js';
import { footfall } from './gait.js';

const _p = new THREE.Vector3(), FEET = ['LeftFoot', 'RightFoot'];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

// what is under p: a GROUNDS name
export function groundAt(game, p) {
  const land = game.services.land, water = game.services.water;
  if (water && p.y < water.level + 0.05) return 'water';
  const c = game.services.physics?.raycastDown(p.x, p.y + 0.4, p.z, 1.2)?.collider, thing = c?.thing ?? c?.body?.data;
  if (thing) return MATERIAL_SOUNDS[thing.mat ?? destructible(thing.id).mat]?.[2] ?? 'dirt';
  return !c || c.height ? land?.surface(p.x, p.z) ?? 'dirt' : 'stone';                  // bare colliders: the temple terrace
}

export class WorldSounds {
  phase = 'ui';
  init(game) {
    this.gaits = new Map(); this.last = {}; this.thudAt = -9;
    const on = (e, f) => game.events.on(e, (x) => { if (game.services.sfx?.ok()) f(x); }), S = () => game.services.sfx;
    const mine = (id) => game.world.has(id, 'localPlayer'), at = (id) => game.world.get(id, 'body')?.position;
    on('jump.takeoff', ({ id }) => this.step(game, id, 0.9));
    on('land', ({ id, speed = 0 }) => {
      const L = WORLD.land, p = at(id); if (!p || speed < L.min) return;
      const k = clamp((speed - L.min) / (L.hard - L.min));
      this.step(game, id, L.gain * (0.8 + 0.6 * k), 0.8 - 0.12 * k); this.step(game, id, L.gain * 0.6, 0.95, 0.035);                  // both feet, not quite together
    });
    on('slide.start', ({ id }) => { const p = at(id); if (p) S().playAt('slide', p, { gain: WORLD.slide * (mine(id) ? 1 : WORLD.step.others), ...near(WORLD.step) }); });
    on('scenery.hit', ({ mat, point, power, blocked }) => this.material('hit', mat, point, WORLD.hit, blocked ? WORLD.hit.blocked : 0.6 + 0.4 * power, blocked ? 1.12 : 1));
    on('scenery.burst', ({ mat, point, size = 0.5 }) => this.material('break', mat, point, WORLD.burst, clamp(0.55 + 0.45 * size, 0.5, 1), clamp(1.22 - 0.22 * size, 0.8, 1.2)));
    on('scenery.thud', ({ mat, point, energy }) => {
      const T = WORLD.thud; if (Math.abs(game.time - this.thudAt) < T.every) return;                                                // a heap of rubble lands as a rattle, not a wall
      this.thudAt = game.time; const k = clamp(Math.sqrt(energy / T.energy)); this.material('hit', mat, point, T, 0.25 + 0.75 * k, 1.15 - 0.35 * k);
    });
    on('ground.strike', ({ point }) => S().playAt('dig', point, { gain: WORLD.dig, ...near(WORLD.hit) }));
    on('ammo.found', ({ id }) => { if (mine(id)) S().play('found', { at: 0.08, gain: WORLD.found }); });
    this.sfx = S;
  }
  // a take other than the last one
  take(set, n) { const l = this.last[set] ?? -1; let k = Math.floor(Math.random() * (l < 0 ? n : n - 1)); if (l >= 0 && k >= l) k++; this.last[set] = k; return set + k; }
  material(kind, mat, point, W, gain, rate) {
    const M = MATERIAL_SOUNDS[mat]; if (!M) return;
    this.sfx().playAt(this.take(`${kind}_${M[0]}`, TAKES[kind]), point, { gain: gain * W.gain, rate: M[1] * rate * (0.95 + Math.random() * 0.1), ...near(W) });
  }
  step(game, id, level, rate = 1, delay = 0, p = game.world.get(id, 'body')?.position) {
    const W = WORLD.step; if (!p) return;
    if (!game.world.has(id, 'localPlayer')) { if (this.sfx().distance(p) > W.range) return; level *= W.others; }
    this.sfx().playAt(this.take(`step_${groundAt(game, p)}`, TAKES.step), p, { at: delay, gain: level * W.gain * (0.85 + Math.random() * 0.3), rate: rate * (0.94 + Math.random() * 0.12), ...near(W) });
  }
  update(game, dt) {
    const sfx = game.services.sfx, W = game.world, F = WORLD.step;
    if (!sfx?.ok() || game.loop.paused) return;
    for (const id of this.gaits.keys()) if (!W.has(id, 'animator')) this.gaits.delete(id);
    for (const [id, A, body] of W.query('animator', 'body')) {
      const from = this.gaits.get(id) ?? A.phase, v = body.velocity, speed = Math.hypot(v.x, v.z), m = W.get(id, 'mover');
      this.gaits.set(id, A.phase);
      const foot = footfall(from, A.phase, speed);
      if (foot < 0 || !body.grounded || m?.sliding || speed < 0.35 || W.get(id, 'health')?.dead || sfx.distance(body.position) > F.range) continue;
      const bone = W.get(id, 'model')?.bones?.[FEET[foot]];
      if (bone) bone.getWorldPosition(_p).setY(body.position.y); else _p.copy(body.position);
      this.step(game, id, (F.walk + (1 - F.walk) * clamp((speed - F.run / 2) / (F.sprint - F.run / 2))) * (m?.crouched ? F.crouch : 1), 1, 0, _p);
    }
  }
}
const near = (W) => ({ ref: W.ref, range: W.range });
