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
    const strideW = this.gaitSpeed('walk') * this.duration('walk'), strideR = this.gaitSpeed('run') * this.duration('run');
    const b = smooth((s.speed - wv) / (rv - wv));
    const stride = THREE.MathUtils.lerp(strideW * (wv / this.gaitSpeed('walk')) ** 0.5, strideR, b);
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
    const loco = (grip, gw) => {
      const idleW = 1 - smooth(s.speed / wv), runW = b * (1 - idleW), walkW = (1 - b) * (1 - idleW);
      const base = (1 - A.w) * gw;
      const add = (n, w, t) => { if (w > 1e-3) S.push({ clip: this.clipFor(n, grip), t, w, layer: 'both' }); };
      add('idle', idleW * base, this.idleTime % this.duration('idle'));
      for (const [n, w] of [['walk', walkW], ['run', runW]]) {
        const c = this.clipFor(n, grip), d = this.clips[c]?.duration ?? 1;
        add(n, w * base, ((this.phase + (this.meta.events?.[c]?.lstep ?? 0)) % 1) * d);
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
      if (o.t >= end) { this.overlays.splice(this.overlays.indexOf(o), 1); continue; }
      const env = Math.min(smooth(o.t / o.fadeIn), smooth((end - o.t) / o.fadeOut)) * o.weight;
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
    return root;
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
