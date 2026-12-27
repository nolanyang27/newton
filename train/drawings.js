/* Simulated drawings of known laws, disturbed the way hands disturb them.
   The wobble comes from two places: real pen strokes (people drawing "line" in Google's
   Quick, Draw! data, CC BY 4.0) and smooth random waves. No drawing of ours here was made by a person. */
const fs = require('fs');
const WL = require('../app/engine.js');
const { rng } = require('../app/practice.js');

const H = WL.GEO.table.height, N = 60, PEN = 64;

/** Rows of 64 sideways offsets from a straight line, as a share of its length. */
function loadPen(file, from = 0, to = Infinity) {
  const b = fs.readFileSync(file), all = file.endsWith('.i16')
    ? Float32Array.from(new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), (v) => v / 100000)
    : new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  return all.subarray(from * PEN, Math.min(all.length, to * PEN));
}
/** Rows of 64 points: squiggles, zigzags and circles, start at 0, largest side 1. */
function loadDoodles(file, from = 0, to = Infinity) {
  const b = fs.readFileSync(file);
  const all = file.endsWith('.i16') ? Float32Array.from(new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), (v) => v / 30000)
    : new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  return all.subarray(from * 2 * PEN, Math.min(all.length, to * 2 * PEN));
}

/** A law with random details. A little wider than the test sets, so the edges are learned too. */
function randomLaw(r, id = WL.LAWS[Math.floor(r.u() * WL.LAWS.length)]) {
  const [s, f] = id.split('-'), x = {};
  if (s === 'fade') { x.hard = r.u() < 0.5; x.tau = x.hard ? r.in(0.06, 0.29) : r.in(0.035, 0.19); }
  if (s === 'grow') x.tau = Math.exp(r.in(Math.log(0.015), Math.log(0.15)));
  if (f === 'wait') { x.wait = s === 'fade' && x.hard && r.u() < 0.5 ? Math.max(0.08, x.tau) : r.in(0.08, 0.3); x.even = r.u() < 0.35; }
  return WL.makeLaw(s, f, x);
}

/** hand: { pen: size of real wobble, wave: size of smooth wobble (m), jitter, start, bend, round, timing } */
function randomHand(r) {
  const real = r.u() < 0.6, up = r.u() < 0.35 ? 1.5 : 1; // a third of the hands are really shaky
  return {
    pen: real ? up * Math.exp(r.in(Math.log(0.5), Math.log(4))) : 0, wave: up * (real ? r.in(0, 0.015) : r.in(0.005, 0.04)),
    jitter: r.in(0, 0.009), start: r.in(0.005, 0.045), bend: up * r.in(0.02, 0.11), round: r.u() < 0.6 ? r.in(0, 0.06) : 0, timing: up * r.in(0.004, 0.024),
  };
}

function disturb(path, h, r, pen) {
  let p = path;
  if (h.round) { // a hand rounds off corners
    const w = Math.max(1, Math.round(h.round * N));
    p = path.map((_, i) => {
      let x = 0, y = 0, k = 0;
      const m = Math.min(w, i, N - 1 - i);
      for (let j = i - m; j <= i + m; j++) { const g = 1 + m - Math.abs(j - i); x += path[j].x * g; y += path[j].y * g; k += g; }
      return { x: x / k, y: y / k };
    });
  }
  let row = 0, flip = 1, back = false, total = 0;
  if (h.pen) {
    row = PEN * Math.floor(r.u() * (pen.length / PEN)); flip = r.u() < 0.5 ? -1 : 1; back = r.u() < 0.5;
    for (let i = 1; i < N; i++) total += Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y);
  }
  const waves = [0.7, 1.4, 2.6].map((k) => ({ k: 6.283 * k * r.in(0.8, 1.2), ax: h.wave * r.n() / k, ay: h.wave * r.n() / k, px: r.in(0, 6.3), py: r.in(0, 6.3) }));
  const sx = h.start * r.n(), sy = h.start * r.n();
  return p.map((q, i) => {
    const s = i / (N - 1), a = p[Math.max(0, i - 1)], b = p[Math.min(N - 1, i + 1)], len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    let x = q.x + sx + h.jitter * r.n(), y = q.y + sy + h.jitter * r.n();
    for (const w of waves) { x += w.ax * Math.sin(w.k * s + w.px); y += w.ay * Math.sin(w.k * s + w.py); }
    if (h.pen) {
      const u = (back ? 1 - s : s) * (PEN - 1), j = Math.min(PEN - 2, Math.floor(u)), k = u - j;
      const off = flip * h.pen * total * (pen[row + j] * (1 - k) + pen[row + j + 1] * k);
      x -= off * (b.y - a.y) / len; y += off * (b.x - a.x) / len;
    }
    return { x, y };
  });
}

