// The dead go limp: a ragdoll built from the character's rest skeleton (meta JSON `skeleton`, tools/skeleton).
//   torso  one RigidBody (pelvis to shoulders; RigidSolver.js) - it lands, tumbles, is stood on and hit like any body,
//          and DragSystem drags it like a log (its `data` is the corpse thing)
//   limbs  verlet points (elbows, hands, knees, feet, head) on distance links from anchors in the torso; they fall,
//          collide with the world, trail when it is dragged, and their weight pulls on the torso
// The character's capsule leaves the physics world while it lies there (body.position follows the torso, for
// whatever still reads it) and comes back on revive. The view (render/RagdollView.js) poses the bones from this.
// Component `ragdoll`: {rb, thing, pts: {key: {p, prev, r, m, rest}}, anchors: {key: Vector3 body space}, links, com (model space)}
// Data (RAGDOLL below): which bones make the points and links, sizes and masses; a character def may set ragdoll: false.
// Runs in postSim, after the physics step.
import * as THREE from 'three';
import { RigidBody } from '../../physics/RigidBody.js';

export const RAGDOLL = {
  mass: 38,                                      // kg in the torso body; the limbs add theirs through the links
  torso: { from: 'Hips', to: 'Neck', width: 'LeftArm', depth: 0.11 },
  // points: key -> bone (its rest position), radius, kg; head sits `lift` m above its bone
  points: {
    head: { bone: 'Head', r: 0.12, m: 5, lift: 0.09 },
    elbowL: { bone: 'LeftForeArm', r: 0.055, m: 2 }, handL: { bone: 'LeftHand', r: 0.05, m: 1 },
    elbowR: { bone: 'RightForeArm', r: 0.055, m: 2 }, handR: { bone: 'RightHand', r: 0.05, m: 1 },
    kneeL: { bone: 'LeftLeg', r: 0.07, m: 5 }, footL: { bone: 'LeftFoot', r: 0.06, m: 2 },
    kneeR: { bone: 'RightLeg', r: 0.07, m: 5 }, footR: { bone: 'RightFoot', r: 0.06, m: 2 },
  },
  // anchors in the torso: key -> bone
  anchors: { neck: 'Neck', chest: 'Spine1', shoulderL: 'LeftArm', shoulderR: 'RightArm', hipL: 'LeftUpLeg', hipR: 'RightUpLeg' },
  // links [a, b, min, max] (max/min as fractions of the rest length; '' = exactly the rest length)
  links: [
    ['neck', 'head'], ['chest', 'head', 0.85, 1.05],
    ['shoulderL', 'elbowL'], ['elbowL', 'handL'], ['shoulderL', 'handL', 0.3, 1],
    ['shoulderR', 'elbowR'], ['elbowR', 'handR'], ['shoulderR', 'handR', 0.3, 1],
    ['hipL', 'kneeL'], ['kneeL', 'footL'], ['hipL', 'footL', 0.45, 1],
    ['hipR', 'kneeR'], ['kneeR', 'footR'], ['hipR', 'footR', 0.45, 1],
    ['kneeL', 'kneeR', 0.5, 4], ['footL', 'footR', 0.3, 6],
  ],
  // the view (RagdollView): bone -> [from, to] keys it points along; other bones keep their rest pose on their parent
  aim: {
    Neck: ['neck', 'head'],
    LeftArm: ['shoulderL', 'elbowL'], LeftForeArm: ['elbowL', 'handL'], RightArm: ['shoulderR', 'elbowR'], RightForeArm: ['elbowR', 'handR'],
    LeftUpLeg: ['hipL', 'kneeL'], LeftLeg: ['kneeL', 'footL'], RightUpLeg: ['hipR', 'kneeR'], RightLeg: ['kneeR', 'footR'],
  },
  knees: [['hipL', 'kneeL', 'footL'], ['hipR', 'kneeR', 'footR']],    // bend forward only
  knock: { speed: 2.6, up: 1.2, spin: 0.55 },   // the killing blow: away from the killer, a little up, tipping back
  iterations: 6, damping: 0.985, friction: 0.55, couple: 0.35,
};
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = V(), _b = V(), _n = V(), _v = V(), _w = V(), _q = new THREE.Quaternion(), UP = V(0, 1, 0);

