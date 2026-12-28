// The black between places: covers the page while something loads, with a line of text, and waits for a click or a key when the
// browser needs one (it only gives the mouse to a page that was just clicked). The 'curtain' service.
//   down(title, text) / up()     begin(): resolves on a click or key     on: whether it covers the page
const CSS = `
#curtain { position: fixed; inset: 0; z-index: 20; background: #070504; display: flex; flex-direction: column; align-items: center; justify-content: center;
  font-family: Georgia, serif; color: #e8cfa0; opacity: 0; pointer-events: none; transition: opacity .8s; text-align: center; }
#curtain.on { opacity: 1; pointer-events: auto; } #curtain.now { transition: none; }
#curtain h1 { margin: 0 0 12px; font-size: 34px; font-weight: 400; color: #ffd38a; letter-spacing: .04em; }
#curtain p { margin: 0; max-width: 560px; padding: 0 24px; font-size: 16px; line-height: 1.55; }
#curtain i { height: 44px; margin-top: 30px; font-size: 15px; color: #c9b38a; font-style: normal; animation: curtain 2.2s ease-in-out infinite; }
#curtain.ready { cursor: pointer; } #curtain.ready i { color: #fff3da; font-size: 18px; }
@keyframes curtain { 50% { opacity: .35; } }
`;

export class Curtain {
  constructor() {
    document.head.append(Object.assign(document.createElement('style'), { textContent: CSS }));
    this.el = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'curtain', innerHTML: '<h1></h1><p></p><i></i>' }));
    this.on = false;
  }
  down(title = '', text = '', { now = false, wait = 'Loading' } = {}) {
    const [h, p, i] = this.el.children;
    h.textContent = title; p.textContent = text; i.textContent = title ? wait : '';
    this.el.classList.toggle('now', now); this.el.classList.add('on'); this.on = true;
    return new Promise((r) => setTimeout(r, now ? 0 : 850));
  }
  up() { this.el.classList.remove('on', 'ready', 'now'); this.on = false; }
  begin(text = 'Click or press any key to begin') {
    this.el.lastChild.textContent = text; this.el.classList.add('ready');
    return new Promise((done) => {
      const f = (e) => {
        if (e.type === 'keydown' && (e.key === 'Escape' || e.repeat || e.ctrlKey || e.metaKey || e.altKey)) return;
        removeEventListener('pointerdown', f, true); removeEventListener('keydown', f, true); done();
      };
      addEventListener('pointerdown', f, true); addEventListener('keydown', f, true);
    });
  }
}
