// The speaking service (`voices`):
//   say(text, voice, {id, point, gain, ref, range, now}) -> Line. voice: a name in content/voices.js, or a voice itself; id: who
//     says it (a new line cuts off their last one); point: {x, y, z} in the world, none = in your ear; now: s, for tests.
//   prepare(text, voice): render it ahead, so it starts at once
//   cry(mood, voice, {same}) -> Line, or null: a scream, a yelp, a laugh (cries.js). mood: a row of CRIES in content/voices.js.
//     Each is made up afresh, never the same kind twice running. stock(mood, voice): have some ready, a scream can't wait.
//   Line: {text, id, letters() (how many to show now), done(), finish() (show it all and stop talking: the skip button), stop()}
// The text follows the sound: letters() reads the clock the voice plays on. Without sound the line still types itself out.
import { VOICES, CRIES } from '../../content/voices.js';
import { cry } from './cries.js';
import { speak, shown } from './speak.js';

const KEEP = 60, STOCK = 2;                                // rendered lines kept; cries ready per mood and voice

export class Line {
  constructor(text, id, clock) { this.text = text; this.id = id; this.clock = clock; this.start = null; this.marks = null; this.duration = 0; this.over = false; this.source = null; }
  time() { return this.start == null ? -1 : this.clock() - this.start; }
  letters() { return this.over ? this.text.length : this.start == null ? 0 : shown(this.marks, this.time()); }
  done() { return this.over || (this.start != null && this.time() > this.duration); }
  finish() { this.over = true; this.source?.fade(0.04); this.source = null; }
  stop() { this.cut = true; this.finish(); }
}

export class Voices {
  constructor(sfx = null, { worker = typeof Worker !== 'undefined' } = {}) {
    this.sfx = sfx; this.made = new Map(); this.waiting = new Map(); this.lines = new Map(); this.free = 0; this.ready = new Map(); this.seed = Math.floor(Math.random() * 1e6);
    if (worker) {
      this.worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
      this.worker.onmessage = ({ data }) => { this.waiting.get(data.key)?.(data); this.waiting.delete(data.key); };
      this.worker.onerror = (e) => { console.warn('voices:', e.message); };
    }
  }
  voice(v) { return typeof v === 'string' ? VOICES[v] ?? VOICES.warrior : v; }
  prepare(text, v) {
    const voice = this.voice(v), key = JSON.stringify([text, voice]);
    let p = this.made.get(key);
    if (p) this.made.delete(key);
    else p = this.render({ key, text, voice });
    this.made.set(key, p);                                    // most recently used last
    if (this.made.size > KEEP) this.made.delete(this.made.keys().next().value);
    return p;
  }
  render(job) {
    if (!this.worker) return Promise.resolve().then(() => (job.kind ? cry(job.kind, job.voice, job.seed) : speak(job.text, job.voice)));
    return new Promise((ok) => { this.waiting.set(job.key, ok); this.worker.postMessage(job); });
  }
  stock(mood, v) {
    const key = `${mood} ${typeof v === 'string' ? v : JSON.stringify(v)}`; let S = this.ready.get(key);
    if (!S) this.ready.set(key, S = { list: [], last: null });
    while (S.list.length < STOCK) {
      const K = Object.entries(CRIES[mood]).filter(([k]) => k !== S.last); let r = Math.random() * K.reduce((a, [, w]) => a + w, 0);
      const kind = (K.find(([, w]) => (r -= w) < 0) ?? K[0])[0], seed = ++this.seed;
      S.last = kind; S.list.push({ kind, made: this.render({ key: `cry ${seed}`, kind, seed, voice: this.voice(v) }) });
    }
    return S;
  }
  cry(mood, v, o = {}) {
    if (!CRIES[mood]) return null;
    const c = this.stock(mood, v).list.shift(), L = this.play('', c.made, o); L.kind = c.kind; this.stock(mood, v);
    return L;
  }
  say(text, v, o) { return this.play(text, this.prepare(text, v), o); }
  play(text, made, { id = `line${this.free++}`, point = null, gain = 1, ref = 9, range = 45 } = {}) {
    this.lines.get(id)?.stop();
    const ctx = this.sfx?.ctx, sound = !!ctx && ctx.state === 'running', L = new Line(text, id, sound ? () => ctx.currentTime : () => performance.now() / 1000);
    this.lines.set(id, L);
    L.ready = made.then((r) => {
      if (L.over) return;
      L.marks = r.marks; L.duration = r.duration; L.phones = r.phones;          // phones: the face moves its jaw to them (render/FaceView.js)
      if (sound) {
        const b = (r.buffer ??= this.buffer(ctx, r)), o = { bus: 'voc', gain };
        L.source = point ? this.sfx.playAt(b, point, { ...o, ref, range }) : this.sfx.play(b, o);
      }
      L.start = L.clock();
    }, (e) => { console.warn('voices:', e.message); L.over = true; });
    return L;
  }
  buffer(ctx, r) { const b = ctx.createBuffer(1, r.samples.length, r.rate); b.copyToChannel(r.samples, 0); return b; }
  // the lines being said
  *speaking() { for (const [id, L] of this.lines) { if (L.done()) this.lines.delete(id); else yield L; } }
}
