// Faces that move: blinks, eyes that look at whoever matters (the one you talk to, someone speaking nearby, the
// player passing by) with quick darts, a jaw that follows the vowels of what is being said, and a little extra
// light on faces in talks and cutscenes. Drives the per-character uniforms render/look.js gives tagged faces
// (pivots from meta.face); no bones are touched. Presentation only (animate phase). Numbers: content/faces.js.
import * as THREE from 'three';
import { FACE } from '../content/faces.js';
import { VOWELS } from '../audio/voice/phones.js';
import { faceUniforms } from './look.js';

const rnd = ([a, b]) => a + Math.random() * (b - a);
const _T = new THREE.Matrix4(), _I = new THREE.Matrix4(), _p = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3();

// how open the mouth is for a phone (0..1): a vowel by its first formant, lips shut on m b p f v
export function jawFor(p) {
  const v = VOWELS[p];
  if (v) return THREE.MathUtils.clamp((v[0] - 250) / 480, 0.2, 1);
  return FACE.jaw.closed.includes(p) ? 0 : FACE.jaw.consonant;
}
export function jawAt(line, t) {
  if (!line || t < 0) return 0;
  if (!line.phones) return FACE.jaw.cry * (0.85 + 0.15 * Math.sin(t * 19));          // a cry: wide open
  const x = line.phones.find((q) => t >= q.t0 && t < q.t1);
  return x ? jawFor(x.p) : 0;
}
// blink curve: 0 open .. 1 shut, `t` s after it began
export function blinkAt(t, B = FACE.blink) {
  if (t < 0) return 0;
  if (t < B.close) return (t / B.close) ** 2;
  if (t < B.close + B.hold) return 1;
  const u = (t - B.close - B.hold) / B.open;
  return u < 1 ? 1 - u * u * (3 - 2 * u) : 0;
}

export class FaceView {
  phase = 'animate';
  init() { this.faces = new Map(); }

  // the face of one character model, made the first time it is seen
  face(model) {
    let F = this.faces.get(model);
    if (F !== undefined) return F;
    F = null;
    const m = model.meta?.face;
    if (m) {
      const U = [];
      let mesh = null;
      model.root.traverse((o) => { const u = o.userData?.toon?.userData?.face; if (o.isSkinnedMesh && u) { U.push(u); mesh ??= o; } });
      if (U.length) {
        for (const u of U) { u.uEyeL.value.fromArray(m.eyes[0]); u.uEyeR.value.fromArray(m.eyes[1]); u.uHinge.value.fromArray(m.hinge); u.uBlinkMax.value = m.blink; }
        const head = model.bones.Head, i = mesh.skeleton.bones.indexOf(head);
        F = { U, mesh, head, inv: mesh.skeleton.boneInverses[i], eyes: m.eyes.map((e) => new THREE.Vector3().fromArray(e)),
          gaze: new THREE.Vector2(), want: new THREE.Vector2(), off: new THREE.Vector2(), next: rnd(FACE.blink.every), blinkAt: -1,
          dart: 0, wander: 0, jaw: 0, target: null };
      }
    }
    this.faces.set(model, F);
    return F;
  }

  // the bind-space -> world transform of what the Head bone carries
  headMatrix(F) {
    return _T.multiplyMatrices(F.mesh.matrixWorld, F.mesh.bindMatrixInverse).multiply(_I.multiplyMatrices(F.head.matrixWorld, F.inv)).multiply(F.mesh.bindMatrix);
  }

  // who `id` looks at: [id of target or null]
  targetOf(game, id, body, facing, local, talk) {
    const W = game.world, G = FACE.gaze;
    if (talk) return id === talk.id ? local : id === local ? talk.id : talk.id;
    const ahead = (oid, range) => {
      const b = W.get(oid, 'body'); if (!b || oid === id) return false;
      const dx = b.position.x - body.position.x, dz = b.position.z - body.position.z, d = Math.hypot(dx, dz);
      if (d > range || d < 0.2) return false;
      const a = Math.atan2(dx, dz) - facing, off = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
      return off < G.cone;
    };
    for (const L of game.services.voices?.lines.values() ?? []) if (!L.done?.() && L.id !== id && W.get(L.id, 'model') && ahead(L.id, G.speaker)) return L.id;
    if (local != null && id !== local && ahead(local, G.notice)) return local;
    return null;
  }

