// How long the flame in the hand still burns, and how many lamps are lit (ui). Reads the service 'fires'.
const CSS = `#fire { position: fixed; left: 50%; bottom: 84px; width: 180px; margin-left: -90px; pointer-events: none; font: 600 13px/1.3 Georgia, serif; color: #ffd9a0; text-align: center; text-shadow: 0 1px 3px #000; }
#fire i { display: block; height: 6px; margin-top: 3px; border-radius: 3px; background: #0008; overflow: hidden; } #fire i b { display: block; height: 100%; background: linear-gradient(90deg, #ff7a1a, #ffd860); } #fire.low { color: #ff8a6a; }`;
export class FireHud {
  phase = 'ui';
  init(game) {
    document.head.append(Object.assign(document.createElement('style'), { textContent: CSS })); this.el = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'fire', hidden: true })); this.el.innerHTML = '<span></span><i><b></b></i>';
    game.events.on('fire.torchOut', () => game.events.emit('quest.note', { title: 'Your flame is out', text: 'Go to a lit lamp, or to Nambi. He carries embers' }));
  }
  update(game) {
    const F = game.services.fires, on = F && !F.dawn && !game.services.cutscene?.active; this.el.hidden = !on; if (!on) return;
    const text = `Lamps ${F.lit} of ${F.of}${F.torch > 0 ? '' : ' · no flame'}`, [s, i] = this.el.children; if (s.textContent !== text) s.textContent = text;
    i.firstChild.style.width = `${F.torch / F.max * 100}%`; this.el.className = F.torch < 12 ? 'low' : '';
  }
}
