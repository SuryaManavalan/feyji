// Talking to people (simulation). Anyone with a `talk` component {tree, post, seen, near, barkAt} can be spoken to; the words
// are data (content/dialogue.js). State is the 'dialogue' service:
//   focus   who a press of `interact` would speak to (in front of the player, within REACH), or null
//   active  the talk going on: {id, who (the player), tree, nodeId, node, page, text, options: [{text, option}] | null (only on a node's
//           last page), n (counts up with every new text)}, or null
//   flags   everything `set` so far
// A talk moves on by Intent.talk: 'next' (the next page, the next node, or the end), {choose: i} (index into options), 'leave'.
// What is typed out, spoken or skipped is presentation (ui/DialogueView.js) and unknown here.
// While it lasts both face each other, the player's hands are empty and their other actions are held back. It breaks off when the player is hurt, dies or is
// moved away. People without a talk stand at their post, follow a player nearby with their eyes and call out (`barks`).
// Events: dialogue.start {id, who}, dialogue.line {id, text}, dialogue.end {id, who, reason: 'done' | 'left' | 'broken'}, bark {id, text},
// dialogue.effect {who, kind, value}
import { DIALOGUE } from '../../content/dialogue.js';

export const REACH = { talk: 2.6, cone: 60, drop: 4.2, height: 1.3 };               // m, degrees either side of the aim, m, m
export const LOOK = { near: 6, turn: 60 };                                       // m; degrees off their post they follow with their eyes
export const BARK = { near: 4.5, again: 8, every: 28, gap: 5 };                       // m to call out, m away to be able to again, s for one, s between any

const list = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const within = (v, [lo, hi]) => v >= (lo ?? -Infinity) && v <= (hi ?? Infinity);

// condition name -> (value asked for, {hunt, flags, health, equipment}) -> holds?
export const CONDITIONS = {
  phase: (v, { hunt }) => list(v).includes(hunt?.phase === 'dead' ? hunt.resume : hunt?.phase),
  killed: (v, { hunt }) => within(hunt?.killed ?? 0, v),
  left: (v, { hunt }) => within(hunt ? hunt.total - hunt.killed : 0, v),
  flag: (v, { flags }) => list(v).every((f) => flags.has(f)),
  not: (v, { flags }) => !list(v).some((f) => flags.has(f)),
  island: (v, { hunt }) => list(v).includes(hunt?.spec?.id),
  hurt: (v, { health }) => (!!health && health.hp < health.max * 0.6) === v,
  low: (v, { equipment }) => Object.entries(v).every(([k, n]) => (equipment?.ammo?.[k] ?? 0) < n),
};
export const EFFECTS = {
  heal: (n, { health }) => { if (health) health.hp = Math.min(health.max, health.hp + n); },
  feed: (n, { health }) => { if (health) { health.max += n; health.hp = health.max; } },
  shop: () => {},                                                         // the view opens it (ui/Shop.js)
  ammo: (kinds, { equipment }) => { for (const [k, n] of Object.entries(kinds)) if (equipment) equipment.ammo[k] = (equipment.ammo[k] ?? 0) + n; },
};
export const holds = (cond, ctx) => Object.entries(cond ?? {}).every(([k, v]) => CONDITIONS[k](v, ctx));
const any = (L) => L[Math.floor(Math.random() * L.length)];

export class DialogueSystem {
  phase = 'sim';
  constructor(trees = DIALOGUE) { this.trees = trees; }
  init(game) {
    this.S = game.provide('dialogue', { focus: null, active: null, flags: new Set() });
    this.barkAt = -99;
    game.events.on('health.change', ({ id, amount }) => { if (this.S.active?.who === id && amount > 0) this.end(game, 'broken'); });
    game.events.on('friend.hit', ({ id }) => {
      if (this.S.active?.id === id) return;
      const T = game.world.get(id, 'talk'), lines = T && this.trees[T.tree].hurt;
      if (lines && game.time - (T.hurtAt ?? -9) > 1.5) { T.hurtAt = game.time; this.bark(game, id, any(lines)); }
    });
  }
  ctx(game, who) { const W = game.world; const own = this.S.flags, Q = game.services.quest?.flags; return { hunt: game.services.hunt, flags: Q ? { has: (f) => own.has(f) || Q.has(f) } : own, health: W.get(who, 'health'), equipment: W.get(who, 'equipment') }; }

