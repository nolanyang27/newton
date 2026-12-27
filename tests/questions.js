/* node tests/questions.js [final]
   Does choosing the next question help? Simulated learners with hidden wrong ideas, invented from
   published rates, not real people. We compare our choice with a random one and with fixed orders, also when the
   learners differ from what the app assumes. Then: how often are simulated answers read correctly? */
const Ask = require('../app/ask.js'), WL = require('../app/engine.js');
const { rng } = require('../app/practice.js');
const FINAL = process.argv[2] === 'final', OUT = {};
const r = rng(FINAL ? 20261227 : Number(process.argv[2] || 1)), SCENES = Object.keys(Ask.SCENES), N = 40000;
const pick = (list, w) => { let u = r.u() * w.reduce((s, v) => s + v, 0); for (let i = 0; i < list.length; i++) if ((u -= w[i]) < 0) return list[i]; return list[list.length - 1]; };
const clamp = (p) => Math.min(0.95, Math.max(0.02, p));

function learners(shift) { // shift: how far each rate may be from what the app assumes
  const kinds = Ask.KINDS.map((k) => ({ ...k, share: clamp(k.share + r.in(-shift, shift)), carry: clamp(k.carry + r.in(-shift, shift)), heavy: clamp(k.heavy + r.in(-shift, shift)), curl: clamp(k.curl + r.in(-shift, shift) / 2), out: clamp(k.out + r.in(-shift, shift) / 2) }));
  return () => {
    const k = pick(kinds, kinds.map((x) => x.share)), u = r.u();
    return { drew: pick(['keep-accel', 'fade-accel', 'keep-steady'], [k.drew.right, k.drew.motion, k.drew.weight]),
      runner: r.u() < k.carry ? 'carry' : null, weights: r.u() < k.heavy ? 'heavy' : null, string: u < k.curl ? 'curl' : u < k.curl + k.out ? 'out' : null };
  };
}
const ORDERS = { 'our choice': (d, a) => { const q = Ask.next([d], a); return q && q.scene; } };
ORDERS.random = (d, a) => pick(SCENES.filter((s) => !(s in a)), SCENES.filter((s) => !(s in a)).map(() => 1));
for (const first of SCENES) for (const second of SCENES) if (first !== second) ORDERS[`always ${first}, ${second}`] = (d, a) => Object.keys(a).length ? second : first;

for (const shift of [0, 0.15, 0.3]) {
  const tally = Object.fromEntries(Object.keys(ORDERS).map((k) => [k, { caught: 0, first: 0, asked: 0 }])); let holds = 0;
  for (let g = 0; g < 40; g++) { const make = learners(shift);
    for (let i = 0; i < N / 40; i++) {
      const who = make(); if (!SCENES.some((s) => who[s])) continue;
      holds++;
      for (const [name, order] of Object.entries(ORDERS)) for (let n = 0, a = {}; n < 2; n++) { const s = order(who.drew, a); tally[name].asked++; a[s] = who[s]; if (who[s]) { tally[name].caught++; if (!n) tally[name].first++; break; } }
    } }
  OUT[shift] = { holds, ...Object.fromEntries(Object.entries(tally).map(([k, v]) => [k, +(100 * v.caught / holds).toFixed(1)])) };
  console.log(`\nlearners' rates within ${shift * 100} points of ours: ${holds} of ${N} hold a hidden wrong idea. Caught within two questions, on the first, average questions asked:`);
  for (const [k, v] of Object.entries(tally).sort((a, b) => b[1].caught - a[1].caught)) console.log(`  ${k.padEnd(26)} ${(100 * v.caught / holds).toFixed(1)}%  ${(100 * v.first / holds).toFixed(1)}%  ${(v.asked / holds).toFixed(2)}`);
}

/* Reading the answers: known beliefs, shaky simulated hands. */
const wobble = (pts, sd) => { const a = r.n() * sd, b = r.n() * sd, k = r.in(0.5, 1.8), q = r.in(0, 6.3); return pts.map((p, i) => { const s = i / (pts.length - 1), g = (Math.sin(6.283 * k * s + q) - Math.sin(q)) * Math.min(1, 4 * s); return { x: p.x + a * g + 0.006 * r.n(), y: p.y + b * g + 0.006 * r.n() }; }); };
const ours = WL.makeLaw('keep', 'accel'), CASES = {
  'runner, keeps moving': () => ['runner', null, 1, r.in(0.65, 1.5)], 'runner, straight down or back': () => ['runner', 'carry', 0, r.in(-0.4, 0.25)],
  'weights, together': () => ['weights', null, Math.max(0, r.n() * 0.12)], 'weights, small one behind': () => ['weights', 'heavy', r.in(0.9, 4.6)],
  'string, straight on': () => ['string', null, 0, 0], 'string, curving': () => ['string', 'curl', r.in(0.4, 1.3)], 'string, outward': () => ['string', 'out', r.in(35, 95)] };
console.log('\nanswers read as meant, 1,000 simulated each:');
for (const [name, make] of Object.entries(CASES)) {
  let ok = 0, again = 0;
  for (let i = 0; i < 1000; i++) {
    const [scene, rule, amount, reach] = make(); let answer;
    if (scene === 'weights') answer = amount;
    else if (scene === 'runner') answer = wobble(Array.from({ length: 40 }, (_, j) => { const s = j / 39; return { x: 1.5 * reach * s, y: 1.225 * (1 - s ** 1.8) }; }), 0.05);
    else { const run = Ask.play('string', rule ? WL.hide(ours, rule, amount) : ours).run; answer = wobble(run.slice(0, Math.round(r.in(0.5, 1) * run.length)), 0.05); }
    const got = Ask.read(scene, answer);
    if (!got.ok) again++; else if (got.rule === rule) ok++;
  }
  console.log(`  ${name.padEnd(32)} ${(ok / 10).toFixed(1)}%${again ? `, asked to draw again ${(again / 10).toFixed(1)}%` : ''}`);
}
if (FINAL || process.env.KEEP) require('fs').writeFileSync(require('path').join(__dirname, 'results/questions.json'), JSON.stringify(OUT));
