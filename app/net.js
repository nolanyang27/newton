/* The network that reads a drawing: what goes in, and how it runs. Weights are in weights.js. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'), () => require('./weights.js'));
  else root.WLNet = factory(root.WL, () => root.WLWeights);
})(typeof self !== 'undefined' ? self : this, function (WL, weights) {
  'use strict';
  const POINTS = 32, SIZE = POINTS * 2 + 2 + 12;

  /** 32 points along the line, its length, whether it is finished, and up to three flashes. */
  function features(stroke, { done = true, flashes = [] } = {}, out = new Float32Array(SIZE)) {
    const p = WL.resample(stroke, POINTS), H = WL.GEO.table.height;
    let length = 0;
    for (let i = 0; i < POINTS; i++) {
      out[2 * i] = p[i].x; out[2 * i + 1] = p[i].y / H;
      if (i) length += Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y);
    }
    let k = POINTS * 2;
    out[k++] = length; out[k++] = done ? 1 : 0;
    for (let i = 0; i < 3; i++) {
      const f = flashes[i];
      out[k++] = f ? f.x : 0; out[k++] = f ? f.y / H : 0; out[k++] = f ? WL.nearestShare(stroke, f) : 0; out[k++] = f ? 1 : 0;
    }
    return out;
  }
  function bytes(text) {
    if (typeof Buffer !== 'undefined') { const b = Buffer.from(text, 'base64'); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }
    return Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer;
  }
  let NET = null;
  function load() {
    const d = weights();
    NET = {
      count: d.count, mean: new Float32Array(bytes(d.mean)), sd: new Float32Array(bytes(d.sd)),
      layers: d.layers.map((l) => {
        const q = new Int8Array(bytes(l.w)), s = new Float32Array(bytes(l.s)), w = new Float32Array(q.length);
        for (let j = 0; j < l.out; j++) for (let i = 0; i < l.in; i++) w[j * l.in + i] = q[j * l.in + i] * s[j];
        return { in: l.in, out: l.out, w, b: new Float32Array(bytes(l.b)) };
      }),
    };
    return NET;
  }
  function run(x) {
    const net = NET || load();
    let a = x.map((v, i) => (v - net.mean[i]) / net.sd[i]);
    net.layers.forEach((l, n) => {
      const out = new Float32Array(l.out);
      for (let j = 0; j < l.out; j++) {
        let sum = l.b[j];
        for (let i = 0, k = j * l.in; i < l.in; i++, k++) sum += l.w[k] * a[i];
        out[j] = n < net.layers.length - 1 && sum < 0 ? 0 : sum;
      }
      a = out;
    });
    return a;
  }
  const yes = (z) => 1 / (1 + Math.exp(-z)), spread = (lv) => Math.exp(0.5 * Math.min(3, Math.max(-9, lv)));

  /** What the network believes about a drawing, finished or not.
      p: chance of each law in WL.LAWS order; none: chance that it follows no law;
      details: average and spread of log(tau) if fading, log(tau) if growing, and the wait. */
  function read(stroke, given) {
    const o = run(features(stroke, given)), top = Math.max(...o.subarray(0, 13));
    const e = Array.from(o.subarray(0, 13), (v) => Math.exp(v - top)), all = e.reduce((s, v) => s + v, 0);
    return {
      p: e.slice(0, 12).map((v) => v / all), none: e[12] / all,
      details: { fade: [o[13], spread(o[14])], grow: [o[15], spread(o[16])], wait: [o[17] / 5, spread(o[18]) / 5], hard: yes(o[19]), even: yes(o[20]) },
    };
  }
  /* ---------- Universes still possible ----------
     400 of them on a 20 by 20 grid: sideways rules across, weight rules up, details varying inside each. */
  const ACROSS = ['quit', 'fade', 'keep', 'grow'], UP = ['accel', 'wait', 'steady'];
  const UNIVERSES = Array.from({ length: 400 }, (_, i) => {
    const side = (i % 20 + 0.5) / 20, fall = (Math.floor(i / 20) + 0.5) / 20, a = side * 4, b = fall * 3;
    const s = ACROSS[Math.floor(a)], f = UP[Math.floor(b)], u = a % 1, v = b % 1;
    return { side, fall, lawId: `${s}-${f}`, tau: s === 'fade' ? 0.05 * 5 ** u : s === 'grow' ? 0.02 * 6 ** u : null, wait: f === 'wait' ? 0.1 + 0.18 * v : null };
  });
  const LAW_OF = UNIVERSES.map((u) => WL.LAWS.indexOf(u.lawId));

  /** How likely each universe is, next to the likeliest one (1). */
  function odds(r) {
    const out = new Float32Array(400), d = r.details, off = (v, [mid, sd]) => Math.exp(-0.5 * ((v - mid) / Math.max(sd, 0.02)) ** 2);
    let top = 0;
    UNIVERSES.forEach((u, i) => {
      let p = r.p[LAW_OF[i]];
      if (u.tau) p *= off(Math.log(u.tau), d[u.lawId.startsWith('fade') ? 'fade' : 'grow']);
      if (u.wait) p *= off(u.wait, d.wait);
      out[i] = p; top = Math.max(top, p);
    });
    if (top > 0) for (let i = 0; i < 400; i++) out[i] /= top;
    return out;
  }

  /* ---------- From chances to an answer ---------- */
  const SURE = 0.7, PAIR = 0.75, NONE = 0.5;

  /** Laws that could have drawn this line, before any timing is known. */
  function lineOnly(stroke) { const r = read(stroke); return WL.LAWS.filter((_, i) => r.p[i] > 0.05); }

  /** status: 'law' (sure), 'pair' (two laws too close to call), 'unknown' (no law fits).
      The network says which law. The law's details come from the closest shape of that law. */
  function infer(drawing) {
    const { stroke, flashes } = drawing, bad = WL.turns(stroke, flashes);
    if (bad === 'input') return { status: 'unknown', reason: 'input', top: [] };
    const r = read(stroke, { flashes }), fit = Object.fromEntries(WL.rank(stroke, flashes).map((x) => [x.id, x.best])), left = 1 - r.none || 1e-9;
    const top = WL.LAWS.map((id, i) => ({ id, p: r.p[i] / left, law: fit[id].law, v: fit[id].v, pathOff: fit[id].pathOff, flashOff: fit[id].flashOff })).sort((a, b) => b.p - a.p).slice(0, 3);
    const [a, b] = top, close = a.pathOff <= WL.TUNE.maxPath && a.flashOff <= WL.TUNE.maxFlash;
    if (bad) return { status: 'unknown', reason: bad, top, none: r.none };
    if (r.none > NONE || !close) return { status: 'unknown', reason: 'nofit', top, none: r.none };
    if (a.p >= SURE) return { status: 'law', law: a.law, v: a.v, p: a.p, top, none: r.none };
    if (a.p + b.p >= PAIR) return { status: 'pair', pair: [a, b], top, none: r.none };
    return { status: 'unknown', reason: 'many', top, none: r.none };
  }

  return { SIZE, POINTS, UNIVERSES, features, read, odds, lineOnly, infer, get count() { return (NET || load()).count; } };
});