export class RagdollSystem {
  phase = 'postSim';
  init(game) {
    this.queue = [];
    game.events.on('death', (e) => this.queue.push(() => this.fall(game, e)));
    game.events.on('revive', ({ id }) => this.rise(game, id));
    game.events.on('despawn', ({ id }) => this.rise(game, id, true));
  }
  update(game, h) {
    for (const f of this.queue.splice(0)) f();
    const physics = game.service('physics'), g = physics.gravity;
    for (const [id, R, body] of game.world.query('ragdoll', 'body')) {
      const rb = R.rb;
      this.limbs(physics, R, h, g);
      // the capsule's stand-in follows: feet under the torso
      body.prev.copy(body.position);
      body.position.set(rb.position.x, rb.position.y - 0.6, rb.position.z);
      body.velocity.copy(rb.velocity);
    }
  }

  fall(game, { id, source }) {
    const W = game.world, body = W.get(id, 'body'), m = W.get(id, 'mover'), sk = W.get(id, 'motion')?.meta?.skeleton;
    const def = game.registry('character').get(W.get(id, 'archetype')?.id);
    if (!body || !sk || def?.ragdoll === false || W.has(id, 'ragdoll') || !W.get(id, 'health')?.dead) return;
    const physics = game.service('physics'), D = RAGDOLL, yaw = m?.facing ?? 0;
    const Q = new THREE.Quaternion().setFromAxisAngle(UP, yaw), P = body.position.clone();
    const at = (bone, lift = 0) => V(...sk[bone].p).setY(sk[bone].p[1] + lift);      // model space
    const world = (p) => p.clone().applyQuaternion(Q).add(P);
    // torso box from the skeleton: pelvis to neck, shoulder wide
    const lo = at(D.torso.from), hi = at(D.torso.to), w = Math.abs(at(D.torso.width).x);
    const com = lo.clone().add(hi).multiplyScalar(0.5);
    const rb = new RigidBody({ position: world(com), quaternion: Q, mass: D.mass, friction: 0.8, restitution: 0.05,
      boxes: [{ c: V(), half: V(w * 0.85, (hi.y - lo.y) / 2 + 0.05, D.torso.depth) }] });
    const thing = { id: `corpse:${id}`, corpse: id, body: rb, calm: Infinity, gone: false };
    rb.data = thing;
    const anchors = Object.fromEntries(Object.entries(D.anchors).map(([k, b]) => [k, at(b).sub(com)]));
    const v0 = body.velocity.clone();
    const pts = Object.fromEntries(Object.entries(D.points).map(([k, s]) => {
      const p = world(at(s.bone, s.lift ?? 0));
      return [k, { p, prev: p.clone().addScaledVector(v0, -1 / 60), r: s.r, m: s.m, rest: at(s.bone, s.lift ?? 0) }];
    }));
    const R = { rb, thing, pts, anchors, links: [], yaw, com };
    const spot = (k) => (pts[k] ? pts[k].rest : anchors[k].clone().add(com));
    for (const [a, b, min, max] of D.links) {
      const L = spot(a).distanceTo(spot(b));
      R.links.push({ a, b, min: (min ?? 1) * L, max: (max ?? 1) * L });
    }
    physics.remove(body);                                   // the capsule is out; the corpse is in
    physics.add(rb);
    rb.velocity.copy(v0);
    // the blow that killed: away from the killer, tipping it back
    const sb = source != null ? W.get(source, 'body') : null, K = D.knock;
    const away = sb ? V(P.x - sb.position.x, 0, P.z - sb.position.z).normalize() : V(-Math.sin(yaw), 0, -Math.cos(yaw));
    if (!Number.isFinite(away.x)) away.set(0, 0, -1);
    rb.applyImpulse(away.clone().multiplyScalar(K.speed * D.mass).setY(K.up * D.mass), world(hi).addScaledVector(UP, -K.spin * (hi.y - lo.y)));
    for (const p of Object.values(pts)) p.prev.addScaledVector(away, -K.speed / 60);
    W.add(id, 'ragdoll', R);
    game.events.emit('ragdoll.start', { id, thing });
  }
  rise(game, id, gone = false) {
    const W = game.world, R = W.get(id, 'ragdoll');
    if (!R) return;
    const physics = game.service('physics'), body = W.get(id, 'body');
    R.thing.gone = true;
    physics.remove(R.rb);
    if (!gone && body) { physics.add(body); body.velocity.set(0, 0, 0); }
    W.remove(id, 'ragdoll');
  }

