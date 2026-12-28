// Who speaks up, and when: cannibals call out as their state changes (CALLS) and scream when hurt (PAIN, CRIES), the player's character remarks on the hunt
// (REMARKS; content/voices.js). Reads simulation events only.
import { CALLS as C, CRIES, PAIN, REMARKS, VOICES } from '../../content/voices.js';

const any = (L) => L[Math.floor(Math.random() * L.length)];
// what a change of state gives them to shout about
export const callFor = (from, to) => (to === 'attack' ? 'attack' : from === 'calm' && to !== 'calm' ? 'notice' : from && from !== 'calm' && to === 'calm' ? 'lost' : null);

export class VoiceSystem {
  phase = 'ui';
  init(game) {
    this.last = new Map(); this.any = -9; this.queue = []; this.later = []; this.pained = new Map(); this.warm = false;
    game.events.on('npc.state', ({ id, from, to }) => { const k = callFor(from, to); if (k) this.call(game, id, k); });
    game.events.on('health.change', (e) => { if (e.amount > 0 && e.hp > 0 && game.world.get(e.id, 'npc')) this.pain(game, e); });
    game.events.on('death', ({ id }) => { this.later = this.later.filter((l) => l.id !== id); if (game.world.get(id, 'npc')) this.cry(game, id, 'death'); else game.services.voices?.lines.get(id)?.stop(); });
    for (const e of ['bark', 'quest.say']) game.events.on(e, ({ id, text }) => { const b = game.world.get(id, 'body'); if (b) game.services.voices?.say(text, this.voiceOf(game.world, id, 'elder'), { id, point: this.mouth(b), gain: C.gain, ref: C.ref, range: C.range }); });   // DialogueSystem
    for (const [e, r] of Object.entries(REMARKS)) game.events.on(e, () => {
      const id = game.world.first('localPlayer', 'archetype')?.[0]; if (id == null) return;
      const text = any(r.lines); this.queue.push({ at: game.time + r.after, id, text });
      game.services.voices?.prepare(text, 'warrior');
    });
  }
  // a hit always gets a cry, bigger for a bigger hit; and some of them find it funny
  pain(game, { id, amount, zone }) {
    const t = game.time; if (t - (this.pained.get(id) ?? -9) < PAIN.every) return;
    this.pained.set(id, t); this.later = this.later.filter((l) => l.id !== id);
    this.cry(game, id, zone === 'head' || amount >= PAIN.heavy ? 'heavy' : 'light');
    if (Math.random() < PAIN.laugh.chance) this.later.push({ id, at: t + PAIN.laugh.after, mood: 'laugh' });
  }
  cry(game, id, mood) {
    const W = game.world, body = W.get(id, 'body'); if (!body || (game.services.sfx?.distance(body.position) ?? 0) > PAIN.range) return;
    this.last.set(id, game.time);
    return game.services.voices?.cry(mood, this.voiceOf(W, id, 'cannibal_islander'), { id, point: this.mouth(body), gain: PAIN.gain[mood], ref: PAIN.ref, range: PAIN.range });
  }
  call(game, id, kind) {
    const S = game.services.voices, W = game.world, body = W.get(id, 'body'), t = game.time, k = C[kind];
    if (!S || !body || W.get(id, 'health')?.dead || (game.services.sfx?.distance(body.position) ?? 0) > C.range) return;
    if (t - (this.last.get(id) ?? -99) < C.every || t - this.any < C.quiet || Math.random() > k.chance) return;
    this.last.set(id, t); this.any = t;
    if (Math.random() < (k.cry ?? 0)) { this.cry(game, id, kind); return; }
    if (Math.random() < (k.laugh ?? 0)) this.later.push({ id, mood: 'laugh', after: true, at: t + 0.3 });
    S.say(any(k.lines), this.voiceOf(W, id, 'cannibal_islander'), { id, point: this.mouth(body), gain: C.gain, ref: C.ref, range: C.range });
  }
  voiceOf(W, id, other) { const a = W.get(id, 'archetype')?.id; return a in VOICES ? a : other; }
  mouth(body) { return { x: body.position.x, y: body.position.y + (body.height ?? 1.8) * 0.9, z: body.position.z }; }
  update(game) {
    const S = game.services.voices; if (!S) return;
    if (!this.warm && game.services.sfx?.ctx) {                                          // shouts have to come at once: render them early
      const who = new Set([...game.world.query('brain')].map(([id]) => this.voiceOf(game.world, id, 'cannibal_islander')));
      if (who.size) { this.warm = true; for (const v of who) for (const m of Object.keys(CRIES)) S.stock(m, v); for (const k of Object.values(C)) for (const l of k.lines ?? []) S.prepare(l, 'cannibal_islander'); }
    }
    for (const l of [...this.later]) {                                                      // laughs: a moment after the blow, or when the line is said
      const said = l.after && S.lines.get(l.id); if (l.at > game.time || (said && !said.done())) continue;
      this.later.splice(this.later.indexOf(l), 1);
      if (!game.world.get(l.id, 'health')?.dead) this.cry(game, l.id, l.mood);
    }
    const due = this.queue.findIndex((q) => q.at <= game.time);
    if (due < 0) return;
    const [q] = this.queue.splice(due, 1);
    if (game.world.get(q.id, 'body') && !game.world.get(q.id, 'health')?.dead) S.say(q.text, this.voiceOf(game.world, q.id, 'warrior'), { id: q.id });
  }
}
