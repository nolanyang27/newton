/* The physics and the marking behind the later steps: the free throw, the car, the throw around the Earth and the Moon.
   No drawing here, so all of it can be tested on its own. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'));
  else root.WLLessons = factory(root.WL);
})(typeof self !== 'undefined' ? self : this, function (WL) {
  'use strict';
  const G = WL.G, BALL = WL.GEO.basketball;

  /* ---------- Which way is it being pushed? ---------- */
  /** The free throw at time t: where it is and how it's moving. */
  function shotAt(t) {
    const a = BALL.angle * Math.PI / 180, vx = BALL.speed * Math.cos(a), vy = BALL.speed * Math.sin(a) - G * t;
    return { x: vx * t, y: BALL.release.y + BALL.speed * Math.sin(a) * t - G * t * t / 2, vx, vy };
  }
  const TOP = BALL.speed * Math.sin(BALL.angle * Math.PI / 180) / G; // when the shot is highest
  /** Let the ball go on from there with a steady push as strong as its weight, in the direction they drew (null: no push). */
  function pushed(from, push, seconds = 1.6) {
    const n = push ? Math.hypot(push.x, push.y) : 1, ax = push ? G * push.x / n : 0, ay = push ? G * push.y / n : 0, run = [];
    for (let i = 0; i <= seconds * 100; i++) {
      const t = i / 100, p = { t, x: from.x + from.vx * t + ax * t * t / 2, y: from.y + from.vy * t + ay * t * t / 2 };
      run.push(p); if (p.y < BALL.r) break;
    }
    return run;
  }
  const between = (a, b) => Math.acos(Math.max(-1, Math.min(1, (a.x * b.x + a.y * b.y) / (Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y))))) * 180 / Math.PI;
  /** What their arrow says. to: the way the real pull points. v: the way the ball is moving. */
  function readPush(push, to, v) {
    if (!push) return 'none';
    const off = between(push, to), along = between(push, v);
    if (off <= 25) return 'right';
    if (off >= 140) return 'against';
    return along < 50 && along < off ? 'along' : off <= 80 && along < 100 ? 'mix' : 'other';
  }

  /* ---------- Braking ----------
     x is where the front of the car is, in meters past the spot where the brakes come on. Speeds are in miles per hour. */
  const CAR = WL.GEO.car, MPH = 0.44704;
  const stopping = (mph) => (mph * MPH) ** 2 / (2 * CAR.brake), stopSeconds = (mph) => mph * MPH / CAR.brake;
  /** Before the brakes come on (t below 0) it just rolls. */
  const carAt = (mph, t) => { const s = Math.min(t, stopSeconds(mph)); return mph * MPH * s - (s > 0 ? CAR.brake * s * s / 2 : 0); };
  const speedAt = (mph, x) => (x <= 0 ? mph : mph * Math.sqrt(Math.max(0, 1 - x / stopping(mph))));
  /** known: how far the slower car went. put: where they stopped the car that goes twice as fast. */
  function readCar(put, known) { const k = put / known; return Math.abs(k - 4) <= 0.6 ? 'right' : Math.abs(k - 2) <= 0.35 ? 'double' : 'other'; }

  /* ---------- Throwing a ball around the Earth ----------
     Lengths in Earth radii. Speed 1 is just right for a circle at that height. */
  const LEDGE = 1.35;
  /** One throw, sideways from the ledge. fate: lands, circles (never lands) or leaves (never comes back). angle: how far round it got. */
  function toss(speed, r0 = LEDGE) {
    const v = Math.max(0, speed), run = [], dt = 0.004;
    let x = 0, y = r0, vx = v * Math.sqrt(1 / r0), vy = 0, t = 0, turned = 0, last = Math.PI / 2;
    const pull = () => { const r3 = Math.hypot(x, y) ** 3; return [-x / r3, -y / r3]; };
    let [ax, ay] = pull();
    for (let i = 0; i < 12000; i++) {
      if (i % 5 === 0) run.push({ t, x, y });
      vx += ax * dt / 2; vy += ay * dt / 2; x += vx * dt; y += vy * dt; [ax, ay] = pull(); vx += ax * dt / 2; vy += ay * dt / 2; t += dt;
      const a = Math.atan2(y, x); let d = last - a; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; turned += d; last = a;
      const r = Math.hypot(x, y);
      if (r <= 1) { run.push({ t, x: x / r, y: y / r }); return { fate: 'lands', run, seconds: t, angle: turned, speed }; }
      if (turned >= 2 * Math.PI) { run.push({ t, x, y }); return { fate: 'circles', run, seconds: t, angle: turned, speed }; }
      if (r > 9) return { fate: 'leaves', run, seconds: t, angle: turned, speed };
    }
    return { fate: v * v >= 2 ? 'leaves' : 'circles', run, seconds: t, angle: turned, speed };
  }

  /** Something going around the Earth, if the pull on it pointed the way they drew.
      The arrow turns with it: "forward" stays forward. angle: where it is, in degrees. way: 1 counterclockwise, -1 clockwise. */
  function circling(r0, angle, way, push, laps = 1) {
    const a0 = angle * Math.PI / 180, out = { x: Math.cos(a0), y: Math.sin(a0) }, on = { x: -out.y * way, y: out.x * way }, n = push ? Math.hypot(push.x, push.y) : 1;
    const po = push ? (push.x * out.x + push.y * out.y) / n : 0, pn = push ? (push.x * on.x + push.y * on.y) / n : 0, v = Math.sqrt(1 / r0), run = [], dt = 0.005, end = laps * 2 * Math.PI * r0 ** 1.5;
    let x = r0 * out.x, y = r0 * out.y, vx = v * on.x, vy = v * on.y;
    const pull = () => { const r = Math.hypot(x, y), ox = x / r, oy = y / r, k = 1 / (r * r); return [k * (po * ox - pn * oy * way), k * (po * oy + pn * ox * way)]; };
    let [ax, ay] = pull();
    for (let i = 0; i * dt <= end; i++) {
      if (i % 4 === 0) run.push({ t: i * dt, x, y });
      vx += ax * dt / 2; vy += ay * dt / 2; x += vx * dt; y += vy * dt; [ax, ay] = pull(); vx += ax * dt / 2; vy += ay * dt / 2;
      const r = Math.hypot(x, y); if (r < 1 || r > 9) { run.push({ t: (i + 1) * dt, x, y }); break; }
    }
    return { run, seconds: run[run.length - 1].t, out, on };
  }

  return { TOP, shotAt, pushed, readPush, stopping, stopSeconds, carAt, speedAt, readCar, LEDGE, toss, circling };
});
