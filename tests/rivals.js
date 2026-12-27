/* Simpler ways to recover the two curves from a drawing. Each returns { side, fall }: [low, middle, high] share of the way at 7 moments. */
const WL = require('../app/engine.js');
const LAND = WL.GEO.table.fall, H = WL.GEO.table.height, MOMENTS = [1, 2, 3, 4, 5, 6, 7].map((i) => i * LAND / 8);

/** Read straight off: a smooth curve through the flashes, no model of motion. */
function straightOff({ stroke, flashes }) {
  const y = [0, ...flashes.map((f) => WL.nearestShare(stroke, f)), 1], d = y.slice(1).map((v, k) => v - y[k]), X = stroke[stroke.length - 1].x;
  const slope = (k) => k === 0 ? d[0] : k === 4 ? d[3] : d[k - 1] * d[k] <= 0 ? 0 : 2 * d[k - 1] * d[k] / (d[k - 1] + d[k]);
  const at = MOMENTS.map((t) => { const h = LAND / 4, i = Math.min(3, Math.floor(t / h + 1e-9)), u = t / h - i, a = slope(i), b = slope(i + 1); return WL.along(stroke, y[i] + u * a + u * u * (3 * d[i] - 2 * a - b) + u * u * u * (a + b - 2 * d[i])); });
  const three = (v) => [v, v, v];
  return { side: at.map((p) => three(Math.abs(X) > 0.05 ? p.x / X : 0)), fall: at.map((p) => three(1 - p.y / H)) };
}

/** Plain least squares: sideways speed changes at a steady rate, distance fallen is a power of time after a wait. */
const curve = ([, a, p, w]) => { const e = Math.max(-0.5, a); return { x: (s) => (s + e * s * s) / (1 + e), y: (s) => s <= w ? 0 : ((s - w) / (1 - w)) ** p }; };
function leastSquares({ stroke, flashes }) {
  const line = WL.resample(stroke, 16), end = line[15].x, lo = [-0.3, -0.5, 0.5, 0], hi = [2, 30, 4, 0.8];
  const miss = (q) => {
    const c = curve(q), run = [];
    for (let i = 0; i <= 40; i++) run.push({ x: q[0] * c.x(i / 40), y: H * (1 - c.y(i / 40)) });
    const path = WL.resample(run, 16), out = [];
    for (let i = 0; i < 16; i++) out.push((path[i].x - line[i].x) / 0.05, (path[i].y - line[i].y) / 0.05);
    flashes.forEach((f, i) => { const s = (i + 1) / 4; out.push((q[0] * c.x(s) - f.x) / 0.035, (H * (1 - c.y(s)) - f.y) / 0.035); });
    return out;
  };
  const sum = (v) => v.reduce((s, x) => s + x * x, 0), keep = (q) => q.map((v, i) => Math.min(hi[i], Math.max(lo[i], v)));
  let best = null;
  for (const p of [1, 2]) for (const w of [0.02, 0.4]) for (const a of [0, -0.4, 3]) {
    let q = [end, a, p, w], r = miss(q), cost = sum(r), damp = 0.01, J;
    for (let round = 0; round < 14; round++) {
      J = q.map((v, i) => { const h = 1e-4 * (1 + Math.abs(v)), up = v + h <= hi[i] ? h : -h, m = miss(q.map((x, k) => k === i ? x + up : x)); return m.map((x, k) => (x - r[k]) / up); });
      const A = J.map((a) => J.map((b) => a.reduce((s, x, k) => s + x * b[k], 0))), g = J.map((a) => -a.reduce((s, x, k) => s + x * r[k], 0));
      const next = keep(q.map((v, i) => v + solve(A.map((row, a2) => row.map((x, b2) => a2 === b2 ? x * (1 + damp) + 1e-9 : x)), g)[i])), m = miss(next), c = sum(m);
      if (c < cost) { const gain = cost - c; q = next; r = m; cost = c; damp = Math.max(1e-6, damp / 4); if (gain < 1e-6) break; } else { damp *= 8; if (damp > 1e6) break; }
    }
    if (!best || cost < best.cost) best = { q, cost, J };
  }
  // how far each answer could be off: the usual straight-line error formula
  const A = best.J.map((a, i) => best.J.map((b, j) => a.reduce((s, x, k) => s + x * b[k], 0) + (i === j ? 1e-6 : 0))), noise = Math.max(0.2, best.cost / (38 - 4));
  const cov = A.map((_, i) => solve(A, A.map((__, k) => k === i ? noise : 0)));
  const mid = curve(best.q), band = (axis) => MOMENTS.map((t) => {
    const s = t / LAND, v = mid[axis](s), g = best.q.map((x, i) => { const h = 1e-4 * (1 + Math.abs(x)); return (curve(keep(best.q.map((y, k) => k === i ? y + h : y)))[axis](s) - v) / h; });
    const sd = Math.sqrt(Math.max(0, g.reduce((sum2, a, i) => sum2 + a * g.reduce((s2, b, j) => s2 + b * cov[i][j], 0), 0)));
    return [Math.max(0, v - 1.2816 * sd), v, Math.min(1, v + 1.2816 * sd)];
  });
  return { side: band('x'), fall: band('y') };
}
function solve(A, b) {
  const n = b.length, m = A.map((row, i) => [...row, b[i]]);
  for (let i = 0; i < n; i++) {
    let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(m[j][i]) > Math.abs(m[p][i])) p = j;
    [m[i], m[p]] = [m[p], m[i]]; if (Math.abs(m[i][i]) < 1e-14) m[i][i] = 1e-14;
    for (let j = i + 1; j < n; j++) { const f = m[j][i] / m[i][i]; for (let k = i; k <= n; k++) m[j][k] -= f * m[i][k]; }
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) { let s = m[i][n]; for (let j = i + 1; j < n; j++) s -= m[i][j] * x[j]; x[i] = s / m[i][i]; }
  return x;
}
module.exports = { straightOff, leastSquares, MOMENTS };
