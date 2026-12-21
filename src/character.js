// Loads a pipeline character (GLB + sidecar JSON) and drives its layered animation (see Character).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();

export async function loadCharacter(name) {
  const [gltf, meta] = await Promise.all([
    loader.loadAsync(`/models/${name}.glb`),
    fetch(`/models/${name}.json`).then((r) => r.json()),
  ]);
  const root = gltf.scene;
  applyLook(root, meta.style ?? {});
  const c = new Character(root, gltf.animations, meta);
  for (const [socket, prop] of Object.entries(meta.loadout ?? {})) await c.equip(socket, prop);
  return c;
}

// ---------------------------------------------------------------- props
// Props are static GLBs built in socket space (grip at origin, +Y business end, +Z palm normal),
// attached under the character's socket_<name> node. Loaded once, cloned per use.
const propCache = new Map();
export function loadProp(name) {
  if (!propCache.has(name)) {
    propCache.set(name, Promise.all([
      loader.loadAsync(`/models/props/${name}.glb`),
      fetch(`/models/props/${name}.json`).then((r) => r.json()),
    ]).then(([gltf, meta]) => {
      applyLook(gltf.scene, meta.style ?? {});
      return { scene: gltf.scene, meta };
    }));
  }
  return propCache.get(name).then(({ scene, meta }) => ({ object: cloneWithLook(scene), meta }));
}

// Object3D.clone() JSON-copies userData, which would turn the stored materials into plain objects:
// clone, then re-link the material references from the source tree (shared, not duplicated)
function cloneWithLook(src) {
  const dst = src.clone(true);
  const a = [], b = [];
  src.traverse((o) => a.push(o));
  dst.traverse((o) => b.push(o));
  a.forEach((o, i) => {
    for (const k of ['pbr', 'toon']) if (o.userData[k]) b[i].userData[k] = o.userData[k];
  });
  return dst;
}

// toon/PBR materials, pixel filtering and ink outlines for any loaded asset
function applyLook(root, style) {
  const meshes = [];
  root.traverse((o) => { if (o.isMesh) meshes.push(o); });
  for (const o of meshes) {
    o.castShadow = true;
    o.receiveShadow = true;
    o.frustumCulled = false;   // skinned bounds don't follow the animation
    const m = o.material;
    for (const t of [m.map, m.normalMap, m.roughnessMap, m.metalnessMap]) {
      if (!t) continue;
      if (style.pixel) {       // chunky texels: no smoothing up close, mips far away
        t.magFilter = THREE.NearestFilter;
        t.minFilter = THREE.NearestMipmapLinearFilter;
        t.anisotropy = 1;
        t.needsUpdate = true;
      } else {
        t.anisotropy = 8;
      }
    }
    o.userData.pbr = m;
    o.userData.toon = toonFrom(m, style.toon_steps ?? 3);
    if (style.outline) o.parent.add(outlineFor(o, style.outline));
  }
  root.userData.shading = style.shading ?? 'toon';
  setShading(root, root.userData.shading);
}