  // verlet points: move, keep to the links (pulling on the torso), knees forward, collide with the world
  limbs(physics, R, h, g) {
    const D = RAGDOLL, rb = R.rb, pts = R.pts;
    const held = rb.holders?.size > 0;
    // at rest with the torso: the limbs are frozen too, until something moves it
    let moving = held || !rb.sleeping;
    for (const p of Object.values(pts)) if (p.p.distanceToSquared(p.prev) > 1e-8) moving = true;
    if (!moving) return;
    R.still = rb.velocity.lengthSq() < 0.01 && Object.values(pts).every((p) => p.p.distanceToSquared(p.prev) < 4e-6) ? (R.still ?? 0) + h : 0;
    if (R.still > 0.4 && !held) { for (const p of Object.values(pts)) p.prev.copy(p.p); rb.sleeping = true; rb.velocity.set(0, 0, 0); rb.angular.set(0, 0, 0); return; }
    for (const p of Object.values(pts)) {
      _v.subVectors(p.p, p.prev).multiplyScalar(D.damping);
      p.prev.copy(p.p);
      p.p.add(_v).addScaledVector(UP, g * h * h);
    }
    // what is near enough to touch, once a step
    const near = [], c0 = rb.position, reach = 1.4;
    for (const c of physics.colliders) if (c.body !== rb && (c.bound === undefined || c.center.distanceToSquared(c0) < (c.bound + reach) ** 2)) near.push(c);
    const anchor = (k, out) => out.copy(R.anchors[k]).applyQuaternion(rb.quaternion).add(rb.position);
    for (let it = 0; it < D.iterations; it++) {
      for (const [hk, kk, fk] of D.knees) {                       // a knee that bends backwards is put in front
        const hip = anchor(hk, _a), knee = pts[kk].p, foot = pts[fk].p;
        _v.subVectors(foot, hip); const L2 = _v.lengthSq();
        if (L2 < 1e-6) continue;
        _b.subVectors(knee, hip); const along = _b.dot(_v) / L2;
        _w.copy(hip).addScaledVector(_v, along);                  // the knee's foot on the hip-foot line
        _n.set(0, 0, 1).applyQuaternion(rb.quaternion);           // the torso's front
        _b.subVectors(knee, _w);
        const fwd = _b.dot(_n);
        if (fwd < 0) knee.addScaledVector(_n, -fwd);
      }
      for (const L of R.links) {
        const A = pts[L.a], B = pts[L.b], pa = A ? A.p : anchor(L.a, _a), pb = B ? B.p : anchor(L.b, _b);
        _v.subVectors(pb, pa);
        const d = _v.length(), want = THREE.MathUtils.clamp(d, L.min, L.max);
        if (d < 1e-6 || d === want) continue;
        _v.multiplyScalar((d - want) / d);                       // how far b must come toward a
        if (A && B) { const k = B.m / (A.m + B.m); A.p.addScaledVector(_v, k); B.p.addScaledVector(_v, k - 1); }
        else {
          const P = A ?? B, s = A ? 1 : -1;                        // the point moves; the torso feels a share of it
          P.p.addScaledVector(_v, s);
          if (it === 0 && _v.lengthSq() > 4e-6) rb.applyImpulse(_w.copy(_v).multiplyScalar(-s * P.m * D.couple / h), A ? pb : pa);
        }
      }
      for (const p of Object.values(pts)) this.touch(near, p);
    }
  }
  touch(near, p) {
    let hit = false;
    for (let k = 0; k < 2; k++) for (const c of near) {
      if (c.bound !== undefined && c.center.distanceToSquared(p.p) > (c.bound + p.r) ** 2) continue;
      const d = c.contact(p.p, p.r, _n);
      if (d > 0) { p.p.addScaledVector(_n, d); hit = true; }
    }
    if (!hit) return;
    // friction: the step's slide along the surface is cut, its bounce dropped
    _v.subVectors(p.p, p.prev);
    const vn = _v.dot(_n);
    _w.copy(_v).addScaledVector(_n, -vn).multiplyScalar(1 - RAGDOLL.friction);
    p.prev.copy(p.p).sub(_w).addScaledVector(_n, -Math.max(0, vn));
  }
}

export const ragdollOf = (game, id) => game.world.get(id, 'ragdoll') ?? null;
