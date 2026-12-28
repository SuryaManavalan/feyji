// The title's own little world: the hero's ship under sail on the open sea, the crew aboard, islands on the horizon. It has its
// own scene and camera and is drawn through the game's renderer until an island is loaded.
//   const S = await new SeaScene(renderer).load(); S.shot(name, {cut}); S.update(dt); S.leave()
// The ship really sails (+x), rides the same swell the sea shader draws (swell()), and leaves a wake.
import * as THREE from 'three';
import { atmosphere } from '../world/atmosphere.js';
import { SHIPS, BOAT } from '../world/island/landing.js';
import { SEA } from '../world/island/terrain.js';
import { crew, onShip } from '../content/crew.js';
import { SEA_LOOK, SAIL, SHOTS, ABOARD } from '../content/voyage.js';
import { loadKit } from './envkit.js';
import { updateOutline } from './look.js';
import { CharacterModel } from './CharacterModel.js';

// height of the sea at (x, z): the vertex shader's formula in world/atmosphere.js
export const swell = (x, z, t, a = SEA_LOOK.sea.swell) => a * (Math.sin(x * 0.21 + t * 0.9) + 0.6 * Math.sin(z * 0.17 - t * 0.7) + 0.35 * Math.sin((x + z) * 0.43 + t * 1.6));
const ease = (a, b, dt, s) => a + (b - a) * (1 - Math.exp(-dt / s));