  update(game, dt) {
    const W = game.world, G = FACE.gaze, cam = game.service('renderer').camera, t = game.time;
    const local = W.first('localPlayer')?.[0], talk = game.services.dialogue?.active ?? null, scene = game.services.cutscene?.active;
    const fill = faceUniforms.uFaceFill;
    fill.value += ((talk || scene ? FACE.fill.talk : 0) - fill.value) * Math.min(1, dt * FACE.fill.rate);
    for (const [id, model] of W.query('model')) {
      const F = this.face(model); if (!F) continue;
      const body = W.get(id, 'body'), dead = W.get(id, 'health')?.dead;
      if (!body || body.position.distanceTo(cam.position) > G.near) continue;
      const set = (k, v) => { for (const u of F.U) u[k].value = v; };
      if (dead) { set('uBlink', 0.92); set('uJaw', 0.35); continue; }
      // --- gaze: toward the target's eyes, in the head's own frame
      const facing = W.get(id, 'mover')?.facing ?? model.root.rotation.y;
      const who = this.targetOf(game, id, body, facing, local, talk);
      const M = this.headMatrix(F);
      _e.copy(F.eyes[0]).add(F.eyes[1]).multiplyScalar(0.5).applyMatrix4(M);
      let want = null;
      if (who != null) {
        const tm = W.get(who, 'model'), TF = tm && this.face(tm);
        if (TF) _p.copy(TF.eyes[0]).add(TF.eyes[1]).multiplyScalar(0.5).applyMatrix4(this.headMatrix(TF));
        else if (who === local && !tm) _p.copy(cam.position);
        else { const b = W.get(who, 'body'); _p.copy(b.position).setY(b.position.y + (b.height ?? 1.7) * 0.93); }
        _d.subVectors(_p, _e).applyMatrix3(new THREE.Matrix3().setFromMatrix4(M).invert()).normalize();
        want = [Math.atan2(_d.x, _d.z), Math.atan2(-_d.y, Math.hypot(_d.x, _d.z))];
        if (t > F.dart) { F.dart = t + rnd(G.drift.every); F.off.set((Math.random() - 0.5) * 2 * G.drift.by, (Math.random() - 0.5) * G.drift.by); }
      } else {
        if (t > F.wander) { F.wander = t + rnd(G.wander.every); F.off.set((Math.random() - 0.5) * 2 * G.wander.yaw, (Math.random() - 0.3) * G.wander.pitch); }
        want = [0, 0];
      }
      const ny = THREE.MathUtils.clamp(want[0] + F.off.x, -G.yaw, G.yaw), np = THREE.MathUtils.clamp(want[1] + F.off.y, -G.up, G.down);
      if (Math.hypot(ny - F.want.x, np - F.want.y) > FACE.blink.onGlance && t - F.blinkAt > 0.6) F.blinkAt = t;      // a big glance blinks
      F.want.set(ny, np);
      F.gaze.lerp(F.want, Math.min(1, dt * G.snap));
      set('uGaze', F.gaze);
      // --- blink
      if (t > F.next) { F.blinkAt = t; F.next = t + rnd(FACE.blink.every); }
      set('uBlink', blinkAt(t - F.blinkAt));
      // --- jaw: the line this one is saying
      const L = game.services.voices?.lines.get(id);
      const open = L && !L.done() ? jawAt(L, L.time()) : 0;
      F.jaw += (open - F.jaw) * Math.min(1, dt * FACE.jaw.rate);
      set('uJaw', F.jaw);
    }
  }
}
