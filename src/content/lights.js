// Lights carried by environment-kit models: a socket whose name is a key here (or starts with one: 'lamp_2') gets
// this light where it is placed (render/KitLights.js). Kits mark the spot (spec sockets); this says how it shines.
//   color, intensity, distance (m, its reach), decay (1: soft, so a wall right by it isn't blown out), flicker (0..1, a fire's), flame: a glowing billboard {size, color}
//   (null: none; it fades out within 2 m of the camera, so a close view isn't blown out), near: m from the camera
//   within which it is lit at all (lights far away cost nothing)
export const KIT_LIGHTS = {
  hearth: { color: '#ff9a4a', intensity: 10, distance: 8, decay: 1, flicker: 0.3, flame: { size: 0.26, color: '#c8742e' }, near: 30 },
  lamp: { color: '#ffc27a', intensity: 5, distance: 6, decay: 1, flicker: 0.12, flame: { size: 0.09, color: '#c99a55' }, near: 30 },
};
