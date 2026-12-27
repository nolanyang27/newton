/* node tests/update-page.js: puts the measured results into the How it works page, so no number is typed by hand. */
const fs = require('fs'), path = require('path');
const at = (...p) => path.join(__dirname, ...p), read = (f) => JSON.parse(fs.readFileSync(at('results', f), 'utf8'));
const Net = require('../app/net.js');
const T = { pen: read('pen.json'), normal: read('normal.json'), shaky: read('shaky.json') }, odd = read('doodles.json'), ask = read('questions.json');
const pct = (a, b) => +(100 * a / b).toFixed(1), KEYS = { network: 'network', older: 'older method', closest: 'closest picture' };
const first = Object.fromEntries(Object.entries(T).map(([t, r]) => [t, Object.fromEntries(Object.entries(KEYS).map(([k, name]) => [k, pct(r[name].first, r.n)]))]));
const TRAIN = { drawings: 3940000, pens: 77000 }; // train/make.js and train/train.py
const N = {
  line: `${pct(T.pen.network.line, T.pen.n)}%`, first: `${first.pen.network}%`, n: T.pen.n.toLocaleString('en-US'),
  away: odd.network.turnedAway, awayN: odd.network.n, named: `${pct(T.pen.network.right, T.pen.network.law)}%`,
  train: (TRAIN.drawings / 1e6).toFixed(1), pens: TRAIN.pens.toLocaleString('en-US'), weights: Net.count.toLocaleString('en-US'),
  'ask.ours': `${ask[0]['our choice']}%`, 'ask.random': `${ask[0].random}%`,
};
for (const t of Object.keys(first)) for (const k of Object.keys(KEYS)) N[`${t}.${k}`] = `${first[t][k].toFixed(1)}%`;
const page = at('../app/inside.html');
fs.writeFileSync(page, fs.readFileSync(page, 'utf8').replace(/(data-n="([^"]+)">)[^<]*(<)/g, (m, a, key, z) => { if (!(key in N)) throw Error(`no number for ${key}`); return a + N[key] + z; }));
const js = JSON.stringify({ n: T.pen.n, first, dots: T.pen.dots.map((d) => d.slice(0, 2)) });
fs.writeFileSync(at('../app/inside-data.js'), `/* Results of the held-out test, written by tests/update-page.js. */\nwindow.WLResults = ${js};\n`);
console.log(N);
