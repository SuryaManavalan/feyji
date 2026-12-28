// The talk panel (DialogueSystem's state): who speaks, their words typed out by their voice, then the answers. Also reads the keys for it
// and writes Intent.talk: E / Space / click: hurry the line, then go on (or take the marked answer); 1-9 pick one; up / down, W / S or the
// wheel move the mark; Q or Backspace leaves. The speaker gestures while the voice runs.
import { onVoice } from './dialogueText.js';

const CSS = `
#talk { position: fixed; left: 50%; bottom: 5vh; width: min(760px, 92vw); transform: translate(-50%, 14px); opacity: 0; transition: opacity .18s, transform .18s;
  pointer-events: none; z-index: 6; font-family: Georgia, serif; color: #f8ecd2; }
#talk.show { opacity: 1; transform: translate(-50%, 0); }
#talk .box { position: relative; padding: 22px 26px 16px; background: linear-gradient(#2a1d14f0, #1d140df0); border: 2px solid #c9a46a;
  box-shadow: 0 0 0 4px #2a1d14, 0 0 0 5px #c9a46a55, 0 10px 34px #000a; }
#talk .who { position: absolute; left: 20px; top: -17px; padding: 4px 14px; background: linear-gradient(#ffe0a0, #d9a85a); color: #2a1d14;
  border: 1px solid #6b4a24; box-shadow: 0 2px 0 #6b4a24; font-weight: 700; font-size: 17px; }
#talk .who small { font-weight: 400; font-size: 13px; margin-left: 8px; opacity: .8; }
#talk .say { font-size: 20px; line-height: 1.42; min-height: 2.84em; } #talk .say span + span { opacity: 0; }
#talk ol { list-style: none; margin: 10px 0 0; padding: 8px 0 0; border-top: 1px solid #c9a46a44; }
#talk li { display: flex; gap: 10px; align-items: baseline; padding: 4px 10px; font-size: 17px; color: #d9c49a; border-left: 3px solid transparent; }
#talk li.on { color: #fff6dc; background: #c9a46a2e; border-color: #ffd38a; }
#talk kbd { min-width: 16px; padding: 0 5px; text-align: center; font: 600 12px/18px system-ui, sans-serif; color: #2a1d14; background: #f1dcb0; border-radius: 3px; }
#talk .foot { margin-top: 8px; text-align: right; font-size: 12.5px; color: #c9b38a; }
`;

export class DialogueView {
  phase = 'ui';
  init(game) {
    document.head.append(Object.assign(document.createElement('style'), { textContent: CSS }));
    this.el = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'talk',
      innerHTML: '<div class="box"><div class="who"></div><div class="say"><span></span><span></span></div><ol></ol><div class="foot"></div></div>' }));
    const q = (s) => this.el.querySelector(s);
    game.events.on('dialogue.effect', ({ kind }) => { if (kind === 'shop') this.shop = true; });
    game.events.on('dialogue.end', ({ reason }) => { if (this.shop && reason !== 'broken') game.services.shop?.open(); this.shop = false; });
    this.ui = { who: q('.who'), typed: q('.say').children[0], rest: q('.say').children[1], list: q('ol'), foot: q('.foot') };
    this.n = -1; this.line = null; this.mark = 0; this.shown = null;
    game.events.on('dialogue.end', ({ id }) => { this.line?.stop(); this.line = null; this.n = -1; this.gesture(game, id, false); this.el.classList.remove('show'); });
    game.events.on('dialogue.start', () => { this.n = -1; this.fresh = true; });
  }
  gesture(game, id, on) {
    const a = game.world.get(id, 'animator'); if (!a) return;
    if (on && !a.playing('talk')) a.overlay('talk', { lower: 0, loop: true, from: Math.random(), fadeIn: 0.35, fadeOut: 0.4 });
    if (!on) a.stop('talk');
  }
  update(game) {
    const A = game.services.dialogue?.active, W = game.world, input = game.services.input; if (!A) return;
    const U = this.ui;
    if (A.n !== this.n) {                                                       // new words
      this.n = A.n; this.mark = 0; this.shown = null;
      U.who.textContent = A.tree.name; U.who.append(Object.assign(document.createElement('small'), { textContent: A.tree.role }));
      const v = onVoice(game, A);
      this.line = v.say(A.text);
      for (const t of v.ahead) v.prepare(t);                                       // what may come next is ready before it is asked for
      U.list.replaceChildren(); U.foot.textContent = '';
      this.el.classList.add('show');
    }
    const L = this.line, done = L.done(), n = done ? A.text.length : Math.min(A.text.length, L.letters());
    U.typed.textContent = A.text.slice(0, n); U.rest.textContent = A.text.slice(n);
    this.gesture(game, A.id, !done && A.text.length > 12);
    if (done && this.shown !== A.n) {
      this.shown = A.n;
      U.list.replaceChildren(...(A.options ?? []).map((o, i) => { const li = document.createElement('li'); li.append(Object.assign(document.createElement('kbd'), { textContent: i + 1 }), o.text); return li; }));
      U.foot.textContent = A.options?.length ? 'E choose  ·  Q leave' : 'E go on';
    }
    // keys (the frame the talk opened on still holds the press that opened it)
    if (this.fresh) { this.fresh = false; return; }
    const I = W.get(A.who, 'intent'), hit = (...a) => a.some((x) => input.pressed(x)), key = (...c) => c.some((x) => input.pressedNow.has(x));
    if (hit('nextWeapon') && key('KeyQ') || key('Backspace', 'P1')) { I.talk = 'leave'; return; }
    const go = hit('interact', 'jump', 'fire') || key('Enter', 'NumpadEnter');
    if (!done) { if (go) L.finish(); return; }
    const O = A.options;
    if (!O?.length) { if (go) I.talk = 'next'; return; }
    const digit = O.findIndex((_, i) => hit('slot' + (i + 1)) || key('Digit' + (i + 1), 'Numpad' + (i + 1)));
    if (digit >= 0) { I.talk = { choose: digit }; return; }
    if (key('ArrowDown', 'KeyS', 'WheelDown', 'P13')) this.mark = (this.mark + 1) % O.length;
    if (key('ArrowUp', 'KeyW', 'WheelUp', 'P12')) this.mark = (this.mark + O.length - 1) % O.length;
    [...U.list.children].forEach((li, i) => li.classList.toggle('on', i === this.mark));
    if (go) I.talk = { choose: this.mark };
  }
}
