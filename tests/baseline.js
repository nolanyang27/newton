/* The simple method we compare against: one picture of each law, pick the closest.
   It gets the same inputs, and each picture is stretched to the drawing's own width. */
const WL = require('../app/engine.js');
const T = WL.LAWS.map((id) => ({ id, run: WL.tableDrop(WL.makeLaw(...id.split('-')), 1) }));

function nearestTemplate({ stroke, flashes }, useFlashes = true) {
  const line = WL.resample(stroke, 32), end = line[31].x;
  let best = null;
  for (const { id, run } of T) {
    const reach = run[run.length - 1].x, k = reach ? end / reach : 0;
    const p = WL.resample(run.map((q) => ({ x: q.x * k, y: q.y })), 32);
    let d = p.reduce((s, q, i) => s + Math.hypot(q.x - line[i].x, q.y - line[i].y), 0) / 32;
    if (useFlashes) d += [0.1, 0.2, 0.3].reduce((s, t, i) => { const q = WL.at(run, t); return s + Math.hypot(q.x * k - flashes[i].x, q.y - flashes[i].y); }, 0) / 3;
    if (!best || d < best.d) best = { id, d };
  }
  return best.id;
}
module.exports = { nearestTemplate };