// ---------------------------------------------------------------- look
const gradients = {};
function gradient(steps) {
  // banded light ramp for MeshToonMaterial (nearest-sampled = hard value steps)
  if (gradients[steps]) return gradients[steps];
  const data = new Uint8Array(steps * 4);
  for (let i = 0; i < steps; i++) {
    const v = Math.round(255 * (0.38 + 0.62 * (i / (steps - 1)) ** 0.9));
    data.set([v, v, v, 255], i * 4);
  }
  const t = new THREE.DataTexture(data, steps, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return (gradients[steps] = t);
}

function toonFrom(m, steps) {
  const t = new THREE.MeshToonMaterial({
    map: m.map, normalMap: m.normalMap, normalScale: m.normalScale,
    gradientMap: gradient(steps), color: m.color,
  });
  t.name = m.name + '_toon';
  // metals have bright albedo meant for reflections; under toon light darken them and give them a hard
  // painted glint instead (metal mask = blue channel of the glTF metallic-roughness map)
  const mr = m.metalnessMap ?? m.roughnessMap;
  if (mr) {
    t.onBeforeCompile = (sh) => {
      sh.uniforms.uMR = { value: mr };
      sh.fragmentShader = 'uniform sampler2D uMR;\n' + sh.fragmentShader
        .replace('#include <map_fragment>', `#include <map_fragment>
  float metalMask = texture2D(uMR, vMapUv).b;
  diffuseColor.rgb *= mix(1.0, 0.55, metalMask);`)
        .replace('#include <opaque_fragment>', `vec3 vdir = normalize(vViewPosition);
  float glint = step(0.86, abs(dot(normal, vdir)) * (0.6 + 0.4 * metalMask)) * metalMask;
  outgoingLight += diffuseColor.rgb * glint * 0.45;
  #include <opaque_fragment>`);
    };
  }
  return t;
}

export function setShading(root, mode) {
  root.traverse((o) => {
    if (o.isMesh && o.userData.pbr) o.material = mode === 'toon' ? o.userData.toon : o.userData.pbr;
  });
}

// Inverted-hull ink outline: the same skinned geometry, pushed out along its normals in bind pose
// (skinning then carries the offset), back faces only, flat colour. Width is world metres, widened
// a little with camera distance so the line stays readable when zoomed out.
const outlineUniforms = { uOutline: { value: 1.0 } };   // camera-distance scale, shared
function outlineFor(mesh, { width = 0.012, color = [0.05, 0.035, 0.03] }) {
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(...color), side: THREE.BackSide, fog: false });
  const weighted = !!mesh.geometry.attributes._outline;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uOutline = outlineUniforms.uOutline;
    sh.uniforms.uWidth = { value: width };
    const w = weighted ? ' * _outline' : '';
    sh.vertexShader = 'uniform float uOutline;\nuniform float uWidth;\n' + (weighted ? 'attribute float _outline;\n' : '') +
      sh.vertexShader.replace('#include <begin_vertex>',
        `#include <begin_vertex>\n  transformed += normalize(normal) * uWidth * uOutline${w};`);
  };
  const o = mesh.isSkinnedMesh ? new THREE.SkinnedMesh(mesh.geometry, mat) : new THREE.Mesh(mesh.geometry, mat);
  if (mesh.isSkinnedMesh) o.bind(mesh.skeleton, mesh.bindMatrix);
  o.position.copy(mesh.position); o.quaternion.copy(mesh.quaternion); o.scale.copy(mesh.scale);
  o.frustumCulled = false;
  o.castShadow = false;
  o.name = mesh.name + '_outline';
  o.userData.outline = true;
  return o;
}

export function updateOutline(camDistance) {
  outlineUniforms.uOutline.value = THREE.MathUtils.clamp(0.35 + camDistance * 0.16, 0.5, 1.6);
}

// ---------------------------------------------------------------- animation
// Layered, data-driven animation. Every frame the Character builds a list of weighted samples
// {clip, time, weight} per body layer ('lo' = hips + legs, 'up' = spine and everything above), then
// applies them through one AnimationMixer with all clocks driven by us (no mixer-side fading):
//   locomotion  idle / walk / run blend-space on speed, walk & run phase-locked at the left heel strike
//   air         the jump clip scrubbed by vertical velocity (tuck on the way up, legs reach for the ground)
//   overlays    one-shots (attack, draw, landing) stacked on top with an envelope; each says how much of the
//               lower body it takes (attacks take the legs only when standing still, so you can fight on the move)
// Grip classes swap clip variants (`walk@polearm`) with a short cross-blend.
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const _up = new THREE.Vector3(), _ax = new THREE.Vector3(), _pq = new THREE.Quaternion(), _rq = new THREE.Quaternion();
// yaw (three.js convention, 0 = +Z) of the facing implied by a left->right bone pair (shoulders, thighs)
const _la = new THREE.Vector3(), _lb = new THREE.Vector3();
function lineYaw(left, right) {
  left.getWorldPosition(_la); right.getWorldPosition(_lb);
  const dx = _la.x - _lb.x, dz = _la.z - _lb.z;          // points to the character's left
  return Math.atan2(-dz, dx);                             // forward = left x up
}
// rotate a bone by angle about a world-space axis (its children follow); keeps world matrices current
function rotateWorld(bone, axis, angle) {
  bone.parent.getWorldQuaternion(_pq);
  _rq.setFromAxisAngle(axis, angle);
  bone.quaternion.premultiply(_pq.clone().invert().multiply(_rq).multiply(_pq));
  bone.updateMatrixWorld(true);
}
const smooth = (x) => { x = THREE.MathUtils.clamp(x, 0, 1); return x * x * (3 - 2 * x); };

