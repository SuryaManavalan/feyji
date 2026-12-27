// Movement effects (animate): air and dust that sell jumps, slides and landings. Presentation only; reads the
// movement events and bodies, never changes them.
//   jump.takeoff   dust puff at the feet + a small ring; a slide jump (slide: true): a big burst, a shockwave
//                  ring and dense wind streaks for the whole flight
//   in the air     wind streaks while moving fast (fewer for a plain jump), streaming past the body
//   land           dust scaled by the fall speed, a ring on a hard landing
//   sliding        a dust trail from the feet
// Everything is tuned in FX. The local player gets the full set within FX.range; other characters a lighter
// one (FX.others: fewer bits, no streaks on a plain jump, sparse ones on a slide jump, rings only on a slide jump).
import * as THREE from 'three';
import { Particles } from './Particles.js';

const DUST = ['#c9a878', '#b8946a', '#dcc29a', '#a58660'];
export const FX = {
  range: 45,
  others: { range: 25, count: 0.4, streaks: 0.3, plainStreaks: false, rings: 'slide', trail: 2.5 },
  jump: { count: 9, speed: [1, 2.4], spread: 1, up: 0.4, life: [0.35, 0.6], size: [0.05, 0.11], gravity: -2, drag: 4, ring: { r: [0.25, 0.9], life: 0.3, opacity: 0.35 } },
  slideJump: { count: 26, speed: [2, 4.5], spread: 1, up: 0.8, life: [0.4, 0.8], size: [0.06, 0.14], gravity: -3, drag: 3.5, ring: { r: [0.3, 2.2], life: 0.42, opacity: 0.6 } },
  land: { min: 3, hard: 8, count: [6, 22], speed: [1.2, 3.5], spread: 1, up: 0.3, life: [0.35, 0.7], size: [0.05, 0.12], gravity: -2, drag: 4, ring: { r: [0.3, 1.6], life: 0.35, opacity: 0.45 } },
  slide: { every: 0.04, count: 2, speed: [0.4, 1.2], spread: 1, up: 0.7, life: [0.3, 0.55], size: [0.05, 0.1], gravity: -1.5, drag: 3 },
  // wind streaks: per second while airborne, minimum horizontal speed, how long a slide jump's lasts at most
  streak: { plain: 12, slide: 45, minSpeed: 6, slideTime: 1.2, life: 0.22, length: [0.3, 0.65], width: 0.012, around: [0.35, 0.7], opacity: 0.32, clear: 1.5 },
};

const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _x = new THREE.Vector3(1, 0, 0);
const rnd = (a, b) => a + Math.random() * (b - a);

