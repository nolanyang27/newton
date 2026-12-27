/* node train/names/make.js <out.f32> <count> <seed>: drawings with known answers, for training.
   Each row: what the network sees (78 numbers), then the answer (law number, log tau, wait, hard, even). */
const fs = require('fs');
const WL = require('../../app/engine.js'), Net = require('../../app/net.js');
const D = require('../drawings.js');
const [out, count, seed] = [process.argv[2], +process.argv[3], +process.argv[4]];
const data = process.env.DATA || __dirname + '/../data';
const r = D.rng(seed), pen = D.loadPen(`${data}/line-train.f32`, 0, 77000), doodles = D.loadDoodles(`${data}/doodle-train.f32`);
const W = Net.SIZE + 5, buf = new Float32Array(count * W);
for (let i = 0; i < count; i++) {
  const odd = r.u() < 0.09, d = odd ? D.nothing(r, doodles) : D.draw(D.randomLaw(r), D.randomHand(r), r, pen);
  const row = buf.subarray(i * W, (i + 1) * W), k = r.u();
  if (k < 0.3) { // still drawing: only the start of the line
    const keep = Math.max(3, Math.round(d.raw.length * r.in(0.08, 0.98)));
    Net.features(WL.pinStart(d.raw.slice(0, keep)), { done: false }, row);
  } else Net.features(d.stroke, { flashes: d.flashes.slice(0, k < 0.42 ? 0 : k < 0.47 ? 1 : k < 0.52 ? 2 : 3) }, row);
  const a = Net.SIZE, law = d.law;
  row[a] = odd ? 12 : WL.LAWS.indexOf(d.id);
  row[a + 1] = law ? Math.log(law.tau) : 0; row[a + 2] = law ? law.wait : 0; row[a + 3] = law && law.hard ? 1 : 0; row[a + 4] = law && law.even ? 1 : 0;
}
fs.writeFileSync(out, Buffer.from(buf.buffer));
