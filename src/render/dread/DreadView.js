// The dread on screen (services.dread: value, trip, vision, seed). One pass between bloom and the output: the world folds into patterns
// (world.glsl.js) and the entity, drawn first into a small buffer, comes through it (entity.glsl.js). Nothing runs while nothing is
// felt. Setting `visions`: full; soft (patterns and rim, no visions); off. Graphics quality only sets how finely the entity is drawn.
// It also draws the beam over the stone the shrine needs (renderer.beacon, BuildView.js), last, so nothing here can hide it; the ground round
// the stone never folds. That works with visions off too.
// Visions fade in and out and are spaced out (content/dread.js): never more than one a second, and never brighter than the picture allows.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { DREAD, felt } from '../../content/dread.js';
import { BINDING, HUES, SHAPE, at } from '../../content/binding.js';
import { ENTITY } from './entity.glsl.js';
import { HALL } from './hall.glsl.js';
import { morph, part } from './morph.js';
import { crystalUniforms } from '../crystal.js';
import { WORLD } from './world.glsl.js';

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const U = (o) => Object.fromEntries(Object.entries(o).map(([k, value]) => [k, { value }]));

export class DreadPass extends Pass {
  constructor(camera) {
    super();
    this.camera = camera; this.detail = 0.4; this.ease = 1; this.w = this.h = 1;                    // detail: the entity's buffer against the screen's
    this.entity = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: ENTITY, depthTest: false, depthWrite: false,
      uniforms: U({ uTime: 0, uSeed: 0, uAspect: 1.7, uPower: 0, uLook: new THREE.Vector2() }) });
    this.hall = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: HALL, depthTest: false, depthWrite: false,
      uniforms: U({ uTime: 0, uSeed: 0.3, uAspect: 1.7, uPower: 0, uLook: new THREE.Vector2(), uInvProj: null, uCamWorld: null, uEye: null, uStone: null, uTurn: new THREE.Vector2(1, 0), uDeep: HUES.island.deep.map((c) => new THREE.Vector3(...c)), uFar: new THREE.Vector3(...HUES.island.far) }) });
    this.world = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: WORLD, depthTest: false, depthWrite: false,
      uniforms: U({ tDiffuse: null, tDepth: null, tEntity: null, tHall: null, uHall: new THREE.Vector2(), uInvProj: new THREE.Matrix4(), uCamWorld: new THREE.Matrix4(), uViewProj: new THREE.Matrix4(), uEye: new THREE.Vector3(), uSelf: new THREE.Vector3(0, -1e4, 0),
        uTrip: 0, uVision: 0, uEdge: 0, uTime: 0, uAspect: 1.7, uSky: 0, uBeacon: new THREE.Vector4(), uStone: new THREE.Vector4(), uBind: new THREE.Vector4(), uRings: new THREE.Vector3(), uStoneAt: new THREE.Vector2(), uHint: new THREE.Vector3(), uIdol: new THREE.Vector4(0.24, 1.12, 1.15, 0.44), uAct: new THREE.Vector4(), uSeat: new THREE.Vector4(0.64, 1.04, 1, 0), uFolk: [0, 1, 2].map(() => new THREE.Vector4()), uSelfAt: new THREE.Vector3() }) });
    this.quad = new FullScreenQuad(this.world);
    this.small = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
    this.world.uniforms.tEntity.value = this.small.texture;
    this.deep = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, magFilter: THREE.LinearFilter }); this.world.uniforms.tHall.value = this.deep.texture;
    for (const k of ['uInvProj', 'uCamWorld', 'uEye', 'uStone', 'uTime']) this.hall.uniforms[k] = this.world.uniforms[k];               // the same camera and clock
  }
  setSize(w, h) { this.w = w; this.h = h; }
  render(renderer, writeBuffer, readBuffer) {
    const u = this.world.uniforms, c = this.camera;
    u.tDiffuse.value = readBuffer.texture; u.tDepth.value = readBuffer.depthTexture;
    u.uInvProj.value.copy(c.projectionMatrixInverse); u.uCamWorld.value.copy(c.matrixWorld); u.uEye.value.setFromMatrixPosition(c.matrixWorld);
    u.uViewProj.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    if (u.uVision.value > 0.002 || u.uSky.value > 0.002) this.draw(renderer, this.entity, this.small);
    if (u.uHall.value.x > 0.002) this.draw(renderer, this.hall, this.deep);
    this.quad.material = this.world; renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.quad.render(renderer);
  }
  // one of the ray-marched pictures, in its small buffer
  draw(renderer, material, target) {
    const w = Math.max(64, Math.min(960, Math.round(this.w * this.detail * this.ease))), h = Math.max(36, Math.round(w * this.h / this.w));
    if (target.width !== w || target.height !== h) target.setSize(w, h);
    this.quad.material = material; renderer.setRenderTarget(target);
    const end = this.probe && material === this.hall ? this.clock(renderer) : null; this.quad.render(renderer); end?.();
  }
  // what the hall costs on this machine's GPU (debug): probe = {ms: [], size}; stays empty where the browser won't tell
  clock(renderer) {
    const gl = renderer.getContext(), X = gl.getExtension('EXT_disjoint_timer_query_webgl2'), P = this.probe; if (!X) return null;
    P.size = `${this.deep.width}x${this.deep.height}`; P.open ??= [];
    P.open = P.open.filter((q) => { if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) return true; if (!gl.getParameter(X.GPU_DISJOINT_EXT)) P.ms.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q); return false; });
    const q = gl.createQuery(); gl.beginQuery(X.TIME_ELAPSED_EXT, q); return () => { gl.endQuery(X.TIME_ELAPSED_EXT); P.open.push(q); };
  }
  // before it is needed: the shader built while the player is still walking, so the scene doesn't stutter
  prepare(renderer) { if (!this.ready) { this.ready = true; const w = this.w, h = this.h; this.w = 64; this.h = 36; this.draw(renderer, this.hall, this.deep); this.w = w; this.h = h; renderer.setRenderTarget(null); } }
  dispose() { this.hall.dispose(); this.deep.dispose(); this.entity.dispose(); this.world.dispose(); this.small.dispose(); this.quad.dispose(); }
}

