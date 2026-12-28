// What a cutscene shows and sounds like besides its camera: black bars, subtitles that follow the voice, the crew's clips, fades, and
// "hold Space to skip" (writes Intent.skip). Everything else on screen is hidden while it runs.
const HOLD = 0.6;                                             // s
const CSS = `
body.cine > *:not(canvas):not(#cine):not(#menu):not(#curtain) { visibility: hidden !important; }
#cine { position: fixed; inset: 0; z-index: 7; pointer-events: none; opacity: 0; transition: opacity .5s; font-family: Georgia, serif; }
body.cine #cine { opacity: 1; }
#cine .bar { position: absolute; left: 0; right: 0; height: 0; background: #000; transition: height .7s; } body.cine #cine .bar { height: 11vh; }
#cine .top { top: 0; } #cine .bottom { bottom: 0; }
#cine .black span { position: absolute; inset: 0; display: grid; place-items: center; font-size: 26px; color: #ffd38a; } #cine .black { position: absolute; inset: 0; background: #000; opacity: 0; transition: opacity 1.2s; } #cine.dark .black { opacity: 1; transition: none; }
#cine .say { position: absolute; left: 50%; bottom: 13vh; transform: translateX(-50%); width: min(760px, 86vw); text-align: center; font-size: 22px; line-height: 1.4;
  color: #fff3da; text-shadow: 0 1px 3px #000, 0 0 8px #000a; } #cine .say b { color: #ffd38a; font-weight: 600; margin-right: .5em; } #cine .say span + span { opacity: 0; }
#cine .skip { transition: opacity 1.2s; position: absolute; right: 28px; bottom: 4vh; font-size: 13.5px; color: #c9b38a; } #cine .skip i { display: block; height: 2px; width: 0; margin-top: 4px; background: #ffd38a; }
`;
import { DIALOGUE } from '../content/dialogue.js';

export class CutsceneView {
  phase = 'ui';
  constructor({ dialogue = DIALOGUE } = {}) { this.names = dialogue; }
  init(game) {
    document.head.append(Object.assign(document.createElement('style'), { textContent: CSS }));
    this.el = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'cine',
      innerHTML: '<div class="black"><span></span></div><div class="bar top"></div><div class="bar bottom"></div><div class="say"><b></b><span></span><span></span></div><div class="skip">Hold Space to skip<i></i></div>' }));
    const [who, typed, rest] = this.el.querySelector('.say').children;
    this.ui = { who, typed, rest, bar: this.el.querySelector('.skip i') };
    this.black = this.el.querySelector('.black span');
    this.held = 0; this.playing = [];
    game.events.on('cutscene.cue', ({ cue }) => this.cue(game, cue));
    game.events.on('cutscene.end', () => {
      this.line?.stop(); this.line = null; this.quiet(game);
      for (const [id, clip] of this.playing) game.world.get(id, 'animator')?.stop(clip);
      this.playing = []; this.held = 0; this.words('', '', ''); this.el.classList.remove('dark');
    });
  }
  id(game, who) { if (who === 'player') return game.world.first('localPlayer')?.[0]; for (const [id, a] of game.world.query('archetype')) if (a.id === who) return id; }
  name(game, id) { const t = game.world.get(id, 'talk'); return t ? this.names[t.tree].name : ''; }
  words(who, typed, rest) { this.ui.who.textContent = who; this.ui.typed.textContent = typed; this.ui.rest.textContent = rest; }
  act(game, id, clip, o) { if (game.world.get(id, 'animator')?.overlay(clip, { fadeIn: 0.35, fadeOut: 0.45, ...o })) this.playing.push([id, clip]); }
  quiet(game) { if (this.talker != null) game.world.get(this.talker, 'animator')?.stop('talk'); this.talker = null; }
  cue(game, { say, act, cry }) {
    const V = game.services.voices;
    if (say) {
      const id = this.id(game, say.who); this.quiet(game); this.line?.stop();
      this.line = V.say(say.text, say.who === 'player' ? 'warrior' : say.who, { id: 'cutscene' }); this.speaker = this.name(game, id);
      if (say.hands !== false) { this.talker = id; this.act(game, id, 'talk', { lower: 0, loop: true }); }
    }
    if (act) this.act(game, this.id(game, act.who), act.clip, { lower: act.legs ?? 0, loop: !!act.loop, fadeIn: 0.25 });
    if (cry) { const [x, y, z] = game.systemOf('CutsceneSystem').point(game, cry.at); V.cry(cry.mood, cry.voice, { id: 'cutscene cry', point: { x, y, z }, gain: 1, ref: 14, range: 90 }); }
  }
  update(game, dt) {
    const A = game.services.cutscene?.active, on = !!A;
    document.body.classList.toggle('cine', on); if (!on) { this.warm = null; return; }
    this.el.classList.toggle('dark', A.spec.dark !== false && (A.t == null || A.t < (A.spec.title ? 1.6 : 0.15)));
    this.black.textContent = A.spec.title ?? '';
    if (this.warm !== A) {                                                          // every line rendered ahead, so none comes late
      this.warm = A;
      for (const s of A.spec.shots) for (const c of s.cues) { if (c.say) game.services.voices.prepare(c.say.text, c.say.who === 'player' ? 'warrior' : c.say.who); if (c.cry) game.services.voices.stock(c.cry.mood, c.cry.voice); }
    }
    const L = this.line;
    if (L) {
      const n = Math.min(L.text.length, L.letters()); this.words(L.start == null && !L.over ? '' : this.speaker, L.text.slice(0, n), L.text.slice(n));
      if (L.done()) { this.quiet(game); this.after = (this.after ?? 0) + dt; if (this.after > 1.1) { this.line = null; this.after = 0; this.words('', '', ''); } } else this.after = 0;
    }
    const down = game.services.input.down('jump');
    this.seen = down || !(A.t > 0.1) ? 0 : (this.seen ?? 0) + dt; this.ui.bar.parentNode.style.opacity = this.seen > 5 ? 0 : 1;      // said once, then out of the picture (it comes back while the key is held)
    this.held = down ? this.held + dt : 0; this.ui.bar.style.width = `${Math.min(1, this.held / HOLD) * 100}%`;
    if (this.held > HOLD) { const I = game.world.first('localPlayer', 'intent')?.[2]; if (I) I.skip = true; else game.services.cutscene.skip(); }
  }
}
