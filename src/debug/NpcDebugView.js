// ?debug=ai: a label over each NPC's head with its brain state and what it perceives
//   flee  sees 1.0  seen 0.7 (watched 0.4)  aware 0.8  back
// sees = it sees the player, seen = the player sees it, back = the player's back is turned. Presentation only.
import * as THREE from 'three';

export class NpcDebugView {
  phase = 'ui';
  labels = new Map();
  update(game) {
    const W = game.world, cam = game.service('camera').camera, el = game.service('renderer').canvas;
    const live = new Set();
    for (const [id, B, P, body] of W.query('brain', 'perception', 'body')) {
      live.add(id);
      let d = this.labels.get(id);
      if (!d) {
        d = Object.assign(document.createElement('div'), { className: 'npc-debug' });
        Object.assign(d.style, { position: 'fixed', pointerEvents: 'none', font: '11px/1.3 monospace', color: '#fff', background: '#000a',
          padding: '2px 5px', borderRadius: '3px', transform: 'translate(-50%, -100%)', whiteSpace: 'nowrap', zIndex: 4 });
        document.body.appendChild(d); this.labels.set(id, d);
      }
      const p = new THREE.Vector3(body.position.x, body.position.y + body.height + 0.35, body.position.z).project(cam);
      const r = el.getBoundingClientRect();
      d.style.display = p.z > 1 ? 'none' : 'block';
      d.style.left = `${r.left + (p.x + 1) / 2 * r.width}px`; d.style.top = `${r.top + (1 - p.y) / 2 * r.height}px`;
      d.textContent = `${B.state}  sees ${P.sees.toFixed(1)}  seen ${P.seen.toFixed(1)} (watched ${P.watched.toFixed(1)})  aware ${P.awareness.toFixed(1)}${P.facingAway ? '  back' : ''}`;
      d.style.color = P.seen > 0 ? '#ffb4a8' : '#b8f5c0';
    }
    for (const [id, d] of this.labels) if (!live.has(id)) { d.remove(); this.labels.delete(id); }
  }
}
