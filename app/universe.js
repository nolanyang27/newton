/* Draw your own universe. The ball always rolls off the table at the same speed, so where it goes next says how gravity works there.
   Every universe is four numbers: gx and gy (the pull, in Earths; Earth is 0, -1), air (how fast motion dies out, per second) and wait (seconds before the pull starts). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'), require('./ideas.js'));
  else root.WLUniverse = factory(root.WL, root.WLIdeas);
})(typeof self !== 'undefined' ? self : this, function (WL, Ideas) {
  'use strict';
  const G = WL.G, H = Ideas.H, ROLL = 1.7, EARTH = { gx: 0, gy: -1, air: 0, wait: 0 };

  /** Where something goes in that universe. from: { x, y, vx, vy }. Exact at every step, so no error builds up. */
  function run(u, from, { seconds = 4, floor = 0, box = null, step = 0.01 } = {}) {
    const out = [{ t: 0, x: from.x, y: from.y }], k = u.air;
    const glide = (v, t) => (k > 1e-6 ? v * (1 - Math.exp(-k * t)) / k : v * t), pull = (a, t) => (k > 1e-6 ? a * (t - (1 - Math.exp(-k * t)) / k) / k : a * t * t / 2);
    for (let i = 1; i <= seconds / step; i++) {
      const t = i * step, s = Math.max(0, t - u.wait), p = { t, x: from.x + glide(from.vx, t) + pull(u.gx * G, s), y: from.y + glide(from.vy, t) + pull(u.gy * G, s) }, last = out[out.length - 1];
      if (p.y <= floor && last.y > floor) { const f = (last.y - floor) / (last.y - p.y); out.push({ t: last.t + f * step, x: last.x + f * (p.x - last.x), y: floor }); break; }
      out.push(p); if (box && (p.x < box.x0 || p.x > box.x1 || p.y > box.y1)) break;
    }
    return out;
  }
  const table = (u, box) => run(u, { x: 0, y: H, vx: ROLL, vy: 0 }, { box, seconds: 6 });

  /* ---------- From a line to a universe ---------- */
  const length = (l) => l.reduce((s, p, i) => s + (i ? Math.hypot(p.x - l[i - 1].x, p.y - l[i - 1].y) : 0), 0);
  /** Average distance between the line and the path that universe gives, compared at equal shares of the line's own length. */
  function miss(u, points, long) {
    const path = table(u, { x0: -4, x1: 6, y1: 6 }); let i = 1, gone = 0, sum = 0;
    points.forEach((q, n) => {
      const want = long * n / (points.length - 1); let here = path[path.length - 1];
      while (i < path.length) { const d = Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y); if (gone + d >= want) { const f = d ? (want - gone) / d : 0; here = { x: path[i - 1].x + f * (path[i].x - path[i - 1].x), y: path[i - 1].y + f * (path[i].y - path[i - 1].y) }; break; } gone += d; i++; }
      sum += Math.hypot(here.x - q.x, here.y - q.y);
    });
    return sum / points.length;
  }
  /** Walks downhill from a start, one number at a time, with smaller and smaller steps. */
  function settle(u, sizes, cost) {
    let best = u, low = cost(u);
    for (let round = 0, turns = 0; round < 14 && turns < 60; round++, turns++) { let moved = false; for (const key of Object.keys(sizes)) for (const way of [1, -1]) { const next = { ...best, [key]: best[key] + way * sizes[key] * 0.72 ** round }; if (next.air < 0 || next.wait < 0 || next.wait > 0.6 || next.air > 14 || Math.abs(next.gy) > 30 || Math.abs(next.gx) > 30) continue; const c = cost(next); if (c < low) { low = c; best = next; moved = true; } } if (moved) round -= 0.5; }
    return { u: best, miss: low };
  }
  /** The universe that draws this line. The reader says what kind of path it is, then the four numbers are solved for. Null if no universe fits. */
  function solve(line) {
    const long = length(line); if (long < 0.3) return null;
    const points = WL.resample(line, 20), cost = (u) => miss(u, points, long), end = line[line.length - 1], tops = Math.max(...line.map((p) => p.y)), far = Math.max(...line.map((p) => p.x));
    const falls = end.y < 0.03 && tops < H + 0.06 && end.x > far - 0.08, idea = falls ? Ideas.read(line).idea : null, tries = [];
    for (const gy of [-12, -4, -1.5, -0.6, -0.15, 0, 0.4, 1.5, 5]) for (const gx of [-3, -0.8, 0, 0.8]) tries.push({ gx, gy, air: 0, wait: 0 });
    const top = tries.map((u) => [cost(u), u]).sort((a, b) => a[0] - b[0]).slice(0, 3).map((x) => x[1]);
    let best = top.map((u) => settle(u, { gy: 0.5 * Math.max(0.3, Math.abs(u.gy)), gx: 0.4 }, cost)).sort((a, b) => a.miss - b.miss)[0];
    const plain = [-12, -4, -1.5, -0.6, -0.15, 0, 0.6, 3].map((gy) => settle({ gx: 0, gy, air: 0, wait: 0 }, { gy: 0.5 * Math.max(0.3, Math.abs(gy)) }, cost)).sort((a, b) => a.miss - b.miss)[0];
    if (plain.miss < best.miss + 0.045) best = plain; // only call it sideways when plain up or down clearly won't do
    if (idea === 'runsout') { const air = [2, 5, 9].map((k) => settle({ gx: 0, gy: -1.5, air: k, wait: 0 }, { gy: 0.7, air: 1.5 }, cost)).sort((a, b) => a.miss - b.miss)[0]; if (air.miss < best.miss) best = air; }
    if (idea === 'waits') { const late = [0.1, 0.25].map((w) => settle({ gx: 0, gy: -1, air: 0, wait: w }, { gy: 0.5, wait: 0.08 }, cost)).sort((a, b) => a.miss - b.miss)[0]; if (late.miss < best.miss) best = late; }
    return best.miss > 0.1 + 0.05 * Math.min(1.5, long) ? null : { ...best, kind: name(best.u) };
  }

  /* ---------- Paths that drop away while you draw ---------- */
  /** 60 universes, and the path each one gives. */
  const PATHS = [...[-14, -5, -2.4, -1.4, -1, -0.7, -0.45, -0.25, -0.1, 0, 0.25, 0.7, 1.6, 5].map((gy) => ({ gy })), ...[-6, -3, -1.5, -0.6, 0.6, 1.5, 3, 6].flatMap((gx) => [-4, -1.5, -0.6, 0, 1].map((gy) => ({ gx, gy }))), { gy: -1.5, air: 3 }, { gy: -2, air: 6 }, { gy: -3, air: 12 }, { wait: 0.1 }, { wait: 0.2 }, { wait: 0.35 }]
    .map((d) => ({ u: { ...EARTH, ...d } })).map((p) => ({ ...p, path: table(p.u, { x0: -0.6, x1: 1.88, y1: 1.45 }) }));
  /** Which of them the line still fits, by number. The longer the line, the surer it gets. */
  function fits(line) {
    const long = length(line); if (long < 0.06) return PATHS.map((_, i) => i);
    const points = WL.resample(line, 12), gaps = PATHS.map((p) => miss(p.u, points, long)), best = Math.min(...gaps), room = Math.max(0.02, best) + 0.03 + 0.03 * Math.max(0, 1 - long);
    return gaps.flatMap((g, i) => (g <= room ? [i] : []));
  }

  /* ---------- The jump ----------
     From the edge of a gap, feet at (0, 0). push is the arrow they drew, in meters on the screen. The same arrow is always the same jump, in every universe. */
  const GAP = 2.5, DEEP = 0.7, ARM = 2, speedOf = (n) => 1.7 * (Math.exp(1.7 * Math.min(ARM, n)) - 1);
  /** end: across, splash, back (the side they left), floats (over the gap and never down) or gone (never down, never over). */
  function leap(u, push) {
    const n = Math.hypot(push.x, push.y) || 1, a = Math.max(0.05, Math.atan2(push.y, push.x)), v = speedOf(n), air = run(u, { x: 0, y: 0, vx: v * Math.cos(a), vy: v * Math.sin(a) }, { seconds: 30, floor: -DEEP, step: 0.005, box: { x0: -40, x1: 60, y1: 400 } }), out = [air[0]]; let pit = false;
    for (let i = 1; i < air.length; i++) {
      const p = air[i], last = out[i - 1];
      if (!pit && p.y <= 0) {
        const f = last.y > 0 ? last.y / (last.y - p.y) : 0, x = last.x + f * (p.x - last.x), land = { t: last.t + f * (p.t - last.t), x, y: 0 };
        if (x <= 0 || x >= GAP) { out.push(land); return { run: out, end: x >= GAP ? 'across' : 'back' }; }
        pit = true;
      }
      out.push(pit ? { ...p, x: Math.min(GAP, Math.max(0, p.x)) } : p);
    }
    const over = out[out.length - 1].x > GAP; // too far away to see it land
    return { run: out, end: pit ? 'splash' : u.gy < 0 ? (over ? 'across' : 'back') : over ? 'floats' : 'gone' };
  }

  /* ---------- Its name ---------- */
  const KINDS = ['earth', 'low', 'high', 'none', 'up', 'sideways', 'air', 'late'];
  function name(u) {
    if (u.air > 1) return 'air';
    if (u.wait > 0.06) return 'late';
    if (Math.abs(u.gx) > 0.12 && Math.abs(u.gx) > 0.35 * Math.abs(u.gy)) return 'sideways';
    if (u.gy > 0.06) return 'up';
    if (u.gy > -0.06) return 'none';
    return u.gy > -0.75 ? 'low' : u.gy < -1.35 ? 'high' : 'earth';
  }
  /** Real places with about that much gravity, in Earths. */
  const PLACES = [['the Moon', 0.17], ['Mars', 0.38], ['Jupiter', 2.5], ['the Sun', 28]];
  const like = (g) => { const hit = PLACES.find(([, p]) => Math.abs(Math.log(g / p)) < 0.22); return hit && hit[0]; };

  return { ROLL, EARTH, KINDS, run, table, solve, name, like, miss, PATHS, fits, GAP, DEEP, ARM, leap };
});
