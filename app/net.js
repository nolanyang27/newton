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
  return { SIZE, POINTS, features, read, get count() { return (NET || load()).count; } };
});