export class Character {
  constructor(root, clips, meta) {
    Object.assign(this, { root, meta });
    this.mixer = new THREE.AnimationMixer(root);
    this.sockets = {};
    this.equipped = {};
    root.traverse((o) => { if (o.name.startsWith('socket_')) this.sockets[o.name.slice(7)] = o; });
    // split every clip into lower / upper body
    const upper = new Set();
    root.getObjectByName('Spine')?.traverse((o) => upper.add(o.name));
    this.clips = {};
    this.layers = {};
    for (const clip of clips) {
      this.clips[clip.name] = clip;
      const part = (up) => new THREE.AnimationClip(`${clip.name}|${up ? 'up' : 'lo'}`, clip.duration,
        clip.tracks.filter((t) => upper.has(t.name.split('.')[0]) === up));
      this.layers[clip.name] = { lo: this.mixer.clipAction(part(false)), up: this.mixer.clipAction(part(true)) };
    }
    this.live = new Set();          // actions given weight last frame
    this.grip = null; this.prevGrip = null; this.gripBlend = 1;
    this.phase = 0;                 // gait phase (0 = left heel strike)
    this.idleTime = 0;
    this.air = { w: 0, t: 0, active: false, vy0: 6 };
    this.overlays = [];
    this.handlers = {};             // event name -> fn(overlayName)
    this.frozen = null;
    this.speed = 0;
    // directional gait sets from the pipeline: {set: [{clip, angle (rad, 0 fwd, +left), speed}]}
    this.sets = {};
    for (const [clip, g] of Object.entries(meta.locomotion ?? {})) {
      if (!g.set || clip.includes('@')) continue;
      (this.sets[g.set] ??= []).push({ clip, angle: THREE.MathUtils.degToRad(g.angle), speed: g.speed });
    }
    for (const list of Object.values(this.sets)) list.sort((a, b) => a.angle - b.angle);
    this.bones = {};
    root.traverse((o) => { if (o.isBone) this.bones[o.name] = o; });
    this.warp = 0;                  // current hip yaw warp (rad)
    this.post = { moveAngle: 0, aimPitch: 0, aimYaw: 0, wMove: 0 };
  }

  // two nearest clips of a gait set around angle th (rad): [{clip, w}], plus the residual angle not covered
  dirBlend(set, th) {
    const L = this.sets[set];
    if (!L?.length) return null;
    if (L.length === 1) return { parts: [{ clip: L[0].clip, w: 1, c: L[0] }], residual: wrapA(th - L[0].angle) };
    // nearest clip counter-clockwise (lo) and clockwise (hi) of th
    const TAU = Math.PI * 2, pos = (x) => ((x % TAU) + TAU) % TAU;
    let lo = null, hi = null, dlo = Infinity, dhi = Infinity;
    for (const c of L) {
      const dl = pos(th - c.angle), dh = pos(c.angle - th);
      if (dl < dlo) { dlo = dl; lo = c; }
      if (dh < dhi) { dhi = dh; hi = c; }
    }
    const span = dlo + dhi;
    if (lo === hi || span < 1e-4) return { parts: [{ clip: lo.clip, w: 1, c: lo }], residual: 0 };
    // only blend neighbours closer than 130 deg apart; otherwise snap to the nearer one and warp the rest
    if (span > THREE.MathUtils.degToRad(130)) {
      const near = dlo <= dhi ? lo : hi;
      return { parts: [{ clip: near.clip, w: 1, c: near }], residual: wrapA(th - near.angle) };
    }
    const f = dlo / span;
    const best = { parts: [{ clip: lo.clip, w: 1 - f, c: lo }, { clip: hi.clip, w: f, c: hi }], residual: 0 };
    return best;
  }

