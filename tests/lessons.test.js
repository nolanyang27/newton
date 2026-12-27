'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const WL = require('../app/engine.js'), L = require('../app/lessons.js');
const near = (a, b, e) => assert.ok(Math.abs(a - b) <= e, `${a} is not within ${e} of ${b}`);

test('a straight-down push carries the free throw into the hoop', () => {
  const hoop = WL.GEO.basketball.hoop, run = L.pushed(L.shotAt(L.TOP), { x: 0, y: -3 });
  const i = run.findIndex((p) => p.y <= hoop.y), p = run[i];
  near(p.x, hoop.x, 0.06);
});
test('no push means a straight line at one speed', () => {
  const from = L.shotAt(0.2), run = L.pushed(from, null, 1);
  for (const p of run) { near(p.x, from.x + from.vx * p.t, 1e-9); near(p.y, from.y + from.vy * p.t, 1e-9); }
});
test('the arrow at the top of a shot is read as the idea behind it', () => {
  const top = L.shotAt(L.TOP), down = { x: 0, y: -1 }, read = (x, y) => L.readPush(x === null ? null : { x, y }, down, { x: top.vx, y: top.vy });
  near(top.vy, 0, 1e-9);
  assert.equal(read(0, -1), 'right'); assert.equal(read(0.3, -1), 'right'); assert.equal(read(1, 0), 'along'); assert.equal(read(1, 0.3), 'along');
  assert.equal(read(0, 1), 'against'); assert.equal(read(1, -1), 'mix'); assert.equal(read(-1, 0), 'other'); assert.equal(read(null), 'none');
});
test('the arrow on the way up and on the way down', () => {
  const up = L.shotAt(0.15), late = L.shotAt(L.TOP + 0.25), read = (s, x, y) => L.readPush({ x, y }, { x: 0, y: -1 }, { x: s.vx, y: s.vy });
  assert.equal(read(up, 0, -1), 'right'); assert.equal(read(up, up.vx, up.vy), 'along'); assert.equal(read(late, 0, -1), 'right'); assert.equal(read(late, late.vx, late.vy), 'along');
});
test('twice the speed takes four times as far and twice as long to stop', () => {
  near(L.stopping(60) / L.stopping(30), 4, 1e-9); near(L.stopSeconds(60) / L.stopSeconds(30), 2, 1e-9);
  WL.GEO.car.speeds.forEach((mph, i) => near(L.stopping(mph), WL.GEO.car.marks[i], 0.3)); near(L.carAt(60, 99), L.stopping(60), 1e-9);
});
test('where the 30 car has stopped, the 60 car is still going 52, and later 30', () => {
  const line = L.stopping(30); near(L.speedAt(60, line), 51.96, 0.01); near(L.speedAt(60, 3 * line), 30, 1e-6); near(L.speedAt(60, 4 * line), 0, 1e-6); assert.equal(L.speedAt(60, -5), 60);
  const t = 1.1, x = L.carAt(60, t); near(L.speedAt(60, x), (L.carAt(60, t + 1e-4) - L.carAt(60, t - 1e-4)) / 2e-4 / 0.44704, 0.01); // the sign shows the speed it really moves at
});
test('the car answer: four times is right, twice is its own mistake', () => { const d = L.stopping(30); for (const [k, id] of [[4, 'right'], [3.5, 'right'], [2, 'double'], [3, 'other'], [1.2, 'other'], [5.2, 'other']]) assert.equal(L.readCar(k * d, d), id); });
test('a throw around the Earth lands, circles or leaves', () => {
  assert.equal(L.toss(0.4).fate, 'lands'); assert.equal(L.toss(0.9).fate, 'lands'); assert.equal(L.toss(1).fate, 'circles'); assert.equal(L.toss(1.2).fate, 'circles'); assert.equal(L.toss(1.5).fate, 'leaves');
  assert.ok(L.toss(0.8).angle > L.toss(0.5).angle, 'a faster throw gets farther round');
  for (const p of L.toss(1).run) near(Math.hypot(p.x, p.y), L.LEDGE, 1e-3);
  // the slowest throw that never lands: its lowest point just clears the ground
  const q = Math.sqrt(2 / (L.LEDGE + 1)); assert.equal(L.toss(q * 0.99).fate, 'lands'); assert.equal(L.toss(q * 1.01).fate, 'circles');
});
test('pulled toward the Earth, the Moon stays on its circle; with no pull it goes straight', () => {
  const at = (a) => ({ x: -Math.cos(a * Math.PI / 180), y: -Math.sin(a * Math.PI / 180) });
  for (const way of [1, -1]) for (const p of L.circling(1.7, 50, way, at(50)).run) near(Math.hypot(p.x, p.y), 1.7, 2e-3);
  const free = L.circling(1.7, 50, 1, null).run, a = free[0], b = free.at(-1), m = free[Math.floor(free.length / 2)];
  near((b.x - a.x) * (m.y - a.y) - (b.y - a.y) * (m.x - a.x), 0, 1e-6);
});
test('pushed forward or outward, it leaves its circle', () => {
  for (const way of [1, -1]) { const c = L.circling(1.7, 50, way, null); for (const push of [c.on, c.out]) { const r = L.circling(1.7, 50, way, push).run.at(-1); assert.ok(Math.hypot(r.x, r.y) > 3); } }
});
