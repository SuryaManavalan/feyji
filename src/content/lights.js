// Lights carried by environment-kit models: a socket whose name is a key here (or starts with one: 'lamp_2') gets
// this light where it is placed (render/KitLights.js). Kits mark the spot (spec sockets); this says how it shines.
//   color, intensity, distance (m, its reach), decay (1: soft, so a wall right by it isn't blown out), flicker (0..1, a fire's), flame: render/Flame.js {size (m, how high), glow, sparks 0..1}
//   (null: none), near: m from the camera within which its light is on at all (lights far away cost nothing; the flame itself shows from anywhere)
export const KIT_LIGHTS = {
  hearth: { color: '#ffb47a', intensity: 10, distance: 8, decay: 1, flicker: 0.3, flame: { size: 0.5, glow: 0.9, sparks: 0.7 }, near: 30 },
  brazier: { color: '#ffa860', intensity: 11, distance: 9, decay: 1, flicker: 0.3, flame: { size: 0.8, glow: 1, sparks: 1 }, near: 34 },
  torch: { color: '#ffb066', intensity: 8, distance: 8, decay: 1, flicker: 0.3, flame: { size: 0.5, glow: 0.9, sparks: 0.6 }, near: 30 },
  lamp: { color: '#ffc27a', intensity: 5, distance: 6, decay: 1, flicker: 0.12, flame: { size: 0.14, glow: 0.8, sparks: 0 }, near: 30 },
};
// fires of models whose kit has no such socket: id -> {light, p: [x, y (up), z]} in the model's space
export const MODEL_FIRES = { 'camp/torch': { light: 'torch', p: [0.02, 1.66, 0] }, 'camp/hearth': { light: 'hearth', p: [0, 0.16, 0] } };
export const LIGHTS_AT_ONCE = 4;                                       // the fires nearest the camera get a real light; the others only their flame and its glow
