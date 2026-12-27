// Text to sounds: rough English letter-to-sound rules, enough that a line keeps the shape of its words ("sister Agnes"
// is always the same tune of sounds). Doubled vowels and "zh" also read Tamil spelled in English letters.
// words(text) -> [{phones: [{p, at (letter), long?, twin?}], shout, end: '' | ',' | '.' | '?' | '!' | '...', stop (letter)}]
import { VOWELS } from './phones.js';

const RULES = [                                              // first match wins; $ = end of the word, ^ = its start
  [/^igh/, 'ai'], [/^eigh/, 'ei'], [/^tch/, 'tS'], [/^sch/, 's k'], [/^chr/, 'k r'], [/^ch/, 'tS'], [/^sh/, 'S'], [/^zh/, 'r.'], [/^th(?=e[rsy]|at|is|ou$|e$|en|an$|us)/, 'dh'], [/^th/, 'th'], [/^ph/, 'f'], [/^wh/, 'w'], [/^ck/, 'k'], [/^qu/, 'k w'],
  [/^ng(?=$|s$)/, 'N'], [/^ng/, 'N g'], [/^nk/, 'N k'], [/^gh$/, ''], [/^gh/, 'g'], [/^dge/, 'dZ'], [/^mb$/, 'm'],
  [/^tion/, 'S @ n'], [/^sion/, 'S @ n'], [/^ture$/, 'tS @ r'], [/^ous$/, '@ s'], [/^le$/, '@ l'], [/^ed$/, 'd'],
  [/^aa/, 'a:'], [/^ii/, 'i:'], [/^uu/, 'u:'], [/^ee/, 'i:'], [/^ea/, 'i:'], [/^oo/, 'u:'], [/^ie(?=.)/, 'i:'], [/^ai|^ay|^ey|^ei/, 'ei'], [/^au|^aw/, 'O:'], [/^ou|^ow(?=.)/, 'au'], [/^ow/, 'ou'], [/^oa/, 'ou'], [/^oi|^oy/, 'oi'], [/^ue$|^ew/, 'u:'],
  [/^ar(?![aeiou])/, 'a: r'], [/^or(?![aeiou])/, 'O: r'], [/^(er|ir|ur)(?![aeiou])/, '@ r'],
  [/^a(?=[bcdfgklmnpstvz]e(s|d)?$)/, 'ei'], [/^i(?=[bcdfgklmnprstvz]e(s|d)?$)/, 'ai'], [/^o(?=[bcdfgklmnprstvz]e(s|d)?$)/, 'ou'], [/^u(?=[bcdfgklmnprstvz]e(s|d)?$)/, 'u:'],
  [/^e$/, ''], [/^y$/, 'i'], [/^a$/, '@'], [/^i$/, 'i'], [/^o$/, 'ou'], [/^u$/, 'u'],
  [/^a/, 'a'], [/^e/, 'E'], [/^i/, 'I'], [/^o/, 'O'], [/^u/, 'V'], [/^y(?=[aeiou])/, 'y'], [/^y/, 'I'],
  [/^c(?=[eiy])/, 's'], [/^c/, 'k'], [/^x/, 'k s'], [/^j/, 'dZ'], [/^g(?=e|i(?!v|r|l))/, 'dZ'], [/^s$/, 'z'], [/^([bdfghklmnprstvwz])/, null],
];
const WORDS = { the: 'dh @', a: '@', i: 'ai', you: 'y u:', your: 'y O: r', one: 'w V n', are: 'a: r', was: 'w O z', have: 'h a v', said: 's E d', who: 'h u:', to: 't u', do: 'd u:', of: 'O v', come: 'k V m', some: 's V m', we: 'w i:', me: 'm i:', he: 'h i:', she: 'S i:', be: 'b i:', my: 'm ai', by: 'b ai', eye: 'ai', two: 't u:', ready: 'r E d i', find: 'f ai n d', again: '@ g E n', done: 'd V n', after: 'a f t @ r', many: 'm E n i', river: 'r I v @ r', touch: 't V tS', friend: 'f r E n d', other: 'V dh @ r',
  they: 'dh ei', there: 'dh E r', where: 'w E r', their: 'dh E r', what: 'w O t', island: 'ai l @ n d', great: 'g r ei t', here: 'h i: r', no: 'n ou', so: 's ou', go: 'g ou', old: 'ou l d', gold: 'g ou l d', blood: 'b l V d', dead: 'd E d', stone: 's t ou n', know: 'n ou', give: 'g I v', live: 'l I v', water: 'w O: t @ r', people: 'p i: p @ l', god: 'g O d', war: 'w O: r', our: 'au r', all: 'O: l', sea: 's i:', love: 'l V v', murugan: 'm u r u g a n', vel: 'v e: l', chola: 'tS o: l a' };

const phone = (s, at) => ({ p: s.replace(':', ''), at, ...(s.endsWith(':') ? { long: true } : {}) });

function word(w) {
  const low = w.toLowerCase().replace(/[^a-z]/g, ''), known = WORDS[low];
  if (known) { const L = known.split(' '); return L.map((s, k) => phone(s, Math.floor(k * w.length / L.length))); }
  const map = [...w].flatMap((c, i) => (/[a-z]/i.test(c) ? [i] : [])), out = [];
  for (let i = 0; i < low.length;) {
    if (i && low[i] === low[i - 1] && !/[aeiou]/.test(low[i])) { if (out.length) out[out.length - 1].twin = true; i++; continue; }          // a doubled letter
    if (!i && /^(kn|wr|gn)/.test(low)) { i++; continue; }
    const rest = low.slice(i); let hit = null;
    for (const [re, to] of RULES) {
      const m = rest.match(re);
      if (m) { hit = [m[0].length, to ?? m[0]]; break; }
    }
    if (!hit) { i++; continue; }
    if (hit[1] === 's' && /^s[aeiou]/.test(rest) && /[aeiou]/.test(low[i - 1] ?? '')) hit[1] = 'z';
    if (rest === 'e' && !out.some((o) => o.p in VOWELS)) hit[1] = 'i:';                                                                       // "ne", "se"
    for (const s of hit[1].split(' ')) if (s) out.push(phone(s, map[i]));
    i += hit[0];
  }
  return out;
}

export function words(text) {
  const out = [], re = /([\p{L}'’-]+)|(\.\.\.|…|[.,;:!?—])/gu;
  for (const m of text.matchAll(re)) {
    if (m[1]) {
      const phones = word(m[1]); if (!phones.length) continue;
      for (const f of phones) f.at += m.index;
      out.push({ phones, shout: m[1].length > 1 && m[1] === m[1].toUpperCase() && /\p{L}{2}/u.test(m[1]), end: '', stop: m.index + m[1].length });
    } else if (out.length) {
      const e = m[2] === '…' ? '...' : /[;:—]/.test(m[2]) ? ',' : m[2], w = out[out.length - 1];
      if (!w.end || w.end === ',' || e === '?') w.end = e; w.stop = m.index + m[2].length;
    }
  }
  if (out.length && !out[out.length - 1].end) out[out.length - 1].end = '.';
  return out;
}
