// Hit zones: where on a character a blow or a shot landed, and what that does to its damage.
//   HEAD      the top `above` of the capsule's height is the head; a hit there does x melee / ranged
//   an item may override with melee.headshot / ranged.headshot (a multiplier)
// Used by CombatSystem (the strike's segment) and ProjectileSystem (the shot's contact point); the zone goes out
// on the 'damage' event (`zone: 'head' | 'body'`) for the HUD and effects.
export const HEAD = { above: 0.8, melee: 1.5, ranged: 2.0 };

// zone of a world height on a body (feet at body.position.y)
export function zoneAt(body, y) {
  return y >= body.position.y + (body.height ?? 1.8) * HEAD.above ? 'head' : 'body';
}

// zone where the segment a -> b (a strike) passes closest to the body's axis
export function zoneOfSegment(body, a, b) {
  const px = body.position.x, pz = body.position.z;
  let best = Infinity, y = a.y;
  for (let i = 0; i <= 16; i++) {
    const t = i / 16, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, d = Math.hypot(x - px, z - pz);
    if (d < best) { best = d; y = a.y + (b.y - a.y) * t; }
  }
  return zoneAt(body, y);
}

export const multiplier = (zone, kind, spec = {}) => (zone === 'head' ? spec?.headshot ?? HEAD[kind] ?? 1 : 1);