  // ---- queries
  has(clip) { return !!this.clips[clip]; }
  clipFor(name, grip = this.grip) {
    const v = grip ? `${name}@${grip}` : name;
    return this.clips[v] ? v : name;
  }
  duration(name) { return this.clips[this.clipFor(name)]?.duration ?? 0; }
  event(name, ev) { return this.meta.events?.[this.clipFor(name)]?.[ev]; }
  // gameplay timing of a one-shot event (e.g. the attack's 'hit') in seconds from its start
  eventTime(name, ev) { const ph = this.event(name, ev); return ph == null ? null : ph * this.duration(name); }
  gaitSpeed(name) { return this.meta.speeds?.[name] ?? (name === 'run' ? 5 : 1.2); }
  get busy() { return this.overlays.find((o) => o.name === 'attack') ?? null; }
  on(ev, fn) { this.handlers[ev] = fn; }

  // ---- commands
  // one-shot overlay. opts: lower (0..1 share of the legs it takes), fadeIn, fadeOut, from (start phase),
  // rate, weight, keepLegs (stop taking the legs once moving)
  overlay(name, opts = {}) {
    const clip = this.clipFor(name);
    if (!this.has(clip)) return null;
    this.overlays = this.overlays.filter((o) => o.name !== name);
    const o = {
      name, clip, dur: this.clips[clip].duration, t: (opts.from ?? 0) * this.clips[clip].duration, lower: 1,
      fadeIn: 0.1, fadeOut: 0.25, rate: 1, weight: 1, events: this.meta.events?.[clip] ?? {}, root: this.meta.root_motion?.[clip],
      ...opts,
    };
    o.root0 = this._root(o, o.t);
    this.overlays.push(o);
    return o;
  }
  // end an overlay early (fades out from now); a looping one stops looping
  stop(name) {
    for (const o of this.overlays) if (o.name === name) { o.loop = false; o.next = null; o.end = Math.min(o.end ?? 1, (o.t + o.fadeOut) / o.dur); }
  }
  playing(name) { return this.overlays.some((o) => o.name === name); }
  attack() {
    const a = this.busy;
    if (a && a.t / a.dur < 0.7) return false;         // allow chaining from the follow-through
    return this.overlay('attack', { lower: this.speed < 0.4 ? 1 : 0, fadeIn: 0.08, fadeOut: 0.3, keepLegs: false });
  }
  // jump anticipation: starts the take-off clip; returns seconds until the feet should leave the ground
  jumpStart() {
    const clip = this.clipFor('jump_up');
    const take = (this.meta.events?.[clip]?.takeoff ?? 0.1) * this.clips[clip].duration;
    const lead = Math.min(0.09, take);
    Object.assign(this.air, { active: true, clip, t: take - lead, take, scrub: false });
    return lead;
  }
  takeoff(vy0) { Object.assign(this.air, { vy0, scrub: true }); }
  land(fallSpeed) {
    this.air.active = false;
    const k = THREE.MathUtils.clamp((fallSpeed - 2) / 8, 0.25, 1);
    const moving = this.speed > 0.5;
    this.overlay('jump_land', { weight: moving ? k * 0.6 : k, lower: 1, fadeIn: 0.03, from: 0.02,
      fadeOut: moving ? 0.2 : 0.35, end: moving ? 0.3 : (this.event('jump_land', 'recovered') ?? 0.6) });
  }
  // debug: freeze a clip at phase t (0..1)
  pose(clip, t) { this.frozen = { clip, t }; this._apply([{ clip, t: t * this.clips[clip].duration, w: 1, layer: 'both' }]); }

