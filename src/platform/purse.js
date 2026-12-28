// The player's money and things, kept inside the saved progress (progress.js) under `purse`:
//   {coins, owned: [cosmetic ids], worn: {slot: cosmetic id}, found: [collectible ids]}
// Pure: each returns a new purse, or null when it can't be done. read / write keep the rest of the progress as it is on disk.
import * as progress from './progress.js';
import { cosmetic } from '../content/cosmetics.js';
import { COLLECTIBLES } from '../content/collectibles.js';

export const fresh = () => ({ coins: 0, owned: [], worn: {}, found: [] });
export const read = (store) => ({ ...fresh(), ...progress.load(store).purse });
export const write = (purse, store) => progress.save({ ...progress.load(store), purse }, store);

export const fed = (island, store) => !!progress.load(store).fed?.[island];

const all = Object.values(COLLECTIBLES).flat();
export const count = (P, kind) => all.filter((c) => c.kind === kind && P.found.includes(c.id)).length;
export const total = (kind) => all.filter((c) => c.kind === kind).length;

export const earn = (P, n) => ({ ...P, coins: P.coins + Math.max(0, Math.round(n)) });
export const find = (P, id) => (P.found.includes(id) ? P : { ...P, found: [...P.found, id] });
export function buyable(P, id) {
  const c = cosmetic(id); if (!c || P.owned.includes(id)) return false;
  return c.need ? count(P, c.need.kind) >= c.need.n : P.coins >= c.price;
}
export function buy(P, id) { return buyable(P, id) ? { ...P, coins: P.coins - (cosmetic(id).price ?? 0), owned: [...P.owned, id] } : null; }
// puts it on, or takes it off if it is on
export function wear(P, id) {
  const c = cosmetic(id); if (!c || !P.owned.includes(id)) return null;
  const worn = { ...P.worn }; if (worn[c.slot] === id) delete worn[c.slot]; else worn[c.slot] = id;
  return { ...P, worn };
}
