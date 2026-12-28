// What is being said, letter by letter with the voice (audio/voice/Voices.js): over the heads of others, and as a caption for the player's
// own character. Builds its own elements; reads state only.
import * as THREE from 'three';

const _v = new THREE.Vector3(), HOLD = 1.4, FAR = 26;                  // s a finished line stays; m: not shown beyond
const LOOK = 'position:fixed;pointer-events:none;font:600 16px/1.35 Georgia,serif;color:#fff3da;text-align:center;text-shadow:0 1px 3px #000,0 0 6px #0008;transition:opacity .2s;';

export class SpeechView {
  phase = 'ui';
  shown = new Map();                                                    // speaker -> {el, line, left}
  update(game, dt) {
    const S = game.services.voices, cam = game.services.camera?.camera; if (!S || !cam) return;
    const me = game.world.first('localPlayer')?.[0], R = { left: 0, top: 0, width: innerWidth, height: innerHeight };
    const inPanel = game.services.dialogue?.active?.id;                                   // DialogueView shows that one
    for (const line of S.speaking()) if (line.id !== inPanel && this.shown.get(line.id)?.line !== line) {
      const old = this.shown.get(line.id), el = old?.el ?? document.body.appendChild(document.createElement('div'));
      el.style.cssText = LOOK + (line.id === me ? 'left:50%;bottom:17%;transform:translateX(-50%);width:min(620px,86vw)' : 'max-width:240px;transform:translate(-50%,-100%)');
      el.replaceChildren(document.createElement('span'), document.createElement('span'));
      el.lastChild.style.opacity = 0;                                                 // the rest of the line holds its place, so words never jump
      this.shown.set(line.id, { el, line, left: HOLD, n: -1 });
    }
    for (const [id, b] of this.shown) {
      const { el, line } = b, n = Math.min(line.text.length, line.letters()), body = game.world.get(id, 'body');
      if (n !== b.n) { b.n = n; el.firstChild.textContent = line.text.slice(0, n); el.lastChild.textContent = line.text.slice(n); }
      if (line.done()) b.left -= dt;
      if (b.left <= 0 || line.cut || !body || id === inPanel) { el.remove(); this.shown.delete(id); continue; }
      let o = b.left < 0.25 ? 0 : 1;
      if (id !== me) {
        _v.copy(body.position).setY(body.position.y + (body.height ?? 1.8) + 0.55);
        const d = _v.distanceTo(cam.position); _v.project(cam);
        if (_v.z > 1 || d > FAR) o = 0; else { el.style.left = `${R.left + (_v.x + 1) / 2 * R.width}px`; el.style.top = `${R.top + (1 - _v.y) / 2 * R.height}px`; }
      }
      el.style.opacity = o;
    }
  }
}
