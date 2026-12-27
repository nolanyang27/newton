const test = require('node:test');
const assert = require('node:assert/strict');
const WL = require('../app/engine.js');

const draw = (id, v, extra) => {
  const run = WL.tableDrop(WL.makeLaw(...id.split('-'), extra), v);
  return { stroke: run.map(({ x, y }) => ({ x, y })), flashes: [0.1, 0.2, 0.3].map((t) => WL.at(run, t)).map(({ x, y }) => ({ x, y })) };
};

test('a perfect drawing of each law is recognized', () => {
  for (const id of WL.LAWS) {
    const v = id.startsWith('grow') ? 0.8 : 2.2;
    const r = WL.infer(draw(id, v));
    assert.equal(r.status, 'law', `${id} -> ${r.status} ${r.top.map((t) => t.id + ':' + t.p.toFixed(2))}`);
    assert.equal(r.law.id, id);
  }
});

test('a parabola counts as our universe whatever its speed', () => {
  for (const v of [0.8, 1.5, 2.5, 3.5]) assert.equal(WL.infer(draw('keep-accel', v)).law?.id, 'keep-accel', `v=${v}`);
});

test('the same line with different timing gives a different law', () => {
  const d = draw('quit-accel', 0);
  const even = { stroke: d.stroke, flashes: [0.25, 0.5, 0.75].map((k) => ({ x: 0, y: 0.784 * (1 - k) })) };
  assert.equal(WL.infer(d).law.id, 'quit-accel');
  assert.equal(WL.infer(even).law.id, 'quit-steady');
});

test('a line alone leaves several laws open', () => {
  assert.ok(WL.lineOnly(draw('quit-accel', 0).stroke).length >= 2);
  assert.ok(WL.lineOnly(draw('keep-steady', 2).stroke).includes('grow-accel'));
});

test('a line that climbs or goes backward is not forced into a law', () => {
  const loop = Array.from({ length: 60 }, (_, i) => { const a = i / 59 * 2 * Math.PI; return { x: 0.4 + 0.3 * Math.sin(a), y: 0.784 + 0.25 * Math.sin(2 * a) - 0.784 * i / 59 }; });
  const back = Array.from({ length: 40 }, (_, i) => ({ x: -0.5 * i / 39, y: 0.784 * (1 - i / 39) }));
  const up = [{ x: 0, y: 0.784 }, { x: 0.3, y: 1.1 }, { x: 0.6, y: 1.1 }, { x: 0.9, y: 0 }];
  for (const stroke of [loop, back, up]) {
    const r = WL.infer({ stroke, flashes: [0.25, 0.5, 0.75].map((k) => WL.along(stroke, k)) });
    assert.equal(r.status, 'unknown');
  }
});

test('two laws that fit equally well give a pair, not a guess', () => {
  const a = draw('quit-accel', 0), b = draw('quit-steady', 0);
  const mid = { stroke: a.stroke, flashes: a.flashes.map((p, i) => ({ x: 0, y: (p.y + b.flashes[i].y) / 2 })) };
  let pairs = 0;
  for (let k = 0.2; k <= 0.8; k += 0.02) {
    const m = { stroke: a.stroke, flashes: a.flashes.map((p, i) => ({ x: 0, y: p.y * k + b.flashes[i].y * (1 - k) })) };
    if (WL.infer(m).status === 'pair') pairs++;
  }
  assert.ok(pairs > 0);
  assert.ok(mid);
});

test('checkStroke explains what is missing', () => {
  assert.equal(WL.checkStroke([]).ok, false);
  assert.equal(WL.checkStroke([{ x: 0, y: 0.78 }]).ok, false);
  assert.equal(WL.checkStroke([{ x: 0, y: 0.78 }, { x: 0.2, y: 0.6 }]).problem, 'floor');
  assert.equal(WL.checkStroke([{ x: 0.9, y: 0.4 }, { x: 1, y: 0 }]).problem, 'start');
  assert.equal(WL.checkStroke([{ x: 0.02, y: 0.76 }, { x: 0.2, y: 0.6 }, { x: 0.5, y: 0.03 }]).ok, true);
});

test('cleanStroke starts at the edge, ends on the floor and drops extra ink', () => {
  const s = WL.cleanStroke([{ x: 0.02, y: 0.76 }, { x: 0.2, y: 0.6 }, { x: 0.4, y: 0.05 }, { x: 0.45, y: -0.03 }, { x: 0.9, y: -0.03 }]);
  assert.deepEqual(s[0], { x: 0, y: 0.784 });
  assert.ok(Math.abs(s.at(-1).y) < 1e-9);
  assert.ok(s.at(-1).x < 0.5);
});

test('bad input never throws', () => {
  for (const stroke of [null, undefined, [], [{ x: NaN, y: 1 }], [{ x: 0, y: 0 }, { x: 0, y: 0 }]])
    assert.equal(WL.infer({ stroke, flashes: [] }).status, 'unknown');
});

test('a line that turns back on itself is turned away, with the reason', () => {
  const H = 0.784, wave = (f) => Array.from({ length: 80 }, (_, i) => f(i / 79));
  const zig = wave((s) => ({ x: 0.5 * s + 0.22 * Math.sin(12.566 * s), y: H * (1 - s) }));
  const loop = wave((s) => ({ x: 0.6 * s + 0.15 * Math.sin(6.283 * s), y: H * (1 - s) + 0.17 * (1 - Math.cos(12.566 * s)) * (s > 0.5) }));
  const f = (l) => [0.2, 0.5, 0.8].map((k) => WL.along(l, k));
  assert.deepEqual([WL.infer({ stroke: zig, flashes: f(zig) }).status, WL.infer({ stroke: zig, flashes: f(zig) }).reason], ['unknown', 'back']);
  assert.deepEqual([WL.infer({ stroke: loop, flashes: f(loop) }).status, WL.infer({ stroke: loop, flashes: f(loop) }).reason], ['unknown', 'up']);
});
