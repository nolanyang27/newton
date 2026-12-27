const test = require('node:test');
const assert = require('node:assert/strict');
const WL = require('../app/engine.js'), Net = require('../app/net.js');
const { makeSet, nonsense } = require('../app/practice.js');
const mark = (run) => [0.1, 0.2, 0.3].map((t) => WL.at(run, t));

test('a finished drawing gives chances that add up to one', () => {
  const run = WL.tableDrop(WL.makeLaw('keep', 'accel'), 2), r = Net.read(run, { flashes: mark(run) });
  assert.equal(r.p.length, 12);
  assert.ok(Math.abs(r.p.reduce((s, v) => s + v, 0) + r.none - 1) < 1e-5);
  assert.ok(r.p[0] > 0.9, `ours ${r.p[0]}`);
});

test('a clean drawing of every law is read as that law', () => {
  for (const id of WL.LAWS) {
    const run = WL.tableDrop(WL.makeLaw(...id.split('-')), id.startsWith('quit') ? 0 : id.startsWith('grow') ? 0.6 : 2.4);
    const r = Net.infer({ stroke: run, flashes: mark(run) });
    assert.equal(r.status, 'law', id); assert.equal(r.law.id, id);
  }
});

test('lines that loop, climb or turn back are refused', () => {
  const odd = nonsense(31, 100).filter((d) => Net.infer(d).status !== 'unknown');
  assert.ok(odd.length <= 5, `${odd.length} accepted`);
});

test('it reads simulated drawings at least as well as the older method', () => {
  const set = makeSet(424, 12, 'normal'), right = (f) => set.filter((d) => f(d) === d.id).length;
  assert.ok(right((d) => Net.infer(d).top[0].id) >= right((d) => WL.rank(d.stroke, d.flashes)[0].id));
});

test('universes: 400 spread evenly, all 12 laws, and the line rules most of them out', () => {
  const U = Net.UNIVERSES;
  assert.equal(U.length, 400);
  assert.equal(new Set(U.map((u) => u.lawId)).size, 12);
  assert.ok(U.every((u) => u.side >= 0 && u.side <= 1 && u.fall >= 0 && u.fall <= 1));
  const run = WL.tableDrop(WL.makeLaw('keep', 'accel'), 2), left = (o) => o.filter((v) => v >= 0.03).length;
  const start = Net.odds(Net.read(WL.pinStart(run.slice(0, 8)), { done: false })), line = Net.odds(Net.read(run)), all = Net.odds(Net.read(run, { flashes: mark(run) }));
  for (const o of [start, line, all]) { assert.equal(o.length, 400); assert.ok(Math.abs(Math.max(...o) - 1) < 1e-6 && Math.min(...o) >= 0); }
  assert.ok(left(start) > left(all), `${left(start)} then ${left(all)}`);
  U.forEach((u, i) => { if (all[i] >= 0.5) assert.equal(u.lawId, 'keep-accel'); });
});

test('bad input is refused, not guessed', () => {
  assert.equal(Net.infer({ stroke: [], flashes: [] }).status, 'unknown');
  assert.equal(Net.infer({ stroke: [{ x: 0, y: 1 }], flashes: null }).reason, 'input');
});
