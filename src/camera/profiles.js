// Values from Epic's Lyra sample (the public reference for Fortnite's camera; see reports/Fortnite movement camera
// and controls.md), boom scaled to Fortnite's tighter framing (~2.2 m, estimate). Offsets are keyed by pitch: looking down lengthens and raises the boom, looking up shortens it.
export const CAMERA = {
  hfov: 80,                       // horizontal FOV in degrees (converted to three's vertical fov per aspect)
  pitchMin: -80, pitchMax: 80,    // degrees (negative = look down); Lyra clamps at ±89
  blendIn: 0.22, blendOut: 0.5,   // seconds to blend toward a tighter (aim) / looser profile
  collisionMargin: 0.2,           // kept off what the boom meets (m): enough that the near plane doesn't cut into a wall beside the ray (Lyra's probe is 0.05)
  recoverTime: 0.15,              // ease back out after an occlusion clears (s)
  // vertical follow lag: stairs / kerbs raise the feet a whole step in one frame; the camera eases after them
  // (UE camera lag). The lag never exceeds maxLagY, so jumps and falls stay tight
  lagY: 0.12, maxLagY: 0.35,
  profiles: {
    // pivot: height above the feet; offset keys [pitch deg, back, right, up] in camera space
    hip:    { pivot: 1.60, fov: 80, keys: [[-80, 2.75, 0.55, 0.45], [0, 2.2, 0.55, -0.1], [80, 1.85, 0.55, -0.1]] },
    aim:    { pivot: 1.60, fov: 70, keys: [[-80, 0.9, 0.6, 0.2], [0, 0.75, 0.6, -0.05], [80, 0.7, 0.6, -0.05]] },
    crouch: { pivot: 1.30, fov: 80, keys: [[-80, 2.75, 0.55, 0.45], [0, 2.2, 0.55, -0.1], [80, 1.85, 0.55, -0.1]] },
    sprint: { pivot: 1.60, fov: 84, keys: [[-80, 2.85, 0.5, 0.45], [0, 2.3, 0.5, -0.1], [80, 1.95, 0.5, -0.1]] },
    talk:   { pivot: 1.52, fov: 62, keys: [[-80, 1.7, 0.62, 0.3], [0, 1.15, 0.58, 0.05], [80, 1.1, 0.58, 0.05]] },   // over the shoulder, on the one who speaks
    slide:  { pivot: 0.95, fov: 84, keys: [[-80, 2.6, 0.5, 0.45], [0, 2.2, 0.5, 0.0], [80, 1.85, 0.5, 0.0]] },   // butt slide: low pivot (estimate)
  },
};
