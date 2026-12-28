// What to do now (ui; reads the 'quest' and 'hunt' services, changes nothing): at the top of the screen the one current step, large while it is new, ticked off when it is done; under it, small,
// the island's goal and how many cannibals are left. And the notes in the middle, one after the other. What is said and in what order: ui/storyText.js.
import { StepLine, Notes, listen } from './storyText.js';

const CSS = `
#objective { position: fixed; left: 50%; top: 12px; transform: translateX(-50%); width: max-content; max-width: min(860px, 100vw - 340px); pointer-events: none; text-align: center; padding: 5px 24px 6px; font: 600 clamp(13px, 1.25vw, 16px)/1.3 Georgia, serif; color: #fff3d8;
  text-shadow: 0 1px 3px #000, 0 0 6px #0009; background: linear-gradient(90deg, #1c141000, #1c1410b8 18%, #1c1410b8 82%, #1c141000); }
#objective .step { transform-origin: 50% 0; transition: font-size .5s, color .3s; } #objective .step::before { content: '\\25C6'; color: #ffc65a; font-size: .7em; margin-right: .6em; vertical-align: .1em; } #objective .step em { font-style: normal; color: #ffd38a; margin-left: .5em; white-space: nowrap; }
#objective.fresh .step { font-size: clamp(14px, 1.5vw, 20px); animation: stepin .55s ease-out; } #objective.done .step { color: #a9d68a; } #objective.done .step::before { content: '\\2713'; color: #a9d68a; font-size: 1em; }
#objective small { display: block; font: 400 clamp(11px, .95vw, 12.5px)/1.35 Georgia, serif; color: #d8c49a; margin-top: 1px; } #objective small b { color: #ffd38a; } #objective.pop small b { animation: pop .5s ease-out; }
#objective:empty { display: none; }
@keyframes stepin { 0% { opacity: 0; transform: translateY(16px) scale(1.15); } 100% { opacity: 1; transform: none; } } @keyframes pop { 0% { color: #fff; font-size: 1.4em; } 100% { } }
#banner { position: fixed; left: 50%; top: 27%; transform: translateX(-50%); max-width: min(680px, 70vw); pointer-events: none; text-align: center; opacity: 0; font: 600 30px/1.3 Georgia, serif; color: #f6e8c8; text-shadow: 0 2px 6px #000; transition: opacity .35s; }
#banner small { display: block; font-size: 16px; color: #f0dcb4; margin-top: 6px; } #banner.show { opacity: 1; } #banner.bad { color: #ff8a6a; } #banner.minor { font-size: 21px; }
`;
const el = (tag, id) => Object.assign(document.body.appendChild(document.createElement(tag)), { id });

export class StoryHud {
  phase = 'ui';
  init(game) {
    document.head.append(Object.assign(document.createElement('style'), { textContent: CSS }));
    this.box = el('div', 'objective'); this.banner = el('div', 'banner'); this.line = new StepLine(); this.notes = new Notes(); listen(game, this.notes);
    this.box.innerHTML = '<div class="step"><span></span><em></em></div><small></small>'; this.box.hidden = true; this.shown = null;
    game.events.on('hunt.progress', () => { this.box.classList.remove('pop'); void this.box.offsetWidth; this.box.classList.add('pop'); });
  }
  text(e, t) { if (e.textContent !== t) e.textContent = t; }
  update(game, dt) {
    const H = game.services.hunt, Q = game.services.quest; if (!H || game.services.cutscene?.active) return;                    // a scene hides it: nothing passes meanwhile
    const phase = H.phase === 'dead' ? H.resume : H.phase, s = this.line.update(Q, dt, phase === 'won' ? H.spec.end?.title ?? null : H.spec.title ?? null), [step, small] = this.box.children;
    this.box.hidden = !s.text; this.text(step.children[0], s.text ?? ''); this.text(step.children[1], s.progress ?? '');
    this.box.classList.toggle('done', s.done); this.box.classList.toggle('fresh', s.fresh);
    const left = H.total - H.killed, sub = phase === 'won' ? '' : [Q?.goal, left > 0 ? `<b>${left}</b> ${left === 1 ? 'cannibal' : 'cannibals'} left` : ''].filter(Boolean).join(' · '); if (sub !== this.sub) small.innerHTML = this.sub = sub;
    if (game.services.dialogue?.active) { this.banner.classList.remove('show'); return; }
    const n = this.notes.update(dt); this.banner.className = n ? `show${H.phase === 'dead' ? ' bad' : ''}${n.kind === 'small' || n.kind === 'hint' ? ' minor' : ''}` : ''; if (!n) return;
    const text = H.phase === 'dead' && n.kind === 'now' ? `Back to the beach in ${Math.max(0, Math.ceil((H.spec.respawn ?? 4) - (game.time - H.deadAt)))}…` : n.text;
    if (n === this.shown && text === this.last) return; this.shown = n; this.last = text; this.banner.replaceChildren(n.title); if (text) this.banner.append(Object.assign(document.createElement('small'), { textContent: text }));
  }
}
