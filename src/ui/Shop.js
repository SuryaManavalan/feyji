// The bag and the shop (ui): one panel. Service 'shop': {open(), bag(), close(), on}. The bag (I or Tab) shows what was found, with the pages to
// read, and what can be worn; the shop adds buying. The game stands still while it is open. Works before anybody has spawned (the title).
// Also the small things on screen: the coin count, and a note about what was just picked up.
import { COSMETICS } from '../content/cosmetics.js';
import { KINDS, PAGES, COLLECTIBLES } from '../content/collectibles.js';
import { total } from '../platform/purse.js';
import { icon } from '../render/icons.js';

// how each model is best seen in its little picture (render/icons.js)
const VIEW = { armlet_bronze: { tilt: 0.5, turn: 0.9 }, armlet_gold: { tilt: 0.35, turn: -1.1 }, streamer_red: { tilt: 0, turn: 0, tight: 0.62 }, streamer_peacock: { tilt: 0, turn: 0, tight: 0.62 }, page: { tilt: 0.9, turn: 0.5 }, coin: { tilt: 0.1, turn: 0.35 }, marigold: { tilt: 0.7 }, jasmine: { tilt: 0.7 }, amulet: { tilt: 0.1, turn: 0.2 } };

const CSS = `
#coins { position: fixed; left: 18px; bottom: 26px; display: flex; align-items: center; gap: 8px; pointer-events: none; opacity: 0; transition: opacity .4s; font: 700 20px Georgia, serif; color: #ffe2a0; text-shadow: 0 1px 3px #000; }
#coins.show { opacity: 1; } #coins i, #shop .c { display: inline-block; width: 16px; height: 16px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #ffe08a, #d9962a 65%, #9a6014); box-shadow: 0 0 0 1.5px #3a230c; vertical-align: -2px; }
#coins.bump b { animation: cbump .3s ease-out; } @keyframes cbump { 0% { font-size: 1.45em; color: #fff; } }
#note { position: fixed; left: 18px; bottom: 66px; width: 330px; pointer-events: none; opacity: 0; transform: translateY(8px); transition: opacity .35s, transform .35s; display: flex; gap: 12px; padding: 4px 6px; font: 15px/1.45 Georgia, serif; color: #f6e8c8; background: #3a2619; background-clip: padding-box; border: 14px solid; border-image: url(/ui/panel.png) 26 / 14px; image-rendering: pixelated; }
#note.show { opacity: 1; transform: none; } #note b { display: block; color: #ffd38a; font-size: 17px; margin-bottom: 3px; } #note small { color: #c9b38a; display: block; margin-top: 5px; } #note img { width: 72px; height: 72px; flex: none; }
#shop { position: fixed; inset: 0; display: none; align-items: center; justify-content: center; z-index: 9; background: #0b0806b3; font-family: Georgia, serif; color: #f6e8c8; } #shop.show { display: flex; }
#shop .frame { width: min(760px, 95vw); box-sizing: border-box; border: 34px solid; border-image: url(/ui/panel.png) 40 fill / 40px round; image-rendering: pixelated; filter: drop-shadow(0 12px 30px #000c); }
#shop .panel { max-height: 78vh; overflow: auto; padding: 4px 14px 4px 10px; scrollbar-color: #c98f35 #2a1a12; }
#shop header { display: flex; justify-content: space-between; align-items: center; } #shop h1 { margin: 0; font-size: 27px; color: #ffd38a; text-shadow: 0 2px 0 #1a0d08; } #shop header span { font-weight: 700; color: #ffe2a0; font-size: 20px; }
#shop h2 { margin: 16px 0 8px; font-size: 17px; color: #ffd38a; } #shop .row { display: flex; align-items: center; gap: 14px; padding: 6px 12px 6px 8px; margin: 0 0 7px; background: url(/ui/leaf.png) 0 0 / 384px; image-rendering: pixelated; border: 2px solid #1d110b; box-shadow: inset 0 0 0 2px #e8cf96, inset 0 -4px 0 2px #a67f45; } #shop .row p { flex: 1; margin: 0; font-size: 14.5px; line-height: 1.35; color: #3c2413; } #shop .row p b { display: block; color: #5c1410; font-size: 17px; }
#shop .pic { width: 62px; height: 62px; flex: none; display: grid; place-items: center; background: #4a1712; border: 2px solid #1d110b; box-shadow: inset 0 0 0 2px #c98f35; } #shop .pic img { width: 56px; height: 56px; }
#shop button { font: 700 15px Georgia, serif; min-width: 104px; padding: 8px 12px; cursor: pointer; color: #2a120a; background: #e6ae49; border: 2px solid #1d110b; box-shadow: inset 0 2px 0 #ffe39a, inset 0 -4px 0 #a8671e; } #shop button:hover:not(:disabled) { background: #f5c566; } #shop button:active:not(:disabled) { box-shadow: inset 0 3px 0 #a8671e; } #shop button.alt { background: #7a231b; color: #ffe9c0; box-shadow: inset 0 2px 0 #b4503c, inset 0 -4px 0 #4a100e; } #shop button.alt:hover { background: #8f2f24; }
#shop button:disabled { background: #a8926a; color: #4a3826; box-shadow: none; cursor: default; } #shop button:focus-visible { outline: 3px solid #fff3d6; }
#shop .hoard { display: flex; gap: 10px; flex-wrap: wrap; } #shop .hoard .row { flex: 1; min-width: 180px; }
#shop .page { margin: 0 0 7px; padding: 11px 16px; font-size: 15.5px; line-height: 1.5; color: #33200f; background: url(/ui/leaf.png) 0 0 / 384px; border: 2px solid #1d110b; box-shadow: inset 0 0 0 2px #e8cf96; } #shop .page b { color: #5c1410; display: block; } #shop .none { color: #c9b08a; font-size: 14.5px; margin: 4px 0; } #shop footer { margin: 16px 0 4px; text-align: center; }
#coins i.pic1, #shop i.pic1 { display: inline-block; width: 24px; height: 24px; border-radius: 0; box-shadow: none; background: center / contain no-repeat; image-rendering: pixelated; vertical-align: -6px; }
`;
const el = (id) => document.body.appendChild(Object.assign(document.createElement('div'), { id }));