/** One whole drawing of a law: the raw line, the cleaned line and the three flashes. */
function draw(law, h, r, pen, reach = r.in(0.25, 1.3)) {
  const run = WL.tableDrop(law, law.sideways === 'quit' ? 0 : reach / WL.push(law, WL.GEO.table.fall));
  const gamma = Math.exp(h.bend * r.n());
  const bend = (p) => ({ x: p.x, y: H - H * Math.pow(Math.max(0, H - p.y) / H, gamma) });
  const raw = disturb(WL.resample(run.map(bend), N), h, r, pen), stroke = WL.cleanStroke(raw);
  let from = 0;
  const flashes = [0.1, 0.2, 0.3].map((t) => {
    const p = bend(WL.at(run, Math.min(0.4, Math.max(0, t + h.timing * r.n()))));
    from = WL.nearestShare(stroke, p, from);
    return WL.along(stroke, from);
  });
  return { id: law.id, law, raw, stroke, flashes };
}

/** A line that follows no law: a real doodle stretched from the table edge to the floor, or a swerve we make. */
function drawNothing(r, doodles) {
  let raw;
  if (r.u() < 0.6) {
    const row = 128 * Math.floor(r.u() * (doodles.length / 128)), w = r.in(0.4, 1.2), fx = r.u() < 0.5 ? -1 : 1;
    const p = Array.from({ length: PEN }, (_, i) => ({ x: fx * doodles[row + 2 * i], y: -doodles[row + 2 * i + 1] }));
    const e = p[PEN - 1], tx = r.in(-0.4, 1.1), size = r.in(0.4, 1); // slide the whole doodle so that it ends on the floor
    raw = p.map((q, i) => { const s = i / (PEN - 1); return { x: size * w * (q.x - e.x * s) + tx * s, y: H + size * w * (q.y - e.y * s) - H * s }; });
  } else {
    const w = r.in(0.3, 1.1), a = r.in(0.12, 0.35), b = r.in(0.1, 0.35), k = r.in(0.8, 3), q = r.in(0, 6.3), sign = r.u() < 0.35 ? -1 : 1;
    raw = Array.from({ length: PEN }, (_, i) => {
      const s = i / (PEN - 1);
      return { x: sign * w * s + a * (Math.sin(6.283 * k * s + q) - Math.sin(q)) * (sign > 0 ? 1 : 0.3), y: H * (1 - s) + b * (Math.cos(6.283 * k * s + q) - Math.cos(q)) * Math.min(1, 4 * s) };
    });
  }
  const stroke = WL.cleanStroke(raw), t = [r.in(0.08, 0.35), r.in(0.35, 0.62), r.in(0.62, 0.9)];
  return { id: 'none', raw, stroke, flashes: t.map((s) => WL.along(stroke, s)) };
}
/** A swerve can come out looking like a real law by chance; only keep lines that clearly are not. */
function isOdd({ stroke }) {
  const p = WL.resample(stroke, 60);
  let up = 0, back = 0, maxX = 0, minY = H;
  for (const q of p) { maxX = Math.max(maxX, q.x); minY = Math.min(minY, q.y); back = Math.max(back, maxX - q.x); up = Math.max(up, q.y - minY); }
  return up > 0.08 || back > 0.12;
}
function nothing(r, doodles) { let d; do d = drawNothing(r, doodles); while (!isOdd(d)); return d; }

module.exports = { loadPen, loadDoodles, randomLaw, randomHand, disturb, draw, nothing, rng };