  // ---- one talk
  begin(game, who, id) {
    const T = game.world.get(id, 'talk'), tree = this.trees[T.tree], entry = tree.start.find((e) => holds(e.if, this.ctx(game, who)));
    if (!entry) return;
    this.S.active = { id, who, tree, talk: T, n: 0, held: game.world.get(who, 'equipment')?.held ?? null, down: false };
    game.events.emit('dialogue.start', { id, who });
    this.go(game, entry.to);
  }
  apply(game, x) {
    for (const f of list(x.set)) this.S.flags.add(f);
    for (const [kind, value] of Object.entries(x.do ?? {})) {
      EFFECTS[kind](value, this.ctx(game, this.S.active.who));
      game.events.emit('dialogue.effect', { who: this.S.active.who, kind, value });
    }
  }
  go(game, to) {
    const A = this.S.active;
    if (to == null) { this.end(game, 'done'); return; }
    A.nodeId = to; A.node = A.tree.nodes[to]; A.page = 0;
    this.apply(game, A.node);
    this.show(game);
  }
  show(game) {
    const A = this.S.active, pages = list(A.node.say), last = A.page >= pages.length - 1;
    A.text = pages[A.page]; A.n++;
    A.options = last && A.node.options ? A.node.options.filter((o) => holds(o.if, this.ctx(game, A.who)) && !(o.once && A.talk.seen.has(o.to ?? o.text)))
      .map((o) => ({ text: o.text, option: o })) : null;
    game.events.emit('dialogue.line', { id: A.id, text: A.text });
  }
  step(game, act) {
    const A = this.S.active;
    if (act === 'leave') { this.end(game, 'left'); return; }
    if (act === 'next') {
      if (A.page < list(A.node.say).length - 1) { A.page++; this.show(game); } else if (!A.options) this.go(game, A.node.to);
      return;
    }
    const o = A.options?.[act?.choose]?.option;
    if (!o) return;
    A.talk.seen.add(o.to ?? o.text);
    this.apply(game, o);
    this.go(game, o.to);
  }
  end(game, reason) {
    const A = this.S.active; if (!A) return;
    const I = game.world.get(A.who, 'intent'); if (I && A.held) I.equip = A.held;            // and the weapon back up
    this.S.active = null; A.talk.barkAt = game.time;                               // no calling after someone who just left
    game.events.emit('dialogue.end', { id: A.id, who: A.who, reason });
  }

