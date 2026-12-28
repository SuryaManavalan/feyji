// What a story step is about: its place in the world, its words, how far it is (simulation; QuestSystem asks every step and writes the answer into the 'quest' service).
// A step (content/hunts.js) says `go`:
//   {level: 'bridge' | 'cage'}   a named thing of the level       {side: id}   a side goal of the story      {lamp: true}   the next dark lamp, in the order of the way
//   {piece: slot}                a piece of the building site: where it lies, or once it is held where it goes; needs `bring` (the words while it is held)
//   {kill: true | archetype}     the nearest of the hunted (or that one)
// or nothing, and then `at` is the place. `during`: the words while its side goal is on; `back`: when the player has left it.
import * as THREE from 'three';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const FEW = 3;                                                  // so few left: they are marked too

const onGround = (game, [x, z]) => { const S = game.services.scenery; return new THREE.Vector3(x, S?.ground(x, z) ?? 0, z); };
const spotOf = (t) => t.body?.position ?? t.p;
// place: {p: Vector3, r: m (how wide its ring), mark: is it shown when near, near: m from where the step can be done, id?: who, slot?: the piece of the site it is about}
const GO = {
  level(game, name) { const L = game.services.level, t = name === 'bridge' ? L?.bridge?.tree : L?.[name]; return t && !t.gone ? { p: t.p, r: Math.max(1.1, Math.min(2, (t.reach ?? 1) * 0.5)), mark: true } : null; },
  side(game, id, st) {
    const S = game.services.sides, G = S?.list.find((g) => g.spec.id === id), A = S?.active?.spec.id === id ? S.active : null; if (!G) return null;
    const p = onGround(game, G.spec.at); if (!A) return { p, r: 1.5, mark: !G.done, near: 2, ...(G.done ? { text: st.during } : {}) };
    const n = A.left != null ? { n: Math.max(0, Math.ceil(A.left)), what: 's' } : { n: Math.min(A.n, A.i + 1), of: A.n, what: 'wave' };
    return { p, r: A.spec.r ?? 1.5, mark: false, near: A.spec.r ?? 8, busy: true, text: A.out > 0 ? st.back : st.during, progress: n };
  },
  lamp(game, _, st, Q) {
    const F = game.services.fires; if (!F) return null; const L = F.list.filter((f) => f.lamp), i = L.findIndex((f) => !f.lit), f = L[i]; if (!f) return null;
    return { p: onGround(game, [f.p.x, f.p.z]), fixed: [f.p.x, f.p.z], r: 1.2, mark: true, near: 2.2, text: st.lamps?.[i], progress: { n: F.lit, of: F.of, what: 'lamps' } };
  },
  piece(game, name, st) {
    const H = game.services.hunt, X = game.services.build?.sites.get(H?.spec.build?.site), slot = X?.slots.find((s) => s.spec.name === name) ?? null; if (!slot) return null;
    const many = X.slots.length > 1 ? { n: X.slots.filter((s) => s.piece).length, of: X.slots.length, what: 'pieces' } : null; if (slot.piece) return { p: slot.p, r: 1.6, mark: false, slot: name, text: st.bring, progress: many };
    const src = (slot.source ??= game.services.scenery.placements().find((q) => q.id === slot.spec.accepts)), t = src?.becomes ?? src; if (!t) return null; const held = !!t.body?.holders?.size, me = game.world.first('localPlayer', 'dragging')?.[2];
    if (held && me?.thing === t) return { p: slot.p, r: 1.8, mark: true, slot: name, near: slot.spec.reach, text: st.bring, progress: many, held };
    const home = (slot.home ??= spotOf(t).clone()), moved = flat(home, spotOf(t)) > 4;
    return { p: spotOf(t), r: Math.max(1, Math.min(1.8, (t.reach ?? 1) * 0.9)), mark: true, slot: name, text: moved ? `Take hold of ${slot.spec.label} again and drag it to the temple` : null, progress: many };
  },
  kill(game, who, st, Q) {
    const W = game.world, me = W.first('localPlayer', 'body')?.[2].position; if (!me) return null; let best = null, d = Infinity, n = 0; const was = Q.places[0]?.id;
    for (const [id, , b, H, a] of W.query('quarry', 'body', 'health', 'archetype')) { if (H.dead || (who !== true && a.id !== who)) continue; n++; const e = flat(b.position, me) - (id === was ? 15 : 0); if (e < d) { d = e; best = [id, b]; } }      // it stays with one, unless another is much nearer
    return best && { p: best[1].position, id: best[0], r: 0.9, mark: who !== true || n <= FEW, near: 7, lives: true };
  },
};

// -> {text, places: [place], at: [x, z] | null (only a place that stays where it is), progress, held}
export function read(game, st, Q) {
  if (!st) return { text: null, places: [], at: null, progress: null, held: false };
  const [kind, arg] = Object.entries(st.go ?? {})[0] ?? [], x = kind ? GO[kind](game, arg, st, Q) : null;
  const p = x ?? (st.at && { p: onGround(game, st.at), r: st.ring ?? 1.6, mark: !st.way, near: 3 });
  return { text: x?.text ?? st.text, places: p ? [{ near: 3.2, ...p }] : [], at: p && !p.lives ? p.fixed ?? st.at ?? [p.p.x, p.p.z] : null, progress: x?.progress ?? null, held: !!x?.held };
}
