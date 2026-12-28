// What the story HUD says and when (plain logic, no DOM: ui/StoryHud.js draws it, tests/story.mjs reads it).
// StepLine: the one thing to do now. A finished step is ticked off for TICK s before the next one comes; steps that end in between are passed over.
// Notes: big lines in the middle of the screen, one at a time, each for as long as it takes to read; nothing cuts another off, except what matters more (`now`: the player's death).
export const TICK = 1.7, FRESH = 4.5;                                    // s
const readFor = (title, text) => Math.min(8, Math.max(2.6, 1.6 + (title.length + text.length) * 0.052));

export class StepLine {
  constructor() { this.id = null; this.text = null; this.tick = 0; this.fresh = 0; }
  // Q: the 'quest' service; -> {text, done: being ticked off, fresh: new, progress}
  update(Q, dt, end = null) {
    const id = Q?.step ?? null, text = id ? Q.text : end; this.fresh = Math.max(0, this.fresh - dt);
    if (this.tick > 0) { this.tick -= dt; if (this.tick > 0) return this.say(null, true); this.id = undefined; }
    if (id !== this.id) {
      if (this.id && this.text) { this.tick = TICK; return this.say(null, true); }
      this.id = id; this.fresh = FRESH;
    }
    this.text = text; return this.say(id ? Q.progress : null, false);
  }
  say(progress, done) { return { text: this.text, done, fresh: !done && this.fresh > 0, progress: progress && words(progress) }; }
}
export const words = ({ n, of, what }) => (what === 's' ? `${n} s` : what === 'wave' ? `wave ${n} of ${of}` : `${n} of ${of}${what ? ` ${what}` : ''}`);

// kind: 'story' (waits its turn), 'hint' (not worth waiting for long: dropped after LATE s), 'small' (only if nothing else is there), 'now' (at once, and clears the rest)
const LATE = 5;
export class Notes {
  constructor() { this.queue = []; this.cur = null; }
  push(title, text = '', kind = 'story', sec = readFor(title, text)) {
    const n = { title, text, kind, left: sec, sec, waited: 0 };
    if (kind === 'now') { this.queue = this.queue.filter((q) => q.kind === 'story'); if (this.cur?.kind === 'story' && this.cur.left > this.cur.sec * 0.4) this.queue.unshift({ ...this.cur, left: this.cur.sec }); this.cur = n; return; }
    if (kind === 'small' && (this.cur || this.queue.length)) { if (this.cur?.kind === 'small') this.cur = n; return; }
    if (this.cur?.kind === 'small') this.cur = null;
    this.queue.push(n);
  }
  drop(kind) { this.queue = this.queue.filter((q) => q.kind !== kind); if (this.cur?.kind === kind) this.cur = null; }
  update(dt) {
    for (const q of this.queue) q.waited += dt; this.queue = this.queue.filter((q) => q.kind !== 'hint' || q.waited < LATE);
    if (this.cur && (this.cur.left -= dt) <= 0) this.cur = null;
    if (!this.cur) { const i = this.queue.findIndex((q) => q.kind === 'story'); this.cur = this.queue.splice(Math.max(0, i), 1)[0] ?? null; }
    return this.cur;
  }
}

// which event says what, and how much it matters
export function listen(game, notes) {
  const on = (e, f) => game.events.on(e, f), hunt = () => game.services.hunt, story = () => hunt()?.spec.story;
  on('hunt.start', () => { if (hunt().spec.title) notes.push(hunt().spec.title); });
  on('hunt.progress', ({ killed, total }) => { if (killed < total) notes.push(`${total - killed} left`, '', 'small', 1.4); });
  on('hunt.build', () => notes.push('All the cannibals are dead', 'Only the shrine can hold the spirit now'));
  on('hunt.won', () => notes.push(hunt()?.spec.build ? 'The shrine is complete' : 'All the cannibals are dead'));
  on('hunt.lost', () => notes.push('You were killed', '', 'now', 99)); on('hunt.respawn', () => { notes.drop('now'); notes.push('Back on the beach', 'Whoever you killed stays dead', 'hint'); });
  on('quest.note', ({ title, text, kind }) => notes.push(title, text, kind));
}
