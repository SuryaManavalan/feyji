// The first island: a clearing with paths to the ruined temple, the camp, the masonry yard and the beach with the ship.
import { first } from '../island/terrain.js';
import { temple } from '../island/temple.js';
import { yard } from '../island/yard.js';
import { camp } from '../island/camp.js';
import { banners } from '../../content/sides.js';
import { jungle } from '../island/jungle.js';
import { MOODS } from '../sky/moods.js';

export default {
  land: first, ...MOODS.island,
  compose(S) { const t = temple(S); yard(S); camp(S); jungle(S, { keep: banners('island') }); return t; },
};
