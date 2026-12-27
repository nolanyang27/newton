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
