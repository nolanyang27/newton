/* node tests/curves.js <dev|final> <named|unfamiliar> [how many] [unused]
   unused: only the 3,000 pen strokes that the practice drawings (dev) never touched.
   dev uses six other unfamiliar motions, so nothing is tuned on the ones in the final test.
   Recovering the two curves behind a drawing: the reader, version 2, and two simpler rivals. The plan is in tests/plan/version-3.md. */
const fs = require('fs'), path = require('path');
const WL = require('../app/engine.js'), Reader = require('../app/reader.js'), Net = require('../app/net.js');
const D = require('../train/drawings.js'), L = require('../train/laws.js'), U = require('./unfamiliar.js'), Rivals = require('./rivals.js');
const [which = 'dev', kind = 'unfamiliar', count, strokes] = process.argv.slice(2), n = +(count || (which === 'final' ? 3000 : 600));
const r = D.rng({ dev: 640, final: 31415926 }[which] + (kind === 'named' ? 10 : 11));
const pen = D.loadPen(path.join(__dirname, 'data', 'pen-wobble.i16'), ...(strokes === 'unused' ? [3000, 6000] : which === 'final' ? [0, 6000] : [0, 3000]));
const hand = () => ({ pen: Math.exp(r.in(0, Math.log(3))), wave: r.in(0, 0.01), jitter: 0.004, start: 0.02, bend: 0.06, round: r.in(0, 0.05), timing: 0.012 });
const set = Array.from({ length: n }, (_, i) => {
  let run, family;
  if (kind === 'named') { const id = WL.LAWS[i % 12], law = D.randomLaw(r, id); family = id; run = L.runOf({ law }, r.in(0.3, 1.2)); }
  else ({ family, run } = U.make((which === 'final' ? U.FAMILIES : U.PRACTICE)[i % 6], r));
  const d = L.drawRun(run, hand(), r, pen);
  return { family, drawing: { stroke: d.stroke, flashes: d.flashes }, truth: L.curves(run) };
});
const fromLaw = (law) => { const run = WL.tableDrop(law, law.sideways === 'quit' ? 0 : 1), c = L.curves(run), three = (v) => [v, v, v]; return { side: (c.side || [0, 0, 0, 0, 0, 0, 0]).map(three), fall: c.fall.map(three) }; };
const methods = {
  reader: (d) => Object.assign(Reader.read(d), { d }),
  'version 2': (d) => { const q = Net.infer(d); return { ...fromLaw(q.top[0].law), ours: q.status === 'law' && q.law.id === 'keep-accel' }; },
  'read straight off': Rivals.straightOff, 'least squares': Rivals.leastSquares,
};
const sure = (q) => q.status === 'law' && q.law.id === 'keep-accel', out = {};
console.log(`== ${which}, ${kind} laws, ${n} simulated drawings`);
for (const [name, f] of Object.entries(methods)) {
  const e = { side: [0, 0, 0], fall: [0, 0, 0] }, by = {}, t0 = process.hrtime.bigint(); let wrongOurs = 0, clearly = 0;
  for (const { family, drawing, truth } of set) {
    const q = f(drawing), b = by[family] = by[family] || [0, 0];
    for (const axis of ['side', 'fall']) if (truth[axis]) truth[axis].forEach((v, i) => { const [lo, mid, hi] = q[axis][i], miss = Math.abs(v - mid); e[axis][0] += miss; e[axis][1]++; if (v >= lo - 1e-9 && v <= hi + 1e-9) e[axis][2]++; b[0] += miss; b[1]++; });
    const far = truth.side && (truth.kept < 0.75 || truth.kept > 1.33) || Math.abs(truth.fall[3] - 0.25) > 0.06;
    if (far) { clearly++; if (name === 'reader' ? sure(Reader.settle(Net.infer(q.d), q)) : q.ours) wrongOurs++; }
  }
  const ms = Number(process.hrtime.bigint() - t0) / 1e6 / n, p = ([s, c]) => +(100 * s / c).toFixed(2);
  out[name] = { side: p(e.side), fall: p(e.fall), both: p([e.side[0] + e.fall[0], e.side[1] + e.fall[1]]), bandSide: p([e.side[2], e.side[1]]), bandFall: p([e.fall[2], e.fall[1]]), wrongOurs, clearly, ms: +ms.toFixed(1), by: Object.fromEntries(Object.entries(by).map(([k, v]) => [k, p(v)])) };
  const o = out[name];
  console.log(`${name.padEnd(18)} error sideways ${o.side}, falling ${o.fall}, both ${o.both} points | in 80% band ${o.bandSide}, ${o.bandFall}% | called ours when clearly not ${wrongOurs}/${clearly} | ${o.ms} ms\n   ${Object.entries(o.by).map(([k, v]) => `${k} ${v}`).join(', ')}`);
}
if (which === 'final') fs.writeFileSync(path.join(__dirname, 'results', `curves-${kind}${strokes ? `-${strokes}` : ''}.json`), JSON.stringify(out));
