// The island around you (content/audio.js AMBIENCE): leaves and insects everywhere, the sea by the shore, fires, and single
// birds, geckos and frogs calling from the trees, which fall silent while there is a fight. They also stop while the dread is up
// (content/dread.js): first the calls, then the leaves and insects; when it lets go, something calls again soon.
import * as THREE from 'three';
import { AMBIENCE as A, airFor } from '../content/audio.js';
import { felt } from '../content/dread.js';

const _p = new THREE.Vector3(), rnd = (a, b) => a + Math.random() * (b - a);

// how loud each bed is at p (0..1); inland: metres from the beach, fires: their places
export function levels(p, { inland = 99, fires = [] } = {}) {
  const S = A.shore, sea = Math.min(1, Math.max(0, 1 - (inland - S.full) / (S.gone - S.full))), d = Math.min(Infinity, ...fires.map((f) => f.distanceTo(p)));
  return { drips: 1, wind: 1, waves: sea ** 1.6, jungle: 1 - 0.55 * Math.min(1, Math.max(0, 1 - inland / 6)), fire: d < A.fire.range ? (1 - d / A.fire.range) / (1 + (d / A.fire.ref) ** 2) : 0 };
}

export class AmbienceSystem {
  phase = 'ui';
  wait = 4;
  update(game, dt) {
    const A = this.air = airFor(game.services.hunt?.spec?.id);
    const sfx = game.services.sfx, me = game.world.first('localPlayer', 'body')?.[2].position;
    if (!sfx?.ctx || !me) return;
    if (!this.fires && game.services.scenery) this.fires = [...game.services.scenery.items].flatMap(([id, x]) => (A.fire.models.test(id) ? x.list.map((t) => t.p) : []));
    const L = levels(me, { inland: game.services.land?.inland(me.x, me.z), fires: this.fires }), fight = !!sfx.music?.action, k = game.loop.paused ? 0.3 : fight ? A.duck : 1;
    const dread = felt(game.services.dread?.value ?? 0), mute = dread > 0.25;
    for (const [n, g] of Object.entries(A.beds)) sfx.bed(n, L[n] * g * k * (1 - dread * (A.still[n] ?? 0)));
    if (this.mute && !mute) this.wait = Math.min(this.wait, rnd(1, 2.5));
    this.mute = mute; if (mute) return;
    if (game.loop.paused || fight || (this.wait -= dt) > 0) return;
    this.wait = rnd(...A.every);
    this.call(sfx, me);
  }
  call(sfx, me) {
    const A = this.air;
    const C = Object.entries(A.calls).filter(([n]) => n !== this.last); let r = Math.random() * C.reduce((s, [, [, w]]) => s + w, 0);
    const [name, [n]] = C.find(([, [, w]]) => (r -= w) < 0) ?? C[0], a = Math.random() * Math.PI * 2, d = rnd(12, 30);
    this.last = name;
    sfx.playAt(name + Math.floor(Math.random() * n), _p.set(me.x + Math.cos(a) * d, me.y + 4, me.z + Math.sin(a) * d), { gain: rnd(...A.gain), rate: rnd(0.94, 1.06), ref: 60, range: 200, ambient: true });
  }
}
