// How faces move (render/FaceView.js). Numbers from studies of people, rounded (docs/wiki/concepts/faces.md):
// about 17 blinks a minute, a blink ~0.25 s; eyes jump to what they look at in a few frames and drift a little
// while fixed on it; the jaw opens with the vowel (its first formant) and closes on m, b, p, f, v.
export const FACE = {
  blink: { every: [2.0, 5.5], close: 0.07, hold: 0.04, open: 0.14, onGlance: 0.3 },   // s; a glance this big (rad) blinks
  gaze: {
    yaw: 0.55, up: 0.3, down: 0.35,          // how far the eyes turn in the head (rad)
    snap: 30,                                // 1/s: how fast they reach a new target (a saccade)
    drift: { every: [0.4, 1.6], by: 0.025 }, // small darts while fixed on someone (rad)
    wander: { every: [1.5, 4.0], yaw: 0.22, pitch: 0.1 },   // nobody to look at: glance about
    notice: 5.0, speaker: 8.0, cone: 1.2,    // m to notice the player / a speaker; rad either side of ahead
    near: 25,                                // m from the camera: further than this a face doesn't move
  },
  jaw: { rate: 22, closed: ['m', 'b', 'p', 'f', 'v'], consonant: 0.22, cry: 0.75 },
  fill: { talk: 0.10, rate: 3 },             // light added to faces in a talk or a cutscene, so they read in the dark
};