  // put a prop (by name) into a socket, replacing what was there; null empties the socket
  async equip(socket, propName) {
    const node = this.sockets[socket];
    if (!node) throw new Error(`no socket ${socket}`);
    const old = this.equipped[socket];
    const prop = propName ? await loadProp(propName) : null;
    if (old) node.remove(old.object);
    if (prop) {
      prop.object.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
      setShading(prop.object, this.root.userData.shading);
      node.add(prop.object);
      this.equipped[socket] = { name: propName, ...prop };
    } else {
      delete this.equipped[socket];
    }
    if (socket === 'hand_R') {
      const g = prop?.meta.grip ?? null;
      if (g !== this.grip) { this.prevGrip = this.grip; this.grip = g; this.gripBlend = 0; }
      // drawing from a holster (sword out of its scabbard) plays the grip's draw, upper body only
      if (prop?.meta.holster && this.has(`draw@${g}`)) this.overlay('draw', { lower: 0, from: 0.35, fadeIn: 0.1, fadeOut: 0.3 });
      // holsters: while a prop is held another socket may show something else (drawn sword -> empty scabbard)
      for (const [sk, def] of Object.entries(this.meta.loadout ?? {})) {
        if (sk === 'hand_R' || !this.sockets[sk]) continue;
        const h = prop?.meta.holster;
        const want = h && h[0] === sk ? h[1] : def;
        if (this.equipped[sk]?.name !== want) await this.equip(sk, want);
      }
    }
    return prop;
  }

