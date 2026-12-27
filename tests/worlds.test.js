const test = require('node:test');
const assert = require('node:assert/strict');
const WL = require('../app/engine.js');

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} got ${a}, wanted ${b} +/- ${tol}`);
const law = (sideways, falling, extra) => WL.makeLaw(sideways, falling, extra);

test('table drop under the correct law lands after 0.4 s on a parabola', () => {
  const run = WL.tableDrop(law('keep', 'accel'), 2);
  const end = run.at(-1);
  near(end.t, 0.4, 0.002);
  near(end.x, 0.8, 0.005);
  near(end.y, 0, 0.002);
  const mid = WL.at(run, 0.2);
  near(mid.y, 0.784 - 0.5 * 9.8 * 0.04, 0.002);
});

test('table drop where weight sets one speed is a straight line', () => {
  const run = WL.tableDrop(law('keep', 'steady'), 2);
  for (const p of run) near(p.y, 0.784 * (1 - p.x / 0.8), 0.002);
});

test('cartoon cliff table drop goes flat, then straight down', () => {
  const run = WL.tableDrop(law('fade', 'wait', { hard: true, tau: 0.2, wait: 0.2 }), 3);
  near(WL.at(run, 0.19).y, 0.784, 1e-6);
  near(WL.at(run, 0.25).x, 0.6, 0.005);
  near(run.at(-1).x, 0.6, 0.005);
});

test('every law id has a name and both rules explained', () => {
  assert.equal(WL.LAWS.length, 12);
  for (const id of WL.LAWS) {
    const [s, f] = id.split('-');
    assert.ok(WL.NAMES[id] && WL.SIDEWAYS[s] && WL.FALLING[f], id);
  }
});

test('basketball: the reference shot goes in under the correct law', () => {
  const r = WL.basketball(law('keep', 'accel'));
  assert.equal(r.kind, 'in');
  assert.equal(r.outcome, 'kept');
});

test('basketball: simulated flight matches the textbook formula', () => {
  const r = WL.basketball(law('keep', 'accel'), { angle: 60, speed: 6 });
  const a = Math.PI / 3, p = r.run[40];
  near(p.x, 6 * Math.cos(a) * p.t, 1e-6);
  near(p.y, 2.1 + 6 * Math.sin(a) * p.t - 4.9 * p.t * p.t, 1e-6);
});

test('basketball: every wrong law breaks the reference shot', () => {
  for (const id of WL.LAWS.filter((i) => i !== 'keep-accel')) {
    assert.equal(WL.basketball(law(...id.split('-'))).outcome, 'broken', id);
  }
});

test('basketball: straight-line shot never comes down when weight sets one speed', () => {
  assert.equal(WL.basketball(law('keep', 'steady')).kind, 'never');
});

test('basketball: the ball drops from the hand when motion quits', () => {
  const r = WL.basketball(law('quit', 'accel'));
  near(r.run.at(-1).x, 0, 1e-9);
  assert.equal(r.kind, 'short');
});

test('basketball: a cartoon universe can still score with its own aim', () => {
  const l = law('fade', 'accel', { hard: true, tau: 0.5 });
  let scored = false;
  for (let angle = 20; angle <= 80 && !scored; angle += 1)
    for (let speed = 3; speed <= 16 && !scored; speed += 0.1)
      scored = WL.basketball(l, { angle, speed }).kind === 'in';
  assert.ok(scored);
});

test('car: real brakes stop at the Highway Code distances, 14 m and 55 m', () => {
  const r = WL.car(law('keep', 'accel'));
  near(r.cars[0].stop, 14, 0.5);
  near(r.cars[1].stop, 55, 0.5);
  near(r.cars[1].stop / r.cars[0].stop, 4, 0.01);
  assert.equal(r.outcome, 'kept');
});

test('car: brakes that set a speed never stop it', () => {
  const r = WL.car(law('keep', 'steady'));
  assert.equal(r.cars[1].stop, null);
  assert.equal(r.outcome, 'broken');
});

test('car: a push that runs out makes distance grow only in step with speed', () => {
  const r = WL.car(law('fade', 'steady', { hard: true, tau: 0.3 }), { brakes: 0 });
  near(r.cars[1].stop / r.cars[0].stop, 2, 0.02);
});

test('car: a car whose motion quits stops on the spot', () => {
  assert.equal(WL.car(law('quit', 'accel')).cars[1].stop, 0);
});

test('car: a growing push never stops', () => {
  assert.equal(WL.car(law('grow', 'steady')).cars[0].stop, null);
});

test('moon: the correct law brings it back round after one orbit', () => {
  const r = WL.moon(law('keep', 'accel'));
  near(r.days, 27.45, 0.1);
  near(r.run.at(-1).x, 1, 0.01);
  near(r.run.at(-1).y, 0, 0.01);
  for (const p of r.run) near(Math.hypot(p.x, p.y), 1, 0.01);
  assert.equal(r.outcome, 'kept');
});

test('moon: with its motion gone it falls to Earth in about 4.8 days', () => {
  for (const s of ['quit', 'fade']) {
    const r = WL.moon(law(s, 'accel'));
    assert.equal(r.kind, 'hit');
    near(r.days, 4.8, 0.1, s);
  }
});

test('moon: it leaves when weight can only set a speed, or the push grows', () => {
  assert.equal(WL.moon(law('keep', 'steady')).kind, 'left');
  assert.equal(WL.moon(law('grow', 'accel')).kind, 'left');
});

test('moon: a law where weight only waits a moment keeps its Moon', () => {
  assert.equal(WL.moon(law('keep', 'wait')).outcome, 'kept');
});

test('only the correct law keeps all three worlds', () => {
  for (const id of WL.LAWS) {
    const l = law(...id.split('-'));
    const kept = ['basketball', 'car', 'moon'].filter((w) => WL[w](l).outcome === 'kept').length;
    assert.equal(kept === 3, id === 'keep-accel', `${id} kept ${kept}`);
  }
});

test('runs never contain broken numbers', () => {
  for (const id of WL.LAWS) {
    const l = law(...id.split('-'));
    for (const p of [...WL.tableDrop(l, 2), ...WL.basketball(l).run, ...WL.moon(l).run, ...WL.car(l).cars.flatMap((c) => c.run)])
      assert.ok(Object.values(p).every((v) => typeof v !== 'number' || Number.isFinite(v)), id);
  }
});

test('moon: a Moon that hangs still has not kept its orbit', () => {
  for (const id of ['quit-steady', 'fade-steady']) {
    const r = WL.moon(law(...id.split('-')));
    assert.equal(r.kind, 'still', id);
    assert.equal(r.outcome, 'broken', id);
    assert.ok(r.turned < 5, id);
  }
  near(WL.moon(law('keep', 'accel')).turned, 360, 2);
});

test('basketball: a made shot reports when it crosses the rim', () => {
  const r = WL.basketball(law('keep', 'accel'));
  near(WL.at(r.run, r.made).y, 3.05, 0.01);
  assert.equal(WL.basketball(law('quit', 'accel')).made, null);
});

test('every law gets a true sentence in every world', () => {
  const W = require('../app/words.js');
  for (const id of WL.LAWS) for (const w of ['basketball', 'car', 'moon']) {
    const l = law(...id.split('-')), r = WL[w](l), [ask, line] = W.RESULT[w](l, r);
    assert.ok(ask && line && !/undefined|NaN/.test(ask + line), `${id} ${w}`);
    if (w === 'moon') assert.equal(/comes back around|stays up/.test(ask), r.outcome === 'kept', `${id}: ${ask}`);
    if (w === 'basketball') assert.equal(ask === 'It goes in', r.outcome === 'kept', id);
  }
});
