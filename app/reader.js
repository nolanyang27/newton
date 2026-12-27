/* The reader: recovers the rule behind a drawing, and says how sure it is.
   What goes in, how the network runs, and how its answers turn into laws. Numbers are in reader-weights.js. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'), () => require('./reader-weights.js'));
  else root.WLReader = factory(root.WL, () => root.WLReaderWeights);
})(typeof self !== 'undefined' ? self : this, function (WL, weights) {
  'use strict';
  const POINTS = 32, FIRST = POINTS * 2 + 2 + 12, SECOND = POINTS * 2 + 5, SIZE = FIRST + SECOND, H = WL.GEO.table.height, LAND = WL.GEO.table.fall;
  const SETUPS = [{ id: 'high', height: 2 * H, speed: 1 }, { id: 'fast', height: H, speed: 2 }, { id: 'slow', height: H, speed: 0.5 }];

  function path(line, height, out, k) {
    const p = WL.resample(line, POINTS);
    let length = 0;
    for (let i = 0; i < POINTS; i++) {
      out[k++] = p[i].x; out[k++] = p[i].y / height;
      if (i) length += Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y);
    }
    out[k++] = length;
    return k;
  }
  /** The first line, whether it is finished, up to three flashes, and a second line if there is one. */
  function features({ stroke, done = true, flashes = [], second = null }, out = new Float32Array(SIZE)) {
    out.fill(0);
    let k = path(stroke, H, out, 0);
    out[k++] = done ? 1 : 0;
    for (let i = 0; i < 3; i++) {
      const f = flashes[i];
      if (f) { out[k] = f.x; out[k + 1] = f.y / H; out[k + 2] = WL.nearestShare(stroke, f); out[k + 3] = 1; }
      k += 4;
    }
    if (second) { k = path(second.stroke, SETUPS[second.setup].height, out, FIRST); out[k++] = 1; out[k + second.setup] = 1; }
    return out;
  }

  /* ---------- the network ---------- */
  const SIDE = ['quit', 'fade', 'keep', 'grow'], FALL = ['accel', 'steady', 'wait', 'free'], KINDS = 18, BENT = 16, NOTHING = 17, D = 6, MIX = 3, CLOUD = 1 + D + D * (D + 1) / 2;
  const MOMENTS = [1, 2, 3, 4, 5, 6, 7].map((i) => i * LAND / 8);
  let NET = null;
  function bytes(text) {
    if (typeof Buffer !== 'undefined') { const b = Buffer.from(text, 'base64'); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }
    return Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer;
  }
  function load() {
    const d = weights(), layer = (l) => {
      const q = new Int8Array(bytes(l.w)), s = new Float32Array(bytes(l.s)), w = new Float32Array(q.length);
      for (let j = 0; j < l.out; j++) for (let i = 0; i < l.in; i++) w[j * l.in + i] = q[j * l.in + i] * s[j];
      return { in: l.in, out: l.out, w, b: new Float32Array(bytes(l.b)) };
    };
    NET = { count: d.count, mid: d.mid, scale: d.scale, mean: new Float32Array(bytes(d.mean)), sd: new Float32Array(bytes(d.sd)), body: d.body.map(layer), head: layer(d.head), c1: layer(d.c1), c2: layer(d.c2) };
    return NET;
  }
  const net = () => NET || load();
  function through(l, a, relu) {
    const out = new Float32Array(l.out), n = l.in, w = l.w;
    for (let j = 0; j < l.out; j++) {
      let sum = l.b[j];
      for (let i = 0, k = j * n; i < n; i++, k++) sum += w[k] * a[i];
      out[j] = relu && sum < 0 ? 0 : sum;
    }
    return out;
  }
  const soft = (z) => { const top = Math.max(...z), e = Array.from(z, (v) => Math.exp(v - top)), all = e.reduce((s, v) => s + v, 0); return e.map((v) => v / all); };
  const yes = (z) => 1 / (1 + Math.exp(-z)), plus = (z) => z > 30 ? z : Math.log1p(Math.exp(z));

  /** Everything the network says about a drawing.
      kinds: chance of each kind of rule. side, fall: [low, middle, high] share of the way at 7 moments; the band holds the truth 8 times in 10.
      kept: the last tenth of a second's sideways step over the first's, same form. */
  function look(x) {
    const n = net();
    let h = x.map((v, i) => (v - n.mean[i]) / n.sd[i]);
    for (const l of n.body) h = through(l, h, true);
    const o = through(n.head, h), kinds = soft(o.subarray(0, KINDS));
    // Set on practice drawings: a little narrower for a rule it knows, a little wider for one it doesn't.
    const width = 0.6 + 0.45 * Math.min(1, kinds[BENT] / (1 - kinds[NOTHING] + 1e-9) / 0.5);
    const at = (i) => { const k = KINDS + 6 + 3 * i, m = o[k + 1]; return [m - width * plus(o[k]), m, m + width * plus(o[k + 2])]; };
    const share = (b) => b.map((v) => Math.min(1, Math.max(0, v)));
    return {
      h, kinds, hard: yes(o[KINDS]), lasts: soft(o.subarray(KINDS + 1, KINDS + 4)), hold: yes(o[KINDS + 4]), same: yes(o[KINDS + 5]),
      side: MOMENTS.map((_, i) => share(at(i))), fall: MOMENTS.map((_, i) => share(at(7 + i))), kept: at(14).map((v) => 2 ** v),
    };
  }

  /* ---------- one possible universe at a time ---------- */
  function rng(seed) {
    let a = seed >>> 0;
    const u = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    return { u, n: () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u()) };
  }
  const choose = (p, u) => { for (let i = 0; i < p.length; i++) if ((u -= p[i]) < 0) return i; return p.length - 1; };
  /** The cloud of details for one kind of rule. */
  function cloud(r, kind, hard, lasts, hold) {
    const n = net(), side = kind >> 2, c = new Float32Array(r.h.length + 21), k = r.h.length;
    c.set(r.h); c[k + kind] = 1; if (side === 1 && hard) c[k + 16] = 1; if (side === 1 || side === 3) c[k + 17 + lasts] = 1; if (hold) c[k + 20] = 1;
    const o = through(n.c2, through(n.c1, c, true)), parts = Array.from({ length: MIX }, (_, i) => o.subarray(i * CLOUD, (i + 1) * CLOUD));
    return { w: soft(parts.map((p) => p[0])), parts };
  }
  function details({ w, parts }, g) {
    const p = parts[choose(w, g.u())], y = new Array(D).fill(0), z = Array.from({ length: D }, () => g.n());
    // the network gives the root of the inverse covariance, so solve backwards for the offset
    const L = (i, j) => { const v = p[1 + D + i * (i + 1) / 2 + j]; return i === j ? Math.exp(Math.min(6, Math.max(-4, v))) : v; };
    for (let i = 0; i < D; i++) { let s = z[i]; for (let j = 0; j < i; j++) s -= L(i, j) * y[j]; y[i] = s / L(i, i); }
    return y.map((v, i) => (v + p[1 + i]) * net().scale[i] + net().mid[i]);
  }
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  function lawFrom(kind, hard, lasts, hold, d) {
    const side = SIDE[kind >> 2], fall = FALL[kind & 3], x = { speed: side === 'quit' ? 0 : Math.exp(clamp(d[0], -3.5, 4)) };
    if (side === 'fade' || side === 'grow') { x.tau = Math.exp(clamp(d[1], -4.4, 0.9)); x.lasts = lasts - 1; }
    if (side === 'fade') { x.hard = hard; if (!hard) x.drop = Math.exp(clamp(d[2], 0, 1.9)); if (x.drop < 1.1) x.drop = 1; }
    if (fall === 'wait' || fall === 'free') x.order = clamp(d[3], 0.8, 3.4);
    if (fall === 'wait') { x.wait = clamp(d[4], 0.04, 0.32); if (Math.abs(x.order - 2) < 0.12) x.order = 2; if (Math.abs(x.order - 1) < 0.12) x.order = 1; }
    if (hold) x.hold = clamp(d[5], 0.15, 1.3);
    const law = Object.assign(WL.makeLaw(side, fall === 'free' ? (x.order < 2 ? 'steady' : 'accel') : fall, x), { kind });
    law.id = nameOf(law); // a rule between the named ones goes by the nearest name, and never by ours
    return law;
  }
  /** Draw n universes that could have made this drawing, each as likely to appear as it is likely to be true. */
  function sample(r, n, { seed = 1, kinds = null } = {}) {
    const g = rng(seed), p = r.kinds.slice(0, 16).map((v, i) => !kinds || kinds.includes(i) ? v : 0), all = p.reduce((s, v) => s + v, 0) || 1, clouds = {};
    return Array.from({ length: n }, () => {
      const kind = choose(p.map((v) => v / all), g.u()), side = kind >> 2, hard = side === 1 && g.u() < r.hard, lasts = side === 1 || side === 3 ? choose(r.lasts, g.u()) : 1, hold = g.u() < r.hold, key = [kind, hard, lasts, hold].join();
      return lawFrom(kind, hard, lasts, hold, details(clouds[key] = clouds[key] || cloud(r, kind, hard, lasts, hold), g));
    });
  }
  const read = (drawing) => look(features(drawing));

  /* ---------- from possible universes to one answer ---------- */
  const OURS = 2 * 4, SURE = 0.8, DOUBT = 0.25;
  const ENOUGH = 0.29, SLIM = 0.03; // when both readings say ours: how sure the second must be to agree, or to ask
  const HALF = Math.ceil(MOMENTS.length / 2) - 1; // the middle moment, at half time
  /** The nearest of the 12 named laws. Between orders 1 and 2 the name goes to the closer curve; only the real thing is called ours. */
  function nameOf(law) {
    const side = law.sideways; let fall = law.falling;
    if ((law.kind & 3) === 3) { const down = 0.5 ** law.order; fall = down > 0.36 ? 'steady' : down < 0.17 ? 'wait' : 'accel'; if (side === 'keep' && fall === 'accel') fall = law.order < 2 ? 'steady' : 'wait'; }
    return `${side}-${fall}`;
  }
  /** Shares of the way at the 7 moments, from the table. */
  function curvesOf(law) {
    const all = WL.push(law, LAND), full = WL.weight(law, LAND);
    return { side: MOMENTS.map((t) => all ? WL.push(law, t) / all : 0), fall: MOMENTS.map((t) => WL.weight(law, t) / full) };
  }
  function distance(c, r) {
    let d = 0;
    for (let i = 0; i < MOMENTS.length; i++) d += Math.abs(c.fall[i] - r.fall[i][1]) + (c.side[MOMENTS.length - 1] ? Math.abs(c.side[i] - r.side[i][1]) : 0);
    return d / MOMENTS.length;
  }
  /** What to tell the person. status: 'law', 'pair' (which of two is it?) or 'unknown'.
      ours: we are sure it is our universe. exact: one of the named rules, not something between them.
      fan: universes that could all have made this drawing. */
  function decide(r, { fan = 0, seed = 1 } = {}) {
    const none = r.kinds[NOTHING], left = 1 - none || 1e-9, ours = r.kinds[OURS] / left;
    const pool = sample(r, Math.max(160, fan), { seed }), names = {};
    // One line can't show what speed does. Until a second line says otherwise, run the plainest rule that fits.
    const likely = r.lasts.indexOf(Math.max(...r.lasts)), lasts = r.lasts[likely] > 0.6 ? likely - 1 : 0, hold = r.hold > 0.6;
    const plain = (law) => (!law.tau || !(law.sideways === 'fade' || law.sideways === 'grow') || law.lasts === lasts) && Boolean(law.hold) === hold;
    pool.forEach((law) => { const id = nameOf(law), c = curvesOf(law), ok = plain(law); (names[id] = names[id] || []).push({ law: ok ? law : { ...law, lasts, hold: hold ? 0.5 : 0 }, d: distance(c, r) + (ok ? 0 : 0.03) }); });
    const top = Object.entries(names).map(([id, list]) => { list.sort((a, b) => a.d - b.d); return { id, p: list.length / pool.length, law: list[0].law }; });
    const mine = top.find((t) => t.id === 'keep-accel'); if (mine) mine.p = ours; else if (ours > 0.02) top.push({ id: 'keep-accel', p: ours, law: Object.assign(WL.makeLaw('keep', 'accel'), { kind: OURS }) });
    top.sort((a, b) => b.p - a.p);
    const out = { ours: false, ourChance: ours, none, top, fan: pool.slice(0, fan) };
    if (none > 0.5) return { ...out, status: 'unknown', reason: 'nofit' };
    if (ours >= SURE) return { ...out, status: 'law', ours: true, law: mine.law, id: 'keep-accel', exact: true };
    const other = top.find((t) => t.id !== 'keep-accel');
    if (ours > DOUBT && other) return { ...out, status: 'pair', law: null, pair: [mine, other].sort((a, b) => b.p - a.p) };
    const law = other.law;
    return { ...out, status: 'law', law, id: other.id, exact: r.kinds[BENT] < 0.5 && (law.kind & 3) !== 3 };
  }

  /** Two numbers for one law: sideways speed left at the floor, and the share fallen at half time. */
  function numbers(law) {
    const a = WL.push(law, 0.1), b = WL.push(law, LAND) - WL.push(law, LAND - 0.1);
    return { kept: a ? b / a : 0, half: WL.weight(law, LAND / 2) / WL.weight(law, LAND) };
  }
  /** Average gap in meters between two lines. */
  const gap = (a, b) => { const p = WL.resample(a, 40), q = WL.resample(b, 40); return p.reduce((s, v, i) => s + Math.hypot(v.x - q[i].x, v.y - q[i].y), 0) / 40; };

  /** A hair from one steady falling speed is one steady speed: nobody can draw that difference. */
  const tidy = (law) => law.falling === 'steady' && (law.kind & 3) === 3 && Math.abs(law.order - 1) <= 0.05 ? { ...law, order: 1, kind: law.kind - 2 } : law;

  /** Put the two readers together. The first names one of 12 laws. This one says how sure that is, what lies
      between the names, and which law to run. keep: the name was settled earlier, only the details may move. */
  function settle(first, look, { keep = null } = {}) {
    const d = decide(look, { seed: 7 }), pool = sample(look, 60, { seed: 11 }), out = { ...first, look, exact: true, pool };
    const nearest = (id) => { const own = d.top.find((t) => t.id === id); return own && own.law; };
    const use = (id, exact) => {
      let law = nearest(id) || first.law;
      const neat = tidy(law); if (neat !== law) { law = neat; exact = exact || (d.id === id && look.kinds[BENT] < 0.5); }
      return { ...out, status: 'law', law, v: law.speed ?? first.v, exact, pool: pool.filter((l) => (nameOf(l) === 'keep-accel') === (id === 'keep-accel')) };
    };
    if (keep) return use(keep, true);
    if (first.reason === 'up' || first.reason === 'back') return out;
    if (first.status === 'unknown') return d.status === 'law' && !d.ours && look.kinds[NOTHING] < 0.2 ? use(d.id, false) : out;
    if (first.status === 'law' && first.law.id === 'keep-accel') {
      if (d.ourChance >= ENOUGH) return use('keep-accel', true);
      const other = d.top.find((t) => t.id !== 'keep-accel'), mine = first.top[0];
      if (!other) return out;
      if (d.ourChance >= SLIM) return { ...out, status: 'pair', law: null, pair: [mine, { id: other.id, law: tidy(other.law), v: other.law.speed, p: other.p }] };
      return use(other.id, false);
    }
    if (first.status === 'law') return use(first.law.id, d.id === first.law.id ? d.exact : false);
    return out;
  }

  /* ---------- a second line ---------- */
  /** How a law's ball would go in another set-up, as points and as a few numbers to compare. */
  const second = (law, setup, n = 40) => WL.tableDrop(law, law.speed, n, SETUPS[setup]);
  function marks(law, setup) { const run = second(law, setup, 24), h = SETUPS[setup].height; return WL.resample(run, 8).flatMap((p) => [p.x, p.y / h * H]); }
  /** The app's guess at a line it hasn't seen: the possible path that sits most in the middle of all of them. */
  function guess(pool, setup) {
    const all = pool.map((law) => marks(law, setup)); let best = 0, low = Infinity;
    all.forEach((a, i) => { let d = 0; for (const b of all) { let q = 0; for (let k = 0; k < a.length; k++) q += (a[k] - b[k]) ** 2; d += Math.sqrt(q); } if (d < low) { low = d; best = i; } });
    return pool[best];
  }

  return { SIZE, POINTS, SETUPS, SIDE, FALL, MOMENTS, HALF, BENT, NOTHING, OURS, features, look, read, sample, decide, settle, numbers, gap, nameOf, curvesOf, second, marks, guess, rng, get count() { return net().count; } };
});
