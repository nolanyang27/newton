/* node tests/second.js <dev|final> [how many]
   One more line: can Newton guess it first, and does choosing the set-up help? The plan is in tests/plan/version-3.md. */
const fs = require('fs'), path = require('path');
const WL = require('../app/engine.js'), Reader = require('../app/reader.js'), Net = require('../app/net.js');
const D = require('../train/drawings.js'), L = require('../train/laws.js');
const [which = 'dev', count] = process.argv.slice(2), n = +(count || (which === 'final' ? 3000 : 400));
const r = D.rng({ dev: 640, final: 31415926 }[which] + 20), pen = D.loadPen(path.join(__dirname, 'data', 'pen-wobble.i16'), ...(which === 'final' ? [0, 6000] : [0, 3000]));
const hand = () => ({ pen: Math.exp(r.in(0, Math.log(3))), wave: r.in(0, 0.01), jitter: 0.004, start: 0.02, bend: 0.06, round: r.in(0, 0.05), timing: 0.012 });
const gap = (a, b) => { const p = WL.resample(a, 40), q = WL.resample(b, 40); return p.reduce((s, v, i) => s + Math.hypot(v.x - q[i].x, v.y - q[i].y), 0) / 40; };
const S = Reader.SETUPS, NAMES = ['table twice as high', 'twice as fast', 'half as fast'];
/** Which second line would tell the most: for each set-up, how well the other set-ups could be foretold after seeing it. */
function bestSetup(pool) {
  const n = pool.length, m = S.map((_, s) => pool.map((law) => Reader.marks(law, s))), slack = 2 * 8 * 0.06 ** 2;
  const gap = (a, b) => { let d = 0; for (let k = 0; k < a.length; k++) d += (a[k] - b[k]) ** 2; return d; };
  const left = S.map((_, s) => {
    let total = 0;
    for (let i = 0; i < n; i++) { // if universe i were the true one, how far off would the others still in play be?
      let w = 0, miss = 0;
      for (let j = 0; j < n; j++) { const k = Math.exp(-gap(m[s][i], m[s][j]) / slack); w += k; for (let o = 0; o < S.length; o++) if (o !== s) miss += k * Math.sqrt(gap(m[o][i], m[o][j]) / 8); }
      total += miss / w;
    }
    return total / n;
  });
  return { setup: left.indexOf(Math.min(...left)), left };
}
const before = [0, 0], after = { chosen: 0, chance: 0, 'table twice as high': 0, 'twice as fast': 0, 'half as fast': 0, none: 0 }, picks = [0, 0, 0];
for (let i = 0; i < n; i++) {
  const { law } = L.law(r), run = L.runOf({ law }, r.in(0.3, 1.2)), h = hand(), one = L.drawRun(run, h, r, pen), d = { stroke: one.stroke, flashes: one.flashes };
  const truth = S.map((_, s) => Reader.second(law, s)), look = Reader.read(d), pool = Reader.sample(look, 80, { seed: i + 1 }), v2 = Net.infer(d).top[0];
  const reach = one.stroke[one.stroke.length - 1].x, old = v2.law; old.speed = old.sideways === 'quit' ? 0 : reach / WL.push(old, 0.4);
  S.forEach((_, s) => { before[0] += gap(Reader.second(Reader.guess(pool, s), s), truth[s]) / 3 / n; before[1] += gap(WL.tableDrop(old, old.speed, 40, S[s]), truth[s]) / 3 / n; });
  const left = S.map((_, s) => {
    const line = L.drawRun(WL.tableDrop(law, law.speed, 80, S[s]), h, r, pen, { height: S[s].height, flashes: false }).stroke;
    const now = Reader.sample(Reader.read({ ...d, second: { setup: s, stroke: line } }), 80, { seed: i + 7 });
    return S.reduce((sum, _, o) => o === s ? sum : sum + gap(Reader.second(Reader.guess(now, o), o), truth[o]) / 2, 0);
  });
  const none = S.map((_, s) => S.reduce((sum, _, o) => o === s ? sum : sum + gap(Reader.second(Reader.guess(pool, o), o), truth[o]) / 2, 0));
  const { setup } = bestSetup(pool); picks[setup]++;
  after.chosen += left[setup] / n; left.forEach((v, s) => { after[NAMES[s]] += v / n; after.chance += v / 3 / n; after.none += none[s] / 3 / n; });
}
const cm = (v) => +(100 * v).toFixed(2), out = { n, guess: { reader: cm(before[0]), 'version 2': cm(before[1]) }, after: Object.fromEntries(Object.entries(after).map(([k, v]) => [k, cm(v)])), picks };
console.log(`== ${which}, ${n} simulated people, one law each`); console.log('guess error before the second line, cm:', out.guess); console.log('error in the other two set-ups after it, cm:', out.after, 'picked', NAMES.map((s, i) => `${s} ${picks[i]}`).join(', '));
if (which === 'final') fs.writeFileSync(path.join(__dirname, 'results', 'second.json'), JSON.stringify(out));