  // ---- per frame
  // s: {speed (m/s, horizontal), walk, run (the controller's gait speeds), vy (vertical m/s), grounded}
  // returns the overlay root motion this frame as a character-local displacement (x left, z forward)
  update(dt, s) {
    if (this.frozen) { this.mixer.update(0); return null; }
    this.speed = s.speed;
    this.gripBlend = Math.min(1, this.gripBlend + dt / 0.25);
    // locomotion phase: advance by distance over stride, so feet match the ground at any speed
    const wv = s.walk, rv = s.run;
    const strideOf = (set) => {
      const bl = this.dirBlend(set, s.moveAngle ?? 0);
      if (!bl) return this.gaitSpeed(set) * this.duration(set);
      return bl.parts.reduce((acc, p) => acc + p.w * (p.c.speed || 1) * this.duration(p.clip), 0);
    };
    const b = smooth((s.speed - wv) / (rv - wv));
    const stride = s.crouched && this.sets.crouch ? strideOf('crouch')
      : THREE.MathUtils.lerp(strideOf('walk') * (wv / (this.gaitSpeed('walk') || wv)) ** 0.5, strideOf('run'), b);
    this.phase = (this.phase + (s.speed / stride) * dt) % 1;
    this.idleTime += dt;
    // air: before take-off play through the anticipation; once airborne scrub by vertical velocity
    const A = this.air;
    if (A.active) {
      const dur = this.clips[A.clip].duration;
      if (!A.scrub) A.t = Math.min(A.t + dt, A.take);
      else {
        const u = THREE.MathUtils.clamp((A.vy0 - s.vy) / (2 * A.vy0), 0, 1);
        A.t = Math.max(A.t, A.take + u * (dur - A.take - 0.02));
      }
    } else if (!s.grounded) {                     // walked off a ledge: fall pose without the jump
      Object.assign(this.air, { active: true, clip: this.clipFor('jump_up'), take: 0, t: 0.5 * this.duration('jump_up'), scrub: true, vy0: 6 });
    }
    A.w = THREE.MathUtils.clamp(A.w + (A.active ? dt / 0.08 : -dt / 0.12), 0, 1);

    // samples per layer, lowest first; each overlay scales everything beneath it
    const S = [];
    const th = s.moveAngle ?? 0;
    let residual = 0;
    const loco = (grip, gw) => {
      const crouch = s.crouched && this.sets.crouch;
      const base = (1 - A.w) * gw;
      const add = (clip, w, t, layer = 'both') => { if (w > 1e-3 && this.clips[clip]) S.push({ clip, t, w, layer }); };
      const timeOf = (clip) => {
        const d = this.clips[clip]?.duration ?? 1;
        return ((this.phase + (this.meta.events?.[clip]?.lstep ?? 0)) % 1) * d;
      };
      const idleClip = crouch && this.has('crouch_idle') ? 'crouch_idle' : 'idle';
      const moveSets = crouch ? [['crouch', smooth(s.speed / (s.crouch ?? 1.5))]]
        : [['walk', (1 - b) * smooth(s.speed / wv)], ['run', b * smooth(s.speed / wv)]];
      const idleW = 1 - moveSets.reduce((acc, [, w]) => acc + w, 0);
      add(this.clipFor(idleClip, grip), idleW * base, this.idleTime % this.duration(idleClip));
      for (const [set, w] of moveSets) {
        if (w <= 1e-3) continue;
        const blend = this.dirBlend(set, th);
        const fwd = this.clipFor(set, grip);
        if (!blend) { add(fwd, w * base, timeOf(fwd)); continue; }
        residual += blend.residual * w;
        // legs: directional clips; upper body: the grip's forward clip when armed (weapon held right while strafing)
        const armedUpper = grip && fwd !== set;
        for (const part of blend.parts) add(part.clip, part.w * w * base, timeOf(part.clip), armedUpper ? 'lo' : 'both');
        if (armedUpper) add(fwd, w * base, timeOf(fwd), 'up');
      }
      if (A.w > 0 && A.clip) S.push({ clip: this.clipFor('jump_up', grip), t: A.t, w: A.w * gw, layer: 'both' });
    };
    if (this.gripBlend < 1 && this.prevGrip !== this.grip) loco(this.prevGrip, 1 - this.gripBlend);
    loco(this.grip, this.prevGrip !== this.grip ? this.gripBlend : 1);

    let root = null;
    for (const o of [...this.overlays]) {
      const t0 = o.t;
      o.t += dt * o.rate;
      const end = (o.end ?? 1) * o.dur;
      for (const [ev, ph] of Object.entries(o.events)) {
        if (t0 < ph * o.dur && o.t >= ph * o.dur) this.handlers[ev]?.(o.name, ev);
      }
      if (o.loop && o.t >= o.dur) { o.t %= o.dur; o.looped = true; }
      if (o.next && !o.spawned && o.t >= end - o.fadeOut) {          // chained: start the next as this one fades
        o.spawned = true;
        const nx = typeof o.next === 'string' ? { name: o.next } : o.next;
        this.overlay(nx.name, { lower: o.lower, fadeIn: o.fadeOut, ...nx });
      }
      if (!o.loop && o.t >= end) { this.overlays.splice(this.overlays.indexOf(o), 1); continue; }
      const env = (o.looped ? 1 : smooth(o.t / o.fadeIn)) * (o.loop ? 1 : smooth((end - o.t) / o.fadeOut)) * o.weight;
      if (o.keepLegs === false && s.speed > 0.6) o.lower = Math.max(0, o.lower - dt * 5);
      for (const [layer, w] of [['up', env], ['lo', env * o.lower]]) {
        if (w <= 1e-3) continue;
        for (const x of S) if (x.layer === layer || x.layer === 'both') {
          if (x.layer === 'both') { x.layer = 'split'; S.push({ ...x, layer: 'up' }); x.layer = 'lo'; }
          if (x.layer === layer) x.w *= 1 - w;
        }
        S.push({ clip: o.clip, t: Math.min(o.t, o.dur - 1e-3), w, layer });
      }
      if (o.root && o.lower > 0) {               // root motion (e.g. the slash's lunge), legs-owned share only
        const r1 = this._root(o, o.t), k = env * o.lower;
        root = root ?? new THREE.Vector3();
        root.x += (r1.x - o.root0.x) * k; root.z += (r1.z - o.root0.z) * k;
        o.root0 = r1;
      }
    }
    this._apply(S);
    this.mixer.update(0);
    const moving = THREE.MathUtils.clamp(s.speed / 0.5, 0, 1) * (1 - A.w) * (this.overlays.some((o) => o.lower > 0.5) ? 0 : 1);
    this.post.moving = moving;
    const targetWarp = THREE.MathUtils.clamp(residual, -1.2, 1.2) * moving;
    this.warp += (targetWarp - this.warp) * Math.min(1, dt * 10);
    this._postPose(s);
    return root;
  }

