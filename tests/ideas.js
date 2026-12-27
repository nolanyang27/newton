/* node tests/ideas.js <dev|final> [perIdea]
   The guided path reads a plain idea from the line alone: no taps, no timing. How often does it read the right one?
   Simulated drawings: a true path for each idea, a real pen's wobble bent around it, followed the way the page follows a finger.
   Compared with the closest of 1,200 clean example pictures. dev is for tuning. final is opened once, on frozen code. */
'use strict';
const path = require('path'), fs = require('fs');
const WL = require('../app/engine.js'), Reader = require('../app/reader.js'), Ideas = require('../app/ideas.js'), D = require('../train/drawings.js'), L = require('../train/laws.js');
const [which = 'dev', n] = process.argv.slice(2), final = which === 'final', per = Number(n || (final ? 500 : 200)), SEED = { dev: 9100, final: 44120617 }[which];
const pen = D.loadPen(path.join(__dirname, 'data/pen-wobble.i16'), ...(final ? [3000, 6000] : [0, 3000]));
const IDEAS = {
  right: (r) => D.randomLaw(r, 'keep-accel'), stops: (r) => D.randomLaw(r, 'quit-accel'), waits: (r) => D.randomLaw(r, 'keep-wait'), steady: (r) => D.randomLaw(r, 'keep-steady'), swoop: (r) => D.randomLaw(r, 'grow-steady'),
  runsout: (r) => { for (;;) { const law = D.randomLaw(r, r.u() < 0.6 ? 'fade-accel' : 'fade-wait'); if (Reader.numbers(law).kept <= 0.45) return law; } }, // loses at least half its forward speed
};
const KEYS = Object.keys(IDEAS), clean = { pen: 0, wave: 0, jitter: 0, start: 0, bend: 0, round: 0, timing: 0 };
const hand = (r) => ({ pen: Math.exp(r.in(0, Math.log(3))), wave: r.in(0, 0.01), jitter: 0.004, start: 0, bend: 0.06, round: r.in(0, 0.05), timing: 0.012 });
function line(r, idea, how) { const d = L.drawRun(L.runOf({ law: IDEAS[idea](r) }, r.in(0.35, 1.1)), how, r, pen), out = [{ x: 0, y: Ideas.H }]; for (const p of d.stroke) out.push(Ideas.follow(out, p)); return out; }
/** A line as 24 points, stretched to the same width, so only its shape counts. Very narrow lines keep their real width. */
const shape = (l) => { const p = WL.resample(l, 24), w = Math.max(0.25, p[23].x); return p.map((q) => ({ x: q.x / w, y: q.y / Ideas.H })); };
const book = (() => { const r = D.rng(SEED + 1), out = []; for (const k of KEYS) for (let i = 0; i < 200; i++) out.push([k, shape(line(r, k, clean))]); return out; })();
const closest = (l) => { const s = shape(l); let best = null, low = Infinity; for (const [k, t] of book) { let d = 0; for (let i = 0; i < 24; i++) d += Math.hypot(s[i].x - t[i].x, s[i].y - t[i].y); if (d < low) { low = d; best = k; } } return best; };

const r = D.rng(SEED), out = { which, per, reader: { right: 0, falseRight: 0, mix: {} }, closest: { right: 0, falseRight: 0, mix: {} } };
for (const k of KEYS) for (let i = 0; i < per; i++) {
  const l = line(r, k, hand(r));
  for (const [name, got] of [['reader', Ideas.read(l).idea || 'none'], ['closest', closest(l)]]) { const o = out[name]; if (got === k) o.right++; else if (got === 'right') o.falseRight++; (o.mix[k] = o.mix[k] || {})[got] = (o.mix[k][got] || 0) + 1; }
}
const N = per * KEYS.length, pct = (a, b) => `${(100 * a / b).toFixed(1)}% (${a}/${b})`;
console.log(`${which}: ${N} simulated lines, ${per} for each of ${KEYS.length} ideas`);
for (const name of ['reader', 'closest']) { const o = out[name]; console.log(`\n${name === 'reader' ? 'Newton' : 'closest picture'}: right idea ${pct(o.right, N)}, wrong line told "You got it" ${pct(o.falseRight, N - per)}`); for (const k of KEYS) console.log(' ', k.padEnd(8), JSON.stringify(o.mix[k])); }
if (final) fs.writeFileSync(path.join(__dirname, 'results/ideas.json'), JSON.stringify(out, null, 1));
