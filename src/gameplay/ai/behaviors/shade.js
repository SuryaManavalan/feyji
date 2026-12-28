// Those who live in the dark: a fighter (fighter.js) that hates the light of the level's fires (service 'fires', FireSystem). Where there is none, a plain fighter.
//   edge     the player stands in light: it goes round just outside of it and waits             --the player stands in the dark--> chase; or, out of patience, --> attack
//   dazzled  a lamp lit beside it, or a flame carried right up to it: it stands blind for that long (event npc.open: blows hurt more)   ----> edge
// bold: it comes into the light all the same. snuff {time, hurt, angry}: it goes from lamp to lamp and puts them out: `time` s at each (events npc.windup, npc.open); more
// than `hurt` damage meanwhile stops it, and either way it turns on the player for `angry` s.
import * as THREE from 'three';
import * as fighter from './fighter.js';
import { steer, stop, lookAt, dropAhead, rand } from '../steer.js';

export const defaults = { ...fighter.defaults, off: 2.2, caught: 2.7, blind: 1.3, sight: 5, bold: false, snuff: null, dare: [2.5, 6] };        // m outside the light; m at which a flame dazzles; for s; s before it can again; dare: s it waits outside a flame's light (not a lamp's) before it shuts its eyes and rushes in
export const initial = 'calm';
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), _g = new THREE.Vector3();

function snuff({ game, id, I, B, body }, F) {
  const M = B.mem, c = B.cfg, H = game.world.get(id, 'health');
  const lamp = M.lamp?.lit ? M.lamp : (M.lamp = F.list.filter((f) => f.lamp && f.lit).sort((a, b) => flat(a.p, body.position) - flat(b.p, body.position))[0]); if (!lamp) return null;
  if (flat(lamp.p, body.position) > 1.7) { M.at = null; steer(game, id, lamp.p, { arrive: 1.2 }); return 'snuff'; }
  stop(I); lookAt(I, body, lamp.p);
  if (M.at == null) { M.at = B.time; M.hp = H.hp; B.openUntil = B.time + c.snuff.time; game.events.emit('npc.windup', { id, dur: c.snuff.time }); }
  const stopped = M.hp - H.hp > c.snuff.hurt; if (!stopped && B.time - M.at < c.snuff.time) return 'snuff';
  if (!stopped) game.systemOf('FireSystem').set(game, lamp, false);
  M.at = null; M.lamp = null; M.sign = B.time; M.angry = B.time + c.snuff.angry; return 'chase';
}
export function update(ctx) {
  const { game, id, I, B, P, body } = ctx, F = game.services.fires, c = B.cfg, M = B.mem, t = B.time - B.since, tb = P.target != null ? game.world.get(P.target, 'body') : null;
  if (!F || !tb || B.state === 'calm') return fighter.update(ctx);
  if (B.state === 'snuff' || (c.snuff && B.time > (M.angry ?? 0) && B.state !== 'attack' && F.lit > 0)) { const s = snuff(ctx, F); if (s) return s; if (B.state === 'snuff') return 'chase'; }
  if (c.bold) return fighter.update(ctx);
  if (F.torch > 0 && P.dist < c.caught && B.state !== 'attack' && B.time > (M.seen ?? 0) && !M.dazzle && B.state !== 'dazzled') { M.dazzle = c.blind; M.seen = B.time + c.sight; }
  if (M.dazzle) { M.blind = M.dazzle; M.dazzle = null; M.sign = B.time; const cb = ctx.cb; if (cb) cb.attack = null; B.openUntil = B.time + M.blind; game.events.emit('npc.open', { id, dur: M.blind }); if (B.state === 'dazzled') B.since = B.time; stop(I); return 'dazzled'; }
  if (B.state === 'dazzled') { stop(I); I.held.add('crouch'); return t < M.blind ? 'dazzled' : 'edge'; }
  const light = F.at(tb.position);
  if (B.state === 'edge') {
    if (!light) return 'chase';
    M.sign = B.time; if (game.world.get(P.target, 'health')?.dead) return 'calm';
    // tired of waiting: in it goes, for the flame. Not to a lamp: that light is too strong
    if (M.dareFrom !== B.since) { M.dareFrom = B.since; M.dare = c.dare[0] + rand(B.nav) * (c.dare[1] - c.dare[0]); }
    const lamp = F.list.some((f) => f.lit && flat(f.p, tb.position) < f.r); let busy = 0; for (const [o, b] of game.world.query('brain')) if (o !== id && b.state === 'attack') busy++;
    if (!lamp && t > M.dare && busy < c.crowd && P.dist < 9) return 'attack';
    // round the light that the player stands in: a lamp's, else the flame's
    const L = F.list.find((f) => f.lit && flat(f.p, tb.position) < f.r), o = L?.p ?? tb.position, r = (L?.r ?? F.spec.light) + c.off, d = flat(o, body.position);
    const a = Math.atan2(body.position.x - o.x, body.position.z - o.z) + (id % 2 ? 0.35 : -0.35), face = Math.atan2(tb.position.x - body.position.x, tb.position.z - body.position.z);
    _g.set(o.x + Math.sin(a) * r, body.position.y, o.z + Math.cos(a) * r);
    if (dropAhead(game, body, Math.atan2(_g.x - body.position.x, _g.z - body.position.z), body.radius + 0.7, 1.5)) stop(I); else steer(game, id, _g, { speed: d < r - 1 ? 0.8 : 0.4, face, arrive: 0.4 });
    lookAt(I, body, tb.position); return 'edge';
  }
  if (light && B.state !== 'attack') return 'edge';
  return fighter.update(ctx);
}
