// One AnimationMixer, every clip split into a lower ('lo': hips, legs, hip-hung props) and upper ('up': spine and
// above) action. Callers hand it a weighted sample list per frame; it sets weights/times directly (no mixer-side
// fades), so all blending policy lives in the Animator.
import * as THREE from 'three';

export class LayeredMixer {
  constructor(root, clips, { splitBone = 'Spine' } = {}) {
    this.mixer = new THREE.AnimationMixer(root);
    const upper = new Set();
    root.getObjectByName(splitBone)?.traverse((o) => upper.add(o.name));
    this.clips = {};
    this.layers = {};
    for (const clip of clips) {
      this.clips[clip.name] = clip;
      const part = (up) => new THREE.AnimationClip(`${clip.name}|${up ? 'up' : 'lo'}`, clip.duration,
        clip.tracks.filter((t) => upper.has(t.name.split('.')[0]) === up));
      this.layers[clip.name] = { lo: this.mixer.clipAction(part(false)), up: this.mixer.clipAction(part(true)) };
    }
    this.live = new Set();          // actions given weight last frame
  }
  has(clip) { return !!this.clips[clip]; }
  // a bone's local rotation in a clip at time t (out: Quaternion), without touching the mixer; null if untracked
  sampleQuat(clip, bone, t, out) {
    const key = `${clip}|${bone}`;
    this._interp ??= new Map();
    if (!this._interp.has(key)) {
      const tr = this.clips[clip]?.tracks.find((k) => k.name === `${bone}.quaternion`);
      this._interp.set(key, tr ? tr.createInterpolant() : null);
    }
    const ip = this._interp.get(key);
    if (!ip) return null;
    const v = ip.evaluate(Math.max(0, Math.min(t, this.clips[clip].duration)));
    return out.set(v[0], v[1], v[2], v[3]);
  }
  duration(clip) { return this.clips[clip]?.duration ?? 0; }
  // samples: [{clip, t (s), w, layer: 'lo' | 'up' | 'both'}]
  apply(samples) {
    const now = new Map();
    for (const x of samples) {
      if (!this.layers[x.clip]) continue;
      for (const part of x.layer === 'both' ? ['lo', 'up'] : [x.layer]) {
        const a = this.layers[x.clip][part];
        const prev = now.get(a);
        if (prev) { prev.w += x.w; continue; }           // same clip twice (grip variants coincide): sum
        now.set(a, { w: x.w, t: x.t });
      }
    }
    for (const a of this.live) if (!now.has(a)) a.weight = 0;
    for (const [a, { w, t }] of now) {
      if (!a.isScheduled()) { a.play(); a.timeScale = 0; }
      a.enabled = true; a.weight = w; a.time = t;
    }
    this.live = new Set(now.keys());
    this.mixer.update(0);
  }
}