export class DreadView {
  phase = 'camera';                                                            // just before the picture is drawn
  init(game) {
    const R = game.service('renderer'), C = R.composer, at = C.passes.findIndex((p) => p instanceof OutputPass);
    for (const t of [C.renderTarget1, C.renderTarget2]) { t.depthTexture = new THREE.DepthTexture(t.width, t.height, THREE.UnsignedIntType); t.dispose(); }     // the scene's depth, to find the surfaces
    this.scene = R.scene; this.pass = R.dreadPass = new DreadPass(R.camera); this.pass.enabled = false;
    C.insertPass(this.pass, at < 0 ? C.passes.length : at);
    for (const e of ['hunt.build', 'binding.start']) game.events.on(e, () => { if ((game.settings?.visions ?? 'full') === 'full') this.pass.prepare(R.renderer); });
    game.events.on('binding.blow', ({ i }) => { if (game.settings?.shake !== false) game.services.camera?.fx?.trauma((game.services.binding.spec ?? BINDING).shake[i]); });
  }
  update(game, dt) {
    const S = game.services.dread, mode = game.settings?.visions ?? 'full', P = this.pass;
    // while people talk in a scene it holds back, so faces and words stay clear (the binding is a scene of its own)
    const talk = !!game.services.cutscene?.active && game.services.binding?.t == null, calm = (this.calm = THREE.MathUtils.damp(this.calm ?? 1, talk ? 0 : 1, 3, dt));
    const B = game.services.renderer.beacon, echo = mode === 'off' ? 0 : (S?.echo ?? 0) * calm;
    const k = mode === 'off' || !S ? 0 : felt(S.value) * calm, vision = mode === 'full' ? (S?.vision ?? 0) * calm : 0;
    this.wake(game, dt);
    P.enabled = k > 0.004 || vision > 0.004 || echo > 0.004 || B?.k > 0.004 || game.services.binding?.t != null;
    if (!P.enabled) return;
    P.camera.updateMatrixWorld();                                                 // a cutscene may have moved it since
    const w = P.world.uniforms, e = P.entity.uniforms, aspect = innerWidth / innerHeight;
    const me = game.world.first('localPlayer', 'body')?.[2]?.position; if (me) w.uSelf.value.copy(me);
    w.uTime.value += dt; w.uAspect.value = e.uAspect.value = aspect;
    this.rim = THREE.MathUtils.damp(this.rim ?? 1, S?.busy && !S.swell?.forced ? DREAD.cover.edge : 1, 2, dt); w.uEdge.value = k * this.rim; w.uTrip.value = Math.max(k * (S?.trip ?? 0), echo * echo * (3 - 2 * echo)) * (mode === 'soft' ? 0.6 : 1); w.uVision.value = vision;
    w.uSky.value = mode === 'full' ? Math.max(0, k * (S?.trip ?? 0) - 0.6) * 0.8 : 0;                                       // strong enough, and it stands behind the sky
    // a slow machine: while the entity is drawn and frames run long, draw it coarser (kept for later visions)
    if (vision > 0.004 || w.uHall.value.x > 0.004) { this.slow = (this.slow ?? 0.016) * 0.9 + dt * 0.1; if (this.slow > 0.026 && P.ease > 0.35) { P.ease *= 0.8; this.slow = 0.016; } }
    e.uTime.value += dt * (0.8 + 0.6 * vision); e.uSeed.value = S?.seed ?? 0; e.uPower.value = vision;
    morph.c.z = mode === 'off' ? 0 : (S?.lean ?? 0) * calm; if (morph.c.z > 0 && me) Object.assign(morph.b, { x: me.x, y: me.y, z: me.z });
    this.beacon(w, B, aspect, game.services.quest); this.binding(w, e, game.services.binding, mode, aspect, game);
    // it turns with you, a little late
    const d = game.services.camera, yaw = d?.yaw ?? 0; this.yaw ??= yaw; this.yaw += (yaw - this.yaw) * Math.min(1, dt * 2.5);
    e.uLook.value.set(THREE.MathUtils.clamp((yaw - this.yaw) * -0.012, -0.5, 0.5), 0.03 * Math.sin(w.uTime.value * 0.4));
  }
  // the crystal stone's own light: faint where it lies, stronger the nearer it is brought to its seat (the binding takes it over)
  wake(game, dt) {
    const u = crystalUniforms, X = game.services.build?.sites.get('crystal')?.slots[0]; u.uCrystalTime.value += dt; if (!X) return;
    if ((this.look = (this.look ?? 0) - dt) < 0) { this.look = 0.25; const t = X.piece ?? game.services.build.loose(X.spec.accepts), p = t && (t.body?.position ?? t.p); this.near = X.piece ? 0.62 : p ? 0.10 + 0.42 * Math.max(0, 1 - Math.hypot(p.x - X.p.x, p.z - X.p.z) / 55) ** 1.6 : 0.10; }
    if (game.services.binding?.t == null) u.uGlow.value = THREE.MathUtils.damp(u.uGlow.value, this.near, 1.5, dt);
  }
  // bent meshes stand outside the bounds they are culled by: draw everything meanwhile
  cull(on) {
    if (on) { for (const o of this.hidden ?? []) o.frustumCulled = true; this.hidden = null; return; }
    this.hidden = []; this.scene.traverse((o) => { if (o.isMesh && o.frustumCulled) { o.frustumCulled = false; this.hidden.push(o); } });
  }
  // the binding (content/binding.js): its own tracks take over trip, vision and beam. With visions off only the light is seen
  binding(w, e, S, mode, aspect, game) {
    const B = S?.spec ?? BINDING, t = S?.t ?? null, b = w.uBind.value;
    if (t == null) { b.set(0, 1, 0, 0); w.uAct.value.set(0, 0, 0, 0); part.a.w = 0; this.glimpse(w, game, mode); if (morph.a.w) { morph.a.w = 0; this.cull(true); } this.was = { trip: w.uTrip.value, vision: w.uVision.value, edge: w.uEdge.value }; return; }
    const X = this.pass.hall.uniforms, tc = Math.cos(S.yaw ?? 0), ts = Math.sin(S.yaw ?? 0); this.dye(game);
    X.uTurn.value.set(tc, ts); Object.assign(morph.c, { x: tc, y: ts });
    const into = Math.min(1, (t + B.lead) / 0.9), was = this.was ?? { trip: 0, vision: 0, edge: 0 }, from = (a, v) => a + (v - a) * into;      // from whatever was going on
    b.set(1, at('size', t, B), at('warm', t, B), at('light', t, B)); w.uStone.value.set(S.p.x, S.p.y + 0.6, S.p.z, t < 0 ? 0 : at('clear', t, B));
    w.uRings.value.fromArray(B.blows.map((x) => (t > x ? (t - x) * B.ring : 0)));
    w.uTrip.value = mode === 'off' ? 0 : from(was.trip, mode === 'soft' ? 0.6 : 1) * (1 - 0.88 * Math.min(1, at('morph', t, B) * 4));             // less pattern as the shapes themselves go: they should be seen going
    w.uEdge.value = mode === 'off' ? 0 : from(was.edge, 0.8); w.uSky.value = 0;
    // the meshes themselves (soft: they still bend, but the hall is not seen)
    if (mode !== 'off') { if (!morph.a.w && at('morph', t, B) > 0) this.cull(false); Object.assign(morph.a, { x: S.p.x, y: S.p.y, z: S.p.z, w: t < B.end - B.out ? at('morph', t, B) : 0 }); const m = w.uSelf.value; Object.assign(morph.b, { x: m.x, y: m.y, z: m.z, w: w.uStone.value.w }); if (!morph.a.w && this.hidden) this.cull(true); }
    w.uHall.value.set(mode === 'full' ? at('hall', t, B) : 0, at('form', t, B));
    w.uVision.value = mode === 'full' ? Math.max(was.vision * (1 - into), at('seen', t, B)) : 0; e.uPower.value = 1; e.uSeed.value = 0.3;
    const v = (this.v ??= new THREE.Vector3()).copy(S.p); v.y += 0.6 + at('lift', t, B); v.project(this.pass.camera); if (v.z < 1) w.uStoneAt.value.set(v.x, v.y);
    // the light stands on the stone, not before it; the threads out of the hero; and nothing between the eye and the stone (dread/morph.js)
    const shape = SHAPE[S.site] ?? SHAPE.shrine, me = w.uSelf.value, cam = this.pass.camera, eye = w.uEye.value.setFromMatrixPosition(cam.matrixWorld);
    w.uIdol.value.fromArray(shape); w.uAct.value.set(at('home', t, B), at('pillar', t, B), mode === 'full' ? at('leave', t, B) : 0, B.sink);
    w.uBeacon.value.set(S.p.x, S.p.y + shape[1], S.p.z, Math.min(1, at('light', t, B) * 1.3)); w.uHint.value.z = 0;
    w.uSeat.value.set(S.site === 'crystal' ? 1.64 : 0.64, S.site === 'crystal' ? 2.36 : 1.04, Math.cos(S.yaw), Math.sin(S.yaw));
    const folk = [...game.world.query('companion', 'body')]; w.uFolk.value.forEach((f, i) => { const q = folk[i]?.[2].position; if (q) f.set(q.x, q.y, q.z, 1); else f.w = 0; });
    const far = v.set(me.x, me.y + 1.15, me.z).distanceTo(eye); v.project(cam); w.uSelfAt.value.set(v.x, v.y, v.z < 1 ? THREE.MathUtils.clamp(3.5 / far, 0.3, 1.6) : 0);
    Object.assign(part.a, { x: eye.x, y: eye.y, z: eye.z, w: at('part', t, B) }); Object.assign(part.b, { x: S.p.x, y: S.p.y, z: S.p.z, w: shape[2] + 0.4 });
    crystalUniforms.uGlow.value = at('glow', t, B);
  }
  // a vision that opens into the hall: the hall stands round the player where they are, for as long as the vision lasts
  glimpse(w, game, mode) {
    const k = mode === 'full' ? game.services.dread?.hall ?? 0 : 0; if (k > 0 && !(w.uHall.value.x > 0)) (this.here ??= new THREE.Vector3()).copy(w.uSelf.value);
    w.uHall.value.set(k > 0 ? k : 0, 0); if (k > 0) { this.dye(game); w.uStone.value.set(this.here.x, this.here.y + 1.08, this.here.z, 0); this.pass.hall.uniforms.uTurn.value.set(1, 0); }
  }
  // the hall's colours on this island
  dye(game) {
    const X = this.pass.hall.uniforms, hue = HUES[game.services.hunt?.spec?.id] ?? HUES.island; if (hue === this.hue) return;
    this.hue = hue; hue.deep.forEach((c, i) => X.uDeep.value[i].fromArray(c)); X.uFar.value.fromArray(hue.far);
  }
  // the beam; when it is out of view, a glow at the side of the screen to turn toward (uHint: x, y, strength)
  beacon(w, B, aspect, Q) {
    w.uBeacon.value.set(0, 0, 0, 0); w.uHint.value.set(0, 0, 0);
    if (!(B?.k > 0.004)) return;
    const c = this.pass.camera; w.uBeacon.value.set(B.p.x, B.p.y, B.p.z, B.k);
    if (Q?.step && !Q.places[0]?.slot) return;                                              // the story is about something else now: no glow (gameplay/story.js: a place with a slot is a stone or its shrine)
    const v = (this.v ??= new THREE.Vector3()).copy(B.p).applyMatrix4(c.matrixWorldInverse), tan = Math.tan(THREE.MathUtils.degToRad(c.fov / 2)) * aspect;
    const x = v.z < -0.01 ? v.x / (-v.z * tan) : Math.sign(v.x || 1) * 9;                  // where the beam crosses the screen, -1..1
    w.uHint.value.set(Math.sign(x), 0, B.k * THREE.MathUtils.smoothstep(Math.abs(x), 0.85, 1.1));
  }
}
