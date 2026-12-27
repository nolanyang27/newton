/* node train/make.js <out.f32> <count> <seed>: drawings with known answers, for training.
   Each row: what the reader sees (147 numbers), then the answers (ANS numbers, listed below). */
const fs = require('fs');
const WL = require('../app/engine.js'), Reader = require('../app/reader.js');
const D = require('./drawings.js'), L = require('./laws.js');
const [out, count, seed] = [process.argv[2], +process.argv[3], +process.argv[4]];
const data = process.env.DATA || __dirname + '/data';
const r = D.rng(seed), pen = D.loadPen(`${data}/line-train.f32`, 0, 77000), doodles = D.loadDoodles(`${data}/doodle-train.f32`);
/* answers: 0 kind (0-15 sideways x falling, 16 bent, 17 follows nothing), 1 stops at once, 2 lasts (0 distance, 1 time, 2 longer), 3 speed holds it up,
   4 the second line follows the same law, 5-10 log speed, log tau, log drop, order, wait, hold (NaN when they don't apply),
   11-17 share of the way sideways, 18-24 share of the way down, 25 log2 of last over first sideways step (NaN: no sideways motion) */
const BENT = 0.08 + +(process.env.BENT || 0.3); // share of drawings whose motion has no name
const ANS = 26, W = Reader.SIZE + ANS, buf = new Float32Array(count * W);
for (let i = 0; i < count; i++) {
  const row = buf.subarray(i * W, (i + 1) * W), a = row.subarray(Reader.SIZE).fill(NaN), u = r.u();
  if (u < 0.08) {
    const d = D.nothing(r, doodles), k = r.u();
    if (k < 0.3) Reader.features({ stroke: WL.pinStart(d.raw.slice(0, Math.max(3, Math.round(d.raw.length * r.in(0.08, 0.98))))), done: false }, row.subarray(0, Reader.SIZE));
    else Reader.features({ stroke: d.stroke, flashes: d.flashes.slice(0, k < 0.4 ? 0 : 3) }, row.subarray(0, Reader.SIZE));
    a[0] = 17; continue;
  }
  const bent = u < BENT, src = bent ? L.bent(r) : L.law(r), reach = r.in(0.22, 1.35), run = L.runOf(src, reach), hand = D.randomHand(r), d = L.drawRun(run, hand, r, pen), l = src.law, k = r.u();
  let see;
  if (k < 0.22) see = { stroke: WL.pinStart(d.raw.slice(0, Math.max(3, Math.round(d.raw.length * r.in(0.08, 0.98))))), done: false };
  else if (k < 0.3) see = { stroke: d.stroke };
  else see = { stroke: d.stroke, flashes: d.flashes.slice(0, k < 0.33 ? 1 : k < 0.36 ? 2 : 3) };
  if (!bent && k > 0.66) { // a second line, now and then from someone who changed their mind
    const same = r.u() < 0.82, setup = Math.floor(r.u() * 3), s = L.SETUPS[setup];
    let m = l;
    if (!same) { m = L.law(r).law; m.speed = m.sideways === 'quit' ? 0 : r.in(0.22, 1.35) / WL.push(m, 0.4); }
    see.second = { setup, stroke: L.drawRun(WL.tableDrop(m, m.speed, 80, s), hand, r, pen, { height: s.height, flashes: false }).stroke };
    a[4] = same ? 1 : 0;
  }
  Reader.features(see, row.subarray(0, Reader.SIZE));
  a[0] = bent ? 16 : src.side * 4 + src.fall;
  if (l) {
    a[1] = l.hard ? 1 : 0; if (l.sideways === 'fade' || l.sideways === 'grow') a[2] = l.lasts + 1; a[3] = l.hold > 0 ? 1 : 0;
    if (l.sideways !== 'quit') a[5] = Math.log(l.speed);
    if (l.sideways === 'fade' || l.sideways === 'grow') a[6] = Math.log(l.tau);
    if (l.sideways === 'fade' && !l.hard) a[7] = Math.log(l.drop);
    if (src.fall >= 2) a[8] = l.order; if (l.wait) a[9] = l.wait; if (l.hold) a[10] = l.hold;
  }
  const c = L.curves(run);
  if (c.side && !(l && l.sideways === 'quit')) { for (let j = 0; j < 7; j++) a[11 + j] = c.side[j]; a[25] = Math.log2(Math.min(32, Math.max(1 / 32, c.kept))); }
  for (let j = 0; j < 7; j++) a[18 + j] = c.fall[j];
}
fs.writeFileSync(out, Buffer.from(buf.buffer));
