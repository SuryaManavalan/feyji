// Input data: action bindings per device and look sensitivity. Presets / rebinding = editing these tables.
// buttons: hold/press actions; axes: [negative, positive] key pairs; gamepad indices are the W3C standard mapping
export const BINDINGS = {
  keyboard: {
    jump: ['Space'], sprint: ['ShiftLeft'], crouch: ['KeyC', 'ControlLeft'], reload: ['KeyR'], interact: ['KeyE'], block: ['KeyF'],
    slot1: ['Digit1'], slot2: ['Digit2'], slot3: ['Digit3'], slot4: ['Digit4'], slot5: ['Digit5'], slot6: ['Digit6'], slot7: ['Digit7'],
    nextWeapon: ['KeyQ'], map: ['KeyM'], inventory: ['Tab', 'KeyI'], emote: ['KeyB'],
    freelook: ['AltLeft'], shoulder: ['KeyV'],
    debugShading: ['KeyT'], debugOutline: ['KeyO'],
    debugSparring: ['KeyG'], debugHitLight: ['KeyH'], debugHitHeavy: ['KeyJ'], debugDread: ['KeyP'], debugBinding: ['KeyL'],
  },
  mouse: { fire: [0], aim: [2], block: [3, 4] },               // 3, 4 the side buttons; 0 left, 1 middle, 2 right
  wheel: { nextWeapon: ['WheelDown'], prevWeapon: ['WheelUp'] },   // one notch = one press
  axes: { moveX: [['KeyA'], ['KeyD']], moveY: [['KeyS'], ['KeyW']] },
  gamepad: {
    jump: [0], block: [1], crouch: [11], sprint: [10], reload: [2], interact: [2], fire: [7], aim: [6],
    nextWeapon: [5], prevWeapon: [4], map: [8], inventory: [9], shoulder: [13], emote: [12],
  },
  gamepadAxes: { moveX: 0, moveY: 1, lookX: 2, lookY: 3 },
};

export const LOOK = {
  yawDegPerCount: 0.5555,        // degrees per mouse count at 100% (community-measured 0.005555 deg / count / %)
  mouseSens: 0.08,               // X sensitivity
  mouseSensY: 0.08,
  aimSensMul: 0.5,               // ADS / targeting multiplier (Lyra halves it)
  invertY: false,
  padDeadzone: 0.25,             // Lyra stick deadzone
  padLookDegPerSec: 300,         // full stick deflection
  padLookExponent: 2.0,          // response curve
};
