/* Laws and drawings for the second reader. Most laws come from the family the engine can run
   (sideways rule x falling rule, each with continuous details). Some are bent out of shape, so the
   reader also learns to follow motion it has no name for.
   Families used only for testing live in tests/unfamiliar.js and are never drawn from here. */
const WL = require('../app/engine.js');
const D = require('./drawings.js');
const H = WL.GEO.table.height, LAND = WL.GEO.table.fall, N = 60;
const pick = (r, table) => { let u = r.u(); for (const [v, p] of table) if ((u -= p) < 0) return v; return table[0][0]; };
const logIn = (r, a, b) => Math.exp(r.in(Math.log(a), Math.log(b)));

const SIDE = ['quit', 'fade', 'keep', 'grow'], FALL = ['accel', 'steady', 'wait', 'free'];
const SETUPS = [{ height: 2 * H, speed: 1 }, { height: H, speed: 2 }, { height: H, speed: 0.5 }]; // for a second line

function law(r) {
  const side = pick(r, [['keep', 0.3], ['quit', 0.12], ['fade', 0.33], ['grow', 0.25]]), fall = pick(r, [['accel', 0.3], ['steady', 0.17], ['wait', 0.23], ['free', 0.3]]), x = {};
  if (side === 'fade') {
    const k = r.u();
    if (k < 0.35) { x.hard = true; x.tau = r.in(0.05, 0.38); }
    else if (k < 0.7) x.tau = logIn(r, 0.03, 1.5);
    else { x.tau = logIn(r, 0.05, 0.8); x.drop = logIn(r, 1.2, 6); }
    x.lasts = pick(r, [[0, 0.4], [-1, 0.3], [1, 0.3]]);
  }
  if (side === 'grow') { x.tau = logIn(r, 0.015, 2); x.lasts = pick(r, [[0, 0.6], [1, 0.4]]); }
  if (fall === 'wait') { x.wait = side === 'fade' && x.hard && r.u() < 0.5 && x.tau < 0.3 ? Math.max(0.06, x.tau) : r.in(0.06, 0.3); x.order = pick(r, [[2, 0.65], [1, 0.25], [0, 0.1]]) || r.in(1, 2.5); }
  if (fall === 'free') x.order = r.in(0.85, 3.3);
  if (r.u() < 0.2) x.hold = r.in(0.25, 1.2);
  const l = WL.makeLaw(side, fall === 'free' ? (x.order < 2 ? 'steady' : 'accel') : fall, x);
  return { law: l, side: SIDE.indexOf(side), fall: FALL.indexOf(fall) };
}

/** A smooth random bend of a law's speeds: each speed is multiplied by a slow wave. */
function bent(r) {
  const base = law(r).law, wave = (a) => { const k = [0, 1, 2, 3].map((i) => a * r.n() / (1 + 0.7 * i)), q = [0, 1, 2].map(() => r.in(0, 6.3)); return (s) => Math.exp(k[0] * (s - 0.5) * 2 + k[1] * Math.sin(3.1 * s + q[0]) + k[2] * Math.sin(6.3 * s + q[1]) + k[3] * Math.sin(11 * s + q[2])); };
  const one = r.u(), f = wave(one < 0.3 ? 0 : r.in(0.2, 1.1)), g = wave(one > 0.7 ? 0 : r.in(0.2, 1.1)), n = 80, run = [{ t: 0, x: 0, y: 0 }];
  for (let i = 1; i <= n; i++) {
    const t = LAND * i / n, m = t - LAND / n / 2, p = run[i - 1], h = LAND / n;
    run.push({ t, x: p.x + WL.pushRate(base, m) * f(m / LAND) * h, y: p.y + WL.weightRate(base, m) * g(m / LAND) * h });
  }
  const X = run[n].x || 1, Y = run[n].y;
  return { quit: base.sideways === 'quit', shape: run.map((p) => ({ t: p.t, x: p.x / X, y: p.y / Y })) };
}
/** Turn a law, or a bent shape, into the run of a ball that lands `reach` meters out. */
function runOf(source, reach) {
  if (source.shape) return source.shape.map((p) => ({ t: p.t, x: source.quit ? 0 : p.x * reach, y: H * (1 - p.y) }));
  const l = source.law, v = l.sideways === 'quit' ? 0 : reach / WL.push(l, LAND);
  l.speed = v;
  return WL.tableDrop(l, v);
}

const TIMES = [1, 2, 3, 4, 5, 6, 7].map((i) => i * LAND / 8);
/** What the reader should recover: shares of the way sideways and down at 7 moments, then how the last tenth of a second's sideways step compares with the first's. */
function curves(run) {
  const X = run[run.length - 1].x, q = TIMES.map((t) => WL.at(run, t)), a = WL.at(run, 0.1).x, b = X - WL.at(run, 0.3).x;
  return { side: X ? q.map((p) => p.x / X) : null, fall: q.map((p) => 1 - p.y / H), kept: X ? b / Math.max(a, 1e-6) : null };
}

/** Draw a run by hand: the line, and the flashes if this is the first drawing. */
function drawRun(run, hand, r, pen, { height = H, flashes = true } = {}) {
  const gamma = Math.exp(hand.bend * r.n()), bend = (p) => ({ x: p.x, y: height - height * Math.max(0, 1 - p.y / height) ** gamma });
  const raw = D.disturb(WL.resample(run.map(bend), N), hand, r, pen), stroke = WL.cleanStroke(raw, height), out = { raw, stroke };
  if (flashes) {
    let from = 0;
    out.flashes = [0.1, 0.2, 0.3].map((t) => { const p = bend(WL.at(run, Math.min(LAND, Math.max(0, t + hand.timing * r.n())))); from = WL.nearestShare(stroke, p, from); return WL.along(stroke, from); });
  }
  return out;
}
module.exports = { law, bent, runOf, curves, drawRun, pick, logIn, SIDE, FALL, SETUPS, TIMES };
