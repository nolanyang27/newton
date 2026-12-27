/* Simulated drawings of known laws, and the simple method the network is compared with.
   NOT real people: it draws a law we chose, then disturbs the line and the taps, so an answer can be checked.
   Used by the How it works page and by the tests. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'));
  else root.WLPractice = factory(root.WL);
})(typeof self !== 'undefined' ? self : this, function (WL) {
  'use strict';


  function rng(seed) {
    let a = seed >>> 0;
    const u = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const n = () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u());
    return { u, n, in: (lo, hi) => lo + (hi - lo) * u() };
  }

  const HANDS = {
    // wobble and jitter in meters on a 0.78 m table, timing in seconds (flashes are 0.1 s apart), bend = distortion of the curve's shape
    normal: { wobble: 0.02, jitter: 0.004, start: 0.02, bend: 0.06, timing: 0.012 },
    shaky: { wobble: 0.04, jitter: 0.008, start: 0.04, bend: 0.12, timing: 0.025 },
  };

  /** A law with random details, all large enough to see on the table. */
  function randomLaw(id, r) {
    const [s, f] = id.split('-'), x = {};
    if (s === 'fade') { x.hard = r.u() < 0.5; x.tau = x.hard ? r.in(0.08, 0.26) : r.in(0.05, 0.16); }
    if (s === 'grow') x.tau = r.in(0.02, 0.12);
    if (f === 'wait') { x.wait = s === 'fade' && x.hard && r.u() < 0.7 ? Math.max(0.1, x.tau) : r.in(0.1, 0.28); x.even = r.u() < 0.3; }
    return WL.makeLaw(s, f, x);
  }

  function drawing(id, r, hand) {
    const h = HANDS[hand], law = randomLaw(id, r), reach = r.in(0.3, 1.2);
    const run = WL.tableDrop(law, law.sideways === 'quit' ? 0 : reach / WL.push(law, WL.GEO.table.fall));
    const H = WL.GEO.table.height, gamma = Math.exp(h.bend * r.n());
    const bend = (p) => ({ x: p.x, y: H - H * Math.pow(Math.max(0, H - p.y) / H, gamma) });
    const path = WL.resample(run.map(bend), 60);
    const waves = [0.7, 1.4, 2.6].map((k) => ({ k: k * r.in(0.8, 1.2), ax: r.n() / k, ay: r.n() / k, px: r.in(0, 6.3), py: r.in(0, 6.3) }));
    const sx = h.start * r.n(), sy = h.start * r.n();
    const raw = path.map((p, i) => {
      const s = i / 59;
      let x = p.x + sx + h.jitter * r.n(), y = p.y + sy + h.jitter * r.n();
      for (const w of waves) { x += h.wobble * w.ax * Math.sin(6.283 * w.k * s + w.px); y += h.wobble * w.ay * Math.sin(6.283 * w.k * s + w.py); }
      return { x, y };
    });
    const stroke = WL.cleanStroke(raw);
    // The hand taps near where the ball would be, a little early or late, and the app snaps it to the line.
    let from = 0;
    const flashes = [0.1, 0.2, 0.3].map((t) => {
      const p = bend(WL.at(run, Math.min(0.4, Math.max(0, t + h.timing * r.n()))));
      from = WL.nearestShare(stroke, p, from);
      return WL.along(stroke, from);
    });
    return { id, law, stroke, flashes };
  }

  function makeSet(seed, perLaw, hand) {
    const r = rng(seed), out = [];
    for (const id of WL.LAWS) for (let i = 0; i < perLaw; i++) out.push(drawing(id, r, hand));
    return out;
  }

  /** Drawings that follow no law here: loops, climbs, backward lines, zigzags. */
  function nonsense(seed, n) {
    const r = rng(seed), H = WL.GEO.table.height, out = [];
    for (let i = 0; i < n; i++) {
      const kind = ['loop', 'climb', 'back', 'zigzag'][i % 4], a = r.in(0.8, 1.2);
      const raw = Array.from({ length: 60 }, (_, j) => {
        const s = j / 59, y = H * (1 - s);
        if (kind === 'loop') return { x: 0.6 * a * s + 0.2 * a * Math.sin(6.283 * s), y: y + 0.2 * a * (1 - Math.cos(6.283 * s)) * 0.8 };
        if (kind === 'climb') return { x: 0.9 * a * s, y: H * (1 - s * s) + 0.9 * a * s * (1 - s) * 1.4 };
        if (kind === 'back') return { x: -0.6 * a * s, y };
        return { x: 0.5 * a * s + 0.22 * a * Math.sin(12.566 * s), y };
      }).map((p) => ({ x: p.x + 0.004 * r.n(), y: p.y + 0.004 * r.n() }));
      const stroke = WL.cleanStroke(raw), k = [r.in(0.1, 0.3), r.in(0.4, 0.6), r.in(0.65, 0.85)];
      out.push({ kind, stroke, flashes: k.map((s) => WL.along(stroke, s)) });
    }
    return out;
  }

  /* The simple method: one picture of each law, pick the closest. It gets the same inputs,
     and each picture is stretched to the drawing's own width. */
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

  return { rng, HANDS, drawing, makeSet, nonsense, nearestTemplate };
});