export class SeaScene {
  constructor(renderer) {
    Object.assign(this, { R: renderer, scene: new THREE.Scene(), t: 0, x: 0, sail: 1, near: 0, mixers: [] });
    this.camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 600);
    this.ship = new THREE.Group(); this.scene.add(this.ship);
    this.air = [];
  }
  async load() {
    const S = this.scene, sun = new THREE.Vector3(...SEA_LOOK.sun).normalize(), H = SHIPS[BOAT];
    S.add(new THREE.HemisphereLight('#ffd9b4', '#4a5468', 1.7));
    const key = (this.key = new THREE.DirectionalLight('#ffb877', 3.4)), fill = new THREE.DirectionalLight('#c3cdea', 2.3);
    this.toSun = sun.clone().setY(0.42).normalize().multiplyScalar(40);           // a little higher than the sun that is seen: longer light, shorter shadows
    key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.04;
    Object.assign(key.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 90 });
    S.add(key, key.target, fill, fill.target); this.fill = fill;
    // the sky and sea of the islands, in another light
    const host = { service: () => ({ scene: S, camera: this.camera, renderer: this.R.renderer, composer: this.R.composer }), services: {}, addSystem: (s) => this.air.push(s) };
    this.sea = atmosphere(host, { sun, sea: 0, ground: () => -30, look: SEA_LOOK }).sea;      // no dry hold: nobody looks into it from here, and a rocking hull would show the gap
    const boat = (await loadKit(H.model.split('/')[0])).get(H.model.split('/')[1]);
    for (const p of boat.parts) { const m = new THREE.Mesh(p.geometry, p.material); m.castShadow = m.receiveShadow = !p.outline; this.ship.add(m); }
    S.add(this.wake(), ...this.horizon());
    this.shot('press', { cut: true });
    return this;
  }
  // the people aboard, after the ship is already on screen; one missing is no reason to stop
  async people() {
    const H = { x: 0, z: 0, yaw: 0, ...SHIPS[BOAT] };
    const all = [...crew(H).filter((p) => p.position[1] > SEA), onShip({ who: 'chola_warrior', ...ABOARD.hero }, H)];
    for (const p of all) {
      try {
        const m = await CharacterModel.load(p.who), idle = m.clips.find((c) => c.name === 'idle');
        m.root.position.set(p.position[0], p.position[1] - SEA, p.position[2]); m.root.rotation.y = p.facing;
        if (idle) { const mix = new THREE.AnimationMixer(m.root); mix.clipAction(idle).play(); mix.update(Math.random() * idle.duration); this.mixers.push(mix); }
        this.ship.add(m.root);
      } catch (e) { console.warn(`title: ${p.who}:`, e.message); }
    }
  }
  wake() {
    const g = new THREE.PlaneGeometry(44, 15, 88, 30).rotateX(-Math.PI / 2).translate(-13, 0, 0);
    const U = this.sea.material.uniforms, m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
      uniforms: { uTime: U.uTime, uShip: { value: new THREE.Vector2() }, uSwell: { value: SEA_LOOK.sea.swell } },
      vertexShader: /* glsl */`uniform float uTime, uSwell; uniform vec2 uShip; varying vec2 vL, vW;
        void main() { vL = position.xz; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xz;
          w.y += uSwell * (sin(w.x * 0.21 + uTime * 0.9) + 0.6 * sin(w.z * 0.17 - uTime * 0.7) + 0.35 * sin((w.x + w.z) * 0.43 + uTime * 1.6)) + 0.05;
          gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`uniform float uTime; varying vec2 vL, vW;
        float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main() {
          float back = 7.4 - vL.x, side = abs(vL.y);                               // metres behind the stem
          if (back < 0.0) discard;
          float hull = 2.3 * smoothstep(0.0, 6.0, back) * (1.0 - smoothstep(12.0, 15.5, back) * 0.8);
          float arm = exp(-pow((side - hull - back * 0.11) / (0.16 + back * 0.022), 2.0)) * exp(-back * 0.055);      // the bow wave, spreading
          float churn = smoothstep(14.0, 16.0, back) * exp(-pow(side / (0.9 + (back - 14.0) * 0.05), 2.0)) * exp(-(back - 14.0) * 0.07);
          float f = n(vW * 2.1) * 0.6 + n(vW * 5.3 + uTime * 0.4) * 0.4;
          float a = smoothstep(0.28, 0.72, f * (0.55 + (arm + churn))) * clamp(arm * 1.3 + churn, 0.0, 1.0);
          gl_FragColor = vec4(1.0, 0.93, 0.84, a * 0.8);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    const w = (this.foam = new THREE.Mesh(g, m)); w.frustumCulled = false; w.renderOrder = 1;
    return w;
  }
  // far islands: hazy shapes that keep their distance; the first lies ahead and comes closer on the voyage
  horizon() {
    const mk = (seed, r, h, tone) => {
      const g = new THREE.SphereGeometry(1, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2), P = g.attributes.position;
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i), z = P.getZ(i), k = 0.72 + 0.28 * Math.sin(x * 5 + seed) * Math.cos(z * 4 + seed * 2) + 0.07 * Math.sin(x * 23 + seed * 5) + 0.05 * Math.sin(z * 31 + x * 17);
        P.setXYZ(i, x * r, P.getY(i) ** 1.5 * h * k, z * r * 0.7);
      }
      // hazier toward the water, darker folds, the sun on one side
      const C = new Float32Array(P.count * 3), haze = new THREE.Color(SEA_LOOK.haze), land = new THREE.Color('#2c4a55'), sun = new THREE.Color(SEA_LOOK.sunColor), c = new THREE.Color();
      g.computeVertexNormals();
      for (let i = 0; i < P.count; i++) {
        const y = P.getY(i) / h, fold = 0.5 + 0.5 * Math.sin(P.getX(i) * 0.31 + Math.sin(P.getZ(i) * 0.23 + seed) * 2 + y * 3), side = Math.max(0, -g.attributes.normal.getZ(i));
        c.copy(haze).lerp(land, tone * (0.45 + 0.55 * Math.min(1, y * 2.4)) * (0.8 + 0.35 * fold)).lerp(sun, 0.12 * side * tone).toArray(C, i * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(C, 3));
      return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
    };
    this.far = [{ m: mk(1.7, 60, 27, 0.42), at: [265, -52], goal: true }, { m: mk(4.1, 75, 20, 0.2), at: [40, -300] }, { m: mk(7.3, 55, 24, 0.24), at: [-190, -230] }, { m: mk(9.2, 46, 14, 0.16), at: [-265, -30] }];
    return this.far.map((f) => f.m);
  }
  shot(name, { cut = false, time = 1.1 } = {}) {
    this.goal = SHOTS[name]; this.time = time;
    if (cut || !this.now) this.now = { at: [...this.goal.at], look: [...this.goal.look], fov: this.goal.fov };
  }
  update(dt) {
    dt = Math.min(dt, 0.1); this.t += dt; this.x += SAIL.speed * this.sail * dt;
    if (this.x > 1500) this.x -= 1500;                                        // the shaders' noise loses its grain far out
    const T = this.sea.material.uniforms, t = T.uTime.value, x = this.x, ship = this.ship, h = (a, b) => swell(x + a, b, t);
    // riding the swell: mean height, pitch from bow and stern, roll from the sides
    const bow = h(6, 0), stern = h(-6, 0), port = h(0, -3), star = h(0, 3);
    ship.position.set(x, (bow + stern + port + star) * 0.2, 0);
    ship.rotation.set(Math.atan2(port - star, 6) * 0.9 + Math.sin(t * 0.55) * 0.022, 0, Math.atan2(bow - stern, 12) * 0.9);
    this.foam.position.x = x;
    this.key.target.position.set(x, 3, 0); this.key.position.copy(this.key.target.position).add(this.toSun);
    this.fill.target.position.copy(this.key.target.position); this.fill.position.set(x + 12, 9, 22);
    for (const f of this.far) f.m.position.set(x + f.at[0] - (f.goal ? this.near * 150 : 0), -1, f.at[1] * (f.goal ? 1 - this.near * 0.5 : 1));
    for (const m of this.mixers) m.update(dt);
    // the camera floats after the ship, not with every wave
    const N = this.now, G = this.goal, mix = (k) => { for (let i = 0; i < 3; i++) N[k][i] = ease(N[k][i], G[k][i], dt, this.time); };
    mix('at'); mix('look'); N.fov = ease(N.fov, G.fov, dt, this.time);
    const cam = this.camera, narrow = Math.max(1, 1.45 / (innerWidth / innerHeight));                       // a narrow window steps back
    cam.aspect = innerWidth / innerHeight; cam.fov = Math.min(75, N.fov * narrow); cam.updateProjectionMatrix();
    cam.position.set(x + N.at[0] + Math.sin(t * 0.13) * 0.8, N.at[1] + Math.sin(t * 0.5) * 0.12, N.at[2] + Math.cos(t * 0.11) * 0.6);
    cam.lookAt(x + N.look[0], N.look[1], N.look[2]);
    for (const s of this.air) s.update(this.host ?? { services: {}, service: () => ({ camera: cam, renderer: this.R.renderer }) }, dt);
    updateOutline(cam.position.distanceTo(ship.position) - 1);
    this.R.show(this.scene, cam); this.R.composer.render();
  }
  leave() {
    this.R.show(); this.key.shadow.map?.dispose();
    for (const m of [this.sea, this.foam, ...this.far.map((f) => f.m)]) { m.geometry.dispose(); m.material.dispose(); }
    this.scene.clear();
  }
}
