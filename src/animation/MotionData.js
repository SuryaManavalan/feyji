// Clip facts exported by the pipeline (<character>.json): durations, events (hit, takeoff, lstep...),
// root-motion tracks, directional gait sets. Plain data, no three.js clips: the simulation uses it too (attack
// timing, jump anticipation, mantle paths), so a headless server / NPC sim never needs the animation runtime.
export class MotionData {
  constructor(meta) {
    this.meta = meta;
    this.durations = meta.durations ?? {};
    this.events = meta.events ?? {};
    this.rootMotion = meta.root_motion ?? {};
    this.contacts = meta.contacts ?? {};             // attack clip -> {pos, dir, kind} at its hit frame
    this.upperOnly = new Set(meta.upper_only ?? []); // clips played on the upper body only (legs keep their stance)
    // directional gait sets: {set: [{clip, angle (rad, 0 fwd, +left), speed}]}, sorted by angle
    this.sets = {};
    for (const [clip, g] of Object.entries(meta.locomotion ?? {})) {
      if (!g.set || clip.includes('@')) continue;
      (this.sets[g.set] ??= []).push({ clip, angle: g.angle * Math.PI / 180, speed: g.speed });
    }
    for (const list of Object.values(this.sets)) list.sort((a, b) => a.angle - b.angle);
  }
  has(clip) { return clip in this.durations; }
  // grip-class variant if the character has one (`walk@polearm`), else the base clip
  clipFor(name, grip) {
    const v = grip ? `${name}@${grip}` : name;
    return this.has(v) ? v : name;
  }
  duration(name, grip) { return this.durations[this.clipFor(name, grip)] ?? 0; }
  event(name, ev, grip) { return this.events[this.clipFor(name, grip)]?.[ev]; }
  // seconds from the clip start
  eventTime(name, ev, grip) { const ph = this.event(name, ev, grip); return ph == null ? null : ph * this.duration(name, grip); }
  gaitSpeed(name) { return this.meta.speeds?.[name] ?? (name === 'run' ? 5 : 1.2); }
  root(name, grip) { return this.rootMotion[this.clipFor(name, grip)] ?? null; }
  isUpperOnly(name, grip) { return this.upperOnly.has(this.clipFor(name, grip)); }
  contact(name, grip) { return this.contacts[this.clipFor(name, grip)] ?? null; }
  // jump: when the feet leave the ground in the take-off clip, and how much anticipation to show before it
  jumpTiming(grip) {
    const take = (this.event('jump_up', 'takeoff', grip) ?? 0.1) * this.duration('jump_up', grip);
    return { take, lead: Math.min(0.09, take) };
  }
}

// sample a root-motion track at phase u (0..1): {x, y, z} character-local (x = left, z = forward), yaw (rad, + left)
export function sampleRoot(track, u) {
  if (!track) return { x: 0, y: 0, z: 0, yaw: 0 };
  const n = track.t.length, x = Math.min(Math.max(u, 0), 1) * (n - 1), i = Math.min(Math.floor(x), n - 2), f = x - i;
  const L = (k) => (track[k] ? track[k][i] + (track[k][i + 1] - track[k][i]) * f : 0);
  return { x: L('x'), y: L('y'), z: L('z'), yaw: L('yaw') };
}
