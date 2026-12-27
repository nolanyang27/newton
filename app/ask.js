/* The second look. A perfect table drop can hide a wrong idea that one falling ball can't show.
   This file picks the question most likely to expose one, and reads the answer. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'));
  else root.WLAsk = factory(root.WL);
})(typeof self !== 'undefined' ? self : this, function (WL) {
  'use strict';

  const SCENES = {
    runner: { speed: 3, height: 1.225, seconds: 0.5, reach: 1.5, start: { x: 0, y: 1.225 }, world: 'jump' },   // 0.5 * 9.8 * 0.5^2 = 1.225
    weights: { height: 4.9, seconds: 1, big: { x: -0.7, r: 0.2 }, small: { x: 0.7, r: 0.08 }, world: 'feather' }, // same iron, so mass goes with size cubed
    string: { length: 1, start: { x: 1, y: 0 }, world: 'hammer' },
  };
  const MASS_RATIO = (SCENES.weights.big.r / SCENES.weights.small.r) ** 3;
  const ORDER = Object.keys(SCENES), LIMIT = 2;

  /* ---------- Which question next ----------
     Three kinds of learner, with how often each holds each wrong idea. Overall the odds equal rates
     from published studies of college students (see CREDITS-product.md). How the ideas go together
     is our assumption: nobody has measured it. */
  const KINDS = [
    { share: 0.45, carry: 0.15, heavy: 0.65, curl: 0.15, out: 0.08, drew: { right: 0.7, motion: 0.15, weight: 0.15 } }, // mostly right
    { share: 0.4, carry: 0.65, heavy: 0.6, curl: 0.56, out: 0.22, drew: { right: 0.2, motion: 0.65, weight: 0.15 } },   // motion gets used up
    { share: 0.15, carry: 0.45, heavy: 0.8, curl: 0.4, out: 0.15, drew: { right: 0.15, motion: 0.25, weight: 0.6 } },    // unsure about weight
  ];
  const chance = (kind, scene, rule) => {
    const wrong = scene === 'runner' ? { carry: kind.carry } : scene === 'weights' ? { heavy: kind.heavy } : { curl: kind.curl, out: kind.out };
    return rule ? wrong[rule] || 0 : 1 - Object.values(wrong).reduce((s, v) => s + v, 0);
  };
  const sort = (id) => id === 'keep-accel' ? 'right' : id.startsWith('keep') ? 'weight' : 'motion';

  /** Chance that each question would show a wrong idea, given the first line they drew and any answers so far. */
  function odds(drawn, answers) {
    const w = KINDS.map((k) => {
      let p = k.share * (drawn.length ? k.drew[sort(drawn[0])] : 1);
      for (const [scene, rule] of Object.entries(answers)) p *= chance(k, scene, rule);
      return p;
    });
    const all = w.reduce((s, v) => s + v, 0);
    return Object.fromEntries(ORDER.map((scene) => [scene, w.reduce((s, v, i) => s + v * (1 - chance(KINDS[i], scene, null)), 0) / all]));
  }

  /** The next question, or null when there is nothing left to ask. answers: { scene: null if right, or the wrong rule }. */
  function next(drawn, answers, limit = LIMIT) {
    const done = Object.keys(answers);
    if (done.length >= limit || done.some((s) => answers[s])) return null;
    const p = odds(drawn, answers), scene = ORDER.filter((s) => !done.includes(s)).sort((a, b) => p[b] - p[a])[0];
    return scene ? { scene, chance: p[scene], motionSlip: drawn.length > 0 && sort(drawn[0]) === 'motion' } : null;
  }

  /* ---------- Reading an answer ---------- */
  const bell = (x, mid, sd) => Math.exp(-0.5 * ((x - mid) / sd) ** 2) / sd;
  const mean = (list, f) => list.reduce((s, v) => s + f(v), 0) / list.length;
  const span = (lo, hi, n) => Array.from({ length: n }, (_, i) => lo + (hi - lo) * i / (n - 1));

  function readRunner(raw) {
    const { start, height, reach } = SCENES.runner, line = (raw || []).filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.y));
    if (line.length < 2 || Math.min(...line.map((p) => p.y)) > 0.18 * height) return { ok: false, problem: line.length < 2 ? 'short' : 'floor' };
    if (Math.hypot(line[0].x - start.x, line[0].y - start.y) > 0.4) return { ok: false, problem: 'start' };
    const cut = line.findIndex((p) => p.y <= 0.02), end = line[cut < 0 ? line.length - 1 : cut].x - line[0].x, k = end / reach;
    // People can't judge how far, so any clear forward path counts as keeping the motion.
    const right = mean(span(0.6, 2, 15), (v) => bell(k, v, 0.12)), left = mean(span(-0.8, 0.3, 12), (v) => bell(k, v, 0.12));
    return right > left ? { ok: true, rule: null, p: right / (right + left), end } : { ok: true, rule: 'carry', amount: k < 0.08 ? 0 : Math.min(0.45, k), p: left / (right + left), end };
  }

  /** y: how high the small ball is when the big one lands. */
  function readWeights(y) {
    if (!Number.isFinite(y)) return { ok: false, problem: 'short' };
    const f = Math.min(1, Math.max(0.005, 1 - y / SCENES.weights.height)); // share of the drop it has fallen
    const right = bell(f, 1, 0.05), wrong = mean(span(0, 0.88, 40), (v) => bell(f, v, 0.03));
    return right > wrong ? { ok: true, rule: null, p: right / (right + wrong) } : { ok: true, rule: 'heavy', amount: -Math.log(f) / Math.log(MASS_RATIO), p: wrong / (right + wrong) };
  }

  function readString(raw) {
    const line = (raw || []).filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.y)), { start } = SCENES.string;
    if (line.length < 3) return { ok: false, problem: 'short' };
    if (Math.hypot(line[0].x - start.x, line[0].y - start.y) > 0.4) return { ok: false, problem: 'start' };
    const n = 24, p = WL.resample(line, n);
    let length = 0, last = 0;
    const head = []; // heading in degrees: 0 is straight on, positive is back around the circle, negative is outward
    for (let i = 1; i < n; i++) {
      const dx = p[i].x - p[i - 1].x, dy = p[i].y - p[i - 1].y;
      length += Math.hypot(dx, dy);
      let a = Math.atan2(-dx, dy) * 180 / Math.PI;
      if (i > 1) { while (a - last > 180) a -= 360; while (a - last < -180) a += 360; }
      head.push(last = a);
    }
    if (length < 0.45) return { ok: false, problem: 'short' };
    // The start of a pen line wanders, so the first bit is left out of the slope.
    const from = 2, m = head.length - from, mid = (m - 1) / 2, avg = head.slice(from).reduce((s, v) => s + v, 0) / m;
    let top = 0, bottom = 0;
    for (let i = 0; i < m; i++) { top += (i - mid) * (head[from + i] - avg); bottom += (i - mid) ** 2; }
    const turn = top / bottom * (n - 1), chord = Math.atan2(-(p[n - 1].x - p[0].x), p[n - 1].y - p[0].y) * 180 / Math.PI;
    const rough = Math.sqrt(head.slice(from).reduce((s, v, i) => s + (v - avg - top / bottom * (i - mid)) ** 2, 0) / m);
    if (rough > 40 || Math.abs(turn) > 720) return { ok: false, problem: 'wild' };
    const lean = Math.abs(turn) > 150 ? avg : chord; // for a long spiral the straight line across says little
    const fit = {
      right: bell(lean, 0, 8) * bell(turn, 0, 16),
      curl: mean(span(0.2, 3, 57), (q) => { const full = q * length * 57.3; return bell(lean, full / 2, 12 + 0.12 * full) * bell(turn, full, 22 + 0.2 * full); }),
      out: mean(span(25, 130, 22), (d) => bell(lean, -d, 9)) * bell(turn, 0, 45),
    };
    const all = fit.right + fit.curl + fit.out;
    if (all < 1e-9) return { ok: false, problem: 'wild' };
    const rule = fit.right >= fit.curl && fit.right >= fit.out ? null : fit.curl >= fit.out ? 'curl' : 'out';
    const amount = rule === 'curl' ? Math.min(3, Math.max(0.15, (turn + 2 * lean) / 2 / 57.3 / length)) : rule === 'out' ? Math.min(150, Math.max(22, -lean)) : 0;
    return { ok: true, rule, amount, p: (rule ? fit[rule] : fit.right) / all, chord, turn, length };
  }

  /** What happens in a question's scene under a law, from the moment of letting go. */
  function play(scene, law) {
    const h = law.hidden || {}, steps = (n, seconds, f) => Array.from({ length: n + 1 }, (_, i) => { const t = seconds * i / n; return { t, ...f(t) }; });
    if (scene === 'runner') {
      const { speed, height, seconds } = SCENES.runner, keep = h.carry ?? 1;
      return { seconds, run: steps(40, seconds, (t) => ({ x: keep * speed * t, y: height - WL.G * t * t / 2 })) };
    }
    if (scene === 'weights') {
      const { height, big, small } = SCENES.weights, slow = MASS_RATIO ** -(h.heavy || 0), last = Math.min(3, 1 / Math.sqrt(slow));
      const fall = (x, k) => steps(240, last, (t) => ({ x, y: Math.max(0, height * (1 - k * t * t)) }));
      return { seconds: last, heavy: fall(big.x, 1), light: fall(small.x, slow) };
    }
    const bend = h.curl || 0, turn = -(h.out || 0) * Math.PI / 180, seconds = 0.8, speed = Math.PI; // one lap takes 2 seconds
    return { seconds, run: steps(80, seconds, (t) => {
      const s = speed * t, on = bend ? Math.sin(bend * s) / bend : s, side = bend ? (1 - Math.cos(bend * s)) / bend : 0;
      return { x: 1 - side * Math.cos(turn) - on * Math.sin(turn), y: on * Math.cos(turn) - side * Math.sin(turn) };
    }) };
  }

  const read = (scene, answer) => ({ runner: readRunner, weights: readWeights, string: readString })[scene](answer);
  return { SCENES, MASS_RATIO, KINDS, chance, odds, next, read, play };
});
