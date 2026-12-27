/* node tests/names.js <dev|final> <pen|normal|shaky|ours|nothing> [how many]
   Naming laws: version 2 against version 3, on the same new simulated drawings. The plan is in tests/plan/version-3.md. */
const fs = require('fs'), path = require('path');
const WL = require('../app/engine.js'), Net = require('../app/net.js'), Reader = require('../app/reader.js');
const D = require('../train/drawings.js'), { makeSet } = require('../app/practice.js');
const [which = 'dev', kind = 'normal', count] = process.argv.slice(2), final = which === 'final', many = { ours: 600, nothing: 600 }[kind] || 3000, n = +(count || (final ? many : many / 5));
const seed = { dev: 640, final: 31415926 }[which] + { pen: 1, normal: 2, shaky: 3, ours: 4, nothing: 5 }[kind], r = D.rng(seed), data = (f) => path.join(__dirname, 'data', f);
const pen = D.loadPen(data('pen-wobble.i16'), ...(final ? [0, 6000] : [0, 3000]));
const drawn = (id) => D.draw(D.randomLaw(r, id), { pen: Math.exp(r.in(0, Math.log(3))), wave: r.in(0, 0.01), jitter: 0.004, start: 0.02, bend: 0.06, round: r.in(0, 0.05), timing: 0.012 }, r, pen);
let set;
if (kind === 'pen') set = Array.from({ length: n }, (_, i) => drawn(WL.LAWS[i % 12]));
else if (kind === 'ours') set = Array.from({ length: n }, () => drawn('keep-accel'));
else if (kind === 'nothing') { const doodles = D.loadDoodles(data('doodles.i16'), ...(final ? [600, 1200] : [0, 600])); set = Array.from({ length: n }, () => D.nothing(r, doodles)); }
else set = makeSet(seed, n / 12, kind);
const score = () => ({ first: 0, law: 0, right: 0, pair: 0, has: 0, unknown: 0, ours: 0 }), two = score(), three = score();
for (const d of set) {
  const v2 = Net.infer(d), v3 = Reader.settle(v2, Reader.read(d));
  for (const [s, q] of [[two, v2], [three, v3]]) {
    const id = q.status === 'law' ? q.law.id : q.status === 'pair' ? q.pair[0].id : q.top[0].id;
    s[q.status]++; if (id === d.id) s.first++;
    if (q.status === 'law') { if (id === d.id) s.right++; else if (id === 'keep-accel') s.ours++; }
    if (q.status === 'pair' && q.pair.some((p) => p.id === d.id)) s.has++;
  }
}
const pct = (a, b) => `${(100 * a / (b || 1)).toFixed(1)}% (${a}/${b})`;
console.log(`== ${which}, ${kind}, ${set.length} simulated drawings`);
for (const [name, s] of [['version 2', two], ['version 3', three]]) console.log(kind === 'nothing' ? `${name}  turned away ${pct(s.unknown, set.length)}, called ours ${s.ours}`
  : `${name}  first choice right ${pct(s.first, set.length)} | names one ${pct(s.law, set.length)}, right ${pct(s.right, s.law)} | asks which of two ${s.pair}, has it ${s.has} | can't tell ${s.unknown} | wrongly called ours ${s.ours}`);
if (final) fs.writeFileSync(path.join(__dirname, 'results', `names-${kind}.json`), JSON.stringify({ n: set.length, 'version 2': two, 'version 3': three }));
