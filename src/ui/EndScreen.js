// The end of a hunt (ui): a moment after 'hunt.won', a panel with the hunt's end title and text (content/hunts.js
// `end`), how it went (time, islanders killed, deaths) and three buttons:
//   Return to the ship (Enter)   back to the sea chart (ship())
//   Play again            the island afresh (restart()): both reload the page (platform/visit.js)
//   Keep exploring (Esc)  closes the panel; the island stays as it is
// The mouse is released while it shows. Builds its own DOM and styles.
const CSS = `
#endscreen { position: fixed; inset: 0; display: none; align-items: center; justify-content: center; z-index: 10;
  background: radial-gradient(ellipse at center, #1a120c99, #0b0806e6); font-family: Georgia, serif; color: #f6e8c8; }
#endscreen.show { display: flex; animation: endin .8s ease-out; }
@keyframes endin { from { opacity: 0; } }
#endscreen .panel { min-width: 360px; max-width: 640px; padding: 28px 36px 24px; text-align: center; background: #2a1d14ee;
  border: 2px solid #c9a46a; box-shadow: 0 0 0 4px #2a1d14, 0 0 0 5px #c9a46a66, 0 12px 40px #000c; }
#endscreen h1 { margin: 0 0 6px; font-size: 32px; color: #ffd38a; letter-spacing: .03em; text-shadow: 0 2px 4px #000; }
#endscreen p { margin: 0 0 18px; color: #e8cfa0; font-size: 15px; line-height: 1.5; }
#endscreen dl { display: grid; grid-template-columns: auto auto; gap: 4px 18px; justify-content: center; margin: 0 0 22px; font-size: 15px; }
#endscreen dt { text-align: right; color: #c9b38a; } #endscreen dd { margin: 0; text-align: left; color: #fff3d6; font-weight: 600; }
#endscreen button { font: 600 15px Georgia, serif; padding: 9px 20px; margin: 0 6px; cursor: pointer; color: #2a1d14;
  background: linear-gradient(#ffe0a0, #d9a85a); border: 1px solid #6b4a24; box-shadow: 0 2px 0 #6b4a24; }
#endscreen button.alt { background: linear-gradient(#5a4330, #3d2c1e); color: #f6e8c8; border-color: #1a120c; }
#endscreen button:hover { filter: brightness(1.12); }
#endscreen kbd { font-size: 11px; opacity: .7; margin-left: 6px; }
`;

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export class EndScreen {
  phase = 'ui';
  constructor({ delay = 2.5, restart = () => location.reload(), ship = restart } = {}) { Object.assign(this, { delay, restart, ship }); }
  init(game) {
    document.head.appendChild(Object.assign(document.createElement('style'), { textContent: CSS }));
    this.el = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'endscreen' }));
    this.el.addEventListener('click', (e) => {
      if (e.target.closest('[data-act=ship]')) this.ship();
      if (e.target.dataset.act === 'again') this.restart();
      if (e.target.dataset.act === 'stay') this.hide();
    });
    addEventListener('keydown', (e) => {
      if (!this.open) return;
      if (e.key === 'Enter' && !e.repeat) { e.preventDefault(); this.ship(); }
      if (e.key === 'Escape') this.hide();
    });
    game.events.on('hunt.won', (stats) => { this.pending = { stats, at: this.delay }; });
  }
  show(game, { time, killed, deaths }) {
    const end = game.services.hunt?.spec.end ?? {};
    this.el.innerHTML = `<div class="panel"><h1>${end.title ?? 'Victory'}</h1>${end.text ? `<p>${end.text}</p>` : ''}
      <dl><dt>Time</dt><dd>${clock(time)}</dd><dt>Islanders killed</dt><dd>${killed}</dd><dt>Deaths</dt><dd>${deaths}</dd></dl>
      <button data-act="ship">Return to the ship<kbd>Enter</kbd></button><button class="alt" data-act="again">Play again</button><button class="alt" data-act="stay">Keep exploring<kbd>Esc</kbd></button></div>`;
    this.el.classList.add('show'); this.open = true;
    document.exitPointerLock?.();
  }
  hide() { this.el.classList.remove('show'); this.open = false; }
  update(game, dt) {
    if (!this.pending || game.services.binding?.t != null || game.services.quest?.outro || game.services.cutscene?.active) return;                // after the binding and the evening
    if ((this.pending.at -= dt) <= 0) { this.show(game, this.pending.stats); this.pending = null; }
  }
}