export class Shop {
  phase = 'ui';
  init(game) {
    this.game = game; document.head.appendChild(Object.assign(document.createElement('style'), { textContent: CSS }));
    this.coins = el('coins'); this.coins.innerHTML = '<i></i><b></b>'; this.note = el('note'); this.el = el('shop'); this.for = this.left = 0; const me = this;
    game.provide('shop', { open: () => this.open(true), bag: () => this.open(false), close: () => this.close(), get on() { return me.on; } });
    this.el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const P = game.services.purse, { buy, wear } = b.dataset; if (buy) { if (P.buy(buy)) { P.wear(buy); game.services.sfx?.play('cascade', { gain: 0.6 }); } } else if (wear) P.wear(wear); else return this.close(); this.render(); });
    addEventListener('keydown', (e) => {
      if (this.on) { if (['Escape', 'Tab', 'KeyI'].includes(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); this.close(); } return; }
      if ((e.code === 'KeyI' || e.code === 'Tab') && !e.repeat && document.pointerLockElement && !game.services.dialogue?.active && !game.services.cutscene?.active) { e.preventDefault(); this.open(false); }
    }, true);
    game.events.on('pickup', (e) => this.got(e)); this.pics = {};
    const show = (k) => this.pic(k).then((u) => { this.pics[k] = u; if (k === 'coin') this.coins.querySelector('i').className = 'pic1', this.coins.querySelector('i').style.backgroundImage = `url(${u})`; });
    this.pictures = async () => { this.pictures = async () => {}; for (const k of new Set(['coin', 'bead', 'bell', 'page', ...COSMETICS.map((c) => c.icon)])) await show(k); if (this.on) this.render(); };
    game.events.on('purse.change', () => { this.for = 6; this.coins.classList.remove('bump'); void this.coins.offsetWidth; this.coins.classList.add('bump'); });
  }
  pic(name) { return icon(this.game.service('renderer').renderer, 'finds', name, VIEW[name]); }
  got({ kind, item, n }) {
    const sfx = this.game.services.sfx;
    if (kind === 'coin') { for (let i = 0; i < Math.min(3, n); i++) setTimeout(() => sfx?.tap(), i * 70); return; }
    sfx?.play('cascade', { gain: 0.7 }); const K = KINDS[kind], page = kind === 'page' && PAGES[item.page], have = this.game.services.purse.count(kind);
    this.note.innerHTML = `<img alt=""><div><b>${page ? page.title : `You found ${item?.name ?? `a ${K.name}`}`}</b>${page ? page.text : item?.about ?? K.about}<small>${K.set ? `${have} of ${total(kind)} found` : ''}${page ? '. Press I to read it again.' : ''}</small></div>`; const im = this.note.firstChild; im.hidden = true; this.pic(item?.look ?? kind).then((u) => { im.src = u; im.hidden = !u; }); this.left = page ? 14 : 6;
  }
  open(shop) {
    if (this.on) return; this.on = true; this.shop = shop; this.was = this.game.loop.paused; this.game.loop.paused = true; this.locked = !!document.pointerLockElement; this.render(); this.el.classList.add('show'); document.exitPointerLock?.(); this.el.querySelector('footer button').focus({ preventScroll: true });
  }
  close() { if (!this.on) return; this.on = false; this.el.classList.remove('show'); this.game.loop.paused = this.was; if (this.locked) this.game.service('input').dom.requestPointerLock?.()?.catch?.(() => {}); }
  render() {
    this.pictures(); const pic = (k) => `<span class="pic">${this.pics[k] ? `<img src="${this.pics[k]}" alt="">` : ''}</span>`, coin = `<i class="${this.pics.coin ? 'pic1" style="background-image:url(' + this.pics.coin + ')' : 'c'}"></i>`;
    const P = this.game.services.purse, row = (c) => {
      const own = P.owned.includes(c.id), on = P.worn[c.slot] === c.id, can = P.can(c.id), need = c.need && `${Math.min(c.need.n, P.count(c.need.kind))} of ${c.need.n}`;
      const b = own ? `<button class="alt" data-wear="${c.id}">${on ? 'Take off' : c.on === 'ship' ? 'Put up' : 'Wear'}</button>` : `<button data-buy="${c.id}" ${can ? '' : 'disabled'}>${c.need ? (can ? 'Make it' : need) : `${coin} ${c.price}`}</button>`;
      return own || this.shop ? `<div class="row">${pic(c.icon)}<p><b>${c.name}</b>${c.about}</p>${b}</div>` : '';
    };
    const list = (on) => COSMETICS.filter((c) => c.on === on).map(row).join('') || '<p class="none">Nothing yet. The crew sells things on the ship.</p>', top = this.el.querySelector('.panel')?.scrollTop ?? 0;
    const pages = Object.values(COLLECTIBLES).flat().filter((c) => c.kind === 'page' && P.found.includes(c.id)).sort((a, b) => a.page - b.page).map((c) => `<p class="page"><b>${PAGES[c.page].title}</b>${PAGES[c.page].text}</p>`).join('');
    const found = this.shop ? '' : `<h2>Found</h2><div class="hoard">${['bead', 'bell', 'page'].map((k) => `<div class="row">${pic(k)}<p><b>${KINDS[k].name[0].toUpperCase()}${KINDS[k].name.slice(1)}s</b>${P.count(k)} of ${total(k)}</p></div>`).join('')}</div><h2>Captain Kadamban's pages</h2>${pages || '<p class="none">None found yet.</p>'}`;
    this.el.innerHTML = `<div class="frame"><div class="panel"><header><h1>${this.shop ? 'Buy and wear' : 'Your bag'}</h1><span>${coin} ${P.coins}</span></header><h2>For you</h2>${list('hero')}<h2>For the ship</h2>${list('ship')}${found}<footer><button class="alt">Close</button></footer></div></div>`; this.el.querySelector('.panel').scrollTop = top;
  }
  update(game, dt) {
    const P = game.services.purse; if (!P) return;
    if (P.coins !== this.last) this.coins.lastChild.textContent = this.last = P.coins;
    const scene = game.services.cutscene?.active; this.for -= dt; if (!scene) this.left -= dt;
    this.coins.classList.toggle('show', this.for > 0 && !scene); this.note.classList.toggle('show', this.left > 0 && !scene);
  }
}
