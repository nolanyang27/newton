/* node tests/score.js <dev|final> <pen|normal|shaky|doodles> [perLaw]
   Three ways to read the same simulated drawings: the network, the hand-built method it replaced, and a
   simple closest-picture method. dev is for tuning. final is the held-out set: opened once, on frozen code.
   The pen strokes behind "pen" and "doodles" come from people whose strokes were never used in training,
   and dev and final use different halves of them. */
const path = require('path');
const WL = require('../app/engine.js'), Net = require('../app/net.js');
const D = require('../train/drawings.js');
const { makeSet, nearestTemplate } = require('../app/practice.js');
const [which = 'dev', kind = 'normal', n] = process.argv.slice(2);
const per = Number(n || (which === 'final' ? 250 : 80)), seed = { dev: 5000, final: 20261227 }[which] + { pen: 0, normal: 1, shaky: 2, doodles: 3 }[kind];
const pct = (a, b) => `${(100 * a / (b || 1)).toFixed(1)}% (${a}/${b})`, best = (p) => p.indexOf(Math.max(...p));
const RESULTS = path.join(__dirname, 'results'), keep = (out) => { if (which === 'final' || process.env.KEEP) { require('fs').mkdirSync(RESULTS, { recursive: true }); require('fs').writeFileSync(path.join(RESULTS, `${kind}.json`), JSON.stringify(out)); } };
const data = (f) => path.join(__dirname, 'data', f);

/** Steady everyday drawing, with a real person's wobble bent around the path at 1 to 3 times its size. */
function penSet() {
  const r = D.rng(seed), pen = D.loadPen(data('pen-wobble.i16'), ...(which === 'final' ? [3000, 6000] : [0, 3000])), out = [];
  for (const id of WL.LAWS) for (let i = 0; i < per; i++)
    out.push(D.draw(D.randomLaw(r, id), { pen: Math.exp(r.in(0, Math.log(3))), wave: r.in(0, 0.01), jitter: 0.004, start: 0.02, bend: 0.06, round: r.in(0, 0.05), timing: 0.012 }, r, pen));
  return out;
}

if (kind === 'doodles') {
  const out = {}, r = D.rng(seed), doodles = D.loadDoodles(data('doodles.i16'), ...(which === 'final' ? [600, 1200] : [0, 600])), set = Array.from({ length: per }, () => D.nothing(r, doodles));
  for (const [name, f] of [['network', Net.infer], ['older method', WL.infer]]) {
    const got = set.filter((d) => f(d).status !== 'unknown');
    out[name] = { n: per, turnedAway: per - got.length };
    console.log(`${name.padEnd(14)} lines that follow no law, turned away  ${pct(per - got.length, per)}   called ours: ${got.filter((d) => f(d).status === 'law' && f(d).law.id === 'keep-accel').length}`);
  }
  keep(out);
} else {
  const set = kind === 'pen' ? penSet() : makeSet(seed, per, kind), N = set.length, wrongN = N - per;
  console.log(`== ${which} set, ${kind}, ${N} simulated drawings, ${per} per law`);
  const mix = {}, bins = Array.from({ length: 10 }, () => [0, 0, 0]), dots = [], out = { n: N };
  for (const [name, f, line] of [['network', Net.infer, (d) => WL.LAWS[best(Net.read(d.stroke).p)]], ['older method', WL.infer, (d) => WL.rank(d.stroke, null)[0].id]]) {
    const c = { first: 0, line: 0, law: 0, right: 0, pair: 0, has: 0, unknown: 0, ours: 0 }, t = process.hrtime.bigint();
    for (const d of set) {
      const r = f(d); c[r.status]++;
      if (r.top[0].id === d.id) c.first++;
      if (r.status === 'law') { if (r.law.id === d.id) c.right++; else { if (r.law.id === 'keep-accel') c.ours++; if (name === 'network') mix[`${d.id} read as ${r.law.id}`] = (mix[`${d.id} read as ${r.law.id}`] || 0) + 1; } }
      if (r.status === 'pair' && r.pair.some((p) => p.id === d.id)) c.has++;
      if (name === 'network') { const p = r.top[0].p, b = bins[Math.min(9, Math.floor(p * 10))]; b[0]++; b[1] += p; if (r.top[0].id === d.id) b[2]++; dots.push([WL.LAWS.indexOf(d.id), WL.LAWS.indexOf(r.top[0].id), +p.toFixed(2), r.status === 'law' ? 1 : r.status === 'pair' ? 2 : 0]); }
    }
    const ms = Number(process.hrtime.bigint() - t) / 1e6 / N;
    for (const d of set) if (line(d) === d.id) c.line++;
    out[name] = { ...c, ms: +ms.toFixed(1) };
    console.log(`\n${name}\n  first choice right          ${pct(c.first, N)}\n  names one law               ${pct(c.law, N)}\n  right when it names one     ${pct(c.right, c.law)}\n  asks which of two           ${pct(c.pair, N)}, true law among them ${pct(c.has, c.pair)}\n  says it can't tell          ${pct(c.unknown, N)}\n  wrong law called ours       ${pct(c.ours, wrongN)}\n  line only, no flashes       ${pct(c.line, N)}\n  time per drawing            ${ms.toFixed(1)} ms`);
  }
  const near = out['closest picture'] = { first: set.filter((d) => nearestTemplate(d) === d.id).length, line: set.filter((d) => nearestTemplate(d, false) === d.id).length };
  console.log(`\nclosest picture\n  first choice right          ${pct(near.first, N)}\n  line only, no flashes       ${pct(near.line, N)}\nguessing                      8.3%`);
  console.log('\nhow sure it was -> how often it was right:', bins.filter((b) => b[0] >= 10).map((b) => `${(100 * b[1] / b[0]).toFixed(0)}% -> ${(100 * b[2] / b[0]).toFixed(0)}% (${b[0]})`).join(', '));
  console.log('most common mix-ups:', Object.entries(mix).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} ${v}`).join(', '));
  keep({ ...out, sure: bins.map((b) => b.map((v) => +v.toFixed(2))), dots });
}
