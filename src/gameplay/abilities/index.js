// Ability order matters: a stagger (heavy hit) overrides everything; stance decides sprint/crouch, slide may
// override both, mantle may take the body over, jump runs last so a mantle consumes the jump press first.
// Facing (incl. turn in place, turnInPlace.js) runs after the abilities in MovementSystem.
import stagger from './stagger.js';
import stance from './stance.js';
import slide from './slide.js';
import mantle from './mantle.js';
import jump from './jump.js';

export const ABILITIES = [stagger, stance, slide, mantle, jump];
export { stance };