  // ---- everyone, every step
  bark(game, id, text) { this.barkAt = game.time; game.world.get(id, 'talk').barkAt = game.time; game.events.emit('bark', { id, text }); }
  focus(game, who, body, I) {
    let best = null, score = Infinity;
    for (const [id, , b] of game.world.query('talk', 'body')) {
      const dx = b.position.x - body.position.x, dz = b.position.z - body.position.z, d = Math.hypot(dx, dz);
      if (d > REACH.talk || Math.abs(b.position.y - body.position.y) > REACH.height) continue;
      const off = Math.abs(wrap(Math.atan2(dx, dz) - I.aimYaw)) * 180 / Math.PI;
      if (off > REACH.cone && d > 0.9) continue;
      if (d + off / 40 < score) { score = d + off / 40; best = id; }
    }
    return best;
  }
  update(game) {
    if (game.services.cutscene?.active) { this.S.focus = null; return; }
    const W = game.world, S = this.S, P = W.first('localPlayer', 'body', 'intent');
    if (S.active && !(W.has(S.active.id, 'talk') && W.has(S.active.who, 'intent') && !W.get(S.active.who, 'health')?.dead)) this.end(game, 'broken');
    if (P) {
      const [who, , body, I] = P, m = W.get(who, 'mover'), act = I.talk; I.talk = null;
      if (S.active) {
        const b = W.get(S.active.id, 'body');
        if (b.position.distanceTo(body.position) > REACH.drop) this.end(game, 'broken'); else if (act) this.step(game, act);
      } else {
        const busy = W.get(who, 'health')?.dead || m?.mantling || m?.stagger || m?.sliding || !body.grounded || W.get(who, 'dragging')?.thing || W.get(who, 'combat')?.attack || I.held.has('aim');
        S.focus = busy ? null : this.focus(game, who, body, I);
        if (S.focus != null && I.pressed.has('interact')) { I.pressed.delete('interact'); this.begin(game, who, S.focus); }
      }
      if (S.active) {                                                           // listening: stand still, face them
        S.focus = null;
        const b = W.get(S.active.id, 'body');
        I.move.set(0, 0); I.held.clear(); I.pressed.clear(); I.equip = undefined;
        if (!S.active.down) { S.active.down = true; if (S.active.held) I.equip = null; }             // nobody talks behind a raised spear
        if (m) { m.sprinting = m.sprintLatched = false; this.face(m, Math.atan2(b.position.x - body.position.x, b.position.z - body.position.z)); }
      }
    }
    for (const [id, T, body, I, m] of W.query('talk', 'body', 'intent', 'mover')) this.stand(game, id, T, body, I, m, P);
  }
  // turn on the spot toward a yaw, in small steps of the feet
  face(m, yaw) { if (!m.turnAnim && Math.abs(wrap(yaw - m.facing)) > 0.12) m.facing = wrap(m.facing + wrap(yaw - m.facing) * 0.09); }
  stand(game, id, T, body, I, m, P) {
    const talking = this.S.active?.id === id;
    let yaw = T.post.facing, pitch = 0;
    if (P) {
      const [who, , pb] = P, dx = pb.position.x - body.position.x, dz = pb.position.z - body.position.z, d = Math.hypot(dx, dz), level = Math.abs(pb.position.y - body.position.y) < 2;
      const to = Math.atan2(dx, dz), seen = Math.abs(wrap(to - T.post.facing)) < LOOK.turn * Math.PI / 180;
      if (talking || (d < LOOK.near && level && seen)) { yaw = to; pitch = Math.atan2(pb.position.y + (pb.height ?? 1.7) - body.position.y - (body.height ?? 1.7), Math.max(d, 0.6)) * 180 / Math.PI; }
      if (talking) this.face(m, to);
      if (d > BARK.again) T.near = false;
      else if (d < BARK.near && level && !T.near && !this.S.active && !W_dead(game, who)) {
        T.near = true;
        if (game.time - T.barkAt > BARK.every && game.time - this.barkAt > BARK.gap) {
          const b = (this.trees[T.tree].barks ?? []).find((x) => holds(x.if, this.ctx(game, who)));
          if (b) this.bark(game, id, any(b.lines));
        }
      }
      // people take up room: walking into one slides you round them
      const min = body.radius + pb.radius + 0.04;
      const along = game.world.get(id, 'companion'); if (along) { if (d < min && level && d > 1e-4 && !along.helping) { body.position.x -= dx / d * (min - d); body.position.z -= dz / d * (min - d); } }      // whoever comes along gives way, the player isn't shoved
      else if (d < min && level && d > 1e-4) { pb.position.x += dx / d * (min - d); pb.position.z += dz / d * (min - d); }
    }
    if (W_along(game, id)) return;                                            // coming along: CompanionSystem moves them
    if (!talking) this.face(m, T.post.facing);
    I.aimYaw = yaw; I.aimPitch = pitch;
    // back to the post if something moved them
    const ox = T.post.at.x - body.position.x, oz = T.post.at.z - body.position.z;
    if (Math.hypot(ox, oz) > 0.02) { body.position.x += ox * 0.1; body.position.z += oz * 0.1; }
  }
}
const W_along = (game, id) => game.world.has(id, 'companion') && game.services.dialogue.active?.id !== id;
const W_dead = (game, id) => !!game.world.get(id, 'health')?.dead;
