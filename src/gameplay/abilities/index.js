// Ability order matters: stance decides sprint/crouch, slide may override both, mantle may take the body over,
// jump runs last so a mantle consumes the jump press first.
import stance from './stance.js';
import slide from './slide.js';
import mantle from './mantle.js';
import jump from './jump.js';

export const ABILITIES = [stance, slide, mantle, jump];
export { stance };
