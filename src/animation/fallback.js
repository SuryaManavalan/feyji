// What to show when a character's model lacks a clip the game asks for. Without this the clip's share of the pose goes to the bind pose: arms out.
// NEXT: the clip nearest in meaning, followed until the model has one; everybody has at least an idle.
const NEXT = { run: 'walk', walk: 'run', crouch_idle: 'idle', crouch: 'walk', fall: 'jump_up', jump_up: 'fall', idle: 'talk',
  walk_b: 'walk', walk_l: 'walk', walk_r: 'walk', run_b: 'walk_b', run_l: 'walk_l', run_r: 'walk_r', crouch_b: 'crouch', crouch_l: 'crouch', crouch_r: 'crouch' };

// the clip itself, or the nearest one there is (null: a model without clips). A grip's variant (`walk@polearm`) falls back to the plain clip first
export function nearest(clip, has) {
  if (has(clip)) return clip;
  const seen = new Set([clip]);
  for (let c = clip.includes('@') ? clip.split('@')[0] : NEXT[clip]; c && !seen.has(c); c = NEXT[c]) { if (has(c)) return c; seen.add(c); }
  return has('idle') ? 'idle' : null;
}

// samples ([{clip, t, w, layer}], LayeredMixer.apply) that always add up to a whole pose on both layers: the bind pose never shows through.
// What is missing is filled with `rest` {clip, t}. missing: a Set that collects the clips that were asked for and aren't there
export function whole(samples, has, rest, missing = null) {
  const sum = { up: 0, lo: 0 }, out = [];
  for (const s of samples) {
    if (!(s.w > 0)) continue;
    if (!has(s.clip)) { missing?.add(s.clip); continue; }
    const x = Number.isFinite(s.t) ? s : { ...s, t: 0 };
    out.push(x);
    if (s.layer !== 'lo') sum.up += s.w;
    if (s.layer !== 'up') sum.lo += s.w;
  }
  if (rest?.clip) for (const layer of ['lo', 'up']) if (sum[layer] < 0.999) out.push({ clip: rest.clip, t: rest.t, w: 1 - sum[layer], layer });
  return out;
}
