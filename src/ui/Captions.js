// A line somebody calls out as part of the story while the game goes on (QuestSystem: quest.line), written low on the screen: who, and what.
// It stays as long as it takes to read. One at a time; the next waits its turn. Scenes and talks have their own (CutsceneView, DialogueView).
import { DIALOGUE } from '../content/dialogue.js';

const CSS = `
#caption { position: fixed; left: 50%; bottom: 17vh; transform: translateX(-50%); width: min(720px, 84vw); text-align: center; pointer-events: none; opacity: 0; transition: opacity .3s;
  font: 20px/1.4 Georgia, serif; color: #fff3da; text-shadow: 0 1px 3px #000, 0 0 8px #000c; } #caption.show { opacity: 1; } #caption b { color: #ffd38a; font-weight: 600; margin-right: .5em; }
`;
export class Captions {
  phase = 'ui';
  init(game) {
    document.head.append(Object.assign(document.createElement('style'), { textContent: CSS }));
    this.el = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'caption' })); this.el.append(document.createElement('b'), document.createElement('span'));
    this.queue = []; this.left = 0;
    game.events.on('quest.line', ({ id, text }) => { const t = game.world.get(id, 'talk'); this.queue.push({ who: t ? DIALOGUE[t.tree]?.name ?? '' : '', text }); });
  }
  update(game, dt) {
    if (game.services.cutscene?.active || game.services.dialogue?.active) { this.left = 0; this.el.classList.remove('show'); return; }
    if ((this.left -= dt) > 0) return;
    const n = this.queue.shift(); if (!n) { this.el.classList.remove('show'); return; }
    this.el.firstChild.textContent = n.who; this.el.lastChild.textContent = n.text; this.left = 1.4 + n.text.length * 0.055; this.el.classList.add('show');
  }
}
