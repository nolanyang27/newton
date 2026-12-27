'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const Ideas = require('../app/ideas.js'), H = Ideas.H;
const line = (f) => Array.from({ length: 41 }, (_, i) => { const [x, y] = f(i / 40); return { x, y: y * H }; });
const SHAPES = {
  right: (s) => [0.7 * s, 1 - s * s], stops: (s) => [0.01 * s, 1 - s], steady: (s) => [0.7 * s, 1 - s], swoop: (s) => [0.9 * s, (1 - s) ** 2],
  runsout: (s) => [0.6 * (1 - (1 - s) ** 2.2), 1 - s ** 2.2], waits: (s) => (s < 0.35 ? [1.2 * s, 1] : [1.2 * s, 1 - ((s - 0.35) / 0.65) ** 1.6]),
};
test('a clean drawing of each idea is read as that idea', () => { for (const [idea, f] of Object.entries(SHAPES)) assert.equal(Ideas.read(line(f)).idea, idea); });
test('the chances add up to one', () => { for (const f of Object.values(SHAPES)) assert.ok(Math.abs(Object.values(Ideas.read(line(f)).chance).reduce((a, b) => a + b) - 1) < 1e-9); });
test('the ball rides their own line, from the table to the floor, and never backward', () => {
  for (const f of Object.values(SHAPES)) { const r = Ideas.read(line(f)), at = Ideas.ride(r.stroke, r.law); let last = at(0); assert.ok(Math.abs(last.y - H) < 0.02); for (let t = 0.02; t <= 0.4; t += 0.02) { const p = at(t); assert.ok(p.y <= last.y + 1e-6); last = p; } assert.ok(at(0.4).y < 0.03); }
});
test('the pen can only go down and forward', () => {
  let l = [{ x: 0, y: H }]; for (const p of [{ x: 0.2, y: 0.9 }, { x: 0.3, y: 0.5 }, { x: 0.05, y: 0.6 }, { x: 0.4, y: -1 }]) l.push(Ideas.follow(l, p));
  for (let i = 1; i < l.length; i++) { assert.ok(l[i].y <= l[i - 1].y && l[i].y >= 0); assert.ok(l[i].x >= l[i - 1].x - 0.04 - 1e-9); }
});
test('a scribble is told apart from a shaky line', () => {
  assert.equal(Ideas.wild(Array.from({ length: 25 }, (_, i) => ({ x: i % 2 ? 0.7 : 0.05, y: 0.78 - i * 0.03 }))), true);
  assert.equal(Ideas.wild(line(SHAPES.right).map((p, i) => ({ x: p.x + 0.004 * (i % 2), y: p.y }))), false);
});
