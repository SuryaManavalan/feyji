// WebGL renderer, scene, camera and post-processing (bloom). Levels add their own lights / environment.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { updateOutline } from './look.js';

export class Renderer {
  constructor(container = document.body) {
    // no antialias: the picture is drawn into the composer's buffers, so smoothing the canvas only cost memory
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }));
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.setSize(innerWidth, innerHeight);
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    container.appendChild(r.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.05, 300);
    this.composer = new EffectComposer(r);
    this.composer.addPass((this.base = new RenderPass(this.scene, this.camera)));
    this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.35, 0.6, 0.85));
    this.composer.addPass(new OutputPass());
    addEventListener('resize', () => {
      this.camera.aspect = innerWidth / innerHeight;
      this.camera.updateProjectionMatrix();
      r.setSize(innerWidth, innerHeight);
      this.composer.setSize(innerWidth, innerHeight);
    });
  }
  // draw another scene for now (the title's sea); without arguments, the game's again
  show(scene = this.scene, camera = this.camera) { this.base.scene = scene; this.base.camera = camera; }
  get canvas() { return this.renderer.domElement; }
}

export class RenderSystem {
  phase = 'render';
  update(game) {
    const R = game.service('renderer');
    const local = game.world.first('localPlayer', 'model');
    if (local) updateOutline(R.camera.position.distanceTo(local[2].root.position) - 1);   // ink width by distance
    R.composer.render();
  }
}
