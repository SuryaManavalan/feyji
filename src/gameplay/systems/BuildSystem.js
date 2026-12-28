// Building sites (content/sites.js): pieces are dragged to a site (DragSystem) and set in when let go within reach.
// Service 'build': {sites: Map(id -> {id, spec, base (placement), slots: [{spec, p, q, piece, t}], done, locked}), slotFor(thing), loose(id): that piece where it is now}.
//   locked: a game mode may set a reason (text); the site takes no pieces meanwhile (the hunt does, until all are dead).
// Events: build.placed {site, slot, by} when a piece has come to rest in its slot, build.complete {site, by} after the last.
// Pieces the sites need can't be lost: one that ends up in the sea or out of the world is put back where it started.
import * as THREE from 'three';
import { SITES } from '../../content/sites.js';

const TIME = { lift: 1.0, lower: 0.75 }, CLEAR = 0.12;                // s; m between the slab and the foot before it is lowered
const _p = new THREE.Vector3();

// foot and head of a piece, in the world
const ends = (t) => [0, 1].map((k) => {
  const e = new THREE.Vector3(0, k * t.model.max[1], 0);
  return t.body ? e.sub(t.com).multiplyScalar(t.scale).applyQuaternion(t.body.quaternion).add(t.body.position) : e.multiplyScalar(t.scale).applyQuaternion(t.q).add(t.p);
});

export class BuildSystem {
  phase = 'sim';
  constructor(sites = SITES) { this.specs = sites; }
  init(game) {
    this.state = game.provide('build', { sites: new Map(), slotFor: (thing) => this.slotFor(thing), loose: (id) => [...this.pieces].find((t) => t.id === id) ?? game.services.scenery?.placements().find((t) => t.id === id) ?? null });
    this.homes = new Map(); this.pieces = new Set();
    game.events.on('drag.end', ({ id, thing, reason }) => { if (reason === 'release') this.drop(game, id, thing); });
    game.events.on('debris.add', ({ thing }) => { if (thing.gen === 0 && this.homes.has(thing.id)) this.pieces.add(thing); });
  }
  // once the level stands
  open(game) {
    const S = game.services.scenery;
    if (!S) return false;
    const here = new Set(S.placements().map((t) => t.id));
    for (const [id, spec] of Object.entries(this.specs)) {
      if (!spec.slots.every((s) => here.has(s.accepts))) continue;                        // several sites share a base: only the one whose pieces are in this level
      const base = S.placements().find((t) => t.id === spec.base);
      if (!base || (game.services.level?.site && game.services.level.site !== id)) continue;      // a level names the one it is about
      const slots = spec.slots.map((s) => ({ spec: s, piece: null, t: null,
        p: new THREE.Vector3(...s.at).multiplyScalar(base.scale).applyQuaternion(base.q).add(base.p),
        q: base.q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, THREE.MathUtils.degToRad(s.yaw ?? 0))) }));
      this.state.sites.set(id, { id, spec, base, slots, done: false, locked: null });
      for (const s of spec.slots) { const t = S.placements().find((x) => x.id === s.accepts); if (t) this.homes.set(s.accepts, { p: t.p.clone(), q: t.q.clone() }); }
    }
    return true;
  }
  // the open slot a thing belongs in: {site, slot, dist (m, flat, from its nearer end), ready, waits: what has to be set first, if anything} or null
  slotFor(thing) {
    let best = null;
    for (const site of this.state.sites.values()) for (const slot of site.slots) {
      if (slot.piece || slot.spec.accepts !== thing.id || thing.gen) continue;
      const p = thing.body?.position ?? thing.p, under = slot.spec.after && site.slots.find((s) => s.spec.name === slot.spec.after), waits = under && !(under.piece && !under.t) ? under.spec.label : null, dist = Math.min(...ends(thing).map((e) => Math.hypot(e.x - slot.p.x, e.z - slot.p.z)));
      if (!best || dist < best.dist) best = { site, slot, dist, ready: dist < slot.spec.reach && Math.abs(p.y - slot.p.y) < 1.6 && !site.locked && !waits, waits };
    }
    return best;
  }
  drop(game, id, thing) {
    const f = this.slotFor(thing);
    if (!f?.ready || thing.body.holders?.size) return;
    const b = thing.body, top = thing.model.max[1] * thing.scale;
    thing.seated = true;                                             // out of the physics while it is lifted in
    game.service('physics').remove(b);
    b.world = null; b.sleeping = false; b.velocity.set(0, 0, 0); b.angular.set(0, 0, 0);
    const off = thing.com.clone().multiplyScalar(thing.scale).applyQuaternion(f.slot.q);
    f.slot.piece = thing;
    f.slot.t = { t: 0, by: id, from: b.position.clone(), fromQ: b.quaternion.clone(), to: f.slot.p.clone().add(off), depth: Math.max(0.05, Math.min(top, f.site.base.p.y + f.site.base.model.max[1] * f.site.base.scale - f.slot.p.y)) + CLEAR };
    game.events.emit('build.start', { site: f.site.id, slot: f.slot.spec.name, by: id });
  }
  update(game, h) {
    if (!this.ready && !(this.ready = this.open(game))) return;
    for (const site of this.state.sites.values()) for (const slot of site.slots) if (slot.t) this.lower(game, site, slot, h);
    const sea = game.services.water?.level ?? -Infinity;
    for (const t of this.pieces) {
      if (t.gone || t.seated) { this.pieces.delete(t); continue; }
      const p = t.body.position;
      if (p.y > sea - 0.1 && p.y > -30 && Number.isFinite(p.x)) continue;
      const home = this.homes.get(t.id), b = t.body;
      b.quaternion.copy(home.q); b.prevQ.copy(home.q);
      b.position.copy(t.com).multiplyScalar(t.scale).applyQuaternion(home.q).add(home.p); b.position.y += 0.1; b.prev.copy(b.position);
      b.velocity.set(0, 0, 0); b.angular.set(0, 0, 0); b.sync(); b.wake();
      game.events.emit('build.returned', { thing: t });
    }
  }
  // up and upright over the socket, then down into it
  lower(game, site, slot, h) {
    const a = slot.t, t = slot.piece, b = t.body;
    a.t += h;
    b.prev.copy(b.position); b.prevQ.copy(b.quaternion);
    const e = THREE.MathUtils.smootherstep(a.t / TIME.lift, 0, 1), k = Math.min(1, Math.max(0, (a.t - TIME.lift) / TIME.lower));
    b.position.lerpVectors(a.from, _p.copy(a.to).setY(a.to.y + a.depth), e);
    b.position.y += Math.sin(Math.PI * e) * 0.15 - a.depth * k * k;
    b.quaternion.slerpQuaternions(a.fromQ, slot.q, Math.min(1, e * 1.15));
    b.sync();
    if (k < 1) return;
    slot.t = null;
    b.position.copy(a.to); b.quaternion.copy(slot.q); b.prev.copy(a.to); b.prevQ.copy(slot.q); b.sync(); b.sleeping = true;
    for (const c of b.colliders) { c.body = null; c.thing = t; game.service('physics').add(c); }      // part of the building now
    game.events.emit('scenery.thud', { mat: t.mat, point: slot.p.clone().setY(slot.p.y + a.depth - CLEAR), energy: 900 });
    game.events.emit('build.placed', { site: site.id, slot: slot.spec.name, by: a.by });
    if (site.slots.every((s) => s.piece && !s.t)) { site.done = true; game.events.emit('build.complete', { site: site.id, by: a.by }); }
  }
}
