/* Newton engine: laws of motion, the worlds that run on them, and the
   inference that turns a drawing into a law. No page access, no network. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WL = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const G = 9.8;
  const MPH = 0.44704;

  const GEO = {
    table: { height: 0.784, fall: 0.4, flash: 0.1, r: 0.04 }, // 0.5 * 9.8 * 0.4^2 = 0.784
    basketball: { release: { x: 0, y: 2.1 }, hoop: { x: 4.19, y: 3.05, r: 0.23 }, board: { x: 4.57, low: 2.9, high: 3.97 }, r: 0.12, clean: 0.11, angle: 52 },
    car: { speeds: [30, 60], brake: 6.54, marks: [14, 55] },
    moon: { R: 3.844e8, mu: 3.986e14, earth: 6.371e6 },
    jump: { height: 0.45, ground: 465 },                    // a hop at the equator, where the ground moves east at 465 m/s
    feather: { height: 1.6, g: 1.62, heavy: -0.35, light: 0.35 }, // Apollo 15, on the Moon
    hammer: { radius: 1.8, speed: 29, angle: 40, up: 1.6, sector: 34.92, r: 0.055 },
  };
  // Kilograms. The table ball sets the scale: whatever it weighs falls the way your drawing falls.
  const MASS = { table: 0.058, basketball: 0.62, moon: 7.35e22, hammerTool: 1.32, feather: 0.03 };
  GEO.basketball.speed = (() => { // the shot that goes in here on Earth
    const { release, hoop, angle } = GEO.basketball;
    const a = angle * Math.PI / 180, dx = hoop.x - release.x, dy = hoop.y - release.y;
    return Math.sqrt(G * dx * dx / (2 * Math.cos(a) ** 2 * (dx * Math.tan(a) - dy)));
  })();
  GEO.moon.v = Math.sqrt(GEO.moon.mu / GEO.moon.R);
  GEO.moon.period = 2 * Math.PI * GEO.moon.R / GEO.moon.v;

  /* ---------- Laws ----------
     Position = start + v0 * push(t) + weight's part.
     push(t): how far the motion the ball already had carries it, per unit speed.
     weight's part: speeds up, or sets one speed, possibly after a wait. */

  const SIDEWAYS = {
    keep: { label: 'Keeps going', text: 'Keeps going at the same speed.' },
    fade: { label: 'Runs out', text: 'Gets used up, like fuel.' },
    quit: { label: 'Stops at once', text: 'Ends the moment nothing carries it.' },
    grow: { label: 'Keeps building', text: 'Keeps building, as if something still pushes.' },
  };
  const FALLING = {
    accel: { label: 'Falls faster and faster', text: 'Adds speed every moment.' },
    steady: { label: 'Falls at one speed', text: 'Picks one falling speed and sticks to it.' },
    wait: { label: 'Waits, then falls', text: 'Does nothing for a moment, then takes over.' },
  };
  const NAMES = {
    'keep-accel': 'Our Universe', 'keep-steady': 'The Ramp', 'keep-wait': 'The Late Fall',
    'fade-accel': 'The Leaky Push', 'fade-steady': 'The Slow Sink', 'fade-wait': 'The Cartoon Cliff',
    'quit-accel': 'The Dead Drop', 'quit-steady': 'The Elevator', 'quit-wait': 'The Double Take',
    'grow-accel': 'The Slide', 'grow-steady': 'The Runaway', 'grow-wait': 'The Rocket',
  };
  const LAWS = Object.keys(NAMES); // the 12 a table drop can show

  /* Hidden rules: wrong ideas that a table drop can't show, because one ball falls off a table
     the same way with or without them.
     carry: share of someone's motion that a thing keeps when they let go of it (1 in our universe).
     heavy: falling speeds grow with mass to this power (0 in our universe).
     curl:  after a circle, motion keeps this share of its old curve (0 in our universe).
     out:   after a circle, motion turns outward by this many degrees (0 in our universe). */
  const HIDDEN = {
    carry: { label: 'Things you let go of', text: 'Lose the motion they shared with you.' },
    heavy: { label: 'Heavy things', text: 'Fall faster than light ones.' },
    curl: { label: 'After a circle', text: 'Motion keeps its curve.' },
    out: { label: 'After a circle', text: 'Motion flies outward.' },
  };
  Object.assign(NAMES, { 'keep-accel-carry': 'Left Behind', 'keep-accel-heavy': 'Heavy First', 'keep-accel-curl': 'The Curveball', 'keep-accel-out': 'The Fling' });

  /** tau: seconds the push lasts (fade) or takes to double (grow). hard: runs out all at once.
      wait: seconds before weight acts. even: after the wait, falls at one speed.
      Four more numbers fill the space between the 12 named laws:
      order: distance fallen grows like time to this power. 2 is ours: weight adds speed. 1 is Aristotle's: weight sets a speed.
      drop:  how suddenly the push runs out. 1 fades away, larger is more sudden, hard is all at once.
      lasts: a push that lasts a set time (0), a set distance (-1), or longer for a faster ball (1).
      hold:  a faster ball falls more slowly, by its speed to this power. 0 is ours.
      The last two compare with `speed`, the speed of the ball that was drawn. */
  function makeLaw(sideways, falling, extra = {}) {
    return {
      id: `${sideways}-${falling}`, sideways, falling,
      tau: extra.tau ?? (sideways === 'grow' ? 0.1 : 0.15),
      hard: sideways === 'fade' && Boolean(extra.hard),
      wait: falling === 'wait' ? (extra.wait ?? 0.2) : 0,
      even: falling === 'steady' || (falling === 'wait' && Boolean(extra.even)),
      order: extra.order ?? (falling === 'steady' || (falling === 'wait' && extra.even) ? 1 : 2),
      drop: extra.drop ?? 1, lasts: extra.lasts ?? 0, hold: extra.hold ?? 0, speed: extra.speed ?? 0,
      hidden: null,
    };
  }
  const hide = (law, rule, amount) => ({ ...law, id: `${law.sideways}-${law.falling}-${rule}`, rule, hidden: { [rule]: amount } });
  /** How many times slower the fall runs for a ball going at v. */
  const held = (law, v) => law.hold && law.speed && v ? (v / law.speed) ** law.hold : 1;
  /** How much harder weight acts on this mass, at this speed, than on the table ball. */
  const pull = (law, mass, v) => (law.hidden && law.hidden.heavy ? (mass / MASS.table) ** law.hidden.heavy : 1) / held(law, v) ** law.order;
  const waits = (law, v) => law.wait * held(law, v);
  const tauAt = (law, v) => law.lasts && law.speed && v ? law.tau * (v / law.speed) ** law.lasts : law.tau;

  /** Area under exp(-s^k) from 0 to z: how far a push that fades with this suddenness gets. */
  function faded(z, k) {
    const end = Math.min(z, 34 ** (1 / k)), n = 24, h = end / n;
    let sum = 1 + Math.exp(-(end ** k));
    for (let i = 1; i < n; i++) sum += (i % 2 ? 4 : 2) * Math.exp(-((i * h) ** k));
    return end > 0 ? sum * h / 3 : 0;
  }
  function push(law, t, v) { // v: this thing's own starting speed, for laws where that matters
    if (law.sideways === 'keep') return t;
    if (law.sideways === 'quit') return 0;
    const tau = tauAt(law, v);
    if (law.sideways === 'grow') return t + t * t / (2 * tau);
    return law.hard ? Math.min(t, tau) : law.drop === 1 ? tau * (1 - Math.exp(-t / tau)) : tau * faded(t / tau, law.drop);
  }
  function pushRate(law, t, v) { // speed left, as a share of the starting speed
    if (law.sideways === 'keep') return 1;
    if (law.sideways === 'quit') return 0;
    const tau = tauAt(law, v);
    if (law.sideways === 'grow') return 1 + t / tau;
    return law.hard ? (t < tau ? 1 : 0) : Math.exp(-((t / tau) ** law.drop));
  }

  /* On the table every ball lands on the 4th flash, so weight's strength is set by the
     table: every order gives the same 0.784 m in 0.4 s. */
  const LAND = GEO.table.fall, REACH = LAND * LAND / 2;

  function weight(law, t, wait = law.wait) { // distance per unit of force-per-mass, uniform pull
    const s = Math.max(0, t - wait);
    return law.order === 2 ? 0.5 * s * s : REACH * (s / LAND) ** law.order;
  }
  function weightRate(law, t, wait = law.wait) {
    const s = t - wait;
    if (s < 0) return 0;
    return law.order === 2 ? s : law.order === 1 ? REACH / LAND : REACH * law.order / LAND * (s / LAND) ** (law.order - 1);
  }

  /* ---------- Worlds ---------- */

  /** The table drop. v: the speed that was drawn. set: another table height, or the ball rolling at another speed. */
  function tableDrop(law, v, n = 80, { height = GEO.table.height, speed = 1 } = {}) {
    const slow = held({ ...law, speed: 1 }, speed), rolls = { ...law, speed: 1 };
    const full = weight(law, LAND), end = (law.wait + (LAND - law.wait) * (height / GEO.table.height) ** (1 / law.order)) * slow, run = [];
    for (let i = 0; i <= n; i++) {
      const t = end * i / n;
      run.push({ t, x: v * speed * push(rolls, t, speed), y: height - GEO.table.height * weight(law, t / slow) / full });
    }
    run[n].y = 0;
    return run;
  }

  /** Position on a timed run at time t. */
  function at(run, t) {
    if (t <= run[0].t) return { ...run[0] };
    const last = run[run.length - 1];
    if (t >= last.t) return { ...last, t };
    let lo = 0, hi = run.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (run[m].t <= t) lo = m; else hi = m; }
    const a = run[lo], b = run[hi], k = (t - a.t) / (b.t - a.t || 1);
    return { t, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
  }

  function basketball(law, opts = {}) {
    const g = GEO.basketball, angle = opts.angle ?? g.angle, speed = opts.speed ?? g.speed;
    const a = angle * Math.PI / 180, vx = speed * Math.cos(a), vy = speed * Math.sin(a), g1 = G * pull(law, MASS.basketball, speed), wait = waits(law, speed);
    const pos = (t) => ({ t, x: g.release.x + vx * push(law, t, speed), y: g.release.y + vy * push(law, t, speed) - g1 * weight(law, t, wait) });
    const run = [pos(0)];
    let kind = 'never', miss = null, made = null, top = g.release.y;
    for (let i = 1; i <= 1200; i++) {
      const p = pos(i / 100), q = run[run.length - 1];
      top = Math.max(top, p.y);
      if (q.y > g.hoop.y && p.y <= g.hoop.y && miss === null) {
        const k = (q.y - g.hoop.y) / (q.y - p.y), x = q.x + (p.x - q.x) * k;
        miss = x - g.hoop.x;
        if (Math.abs(miss) <= g.clean) made = q.t + (p.t - q.t) * k;
      }
      const face = g.board.x - g.r;
      if (q.x < face && p.x >= face) {
        const k = (face - q.x) / (p.x - q.x), y = q.y + (p.y - q.y) * k;
        if (y >= g.board.low && y <= g.board.high) { run.push({ t: q.t + (p.t - q.t) * k, x: face, y }); kind = 'board'; break; }
      }
      if (p.y <= g.r) {
        const k = (q.y - g.r) / (q.y - p.y || 1);
        run.push({ t: q.t + (p.t - q.t) * k, x: q.x + (p.x - q.x) * k, y: g.r });
        kind = 'floor'; break;
      }
      run.push(p);
      if (p.x > 14 || p.y > 14) break;
    }
    const end = run[run.length - 1];
    if (miss !== null && Math.abs(miss) <= g.clean) kind = 'in';
    else if (miss !== null && Math.abs(miss) <= g.hoop.r + g.r) kind = 'rim';
    else if (kind === 'floor') kind = end.x < g.hoop.x ? 'short' : 'long';
    return { world: 'basketball', run, kind, miss, made, top, landX: end.x, seconds: end.t, angle, speed, outcome: kind === 'in' ? 'kept' : 'broken' };
  }

  function car(law, opts = {}) {
    const brake = GEO.car.brake * (opts.brakes ?? 1);
    const cars = GEO.car.speeds.map((mph) => {
      const v0 = mph * MPH, run = [];
      let stop = null, seconds = null;
      const x = (t) => v0 * push(law, t, v0) - brake * weight(law, t);
      const v = (t) => v0 * pushRate(law, t, v0) - brake * weightRate(law, t);
      const limit = 12, dt = 0.02;
      for (let i = 0; i <= limit / dt; i++) {
        const t = i * dt;
        if (v(t) <= 1e-3) { // find the instant it stops
          let lo = Math.max(0, t - dt), hi = t;
          if (i > 0) for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (v(m) <= 1e-3) hi = m; else lo = m; }
          stop = Math.max(0, x(hi)); seconds = hi;
          run.push({ t: hi, x: stop, v: 0 });
          break;
        }
        run.push({ t, x: x(t), v: v(t) });
        if (x(t) > 400) break;
      }
      return { mph, v0, run, stop, seconds };
    });
    const kept = cars.every((c, i) => c.stop !== null && Math.abs(c.stop - GEO.car.marks[i]) <= 0.1 * GEO.car.marks[i]);
    const ratio = cars[0].stop && cars[1].stop ? cars[1].stop / cars[0].stop : null;
    return { world: 'car', cars, ratio, outcome: kept ? 'kept' : 'broken' };
  }

  function moon(law, opts = {}) {
    const g = GEO.moon, v0 = g.v * (opts.speed ?? 1), day = 86400;
    if (law.order !== 1 && law.order !== 2) return moonBetween(law, v0);
    const mu = g.mu * pull(law, MASS.moon, v0), wait = waits(law, v0), spin = (law.hidden && law.hidden.curl || 0) * v0 / g.R; // curl: the path keeps turning by itself
    const gravity = (px, py) => { const d = Math.hypot(px, py) ** 3; return [-mu * px / d, -mu * py / d]; };
    let t = 0, sx = 0, sy = 0, ux = 0, uy = 0, kind = 'orbit', farthest = 1, nearest = 1, turned = 0;
    const X = (dx) => g.R + dx, Y = (time, dy) => v0 * push(law, time, v0) + dy;
    const run = [{ t: 0, x: 1, y: 0 }];
    // One Runge-Kutta step for weight's part; the push is exact.
    const step = (h) => {
      const on = t >= wait;
      const rate = (time, ax, ay, bx, by) => {
        if (!on) return [0, 0, 0, 0];
        const [px, py] = gravity(X(ax), Y(time, ay));
        return law.order === 1 ? [px * REACH / LAND, py * REACH / LAND, 0, 0] : [bx, by, px - spin * (by + v0 * pushRate(law, time, v0)), py + spin * bx];
      };
      const s = [sx, sy, ux, uy], mix = (k, m) => s.map((c, i) => c + k[i] * m);
      const k1 = rate(t, ...s), k2 = rate(t + h / 2, ...mix(k1, h / 2)), k3 = rate(t + h / 2, ...mix(k2, h / 2)), k4 = rate(t + h, ...mix(k3, h));
      return s.map((c, i) => c + h / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
    };
    for (let i = 0; i < 60000 && t < g.period; i++) {
      const px = X(sx), py = Y(t, sy), r = Math.hypot(px, py);
      const speed = Math.hypot(ux, uy + v0 * pushRate(law, t, v0)) + 1;
      let h = Math.min(900, 0.02 * r / speed, g.period - t, mu > g.mu ? 0.05 * Math.sqrt(r ** 3 / mu) : Infinity);
      if (t < wait) h = Math.min(h, wait - t);
      while (Math.abs(v0 * (push(law, t + h, v0) - push(law, t, v0))) > 0.02 * g.R && h > 1e-3) h /= 2;
      [sx, sy, ux, uy] = step(h);
      t = t + h >= wait && t < wait ? wait : t + h;
      const nx = X(sx) / g.R, ny = Y(t, sy) / g.R, d = Math.hypot(nx, ny);
      turned += Math.atan2(px * ny - py * nx, px * nx + py * ny) * 180 / Math.PI;
      farthest = Math.max(farthest, d); nearest = Math.min(nearest, d);
      const last = run[run.length - 1];
      if (Math.hypot(nx - last.x, ny - last.y) > 0.008) run.push({ t: t / day, x: nx, y: ny });
      if (d * g.R <= g.earth * 1.02) { kind = 'hit'; run.push({ t: t / day, x: nx, y: ny }); break; }
      if (d > 3) { kind = 'left'; break; }
    }
    if (kind === 'orbit') run.push({ t: t / day, x: X(sx) / g.R, y: Y(t, sy) / g.R });
    return orbit(run, kind, t / day, farthest, nearest, turned);
  }
  function orbit(run, kind, days, farthest, nearest, turned) {
    if (kind === 'orbit') {
      if (farthest > 1.5) kind = 'drift';
      else if (Math.abs(turned) < 5) kind = 'still';
    }
    const kept = kind === 'orbit' && turned > 300 && farthest < 1.05 && nearest > 0.95;
    return { world: 'moon', run, kind, days, farthest, nearest, turned, outcome: kept ? 'kept' : 'broken' };
  }
  /** The Moon when weight's order is not a whole number. Then no equation for speed alone will do: where the
      Moon goes next depends on every pull so far, each one grown by its age to the power of the order.
      At order 2 this sum is Newton's law and at order 1 it is Aristotle's. */
  function moonBetween(law, v0, steps = 700) {
    const g = GEO.moon, day = 86400, mu = g.mu * pull(law, MASS.moon, v0), wait = waits(law, v0), out = (t) => v0 * push(law, t, v0);
    let end = law.order < 2.05 ? g.period : Math.min(g.period, 5 * (wait + LAND * (0.3 * g.R / (REACH * mu / g.R ** 2)) ** (1 / law.order)));
    if (out(end) > 8 * g.R) { let lo = 0; for (let i = 0; i < 60; i++) { const m = (lo + end) / 2; if (out(m) > 8 * g.R) end = m; else lo = m; } }
    const h = end / steps, grown = Float64Array.from({ length: steps + 2 }, (_, i) => weight(law, i * h, wait)), fx = new Float64Array(steps + 1), fy = new Float64Array(steps + 1);
    const run = [{ t: 0, x: 1, y: 0 }];
    let px = g.R, py = 0, kind = 'orbit', farthest = 1, nearest = 1, turned = 0, i = 0;
    while (i < steps) {
      const d = Math.hypot(px, py) ** 3, ox = px, oy = py;
      fx[i] = -mu * px / d; fy[i] = -mu * py / d;
      // each step's pull, taken as the average of its two ends once both are known
      const next = (gx, gy) => {
        let sx = 0, sy = 0;
        for (let j = 0; j <= i; j++) { const w = grown[i + 1 - j] - grown[i - j]; if (!w) continue; const bx = j < i ? fx[j + 1] : gx, by = j < i ? fy[j + 1] : gy; sx += w * (fx[j] + bx) / 2; sy += w * (fy[j] + by) / 2; }
        return [g.R + sx, out((i + 1) * h) + sy];
      };
      [px, py] = next(fx[i], fy[i]);
      const e = Math.max(Math.hypot(px, py), g.earth / 2) ** 3;
      [px, py] = next(-mu * px / e, -mu * py / e);
      i++;
      const nx = px / g.R, ny = py / g.R, far = Math.hypot(nx, ny);
      turned += Math.atan2(ox * ny - oy * nx, ox * nx + oy * ny) * 180 / Math.PI;
      const last = run[run.length - 1], close = Math.abs((nx - last.x) * last.y - (ny - last.y) * last.x) / (Math.hypot(nx - last.x, ny - last.y) || 1); // how near the step passed Earth
      const passed = close < 0.05 && (nx * last.x + ny * last.y) < 0;
      if (far < 0.05 || passed) { run.push({ t: i * h / day, x: passed ? 0 : nx, y: passed ? 0 : ny }); nearest = 0; kind = 'hit'; break; }
      farthest = Math.max(farthest, far); nearest = Math.min(nearest, far);
      run.push({ t: i * h / day, x: nx, y: ny });
      if (far > 3) { kind = 'left'; break; }
    }
    return orbit(run, kind, i * h / day, farthest, nearest, turned);
  }

  /** One hop at the equator, seen from the moving ground: x is how far from the takeoff spot, east is positive. */
  function jump(law) {
    const g = GEO.jump, up = Math.sqrt(2 * G * g.height), seconds = 2 * up / G, lost = law.hidden && law.hidden.carry !== undefined ? 1 - law.hidden.carry : 0, run = [];
    for (let i = 0; i <= 60; i++) { const t = seconds * i / 60; run.push({ t, x: lost ? -lost * g.ground * t : 0, y: Math.max(0, up * t - G * t * t / 2) }); }
    const shift = run[60].x;
    return { world: 'jump', run, seconds, shift, outcome: Math.abs(shift) < 1 ? 'kept' : 'broken' };
  }

  /** Apollo 15: a hammer and a feather let go together on the Moon, no air. */
  function feather(law) {
    const g = GEO.feather;
    const fall = (mass, x) => {
      const a = g.g * pull(law, mass), seconds = Math.sqrt(2 * g.height / a), run = [];
      for (let i = 0; i <= 40; i++) { const t = seconds * i / 40; run.push({ t, x, y: Math.max(0, g.height - a * t * t / 2) }); }
      return { run, seconds };
    };
    const heavy = fall(MASS.hammerTool, g.heavy), light = fall(MASS.feather, g.light), gap = light.seconds - heavy.seconds;
    return { world: 'feather', heavy, light, gap, outcome: Math.abs(gap) < 0.03 ? 'kept' : 'broken' };
  }

  /** Hammer throw from above: x is the middle of the sector, z is height. Counterclockwise, let go moving along +x. */
  function hammer(law) {
    const g = GEO.hammer, h = law.hidden || {}, a = g.angle * Math.PI / 180, along = g.speed * Math.cos(a), rise = g.speed * Math.sin(a);
    const seconds = (rise + Math.sqrt(rise * rise + 2 * G * g.up)) / G, bend = (h.curl || 0) / g.radius, turn = -(h.out || 0) * Math.PI / 180, run = [];
    for (let i = 0; i <= 240; i++) {
      const t = seconds * i / 240, s = along * t;
      const x = bend ? Math.sin(bend * s) / bend : s, y = bend ? (1 - Math.cos(bend * s)) / bend : 0;
      run.push({ t, x: x * Math.cos(turn) - y * Math.sin(turn), y: -g.radius + x * Math.sin(turn) + y * Math.cos(turn), z: Math.max(0, g.up + rise * t - G * t * t / 2) });
    }
    const end = run[240], off = Math.abs(Math.atan2(end.y, end.x)) * 180 / Math.PI, far = Math.hypot(end.x, end.y);
    const kind = bend ? 'circles' : off <= g.sector / 2 ? 'in' : 'wide';
    return { world: 'hammer', run, seconds, far, off, kind, farthest: Math.max(...run.map((p) => Math.hypot(p.x, p.y))), outcome: kind === 'in' ? 'kept' : 'broken' };
  }

  /* ---------- Lines ---------- */

  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const good = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);

  function lengths(line) {
    const L = [0];
    for (let i = 1; i < line.length; i++) L.push(L[i - 1] + dist(line[i], line[i - 1]));
    return L;
  }
  /** Point at a share 0..1 of the line's length. */
  function along(line, share) {
    const L = lengths(line), want = Math.min(1, Math.max(0, share)) * L[L.length - 1];
    let i = 1;
    while (i < L.length - 1 && L[i] < want) i++;
    const seg = L[i] - L[i - 1], k = seg ? (want - L[i - 1]) / seg : 0, a = line[i - 1], b = line[i];
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
  }
  /** Share 0..1 of the closest point on the line, never before `from`. */
  function nearestShare(line, p, from = 0) {
    const L = lengths(line), total = L[L.length - 1] || 1;
    let best = from, d = dist(along(line, from), p);
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], seg = dist(a, b) || 1e-9;
      let k = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (seg * seg);
      k = Math.min(1, Math.max(0, k));
      const share = (L[i - 1] + seg * k) / total;
      if (share < from) continue;
      const e = Math.hypot(a.x + (b.x - a.x) * k - p.x, a.y + (b.y - a.y) * k - p.y);
      if (e < d - 1e-9) { d = e; best = share; }
    }
    return best;
  }
  function resample(line, n) {
    const L = lengths(line), total = L[L.length - 1], out = [];
    let i = 1;
    for (let j = 0; j < n; j++) {
      const want = total * j / (n - 1);
      while (i < L.length - 1 && L[i] < want) i++;
      const seg = L[i] - L[i - 1], k = seg ? Math.min(1, (want - L[i - 1]) / seg) : 0, a = line[i - 1], b = line[i];
      out.push({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
    }
    return out;
  }

  function checkStroke(raw, H = GEO.table.height) {
    const line = (raw || []).filter(good);
    if (line.length < 2 || lengths(line).pop() < 0.15) return { ok: false, problem: 'short' };
    if (dist(line[0], { x: 0, y: H }) > 0.25) return { ok: false, problem: 'start' };
    if (Math.min(...line.map((p) => p.y)) > 0.12) return { ok: false, problem: 'floor' };
    return { ok: true, problem: null };
  }

  /** Slide the start onto the table edge; the rest of the line stays where it was drawn. */
  function pinStart(raw, H = GEO.table.height) {
    const line = (raw || []).filter(good).map(({ x, y }) => ({ x, y }));
    if (line.length < 2) return line;
    const off = { x: line[0].x, y: line[0].y - H }, L = lengths(line), blend = 0.2;
    line.forEach((p, i) => { const k = Math.max(0, 1 - L[i] / blend); p.x -= off.x * k; p.y -= off.y * k; });
    return line;
  }

  /** Pin the start to the table edge and cut or extend the end to the floor. */
  function cleanStroke(raw, H) {
    const line = pinStart(raw, H);
    if (line.length < 2) return line;
    const cut = line.findIndex((p, i) => i > 0 && p.y <= 0);
    if (cut > 0) {
      const a = line[cut - 1], b = line[cut], k = a.y / (a.y - b.y || 1);
      line.length = cut;
      line.push({ x: a.x + (b.x - a.x) * k, y: 0 });
    } else {
      const end = line[line.length - 1], back = line[Math.max(0, line.length - 6)], dy = back.y - end.y;
      const slope = dy > 1e-6 ? Math.max(-2, Math.min(2, (end.x - back.x) / dy)) : 0;
      line.push({ x: end.x + slope * end.y, y: 0 });
    }
    return line;
  }

  /* ---------- Inference ----------
     For each law, try its whole family of shapes and average how well they explain the
     line and the flashes. Averaging, not taking the best, stops a flexible law from
     winning only because it can bend to fit anything. */

  const TUNE = {
    n: 32, pathSd: 0.05, pathWeight: 2, flashSd: 0.035, timeSd: 0.012, tail: 20, marks: 10,
    hands: [0.7, 1, 1.4, 2, 2.8], // from a steady hand to a very shaky one
    sure: 0.7, pair: 0.55, turnUp: 0.1, turnBack: 0.17, maxPath: 0.11, maxFlash: 0.2, minEnd: 0.14,
  };
  const FAMILY = {
    keep: [{}],
    quit: [{}],
    fade: [0.04, 0.07, 0.11, 0.17, 0.25].map((tau) => ({ tau })).concat([0.06, 0.1, 0.15, 0.2, 0.25, 0.3].map((tau) => ({ tau, hard: true }))),
    grow: [0.02, 0.05, 0.1, 0.18].map((tau) => ({ tau })),
    accel: [{}],
    steady: [{}],
    wait: [0.1, 0.15, 0.2, 0.25, 0.3].flatMap((wait) => [{ wait }, { wait, even: true }]),
  };
  const ENDS = [0.88, 0.94, 1, 1.06, 1.12];
  const FLASHES = [1, 2, 3].map((i) => i * GEO.table.flash);

  function shapes(id) {
    const [s, f] = id.split('-');
    return FAMILY[s].flatMap((a) => FAMILY[f].map((b) => {
      const law = makeLaw(s, f, { ...a, ...b });
      const run = tableDrop(law, 1), d = GEO.table.flash / 4;
      const marks = FLASHES.map((t) => {
        const p = at(run, t), a = at(run, t - d), b = at(run, t + d);
        return { x: p.x, y: p.y, vx: (b.x - a.x) / (2 * d), vy: (b.y - a.y) / (2 * d) };
      });
      return { law, run, marks, reach: push(law, GEO.table.fall) };
    }));
  }
  let CACHE = null;

  const heavy = (z2, tail) => 0.5 * (tail + 1) * Math.log(1 + z2 / tail); // forgiving of one bad mark

  function scoreShape(shape, end, line, flashes) {
    const v = shape.reach ? end / shape.reach : 0;
    const path = resample(shape.run.map((p) => ({ x: p.x * v, y: p.y })), TUNE.n);
    let d2 = 0;
    for (let i = 0; i < TUNE.n; i++) d2 += (path[i].x - line[i].x) ** 2 + (path[i].y - line[i].y) ** 2;
    d2 /= TUNE.n;
    let cost = 0.5 * TUNE.pathWeight * d2 / TUNE.pathSd ** 2, f2 = 0;
    if (flashes) for (let i = 0; i < 3; i++) {
      // A tap can be off in place, or a little early or late: late taps slide along the
      // ball's motion, so the allowance is wider that way and wider for a faster ball.
      const { x, y, vx, vy } = shape.marks[i], ex = flashes[i].x - x * v, ey = flashes[i].y - y;
      const speed = Math.hypot(vx * v, vy) || 1e-9, slide = (ex * vx * v + ey * vy) / speed, e = ex * ex + ey * ey;
      const spot = TUNE.flashSd ** 2, late = spot + (speed * TUNE.timeSd) ** 2;
      f2 += e / 3;
      cost += heavy(slide * slide / late + (e - slide * slide) / spot, TUNE.tail) + 0.5 * Math.log(late / spot);
    }
    return { cost, v, pathOff: Math.sqrt(d2), flashOff: Math.sqrt(f2) };
  }

  function rank(stroke, flashes) {
    CACHE = CACHE || LAWS.map((id) => ({ id, shapes: shapes(id) }));
    const line = resample(stroke, TUNE.n), reach = line[TUNE.n - 1].x;
    const rows = CACHE.map(({ id, shapes: family }) => {
      const ends = id.startsWith('quit') ? [0] : [...new Set(ENDS.map((k) => Math.max(TUNE.minEnd, reach * k)))];
      let best = null, sum = 0;
      const logs = [];
      for (const shape of family) for (const end of ends) {
        const s = scoreShape(shape, end, line, flashes);
        for (const k of TUNE.hands) logs.push(-s.cost / (k * k) - (flashes ? TUNE.marks : TUNE.pathWeight) * Math.log(k));
        if (!best || s.cost < best.cost) best = { ...s, law: shape.law };
      }
      const max = Math.max(...logs);
      for (const l of logs) sum += Math.exp(l - max);
      return { id, evidence: max + Math.log(sum / logs.length), best };
    });
    const max = Math.max(...rows.map((r) => r.evidence));
    const total = rows.reduce((s, r) => s + Math.exp(r.evidence - max), 0);
    for (const r of rows) r.p = Math.exp(r.evidence - max) / total;
    return rows.sort((a, b) => b.p - a.p);
  }

  function usable(stroke) {
    const line = (stroke || []).filter(good);
    return line.length >= 2 && lengths(line).pop() > 0.15 ? line : null;
  }

  /** Which laws could have drawn this line, before any timing is known. */
  function lineOnly(stroke) {
    const line = usable(stroke);
    if (!line) return [];
    return rank(line, null).filter((r) => r.p > 0.05 && r.best.pathOff < TUNE.maxPath).map((r) => r.id);
  }

  /** Reasons to refuse a drawing before asking which law it is: bad input, climbing, or turning back. */
  function turns(stroke, flashes) {
    const line = usable(stroke);
    if (!line || !flashes || flashes.length !== 3 || !flashes.every(good)) return 'input';
    let left = 0, up = 0, maxX = 0, minY = GEO.table.height; // how far the line ever turns back
    for (const p of resample(line, 80)) {
      maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y);
      left = Math.max(left, maxX - p.x); up = Math.max(up, p.y - minY);
    }
    return up > TUNE.turnUp ? 'up' : left > TUNE.turnBack ? 'back' : null;
  }

  /** status: 'law' (sure), 'pair' (two laws too close to call), 'unknown' (no law fits). */
  function infer({ stroke, flashes }) {
    const bad = turns(stroke, flashes);
    if (bad === 'input') return { status: 'unknown', reason: 'input', top: [] };
    const top = rank(usable(stroke), flashes).slice(0, 3).map((r) => ({ id: r.id, p: r.p, law: r.best.law, v: r.best.v, pathOff: r.best.pathOff, flashOff: r.best.flashOff }));
    const [a, b] = top;
    if (bad) return { status: 'unknown', reason: bad, top };
    if (a.pathOff > TUNE.maxPath || a.flashOff > TUNE.maxFlash) return { status: 'unknown', reason: 'nofit', top };
    if (a.p >= TUNE.sure) return { status: 'law', law: a.law, v: a.v, p: a.p, top };
    if (a.p + b.p >= TUNE.pair) return { status: 'pair', pair: [a, b], top };
    return { status: 'unknown', reason: 'many', top };
  }

  return {
    G, MPH, GEO, MASS, SIDEWAYS, FALLING, HIDDEN, NAMES, LAWS, TUNE,
    makeLaw, hide, push, pushRate, weight, weightRate, tableDrop, at, basketball, car, moon, jump, feather, hammer,
    along, nearestShare, resample, checkStroke, pinStart, cleanStroke, lineOnly, turns, infer, rank,
  };
});
