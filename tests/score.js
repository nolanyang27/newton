/* node tests/score.js dev|final [perLaw]
   dev is for tuning. final is the held-out set: run once, on frozen code. */
const LIVE = require('../app/engine.js');
const { makeSet, nonsense } = require('./hand.js');
const { nearestTemplate } = require('./baseline.js');
// The first version of the engine is kept, and is scored on exactly the same drawings.
const VERSIONS = { 'engine-v1': require('./engine-v1.js'), engine: LIVE };
const SEEDS = { dev: 1000, final: 777001 };
const which = process.argv[2] || 'dev', per = Number(process.argv[3] || (which === 'final' ? 250 : 100));
const pct = (a, b) => `${(100 * a / b).toFixed(1)}% (${a}/${b})`;

for (const [version, WL] of Object.entries(VERSIONS)) for (const hand of ['normal', 'shaky']) {
  const set = makeSet(SEEDS[which] + (hand === 'shaky' ? 1 : 0), per, hand), N = set.length;
  const c = { law: 0, right: 0, pair: 0, pairHas: 0, unknown: 0, top: 0, lineTop: 0, base: 0, baseLine: 0, ours: 0, oursN: 0, falseOurs: 0 };
  const perLaw = {}, mix = {};
  const t0 = process.hrtime.bigint();
  for (const d of set) {
    const r = WL.infer(d), row = perLaw[d.id] = perLaw[d.id] || { n: 0, right: 0, wrong: 0, pair: 0, unknown: 0 };
    row.n++;
    c[r.status]++;
    if (r.status === 'law') { if (r.law.id === d.id) { c.right++; row.right++; } else { row.wrong++; mix[`${d.id} read as ${r.law.id}`] = (mix[`${d.id} read as ${r.law.id}`] || 0) + 1; if (r.law.id === 'keep-accel') c.falseOurs++; } }
    else row[r.status]++;
    if (r.status === 'pair' && r.pair.some((p) => p.id === d.id)) c.pairHas++;
    if (r.top[0].id === d.id) c.top++;
  }
  const ms = Number(process.hrtime.bigint() - t0) / 1e6 / N;
  for (const d of set) {
    if (WL.rank(d.stroke, null)[0].id === d.id) c.lineTop++;
    if (nearestTemplate(d) === d.id) c.base++;
    if (nearestTemplate(d, false) === d.id) c.baseLine++;
  }
  console.log(`\n== ${version}, ${which} set, ${hand} hand, ${N} simulated drawings, ${per} per law`);
  console.log(`engine, first choice right        ${pct(c.top, N)}`);
  console.log(`engine answers                    ${pct(c.law, N)}`);
  console.log(`right when it answers             ${pct(c.right, c.law)}`);
  console.log(`asks "which one is you?"          ${pct(c.pair, N)}; true law among the two ${pct(c.pairHas, c.pair || 1)}`);
  console.log(`right or true law among the two   ${pct(c.right + c.pairHas, N)}`);
  console.log(`says it can't tell                ${pct(c.unknown, N)}`);
  console.log(`wrong law wrongly called ours     ${c.falseOurs}`);
  console.log(`engine without the flashes        ${pct(c.lineTop, N)}`);
  console.log(`baseline, line and flashes        ${pct(c.base, N)}`);
  console.log(`baseline, line only               ${pct(c.baseLine, N)}`);
  console.log(`guessing                          ${(100 / 12).toFixed(1)}%`);
  console.log(`time per drawing                  ${ms.toFixed(1)} ms`);
  if (process.argv.includes('-v')) { console.table(perLaw); console.log(Object.entries(mix).sort((a, b) => b[1] - a[1]).slice(0, 12)); }
}
const bad = nonsense(SEEDS[which] + 2, 200), forced = bad.filter((d) => LIVE.infer(d).status !== 'unknown');
console.log(`\nlines that follow no law, turned away  ${pct(200 - forced.length, 200)}`, forced.reduce((m, d) => (m[d.kind] = (m[d.kind] || 0) + 1, m), {}));
