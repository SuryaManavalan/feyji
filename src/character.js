// Loads a pipeline character (GLB + sidecar JSON) and drives its idle/walk/run loops.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();

export async function loadCharacter(name) {
  const [gltf, meta] = await Promise.all([
    loader.loadAsync(`/models/${name}.glb`),
    fetch(`/models/${name}.json`).then((r) => r.json()),
  ]);
  const root = gltf.scene;
  root.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      o.frustumCulled = false;   // skinned bounds don't follow the animation
      if (o.material.map) o.material.map.anisotropy = 8;
    }
  });
  const mixer = new THREE.AnimationMixer(root);
  const actions = {};
  for (const clip of gltf.animations) {
    actions[clip.name] = mixer.clipAction(clip);
  }
  return new Character(root, mixer, actions, meta);
}

export class Character {
  constructor(root, mixer, actions, meta) {
    Object.assign(this, { root, mixer, actions, meta });
    this.state = null;
    this.play('idle', 0);
  }

  play(name, fade = 0.25) {
    if (this.state === name || !this.actions[name]) return;
    const next = this.actions[name];
    next.reset().setEffectiveWeight(1).play();
    if (this.state) {
      const prev = this.actions[this.state];
      // phase-match gait loops so the feet don't pop
      if (name !== 'idle' && this.state !== 'idle') {
        next.time = (prev.time / prev.getClip().duration) * next.getClip().duration;
      }
      prev.crossFadeTo(next, fade, false);
    }
    this.state = name;
  }

  speed(name) {
    return this.meta.speeds?.[name] ?? (name === 'run' ? 3.5 : 1.4);
  }

  update(dt) {
    this.mixer.update(dt);
  }
}
