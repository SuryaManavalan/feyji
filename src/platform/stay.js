// Ctrl slides, Shift sprints and W runs: together they are the browser's "close the window", and a page cannot take that shortcut away.
// So while somebody plays (the mouse is captured) and Ctrl or Cmd is down, the browser asks before it leaves the page; and F11 goes to the page's own
// full screen, where Chrome and Edge give the game those keys as well.
const CTRL = ['ControlLeft', 'ControlRight', 'MetaLeft', 'MetaRight'];
export const risky = (input) => input.locked && CTRL.some((c) => input.keys.has(c));

export function stay(input) {
  addEventListener('beforeunload', (e) => { if (risky(input)) { e.preventDefault(); e.returnValue = true; } });
  addEventListener('keydown', (e) => {
    if (e.code !== 'F11' || !document.documentElement.requestFullscreen) return;
    e.preventDefault(); if (e.repeat) return;
    if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {});
  });
  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement) navigator.keyboard?.lock?.([...CTRL, 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyR', 'KeyT', 'KeyQ', 'KeyE', 'KeyF', 'Tab', 'Space'])?.catch?.(() => {});
    else navigator.keyboard?.unlock?.();
  });
}
