// Which screen a page load opens with. Leaving an island reloads the page (everything is fresh), so where to go next is
// left in sessionStorage for the page that comes up.
//   go(next)     {screen: 'title', open: 'menu' | 'chart'} or {screen: 'island', id}: leave now
//   arriving()   what go() left, once
//   first({params, next, automated})  -> the same shape, or {screen: 'sandbox'} (pure)
// A player lands on the title. A URL that names a mode or a hunt goes straight there, and so do automated browsers (audits,
// filmstrips); ?mode=title forces the title.
const KEY = 'feyji-next';

export function first({ params, next = null, automated = false }) {
  const mode = params.get('mode'), id = params.get('hunt') || 'island';
  if (next) return next;
  if (mode === 'title') return { screen: 'title', open: 'press' };
  if (mode === 'sandbox') return { screen: 'sandbox' };
  if (mode || params.get('hunt') || automated) return { screen: 'island', id };
  return { screen: 'title', open: 'press' };
}
export function arriving() {
  try { const n = JSON.parse(sessionStorage.getItem(KEY)); sessionStorage.removeItem(KEY); return n; } catch { return null; }
}
export function go(next) {
  try { sessionStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode: the title */ }
  location.reload();
}
