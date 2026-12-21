// On-screen HUD (status line, crosshair). Reads state, never changes it. Room for: health, hotbar, ammo,
// prompts, co-op party frames.
export class HudSystem {
  phase = 'ui';
  init(game) {
    this.state = document.getElementById('state');
    this.crosshair = document.getElementById('crosshair');
    this.stamina = document.getElementById('stamina');
    this.staminaFill = this.stamina?.firstElementChild;
    this.last = '';
  }
  update(game) {
    const W = game.world, local = W.first('localPlayer', 'model');
    if (!local) return;
    const [id, , model] = local;
    const eq = W.get(id, 'equipment'), m = W.get(id, 'mover'), input = game.service('input');
    const text = `${model.meta.name} · ${eq?.held ?? 'unarmed'} · ${input.locked ? 'Esc releases mouse' : 'click to play'}`;
    if (text !== this.last) this.state.textContent = this.last = text;
    this.crosshair?.classList.toggle('aim', !!m?.aiming);
    const st = W.get(id, 'stamina');
    if (st && this.stamina) {
      this.stamina.classList.toggle('show', st.value < 0.999);
      this.stamina.classList.toggle('low', st.value < (m?.tuning.stamina.minStart ?? 0.2));
      this.staminaFill.style.transform = `scaleX(${st.value.toFixed(3)})`;
    }
  }
  error(msg) { this.state.textContent = msg; }
}
