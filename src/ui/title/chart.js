// The sea chart as SVG (pure: data in, markup out). Islands come from content/voyage.js, what is cleared from platform/progress.js.
//   states(islands, progress) -> [{...island, state: 'cleared' | 'open' | 'later'}]     an island opens when those before it are cleared
//   chart(list, {chosen, ship: [x, y]}) -> svg
export function states(islands, progress) {
  let open = true;
  return islands.map((I) => {
    const cleared = !!progress.islands[I.id]?.cleared, state = !I.hunt ? 'later' : cleared ? 'cleared' : open ? 'open' : 'later';
    if (I.hunt) open = cleared;
    return { ...I, state };
  });
}
const f = (n) => n.toFixed(1);
// a rough coast: the same island always has the same shape
export function coast([cx, cy], r, seed) {
  const N = 26, P = Array.from({ length: N }, (_, i) => {
    const a = (i / N) * Math.PI * 2, k = 1 + 0.16 * Math.sin(a * 2 + seed) + 0.1 * Math.sin(a * 5 + seed * 3) + 0.06 * Math.sin(a * 9 + seed * 7);
    return [cx + Math.cos(a) * r * k * 1.15, cy + Math.sin(a) * r * k * 0.82];
  });
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], s = mid(P[N - 1], P[0]);
  return `M${f(s[0])} ${f(s[1])}` + P.map((p, i) => { const m = mid(p, P[(i + 1) % N]); return `Q${f(p[0])} ${f(p[1])} ${f(m[0])} ${f(m[1])}`; }).join('') + 'Z';
}
export function route([ax, ay], [bx, by]) { return `M${ax} ${ay}Q${f((ax + bx) / 2 + (by - ay) * 0.22)} ${f((ay + by) / 2 - (bx - ax) * 0.22)} ${bx} ${by}`; }

export function chart(list, { chosen, ship, size: { width: W, height: H } }) {
  const waves = Array.from({ length: 46 }, (_, i) => { const r = (k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); }, x = Math.round(30 + r(1) * (W - 90)), y = Math.round(30 + r(2) * (H - 60)); return `M${x} ${y}q6 -7 12 0t12 0`; }).join('');
  const C = list.find((i) => i.id === chosen), trees = (I) => [[-0.35, -0.05], [0.1, -0.25], [0.42, 0.08], [-0.05, 0.22]].map(([x, y]) => {
    const px = I.at[0] + x * I.size, py = I.at[1] + y * I.size; return `M${f(px)} ${f(py)}v-9m0 0q-7 -1 -9 5m9 -5q7 -1 9 5m-9 -5q-3 -6 -8 -5m8 5q3 -6 8 -5`; }).join('');
  const isle = (I, n) => `<g class="isle ${I.state} ${I.id === chosen ? 'chosen' : ''}" data-isle="${I.id}">
    <path class="shoal" d="${coast(I.at, I.size + 13, n * 2.3 + 1)}"/><path class="land" d="${coast(I.at, I.size, n * 2.3 + 1)}"/>
    <path class="trees" d="${trees(I)}"/>
    ${I.state === 'cleared' ? `<path class="shrine" d="M${I.at[0] - 13} ${I.at[1] + 10}h26l-4 -7h-18zM${I.at[0] - 6} ${I.at[1] + 2}v-9q6 -10 12 0v9z"/>` : ''}
    <text x="${I.at[0]}" y="${I.at[1] + I.size + 36}">${I.name}</text></g>`;
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet"><path class="waves" d="${waves}"/>
    ${list.map(isle).join('')}
    ${C && C.state !== 'later' ? `<path class="route" d="${route(ship, [C.at[0] - C.size * 1.2, C.at[1] + 6])}"/>` : ''}
    <g class="ship" transform="translate(${ship[0]} ${ship[1]})"><path d="M-20 2q20 16 42 -4l-4 12q-16 8 -34 0z"/><path d="M0 2v-32"/><path class="sail" d="M-13 -28q15 5 27 0q3 13 -1 23q-13 4 -25 0q-4 -12 -1 -23z"/></g>
    <g class="rose" transform="translate(${W - 84} 88)"><path d="M0 -36L7 -7L36 0L7 7L0 36L-7 7L-36 0L-7 -7Z"/><text y="-44">N</text></g></svg>`;
}
