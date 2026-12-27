// On-screen HUD (status line, crosshair). Reads state, never changes it. Room for: health, hotbar, ammo,
// prompts, co-op party frames.
export class HudSystem {
  phase = 'ui';
  init(game) {
    this.state = document.getElementById('state');
    this.crosshair = document.getElementById('crosshair');
    this.stamina = document.getElementById('stamina');
    this.staminaFill = this.stamina?.firstElementChild;
    this.draw = document.getElementById('draw');
    this.ammo = document.getElementById('ammo');
    this.hidden = document.getElementById('hidden');
    this.last = '';
    // a blow that bounced off: say what it takes
    this.hint = document.getElementById('hint');
    this.hintFor = 0;
    game.events.on('scenery.hit', (e) => {
      if (!this.hint || !e.blocked || !e.needs || e.source !== game.world.first('localPlayer', 'model')?.[0]) return;
      this.hint.textContent = `Too tough: needs ${e.needs}`; this.hintFor = 1.6;
    });
  }
  update(game, dt) {
    if (this.hint) { this.hintFor -= dt; this.hint.classList.toggle('show', this.hintFor > 0); }
    const W = game.world, local = W.first('localPlayer', 'model');
    if (!local) return;
    const [id, , model] = local;
    const eq = W.get(id, 'equipment'), m = W.get(id, 'mover'), input = game.service('input');
    const text = `${model.meta.name} · ${eq?.held ?? 'unarmed'} · ${input.locked ? 'Esc releases mouse' : 'click to play'}`;
    if (text !== this.last) this.state.textContent = this.last = text;
    this.crosshair?.classList.toggle('aim', !!m?.aiming);
    // how hidden the player is (PerceptionSystem's concealment: in a bush, behind a rock), shown once it counts
    if (this.hidden) {
      const h = W.get(id, 'concealment')?.value ?? 0, k = Math.round(h * 10) / 10;
      this.hidden.classList.toggle('show', h >= 0.25);
      if (k !== this.hiddenLast) { this.hiddenLast = k; this.hidden.style.setProperty('--h', k); this.hidden.textContent = `hidden ${Math.round(k * 100)}%`; }
    }
    // ranged: draw power ring and ammo
    const R = eq?.held ? game.registry('item').get(eq.held)?.ranged : null, cb = W.get(id, 'combat');
    if (this.draw) {
      const p = R && cb?.draw ? Math.min(1, cb.draw.t / R.drawTime) : 0;
      this.draw.classList.toggle('show', !!(R && cb?.draw));
      this.draw.classList.toggle('full', p >= 1);
      this.draw.style.setProperty('--p', p.toFixed(3));
    }
    if (this.ammo) {
      const n = R ? eq.ammo?.[R.ammo] ?? 0 : 0;
      this.ammo.classList.toggle('show', !!R);
      this.ammo.classList.toggle('empty', !!R && n <= 0);
      if (R) this.ammo.textContent = `${R.ammo} ${n}`;
    }
    const st = W.get(id, 'stamina');
    if (st && this.stamina) {
      this.stamina.classList.toggle('show', st.value < 0.999);
      this.stamina.classList.toggle('low', st.value < (m?.tuning.stamina.minStart ?? 0.2));
      this.staminaFill.style.transform = `scaleX(${st.value.toFixed(3)})`;
    }
  }
  error(msg) { this.state.textContent = msg; }
}
