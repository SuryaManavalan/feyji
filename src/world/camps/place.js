// Placing by [metres inland, metres to the right] of the landing (levels/axis.js), and turning a thing by what its front looks at.
import { at, toward } from '../levels/axis.js';

// put(id, a, b, {to: [a, b] its front looks there, turn: deg more, ...Scenery.place options}) -> the placement
export const placer = (S) => (id, a, b, { to, turn = 0, yaw = 0, ...o } = {}) => {
  const [x, z] = at(a, b);
  S.place(id, x, z, { ...o, yaw: (to ? toward([x, z], at(...to)) * 180 / Math.PI : yaw) + turn });
  return S.items.get(id)?.list.at(-1);
};
// a hanging and what holds it: two models, one place (render/Cloth.js moves the second)
// and DestructionSystem takes it down with its pole
export const hung = (put, id, a, b, o) => { const pole = put(id, a, b, o), cloth = put(`${id}_cloth`, a, b, { ...o, solid: false }); if (pole) pole.hangs = cloth; return pole; };
