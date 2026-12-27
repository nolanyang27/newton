/* Motions the reader is never trained on. Each gives speed at share s of the fall; one axis is unfamiliar, the other follows a familiar rule. */
const WL = require('../app/engine.js'), L = require('../train/laws.js');
const LAND = WL.GEO.table.fall, H = WL.GEO.table.height;
const SIDEWAYS = {
  'loses speed steadily down to a share': (r) => { const left = r.in(0.1, 0.7), by = r.in(0.5, 1); return (s) => s < by ? 1 - (1 - left) * s / by : left; },
  'keeps its speed, then drops to a share': (r) => { const left = r.in(0.1, 0.6), when = r.in(0.25, 0.7); return (s) => s < when ? 1 : left; },
  'gains speed, then loses it': (r) => { const top = r.in(1.6, 3.5), when = r.in(0.3, 0.7), end = r.in(0.1, 1); return (s) => s < when ? 1 + (top - 1) * s / when : top + (end - top) * (s - when) / (1 - when); },
};
const FALLING = {
  'falls faster, then levels off': (r) => { const when = r.in(0.25, 0.7); return (s) => Math.min(s, when); },
  'starts falling with some speed': (r) => { const first = r.in(0.15, 0.8); return (s) => first + s; },
  'falls in two stages': (r) => { const stop = r.in(0.3, 0.45), on = r.in(0.5, 0.65), slow = r.in(0, 0.25); return (s) => s < stop ? s : s < on ? slow * stop : slow * stop + (s - on) * r2(stop); },
};
/* Six more, for choosing between readers before the held-out test is opened. */
const PRACTICE = {
  side: {
    'loses half fast, then leaks': (r) => { const a = r.in(0.3, 0.7), fast = r.in(0.05, 0.15), slow = r.in(0.8, 3); return (s) => a * Math.exp(-s / fast) + (1 - a) * Math.exp(-s / slow); },
    'slows down, then speeds up': (r) => { const low = r.in(0.2, 0.7), end = r.in(0.8, 1.5); return (s) => s < 0.5 ? 1 + (low - 1) * 2 * s : low + (end - low) * (2 * s - 1); },
    'gets one push on the way': (r) => { const when = r.in(0.2, 0.7), up = r.in(1.5, 3); return (s) => s < when ? 1 : up; },
  },
  fall: {
    'one speed, then faster': (r) => { const when = r.in(0.2, 0.7); return (s) => 0.4 + Math.max(0, s - when) * 2; },
    'starts fast, then slows': (r) => { const left = r.in(0.2, 0.8); return (s) => 1 - (1 - left) * s; },
    'faster, then slower': (r) => { const when = r.in(0.4, 0.8), k = r.in(0.3, 1); return (s) => s < when ? s : Math.max(0.05, when - k * (s - when)); },
  },
};
const r2 = (stop) => 1 + stop;
function build(sideways, falling, reach, n = 160) {
  const run = [{ t: 0, x: 0, y: 0 }];
  for (let i = 1; i <= n; i++) { const m = (i - 0.5) / n, p = run[i - 1]; run.push({ t: LAND * i / n, x: p.x + sideways(m), y: p.y + falling(m) }); }
  const X = run[n].x || 1, Y = run[n].y;
  return run.map((p) => ({ t: p.t, x: p.x / X * reach, y: H * (1 - p.y / Y) }));
}
/** One unfamiliar motion: { family, run }. */
function make(name, r) {
  let law; do law = L.law(r).law; while (law.sideways === 'quit');
  const X = { ...SIDEWAYS, ...PRACTICE.side }, Y = { ...FALLING, ...PRACTICE.fall }, s = X[name] ? X[name](r) : (u) => WL.pushRate(law, u * LAND), f = Y[name] ? Y[name](r) : (u) => WL.weightRate(law, u * LAND);
  return { family: name, run: build(s, f, r.in(0.3, 1.2)) };
}
module.exports = { FAMILIES: [...Object.keys(SIDEWAYS), ...Object.keys(FALLING)], PRACTICE: [...Object.keys(PRACTICE.side), ...Object.keys(PRACTICE.fall)], SIDEWAYS, make };
