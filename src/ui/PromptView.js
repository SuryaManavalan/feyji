// One line under the crosshair saying what the hands can do: take hold of something, where to bring it, set it in.
// Builds its own element; reads state only.
import { DIALOGUE } from '../content/dialogue.js';
import { SITES } from '../content/sites.js';

const label = (id) => { for (const s of Object.values(SITES)) for (const k of s.slots) if (k.accepts === id) return k.label; return null; };

export class PromptViewSystem {
  phase = 'ui';
  init(game) {
    this.el = document.createElement('div');
    this.el.id = 'prompt';
    this.el.style.cssText = 'position:fixed;left:50%;top:64%;transform:translateX(-50%);font:600 15px/1.3 system-ui,sans-serif;color:#fff;text-shadow:0 1px 3px #000;pointer-events:none;opacity:0;transition:opacity .15s;white-space:nowrap';
    document.body.append(this.el);
    this.note = null;
    game.events.on('build.complete', ({ site }) => { this.note = { text: SITES[site]?.done ?? 'Finished', for: 5 }; });
    game.events.on('drag.end', ({ reason }) => { if (reason === 'slipped') this.note = { text: 'It slipped out of your hands', for: 1.5 }; });
    game.events.on('build.returned', ({ thing }) => { this.note = { text: `The sea gave back ${label(thing.id) ?? 'it'}: it is where you found it`, for: 5 }; });
  }
  text(game) {
    const S = game.services.dialogue;
    if (S?.active) return '';
    const lamp = game.services.fires?.focus; if (S?.focus != null && !lamp) { const T = DIALOGUE[game.world.get(S.focus, 'talk')?.tree]; if (T) return `E  Talk to ${T.name}`; }
    if (lamp) return game.services.fires.torch > 0 ? 'E  Light the lamp' : 'You need a flame. Go to a lit lamp, or to Nambi';
    if (game.services.sides?.focus) { const s = game.services.sides.focus.spec; return `E  ${s.act ?? s.title}`; }
    const d = game.world.first('localPlayer', 'dragging')?.[2];
    if (!d) return this.hint(game);
    if (d.thing) {
      if (d.waits) return `Hold on. It takes ${d.waits === 1 ? 'one more' : `${d.waits} more`} to lift it`;
      const f = game.services.build?.slotFor(d.thing);
      if (!f) return '';
      if (f.site.locked) return f.site.locked;
      if (f.waits && f.dist < f.slot.spec.reach) return `Set ${f.waits} first. You can leave this one here`;
      return f.ready ? `Let go to set ${f.slot.spec.label} in place` : `Bring ${f.slot.spec.label} to ${f.site.spec.title} · ${Math.round(f.dist)} m`;
    }
    const F = d.focus, name = F && label(F.thing.id);
    if (!F) return this.hint(game);
    if (F.needsHands) return name ? `Empty your hands (1) to drag ${name}` : this.hint(game);
    return F.heavy ? 'Too heavy to drag alone' : `Hold LMB to drag${name ? ` ${name}` : ''}`;
  }
  // beside the thing the current step is about, if nothing else can be done with it
  hint(game) {
    const Q = game.services.quest, x = Q?.hint && Q.places[0], b = game.world.first('localPlayer', 'body')?.[2]; return x && b && Math.hypot(x.p.x - b.position.x, x.p.z - b.position.z) < x.r + 3 ? Q.hint : '';
  }
  update(game, dt) {
    if (this.note && (this.note.for -= dt) <= 0) this.note = null;
    const text = this.note?.text ?? this.text(game);
    if (text === this.last) return;
    this.last = text;
    if (text) this.el.textContent = text;
    this.el.style.opacity = text ? 1 : 0;
  }
}
