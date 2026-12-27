'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const WL = require('../app/engine.js'), U = require('../app/universe.js'), H = require('../app/ideas.js').H;
const near = (a, b, e) => assert.ok(Math.abs(a - b) <= e, `${a} is not within ${e} of ${b}`), box = { x0: -0.6, x1: 1.9, y1: 1.45 };
const drawn = (u, shake = 0) => U.table({ ...U.EARTH, ...u }, box).map((p, i) => ({ x: p.x + shake * Math.sin(i * 0.31), y: Math.max(0, p.y + shake * Math.cos(i * 0.23) - shake) }));

test('Earth, run in here, matches the main engine', () => {
  const g = WL.GEO.basketball, a = g.angle * Math.PI / 180, own = U.run(U.EARTH, { ...g.release, vx: g.speed * Math.cos(a), vy: g.speed * Math.sin(a) }), real = WL.basketball(WL.makeLaw('keep', 'accel')).run;
  for (const t of [0.2, 0.5, 0.8]) { near(WL.at(own, t).x, WL.at(real, t).x, 0.01); near(WL.at(own, t).y, WL.at(real, t).y, 0.01); }
});
test('each kind of path gets its plain name', () => {
  for (const [u, kind] of [[{}, 'earth'], [{ gy: -0.17 }, 'low'], [{ gy: -0.4 }, 'low'], [{ gy: -2.5 }, 'high'], [{ gy: -9 }, 'high'], [{ gy: 0 }, 'none'], [{ gy: 1 }, 'up'], [{ gx: -1.6, gy: -0.8 }, 'sideways'], [{ gy: -2, air: 8 }, 'air'], [{ wait: 0.25 }, 'late']]) for (const shake of [0, 0.012])
    assert.equal((U.solve(drawn(u, shake)) || {}).kind, kind, JSON.stringify([u, shake, U.solve(drawn(u, shake))]));
});
test('it recovers how strong the pull is', () => { for (const g of [0.1, 0.17, 0.4, 1, 2.5, 8]) { const got = -U.solve(drawn({ gy: -g })).u.gy; assert.ok(Math.abs(Math.log(got / g)) < 0.1, `${got} for ${g}`); } });
test('a scribble belongs to no universe', () => {
  assert.equal(U.solve(Array.from({ length: 40 }, (_, i) => ({ x: i % 8 < 4 ? 0.1 : 1.1, y: 0.8 - i * 0.02 }))), null);
  assert.equal(U.solve(Array.from({ length: 60 }, (_, i) => ({ x: 0.6 + 0.4 * Math.sin(i * 0.4) - 0.6 * (i === 0), y: 0.7 + 0.4 * Math.cos(i * 0.4) }))), null);
});
test('real places are only named when the pull is close', () => { assert.equal(U.like(0.17), 'the Moon'); assert.equal(U.like(0.4), 'Mars'); assert.equal(U.like(2.6), 'Jupiter'); assert.equal(U.like(1), undefined); assert.equal(U.like(6), undefined); });

/* ---------- The jump ---------- */
const OTHER = [...[-0.05, -0.17, -0.4, -1, -2.5, -8, -30].map((gy) => ({ gy })), ...[-3, -1, 1, 3].flatMap((gx) => [-2, -0.5].map((gy) => ({ gx, gy }))), ...[2, 8, 14].map((air) => ({ gy: -2, air })), ...[0.1, 0.35, 0.6].map((wait) => ({ wait }))], NEVER = [{ gy: 0 }, { gy: 0.3 }, { gy: 1 }, { gy: 20 }];
const pushes = (n = 30) => Array.from({ length: 23 }, (_, i) => (i + 1) * Math.PI / 48).flatMap((a) => Array.from({ length: n }, (_, k) => ({ x: Math.cos(a) * U.ARM * (k + 1) / n, y: Math.sin(a) * U.ARM * (k + 1) / n })));
test('the gap can be crossed in every kind of universe, without a perfect aim', () => {
  for (const d of [...OTHER, ...NEVER]) { const u = { ...U.EARTH, ...d }, hits = pushes().filter((p) => /across|floats/.test(U.leap(u, p).end)).length; assert.ok(hits >= 14, `${JSON.stringify(d)}: ${hits} of 690 pushes`); }
});
test('the same push clears the gap easily in low gravity and falls short in high gravity', () => {
  const push = pushes().find((p) => U.leap(U.EARTH, p).end === 'across'), x = (gy) => U.leap({ ...U.EARTH, gy }, push);
  assert.equal(x(-0.3).end, 'across'); assert.ok(x(-0.3).run.at(-1).x > 2 * U.GAP); assert.equal(x(-3).end, 'splash');
});
test('with no pull, or a pull upward, nobody comes back down', () => { for (const d of NEVER) { const u = { ...U.EARTH, ...d }; assert.equal(U.leap(u, { x: 0.8, y: 0.1 }).end, 'floats'); assert.equal(U.leap(u, { x: 0, y: 0.8 }).end, 'gone'); } });
test('a jump ends on the ground, on the same side, or in the water', () => {
  for (const p of pushes(8)) for (const gy of [-0.4, -1, -4]) {
    const { run, end } = U.leap({ ...U.EARTH, gy }, p), q = run.at(-1); if (end === 'across') { assert.ok(q.x >= U.GAP); assert.ok(q.y === 0 || q.x > 59); } else if (end === 'back') { assert.ok(q.x <= 0); assert.equal(q.y, 0); } else { assert.equal(end, 'splash'); assert.equal(q.y, -U.DEEP); }
    for (const r of run) assert.ok(r.y >= -1e-9 || (r.x >= 0 && r.x <= U.GAP), 'nobody walks through the wall'); }
});
/* ---------- What the paths on the screen show ---------- */
test('paths drop away as the line grows, and the ones left are the close ones', () => {
  const line = drawn({ gy: -0.4 }), left = (n) => U.fits(line.slice(0, Math.ceil(line.length * n))); let last = U.PATHS.length;
  assert.equal(left(0.02).length, last); for (const n of [0.3, 0.6, 1]) { const now = left(n).length; assert.ok(now <= last, `${now} after ${last}`); last = now; }
  assert.ok(last >= 1 && last <= 5, String(last)); assert.ok(left(1).some((i) => U.PATHS[i].u.gx === 0 && U.PATHS[i].u.gy === -0.45), 'the right one is never dropped');
});
