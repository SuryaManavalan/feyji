// The way into and out of an island: which screen opens, what is remembered, which islands the chart lets you sail to.
import { first } from '../src/platform/visit.js';
import { load, save, record } from '../src/platform/progress.js';
import { states, chart } from '../src/ui/title/chart.js';
import { ISLANDS, CHART, MENU, SHOTS } from '../src/content/voyage.js';
import { HUNTS } from '../src/content/hunts.js';

let fails = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ` ${info}`}`); };
const P = (s) => new URLSearchParams(s), at = (s, o = {}) => first({ params: P(s), ...o });

check('a player lands on the title', at('').screen === 'title' && at('').open === 'press');
check('?intro and ?c keep the title', at('intro=1&c=x').screen === 'title');
check('automated browsers go straight to the island', at('', { automated: true }).screen === 'island' && at('', { automated: true }).id === 'island');
check('?mode=hunt and ?hunt=x go straight there', at('mode=hunt').screen === 'island' && at('hunt=x').id === 'x');
check('?mode=sandbox, ?mode=title', at('mode=sandbox').screen === 'sandbox' && at('mode=title', { automated: true }).screen === 'title');
check('where a visit left to wins over the URL', at('mode=hunt', { next: { screen: 'title', open: 'chart' } }).open === 'chart');

const mem = {}, store = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } };
let G = load(store);
check('nothing done at first', G.last === null && !Object.keys(G.islands).length);
check('at first only the first island is open', states(ISLANDS, G).filter((i) => i.state === 'open').map((i) => i.id).join() === 'island');
save(record(G, 'island', { time: 300, deaths: 2 }), store); G = load(store); G = record(G, 'island', { time: 400, deaths: 0 });
check('a win is kept, with the best time', G.islands.island.cleared && G.islands.island.best === 300 && G.islands.island.times === 2 && G.last === 'island');
check('a win keeps the rest of the progress', record({ islands: {}, purse: { coins: 7 } }, 'island').purse.coins === 7);
check('the island shows as cleared', states(ISLANDS, G)[0].state === 'cleared');
const two = [{ id: 'a', hunt: 'a' }, { id: 'b', hunt: 'b' }, { id: 'c', hunt: 'c' }];
check('clearing one island opens the next, not the one after', states(two, record({ islands: {} }, 'a')).map((i) => i.state).join() === 'cleared,open,later');
mem['feyji-progress'] = '{broken'; check('broken progress starts fresh', load(store).last === null);

check('every hunt on the chart exists, the rest say why not', ISLANDS.every((i) => (i.hunt ? HUNTS[i.hunt] && i.about : i.later)));
const svg = chart(states(ISLANDS, G), { chosen: 'island', ship: CHART.ship, size: CHART });
check('the chart draws every island and the route', ISLANDS.every((i) => svg.includes(`data-isle="${i.id}"`)) && svg.includes('class="route"') && !svg.includes('NaN'));
check('no route to an island that is closed', !chart(states(ISLANDS, G), { chosen: 'third', ship: CHART.ship, size: CHART }).includes('class="route"'));
check('the menu starts on something that works', !MENU[0].off && ['press', 'menu', 'chart', 'voyage'].every((s) => SHOTS[s]));
console.log(`${fails} failures of ${n}`); process.exit(fails ? 1 : 0);
