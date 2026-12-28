// What the player has done, kept in this browser (localStorage): {islands: {id: {cleared, times, best (s), deaths}}, last}
// and whatever else is kept there (the purse).
// load() / save(P); record(P, id, {time, deaths}) returns the new progress after an island is won (pure).
const KEY = 'feyji-progress';

export function load(store = globalThis.localStorage) {
  try { const P = JSON.parse(store.getItem(KEY)); if (P?.islands) return P; } catch { /* fresh */ }
  return { islands: {}, last: null };
}
export function save(P, store = globalThis.localStorage) { try { store.setItem(KEY, JSON.stringify(P)); } catch { /* private mode */ } }
// what the crew remember, and how much stronger Nambi's food has made the hero: {flags: [name], fed: {island: health}}
export const remember = (P, names) => ({ ...P, flags: [...new Set([...(P.flags ?? []), ...names])] });
export const feed = (P, id, n) => ({ ...P, fed: { ...P.fed, [id]: n } });
export const strength = (P, except) => Object.entries(P.fed ?? {}).reduce((n, [id, v]) => n + (id === except ? 0 : v), 0);
export function record(P, id, { time = 0, deaths = 0 } = {}) {
  const old = P.islands[id];
  return { ...P, last: id, islands: { ...P.islands, [id]: { cleared: true, times: (old?.times ?? 0) + 1, best: Math.min(old?.best ?? Infinity, time), deaths } } };
}
