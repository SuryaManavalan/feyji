// Faces that move (render/FaceView.js): the rules, headless.   node tests/faces.mjs
import { jawFor, jawAt, blinkAt } from '../src/render/FaceView.js';
import { FACE } from '../src/content/faces.js';

const results = [];
const check = (name, ok, info = '') => results.push([ok ? 'PASS' : 'FAIL', name, info]);

// jaw: wide on an open vowel, nearly shut on a close one, shut on the lips
check('jaw: "a" opens wide', jawFor('a') > 0.85, jawFor('a').toFixed(2));
check('jaw: "i" opens a little', jawFor('i') > 0.1 && jawFor('i') < 0.35, jawFor('i').toFixed(2));
check('jaw: m, b, p shut the mouth', ['m', 'b', 'p'].every((p) => jawFor(p) === 0));
const line = { phones: [{ p: 'm', t0: 0, t1: 0.1 }, { p: 'a', t0: 0.1, t1: 0.3 }] };
check('jaw: follows the line in time', jawAt(line, 0.05) === 0 && jawAt(line, 0.2) > 0.85 && jawAt(line, 0.5) === 0);
check('jaw: a cry (no phones) opens wide', jawAt({}, 0.3) > 0.5);
check('jaw: shut before the line starts', jawAt(line, -1) === 0);
// blink: shuts fast, opens slower, a quarter second in all
const B = FACE.blink, total = B.close + B.hold + B.open;
check('blink: open at the start and after', blinkAt(0) === 0 && blinkAt(total + 0.01) === 0);
check('blink: shut in the middle', blinkAt(B.close + B.hold / 2) === 1);
check('blink: closes faster than it opens', B.close < B.open);
check('blink: lasts 0.15-0.5 s (people)', total >= 0.15 && total <= 0.5, `${total.toFixed(2)} s`);
const per = 60 / ((B.every[0] + B.every[1]) / 2);
check('blink: 12-26 a minute (people at rest / talking)', per >= 12 && per <= 26, `${per.toFixed(1)}/min`);

for (const [s, n, i] of results) console.log(s, n.padEnd(52), i);
const fails = results.filter((r) => r[0] === 'FAIL').length;
console.log(`${fails} failures of ${results.length}`);
process.exit(fails ? 1 : 0);
