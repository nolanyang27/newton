/* The space between the 12 named laws. */
const test = require('node:test'), assert = require('node:assert/strict');
const WL = require('../app/engine.js');
const near = (a, b, e, what) => assert.ok(Math.abs(a - b) <= e, `${what || ''} ${a} is not within ${e} of ${b}`);

test('order 2 and order 1 are the two falling rules we already had', () => {
  for (const t of [0.05, 0.2, 0.4, 1.3]) {
    near(WL.weight(WL.makeLaw('keep', 'accel', { order: 2 + 1e-9 }), t), t * t / 2, 1e-6);
    near(WL.weight(WL.makeLaw('keep', 'accel', { order: 1 }), t), WL.weight(WL.makeLaw('keep', 'steady'), t), 1e-12);
  }
});
test('every order lands on the fourth flash from the table', () => {
  for (const order of [0.8, 1, 1.5, 2, 3]) for (const wait of [0, 0.2]) {
    const run = WL.tableDrop(WL.makeLaw('keep', 'accel', { order, wait }), 2);
    near(run.at(-1).t, 0.4, 1e-9); near(run.at(-1).y, 0, 1e-9); near(run.at(-1).x, 0.8, 1e-9);
  }
});
test('a push that fades more suddenly gets closer to one that stops all at once', () => {
  const at = (extra) => WL.push(WL.makeLaw('fade', 'accel', { tau: 0.2, ...extra }), 0.4);
  near(at({ drop: 1.000001 }), at({}), 1e-4);
  assert.ok(at({ drop: 1 }) < at({ drop: 3 }) && at({ drop: 3 }) < at({ hard: true }));
  near(at({ drop: 60 }), at({ hard: true }), 0.004);
});
test('speed left is the slope of distance covered, for every sideways rule', () => {
  for (const law of [['keep'], ['fade', { tau: 0.2 }], ['fade', { tau: 0.25, drop: 3 }], ['grow', { tau: 0.1 }], ['quit']].map(([s, x]) => WL.makeLaw(s, 'accel', x)))
    for (const t of [0.05, 0.15, 0.3]) near((WL.push(law, t + 1e-4) - WL.push(law, t - 1e-4)) / 2e-4, WL.pushRate(law, t), 2e-3, law.id);
});
test('the same ball rolled twice as fast: a set time, a set distance, or longer', () => {
  const reach = (lasts, speed) => WL.tableDrop(WL.makeLaw('fade', 'accel', { tau: 0.05, lasts }), 2, 80, { speed }).at(-1).x;
  near(reach(0, 2) / reach(0, 1), 2, 1e-6);
  near(reach(-1, 2) / reach(-1, 1), 1, 1e-3);
  assert.ok(reach(1, 2) / reach(1, 1) > 3);
});
test('from a table twice as high, our ball takes 1.41 times as long and one that falls at one speed takes twice as long', () => {
  const time = (f) => WL.tableDrop(WL.makeLaw('keep', f), 2, 80, { height: 1.568 }).at(-1).t;
  near(time('accel'), 0.4 * Math.SQRT2, 1e-9); near(time('steady'), 0.8, 1e-9);
});
test('speed that holds things up changes a faster ball but not the one that was drawn', () => {
  const law = WL.makeLaw('keep', 'accel', { hold: 1, speed: 2 }), drop = (speed) => WL.tableDrop(law, 2, 80, { speed }).at(-1).t;
  near(drop(1), 0.4, 1e-9); near(drop(2), 0.8, 1e-9);
  assert.equal(WL.moon(law).outcome, 'broken');
});
test('the Moon between orders: the memory sum meets Newton at 2 and Aristotle at 1', () => {
  const moon = (s, order) => WL.moon(WL.makeLaw(s, 'accel', { order, tau: 0.15 }));
  assert.equal(moon('keep', 2.00001).outcome, 'kept');
  near(moon('fade', 2.00001).days, moon('fade', 2).days, 0.05);
  near(moon('keep', 1.00001).days, WL.moon(WL.makeLaw('keep', 'steady')).days, 0.05);
  assert.equal(moon('keep', 1.99).outcome, 'broken');
  assert.equal(moon('keep', 1.5).kind, 'left');
});