  // procedural layers on top of the sampled pose: hip orientation warp (legs toward travel the clips don't cover),
  // spine twist toward the aim yaw (feet planted while idle) and aim pitch (bend to look up / down)
  _postPose(s) {
    const B = this.bones, up = _up.set(0, 1, 0);
    const facing = this.root.rotation.y;
    const right = _ax.set(1, 0, 0).applyAxisAngle(up, facing);            // character's local +X (its left), world
    const moving = this.post.moving ?? 0;
    const pitch = -THREE.MathUtils.degToRad(s.aimPitch ?? 0) * (s.aimPitchWeight ?? 0.8);
    this.root.updateMatrixWorld(true);
    // 1. legs: orientation warp for travel the clips don't cover
    if (Math.abs(this.warp) > 1e-3 && B.Hips) rotateWorld(B.Hips, up, this.warp);
    // 2. directional clips that turn the whole body (most library strafes do): bring the hips halfway back,
    //    so the legs run crab-wise instead of the body facing sideways
    if (moving > 0.01 && B.Hips && B.LeftUpLeg && B.RightUpLeg) {
      const hy = wrapA(lineYaw(B.LeftUpLeg, B.RightUpLeg) - facing);
      rotateWorld(B.Hips, up, -hy * 0.5 * moving);
    }
    // 3. chest lock while moving: twist the spine so the shoulders square up to the aim
    const chain = [['Spine', 0.3], ['Spine1', 0.35], ['Spine2', 0.35]];
    if (moving > 0.01 && B.LeftArm && B.RightArm) {
      const c = THREE.MathUtils.clamp(wrapA(facing - lineYaw(B.LeftArm, B.RightArm)), -1.8, 1.8) * moving;
      for (const [n, k] of chain) if (B[n]) rotateWorld(B[n], up, c * k);
    }
    // 4. aim: yaw twist toward the camera while the feet stay planted, pitch to look up / down
    const aimYaw = THREE.MathUtils.clamp(s.aimYawOffset ?? 0, -1.6, 1.6);
    for (const [n, k] of [...chain.map(([n]) => [n, 0.25]), ['Neck', 0.25]]) {
      if (!B[n]) continue;
      if (aimYaw) rotateWorld(B[n], up, aimYaw * k);
      if (pitch) rotateWorld(B[n], right, pitch * k);
    }
  }

  _root(o, t) {
    const r = o.root; if (!r) return { x: 0, z: 0 };
    const u = THREE.MathUtils.clamp(t / o.dur, 0, 1) * (r.t.length - 1), i = Math.min(Math.floor(u), r.t.length - 2), f = u - i;
    return { x: THREE.MathUtils.lerp(r.x[i], r.x[i + 1], f), z: THREE.MathUtils.lerp(r.z[i], r.z[i + 1], f) };
  }

  _apply(samples) {
    const now = new Map();
    for (const x of samples) {
      if (!this.layers[x.clip]) continue;
      const parts = x.layer === 'both' ? ['lo', 'up'] : [x.layer];
      for (const part of parts) {
        const a = this.layers[x.clip][part];
        const prev = now.get(a);
        if (prev) { prev.w += x.w; continue; }           // same clip twice (grip variants coincide): sum
        now.set(a, { w: x.w, t: x.t });
      }
    }
    for (const a of this.live) if (!now.has(a)) { a.weight = 0; }
    for (const [a, { w, t }] of now) {
      if (!a.isScheduled()) { a.play(); a.timeScale = 0; }
      a.enabled = true; a.weight = w; a.time = t;
    }
    this.live = new Set(now.keys());
    if (this.frozen) this.mixer.update(0);
  }
}
