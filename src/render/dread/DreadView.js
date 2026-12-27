// The dread on screen (services.dread: value, trip, vision, seed). One pass between bloom and the output: the world folds into patterns
// (world.glsl.js) and the entity, drawn first into a small buffer, comes through it (entity.glsl.js). Nothing runs while nothing is
// felt. Setting `visions`: full; soft (patterns and rim, no visions); off. Graphics quality only sets how finely the entity is drawn.
// It also draws the beam over the stone the shrine needs (renderer.beacon, BuildView.js), last, so nothing here can hide it; the ground round
// the stone never folds. That works with visions off too.
// Visions fade in and out and are spaced out (content/dread.js): never more than one a second, and never brighter than the picture allows.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { felt } from '../../content/dread.js';
import { ENTITY } from './entity.glsl.js';
import { WORLD } from './world.glsl.js';

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const U = (o) => Object.fromEntries(Object.entries(o).map(([k, value]) => [k, { value }]));

export class DreadPass extends Pass {
  constructor(camera) {
    super();
    this.camera = camera; this.detail = 0.4; this.ease = 1; this.w = this.h = 1;                    // detail: the entity's buffer against the screen's
    this.entity = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: ENTITY, depthTest: false, depthWrite: false,
      uniforms: U({ uTime: 0, uSeed: 0, uAspect: 1.7, uPower: 0, uLook: new THREE.Vector2() }) });
    this.world = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: WORLD, depthTest: false, depthWrite: false,
      uniforms: U({ tDiffuse: null, tDepth: null, tEntity: null, uInvProj: new THREE.Matrix4(), uCamWorld: new THREE.Matrix4(), uViewProj: new THREE.Matrix4(), uEye: new THREE.Vector3(), uSelf: new THREE.Vector3(0, -1e4, 0),
        uTrip: 0, uVision: 0, uEdge: 0, uTime: 0, uAspect: 1.7, uSky: 0, uBeacon: new THREE.Vector4(), uHint: new THREE.Vector3() }) });
    this.quad = new FullScreenQuad(this.world);
    this.small = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
    this.world.uniforms.tEntity.value = this.small.texture;
  }
  setSize(w, h) { this.w = w; this.h = h; }
  render(renderer, writeBuffer, readBuffer) {
    const u = this.world.uniforms, c = this.camera;
    if (u.uVision.value > 0.002 || u.uSky.value > 0.002) {
      const w = Math.max(64, Math.min(960, Math.round(this.w * this.detail * this.ease))), h = Math.max(36, Math.round(w * this.h / this.w));
      if (this.small.width !== w || this.small.height !== h) this.small.setSize(w, h);
      this.quad.material = this.entity; renderer.setRenderTarget(this.small); this.quad.render(renderer);
    }
    u.tDiffuse.value = readBuffer.texture; u.tDepth.value = readBuffer.depthTexture;
    u.uInvProj.value.copy(c.projectionMatrixInverse); u.uCamWorld.value.copy(c.matrixWorld); u.uEye.value.setFromMatrixPosition(c.matrixWorld);
    u.uViewProj.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    this.quad.material = this.world; renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.quad.render(renderer);
  }
  dispose() { this.entity.dispose(); this.world.dispose(); this.small.dispose(); this.quad.dispose(); }
}

export class DreadView {
  phase = 'camera';                                                            // just before the picture is drawn
  init(game) {
    const R = game.service('renderer'), C = R.composer, at = C.passes.findIndex((p) => p instanceof OutputPass);
    for (const t of [C.renderTarget1, C.renderTarget2]) { t.depthTexture = new THREE.DepthTexture(t.width, t.height, THREE.UnsignedIntType); t.dispose(); }     // the scene's depth, to find the surfaces
    this.pass = R.dreadPass = new DreadPass(R.camera); this.pass.enabled = false;
    C.insertPass(this.pass, at < 0 ? C.passes.length : at);
    this.look = new THREE.Vector2();
  }
  update(game, dt) {
    const S = game.services.dread, mode = game.settings?.visions ?? 'full', P = this.pass;
    const B = game.services.renderer.beacon, echo = mode === 'off' ? 0 : S?.echo ?? 0;
    const k = mode === 'off' || !S ? 0 : felt(S.value), vision = mode === 'full' ? S?.vision ?? 0 : 0;
    P.enabled = k > 0.004 || vision > 0.004 || echo > 0.004 || B?.k > 0.004;
    if (!P.enabled) return;
    const w = P.world.uniforms, e = P.entity.uniforms, aspect = innerWidth / innerHeight;
    const me = game.world.first('localPlayer', 'body')?.[2]?.position; if (me) w.uSelf.value.copy(me);
    w.uTime.value += dt; w.uAspect.value = e.uAspect.value = aspect;
    w.uEdge.value = k; w.uTrip.value = Math.max(k * (S?.trip ?? 0), echo * echo * (3 - 2 * echo)) * (mode === 'soft' ? 0.6 : 1); w.uVision.value = vision;
    w.uSky.value = mode === 'full' ? Math.max(0, k * (S?.trip ?? 0) - 0.6) * 0.8 : 0;                                       // strong enough, and it stands behind the sky
    // a slow machine: while the entity is drawn and frames run long, draw it coarser (kept for later visions)
    if (vision > 0.004) { this.slow = (this.slow ?? 0.016) * 0.9 + dt * 0.1; if (this.slow > 0.026 && P.ease > 0.35) { P.ease *= 0.8; this.slow = 0.016; } }
    e.uTime.value += dt * (0.8 + 0.6 * vision); e.uSeed.value = S?.seed ?? 0; e.uPower.value = vision;
    this.beacon(w, B, aspect);
    // it turns with you, a little late
    const d = game.services.camera, yaw = d?.yaw ?? 0; this.yaw ??= yaw; this.yaw += (yaw - this.yaw) * Math.min(1, dt * 2.5);
    e.uLook.value.set(THREE.MathUtils.clamp((yaw - this.yaw) * -0.012, -0.5, 0.5), 0.03 * Math.sin(w.uTime.value * 0.4));
  }
  // the beam; when it is out of view, a glow at the side of the screen to turn toward (uHint: x, y, strength)
  beacon(w, B, aspect) {
    w.uBeacon.value.set(0, 0, 0, 0); w.uHint.value.set(0, 0, 0);
    if (!(B?.k > 0.004)) return;
    const c = this.pass.camera; w.uBeacon.value.set(B.p.x, B.p.y, B.p.z, B.k);
    const v = (this.v ??= new THREE.Vector3()).copy(B.p).applyMatrix4(c.matrixWorldInverse), tan = Math.tan(THREE.MathUtils.degToRad(c.fov / 2)) * aspect;
    const x = v.z < -0.01 ? v.x / (-v.z * tan) : Math.sign(v.x || 1) * 9;                  // where the beam crosses the screen, -1..1
    w.uHint.value.set(Math.sign(x), 0, B.k * THREE.MathUtils.smoothstep(Math.abs(x), 0.85, 1.1));
  }
}
