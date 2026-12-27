/* The reader's promises, on simulated drawings. The scored comparison is tests/curves.js. */
const test = require('node:test'), assert = require('node:assert/strict');
const WL = require('../app/engine.js'), Reader = require('../app/reader.js'), Net = require('../app/net.js');
const draw = (law, v) => { const run = WL.tableDrop(law, v), stroke = WL.cleanStroke(run.map(({ x, y }) => ({ x, y }))); return { stroke, flashes: [0.1, 0.2, 0.3].map((t) => WL.at(run, t)) }; };
const settle = (d) => Reader.settle(Net.infer(d), Reader.read(d));
const ours = draw(WL.makeLaw('keep', 'accel'), 2);

test('our own law drawn cleanly is called ours, at any speed', () => { for (const v of [1, 1.5, 2, 2.6, 3]) { const q = settle(draw(WL.makeLaw('keep', 'accel'), v)); assert.equal(q.status, 'law'); assert.equal(q.law.id, 'keep-accel', `at ${v} m/s`); } });
test('a ball that keeps half its sideways speed is not called ours', () => {
  const run = Array.from({ length: 81 }, (_, i) => { const s = i / 80; return { t: 0.4 * s, x: 0.9 * (s - 0.25 * s * s) / 0.75, y: 0.784 * (1 - s * s) }; });
  const d = { stroke: WL.cleanStroke(run), flashes: [0.1, 0.2, 0.3].map((t) => WL.at(run, t)) }, q = settle(d);
  if (q.status === 'law') assert.notEqual(q.law.id, 'keep-accel'); else assert.equal(q.status, 'pair');
  const [lo, , hi] = q.look.kept; assert.ok(lo < 0.62 && hi > 0.4, `kept ${q.look.kept}`);
});
test('no possible universe goes by our name unless it is ours', () => {
  for (const [law, v] of [[WL.makeLaw('keep', 'accel', { order: 2.6 }), 2], [WL.makeLaw('keep', 'steady', { order: 1.6 }), 2], [WL.makeLaw('keep', 'accel'), 2]])
    for (const l of Reader.sample(Reader.read(draw(law, v)), 200, { seed: 3 })) if (l.id === 'keep-accel') { assert.equal(l.order, 2); assert.equal(l.sideways, 'keep'); assert.equal(l.kind, Reader.OURS); }
});
test('bands are in order and shares stay between 0 and 1', () => {
  const r = Reader.read(ours);
  for (const b of [...r.side, ...r.fall]) { assert.ok(b[0] <= b[1] && b[1] <= b[2]); assert.ok(b[0] >= 0 && b[2] <= 1); }
  assert.ok(Math.abs(r.kinds.reduce((a, b) => a + b, 0) - 1) < 1e-6);
});
test('a cleanly drawn Ramp falls at one steady speed, not nearly one', () => {
  for (let v = 1.2; v < 2.9; v += 0.1) { const q = settle(draw(WL.makeLaw('keep', 'steady'), v)); assert.equal(q.law.id, 'keep-steady'); assert.equal(q.law.order, 1, `order ${q.law.order} at ${v} m/s`); assert.equal(q.exact, true, `not named outright at ${v} m/s`); }
});
test('a fall that truly slows down keeps its own order', () => {
  const s = 0.4, run = Array.from({ length: 81 }, (_, i) => { const u = i / 80; return { t: s * u, x: 0.8 * u, y: 0.784 * (1 - u ** 1.35) }; }), q = settle({ stroke: WL.cleanStroke(run), flashes: [0.1, 0.2, 0.3].map((t) => WL.at(run, t)) });
  assert.notEqual((q.law || q.pair.find((p) => p.law.falling === 'steady').law).order, 1);
});
test('the same drawing always gives the same answer', () => { const a = settle(ours), b = settle(ours); assert.deepEqual(a.law, b.law); assert.deepEqual(a.pool, b.pool); });
test('a second line narrows down what speed does', () => {
  const law = WL.makeLaw('fade', 'accel', { tau: 0.12, lasts: -1 }); law.speed = 2; const d = draw(law, 2), stroke = WL.cleanStroke(WL.tableDrop(law, 2, 80, Reader.SETUPS[1]));
  const before = Reader.read(d), after = Reader.read({ ...d, second: { setup: 1, stroke } }); assert.ok(after.lasts[0] > before.lasts[0], `${before.lasts} then ${after.lasts}`);
});
test('broken input never throws', () => { for (const stroke of [[{ x: 0, y: 0.784 }, { x: 0, y: 0 }], [{ x: 0, y: 0.784 }, { x: 0, y: 0.784 }], ours.stroke.slice(0, 2)]) { const r = Reader.read({ stroke, flashes: [] }); assert.ok(r.kinds.every(Number.isFinite)); Reader.sample(r, 20).forEach((l) => assert.ok(Number.isFinite(WL.push(l, 0.4)))); } });