export class MovementFxView {
  phase = 'animate';
  init(game) {
    const scene = game.service('renderer').scene;
    this.dust = new Particles(scene, 260);
    this.clock = 0; this.air = new Map(); this.trail = new Map();
    // shockwave rings: a few flat rings that grow and fade
    const ringGeo = new THREE.RingGeometry(0.82, 1, 40).rotateX(-Math.PI / 2);
    this.rings = Array.from({ length: 8 }, () => {
      const mesh = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#fff4dc', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: true }));
      mesh.visible = false; scene.add(mesh); return { mesh, t: 1, life: 1 };
    });
    // wind streaks: thin stretched boxes left in the air behind the body, so it pulls away from them
    const S = FX.streak, max = 160;
    this.streaks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: S.opacity, depthWrite: false, fog: true }), max);
    this.streaks.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.streaks.frustumCulled = false; this.streaks.count = 0;
    scene.add(this.streaks);
    this.bits = []; this.maxStreaks = max;

    const E = game.events, O = FX.others;
    this.mine = (id) => game.world.has(id, 'localPlayer');
    const near = (id) => {
      const b = game.world.get(id, 'body'), cam = game.services.camera?.camera;
      return b && (!cam || b.position.distanceTo(cam.position) < (this.mine(id) ? FX.range : O.range)) ? b : null;
    };
    E.on('jump.takeoff', ({ id, slide }) => {
      const b = near(id); if (!b) return;
      const F = slide ? FX.slideJump : FX.jump, me = this.mine(id);
      this.puff(b.position, F, Math.max(1, Math.round(F.count * (me ? 1 : O.count))));
      if (me || (O.rings === 'slide' && slide)) this.ring(b.position, F.ring);
      if (me || slide || O.plainStreaks) this.air.set(id, { slide: !!slide, until: this.clock + (slide ? FX.streak.slideTime : 9), acc: 0, rate: me ? 1 : O.streaks });
    });
    E.on('land', ({ id, speed = 0 }) => {
      this.air.delete(id);
      const b = near(id), F = FX.land; if (!b || speed < F.min) return;
      const k = Math.min(1, (speed - F.min) / (F.hard - F.min)), me = this.mine(id);
      this.puff(b.position, { ...F, speed: [F.speed[0], F.speed[0] + (F.speed[1] - F.speed[0]) * (0.4 + 0.6 * k)] },
        Math.max(1, Math.round((F.count[0] + (F.count[1] - F.count[0]) * k) * (me ? 1 : O.count))));
      if (speed >= F.hard && me) this.ring(b.position, F.ring);
    });
  }
  puff(at, F, count) {
    this.dust.burst({ ...F, count, point: _v.copy(at).setY(at.y + 0.06), dir: null, colors: DUST });
  }
  ring(at, R) {
    const r = this.rings.find((x) => x.t >= x.life) ?? this.rings[0];
    r.mesh.position.copy(at).setY(at.y + 0.05);
    Object.assign(r, { t: 0, life: R.life, r0: R.r[0], r1: R.r[1], op: R.opacity });
    r.mesh.visible = true;
  }
  streak(b, cam) {
    const S = FX.streak, v = b.velocity, sp = v.length();
    if (sp < 0.1) return;
    const dir = _v.copy(v).divideScalar(sp);
    // a point around the body, off the line of travel
    const side = new THREE.Vector3(rnd(-1, 1), rnd(-0.6, 1), rnd(-1, 1)).projectOnPlane(dir).normalize().multiplyScalar(rnd(...S.around));
    const p = b.position.clone().setY(b.position.y + (b.height ?? 1.8) * rnd(0.2, 0.85)).add(side).addScaledVector(dir, rnd(-0.2, 0.6));
    if (cam && p.distanceTo(cam) < S.clear) return;                // not in the camera's face
    const bit = { p, q: new THREE.Quaternion().setFromUnitVectors(_x, dir), len: rnd(...S.length), t: 0 };
    if (this.bits.length < this.maxStreaks) this.bits.push(bit); else this.bits[Math.floor(Math.random() * this.maxStreaks)] = bit;
  }
  update(game, dt) {
    this.clock += dt;
    const W = game.world;
    // in the air: streaks while fast
    for (const [id, A] of this.air) {
      const b = W.get(id, 'body');
      if (!b || this.clock > A.until) { this.air.delete(id); continue; }
      const hv = Math.hypot(b.velocity.x, b.velocity.z);
      if (!A.slide && hv < FX.streak.minSpeed) continue;
      A.acc += dt * (A.slide ? FX.streak.slide : FX.streak.plain) * A.rate;
      for (; A.acc >= 1; A.acc--) this.streak(b, game.services.camera?.camera.position);
    }
    // sliding: a dust trail
    const camPos = game.services.camera?.camera.position;
    for (const [id, m, b] of W.query('mover', 'body')) {
      if (!m.sliding || !b.grounded) { this.trail.delete(id); continue; }
      const me = this.mine(id);
      if (!me && camPos && b.position.distanceTo(camPos) > FX.others.range) continue;
      const t = (this.trail.get(id) ?? 0) + dt, F = FX.slide, every = F.every * (me ? 1 : FX.others.trail);
      if (t >= every) { this.puff(b.position, { ...F, dir: null }, me ? F.count : 1); this.trail.set(id, t - every); } else this.trail.set(id, t);
    }
    this.dust.update(dt);
    for (const r of this.rings) {
      if (r.t >= r.life) continue;
      r.t += dt;
      const k = Math.min(1, r.t / r.life), e = 1 - (1 - k) ** 3, s = r.r0 + (r.r1 - r.r0) * e;
      r.mesh.scale.set(s, 1, s); r.mesh.material.opacity = r.op * (1 - k);
      if (r.t >= r.life) r.mesh.visible = false;
    }
    const S = FX.streak;
    this.bits = this.bits.filter((x) => (x.t += dt) < S.life);
    let n = 0;
    for (const x of this.bits) {
      const k = x.t / S.life, w = S.width * (1 - k);
      _m.compose(x.p, x.q, _s.set(x.len * (1 - k * 0.5), w, w));
      this.streaks.setMatrixAt(n++, _m);
    }
    this.streaks.count = n;
    this.streaks.instanceMatrix.needsUpdate = true;
  }
}
