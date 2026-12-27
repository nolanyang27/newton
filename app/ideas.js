/* From one drawn line to one plain idea. Uses the trained reader (reader.js) with the line alone: no taps, no timing. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'), require('./reader.js'), require('./net.js'));
  else root.WLIdeas = factory(root.WL, root.WLReader, root.WLNet);
})(typeof self !== 'undefined' ? self : this, function (WL, Reader, Net) {
  'use strict';
  const H = WL.GEO.table.height, sum = (a) => a.reduce((s, v) => s + v, 0);

  /** Follow the finger, but only the way a falling ball can go: down, and forward. A scribble can't become a path. */
  function follow(line, p) {
    const q = line[line.length - 1], far = Math.max(...line.map((a) => a.x));
    return { x: Math.max(p.x, far - 0.04, 0), y: Math.max(0, Math.min(q.y, p.y)) };
  }
  /** Did the hand itself scribble? Counts how far it went back up or back toward the table. */
  function wild(hand) {
    let up = 0, back = 0;
    for (let i = 1; i < hand.length; i++) { up += Math.max(0, hand[i].y - hand[i - 1].y); back += Math.max(0, hand[i - 1].x - hand[i].x); }
    return up > 0.22 || back > 0.3;
  }

  /** right, stops, runsout, waits, steady (a straight slant) or swoop (falls first, then flies). With the chance of each. */
  function read(line) {
    const stroke = WL.cleanStroke(line), look = Reader.read({ stroke }), left = 1 - look.kinds[Reader.NOTHING] || 1e-9;
    const K = (side, fall) => look.kinds[side * 4 + fall] / left, all = (side) => sum([0, 1, 2, 3].map((f) => K(side, f)));
    const straight = K(2, 1) + K(3, 0) + K(3, 1) + K(3, 3), end = stroke[stroke.length - 1];
    // How far the line bulges above the straight chord from table to landing, as a share of the drop. Ours: 0.25. Below it: negative.
    const off = stroke.map((p) => (p.y - H * (1 - (end.x > 0.05 ? Math.min(1, p.x / end.x) : 1))) / H), top = Math.max(...off), sag = -Math.min(...off), bulge = top > sag ? top : -sag;
    const near = (x, w) => Math.exp(-(((bulge - x) / w) ** 2) / 2);
    // Average gap to a true fall that lands in the same place. Under 6% of the drop, a hand can't do much better.
    const gap = end.x > 0.08 ? sum(stroke.map((p) => Math.abs(p.y - H * (1 - Math.min(1, p.x / end.x) ** 2)))) / stroke.length / H : 1;
    const raw = { right: (6 * K(2, 0) + 2 * K(2, 3)) * near(0.25, 0.07) + 3 * Math.exp(-((gap / 0.045) ** 4)), stops: 2 * all(0), runsout: all(1), waits: 1.2 * (K(2, 2) + K(3, 2)), steady: bulge > -0.16 ? straight * near(0, 0.12) : 0, swoop: bulge > -0.16 ? 0 : straight };
    const total = sum(Object.values(raw)) || 1, chance = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, 0.92 * v / total + 0.08 / 6])); // on practice lines, 98% sure was right 91% of the time
    const idea = look.kinds[Reader.NOTHING] > 0.5 ? null : Object.keys(chance).reduce((a, b) => (chance[b] > chance[a] ? b : a));
    return { idea, chance, look, stroke, law: idea && lawOf(idea, look, end.x) };
  }

  /** The rule that idea amounts to. It drives the ball along their line and runs the other scenes. */
  function lawOf(idea, look, reach) {
    const v = Math.min(3.2, Math.max(0.6, reach / 0.4));
    const plain = { right: ['keep', 'accel'], stops: ['quit', 'accel'], waits: ['keep', 'wait'], steady: ['keep', 'steady'], swoop: ['grow', 'steady'] }[idea];
    if (plain) return Object.assign(WL.makeLaw(...plain), { speed: idea === 'stops' ? 0 : v });
    const own = Reader.decide(look, { seed: 7 }).top.find((t) => t.id.startsWith('fade'));
    return own ? own.law : Object.assign(WL.makeLaw('fade', 'accel'), { speed: 2 * v });
  }

  /** Where their ball is on their line at time t (0 to 0.4 s), timed by the rule. */
  function ride(line, law) {
    const run = WL.tableDrop(law, law.speed), last = run[run.length - 1], end = line[line.length - 1], k = last.x > 0.02 ? end.x / last.x : 0, share = []; let from = 0;
    for (let i = 0; i <= 40; i++) { const p = WL.at(run, i / 100); from = i === 40 ? 1 : Math.max(from, WL.nearestShare(line, { x: p.x * k, y: p.y }, from)); share.push(from); }
    return (t) => { const u = Math.min(40, Math.max(0, t * 100)), i = Math.min(39, Math.floor(u)); return WL.along(line, share[i] + (share[i + 1] - share[i]) * (u - i)); };
  }
  /** Forward speed at time t, as a share of the speed it left the table with. */
  const forward = (law, t) => (law.sideways === 'quit' ? 0 : WL.pushRate(law, t, law.speed) / (WL.pushRate(law, 0, law.speed) || 1));

  /** The spot on their line where the ball stops doing what a real one does. */
  function slip(got) {
    const { idea, stroke, law } = got; if (!idea || idea === 'right') return null;
    if (idea === 'stops') return stroke[0];
    if (idea === 'waits') return stroke.find((p) => p.y < 0.96 * H) || stroke[0];
    const at = ride(stroke, law); let t = idea === 'steady' ? 0.2 : 0.25; if (idea === 'runsout') for (t = 0.04; t < 0.32 && forward(law, t) > 0.6; t += 0.01);
    return at(t);
  }

  /** The reading, replayed. The first network looks at more and more of the line, and 400 kinds of motion drop out as they stop fitting.
      Each frame: how much of the line it has seen, how many still fit, and where those would go from there. */
  const STEPS = 14, FITS = 0.03;
  function narrowing(line) {
    const frames = [];
    for (let k = 1; k <= STEPS; k++) {
      const share = k / STEPS, seen = []; for (let i = 0; i <= 24; i++) seen.push(WL.along(line, share * i / 24));
      const here = seen[24], odds = Net.odds(Net.read(seen)), ways = []; let fit = 0;
      Net.UNIVERSES.forEach((u, i) => { if (odds[i] < FITS) return; fit++; const way = k < STEPS && onward(u, here); if (way) ways.push({ chance: odds[i], way }); });
      frames.push({ share, fit, ways });
    }
    return frames;
  }
  /** Where one kind of motion goes next, if it has brought the ball exactly here. */
  function onward(u, here) {
    const law = Object.assign(WL.makeLaw(...u.lawId.split('-'), { ...(u.tau ? { tau: u.tau } : {}), ...(u.wait ? { wait: u.wait } : {}) }), { speed: 1 }), full = WL.weight(law, 0.4), y = (t) => H * (1 - WL.weight(law, t) / full);
    let now = law.wait || 0; while (now < 0.4 && y(now) > here.y) now += 0.005;
    const gone = WL.push(law, now, 1), v = gone > 1e-4 ? here.x / gone : 0; if (v > 5 || (gone <= 1e-4 && here.x > 0.12)) return null;
    const out = [here]; for (let i = 1; i <= 10; i++) { const t = now + (0.4 - now) * i / 10; out.push({ x: gone > 1e-4 ? v * WL.push(law, t, 1) : here.x, y: Math.min(here.y, y(t)) }); } return out;
  }

  return { H, slip, narrowing, follow, wild, read, lawOf, ride, forward };
});
