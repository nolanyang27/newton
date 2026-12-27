const test = require('node:test');
const assert = require('node:assert/strict');
const WL = require('../app/engine.js');
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} got ${a}, wanted ${b} +/- ${tol}`);
const ours = WL.makeLaw('keep', 'accel');
const ALL = ['basketball', 'car', 'moon', 'jump', 'feather', 'hammer'];

test('a hidden rule gives the law its own id and name, and leaves the table drop alone', () => {
  for (const [rule, amount] of [['carry', 0], ['heavy', 0.25], ['curl', 0.8], ['out', 60]]) {
    const law = WL.hide(ours, rule, amount);
    assert.equal(law.id, `keep-accel-${rule}`);
    assert.ok(WL.NAMES[law.id]);
    assert.equal(law.hidden[rule], amount);
    assert.deepEqual(WL.tableDrop(law, 2), WL.tableDrop(ours, 2));
  }
  assert.equal(ours.hidden, null);
  assert.equal(WL.LAWS.length, 12);
});

test('our universe keeps all six worlds', () => {
  for (const w of ALL) assert.equal(WL[w](ours).outcome, 'kept', w);
});

test('each hidden rule breaks its own world, and the others only where it applies', () => {
  const broken = { carry: ['jump'], heavy: ['basketball', 'moon', 'feather'], curl: ['moon', 'hammer'], out: ['hammer'] };
  const amounts = { carry: [0, 0.2, 0.45], heavy: [0.08, 0.25, 1], curl: [0.15, 0.5, 1, 2], out: [25, 60, 90, 120] };
  for (const rule of Object.keys(broken)) for (const k of amounts[rule]) {
    const law = WL.hide(ours, rule, k);
    assert.deepEqual(ALL.filter((w) => WL[w](law).outcome === 'broken'), broken[rule], `${rule} ${k}`);
  }
});

test('jump: standing still in the air while the equator turns leaves you about 282 m west', () => {
  const r = WL.jump(WL.hide(ours, 'carry', 0));
  near(r.seconds, 0.606, 0.002);
  near(r.shift, -282, 1);
  near(r.run.at(-1).x, r.shift, 1e-6);
  near(Math.max(...r.run.map((p) => p.y)), 0.45, 0.002);
  assert.equal(WL.jump(ours).shift, 0);
});

test('feather: both land together on the Moon after about 1.4 s; if heavier fell faster the hammer would win', () => {
  const a = WL.feather(ours), b = WL.feather(WL.hide(ours, 'heavy', 0.25));
  near(a.heavy.seconds, 1.405, 0.005);
  near(a.gap, 0, 1e-9);
  assert.ok(b.gap > 0.5, `gap ${b.gap}`);
  near(b.heavy.run.at(-1).y, 0, 1e-6);
});

test('hammer: a straight release lands about 86 m out inside the sector', () => {
  const r = WL.hammer(ours), end = r.run.at(-1);
  near(Math.hypot(end.x, end.y), 86, 2);
  near(end.z, 0, 0.01);
  assert.equal(r.kind, 'in');
});

test('hammer: if motion remembered its curve, the hammer would circle back to the thrower', () => {
  const r = WL.hammer(WL.hide(ours, 'curl', 1));
  assert.equal(r.kind, 'circles');
  for (const p of r.run) near(Math.hypot(p.x, p.y), 1.8, 0.02);
});

test('hammer: if it flew outward, it would leave the sector at that angle', () => {
  const r = WL.hammer(WL.hide(ours, 'out', 90)), end = r.run.at(-1);
  near(end.x, 0, 0.01);
  assert.ok(end.y < -80);
  assert.equal(r.kind, 'wide');
});

test('moon: if heavier fell faster, the Moon would hit Earth within hours', () => {
  const r = WL.moon(WL.hide(ours, 'heavy', 0.25));
  assert.equal(r.kind, 'hit');
  assert.ok(r.days < 0.1, `${r.days} days`);
});

test('hidden runs never contain broken numbers', () => {
  for (const [rule, k] of [['carry', 0], ['heavy', 1], ['heavy', 3], ['curl', 0.15], ['curl', 3], ['out', 90]]) {
    const l = WL.hide(ours, rule, k);
    for (const p of [...WL.basketball(l).run, ...WL.moon(l).run, ...WL.jump(l).run, ...WL.hammer(l).run, ...WL.feather(l).heavy.run, ...WL.feather(l).light.run])
      assert.ok(Object.values(p).every(Number.isFinite), `${rule} ${k}`);
  }
});

/* ---------- questions ---------- */
const Ask = require('../app/ask.js');
const { rng } = require('../app/practice.js');
const wobble = (pts, r, sd) => { const a = r.n() * sd, b = r.n() * sd, c = r.in(0.6, 1.6), q = r.in(0, 6); return pts.map((p, i) => { const s = i / (pts.length - 1), g = Math.sin(6.283 * c * s + q) - Math.sin(q); return { x: p.x + a * g * Math.min(1, s * 5), y: p.y + b * g * Math.min(1, s * 5) }; }); };
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));

test('runner: a forward curve is right, straight down or backward is Left Behind', () => {
  const r = rng(7);
  const drop = (reach) => wobble(range(40, (s) => ({ x: reach * s, y: 1.225 * (1 - s * s) })), r, 0.03);
  for (const x of [0.9, 1.5, 2.4]) for (let i = 0; i < 20; i++) assert.equal(Ask.read('runner', drop(x)).rule, null, `reach ${x}`);
  for (const x of [-0.8, 0, 0.3]) for (let i = 0; i < 20; i++) assert.equal(Ask.read('runner', drop(x)).rule, 'carry', `reach ${x}`);
  near(Ask.read('runner', drop(0.3)).amount, 0.2, 0.08);
  assert.equal(Ask.read('runner', drop(-0.8)).amount, 0);
});

test('weights: the same height is right, higher up is Heavy First, with a strength that matches the tap', () => {
  assert.equal(Ask.read('weights', 0.05).rule, null);
  assert.equal(Ask.read('weights', 0.35).rule, null);
  const r = Ask.read('weights', 4.9 / 2);
  assert.equal(r.rule, 'heavy');
  near(r.amount, 0.252, 0.005);
  const top = Ask.read('weights', 4.9);
  assert.ok(Number.isFinite(top.amount) && top.amount <= 2);
});

test('string: straight on is right, a curl or an outward line gets its own rule', () => {
  const r = rng(11);
  const line = (deg, len) => wobble(range(40, (s) => ({ x: 1 + len * s * Math.sin(deg * Math.PI / 180), y: len * s * Math.cos(deg * Math.PI / 180) })), r, 0.03);
  const curl = (q, len) => wobble(range(40, (s) => ({ x: 1 - (1 - Math.cos(q * len * s)) / q, y: Math.sin(q * len * s) / q })), r, 0.03);
  for (let i = 0; i < 20; i++) {
    for (const len of [1.2, 2.2]) {
      assert.equal(Ask.read('string', line(0, len)).rule, null, `straight ${len}`);
      assert.equal(Ask.read('string', line(90, len)).rule, 'out');
      assert.equal(Ask.read('string', line(45, len)).rule, 'out');
    }
    assert.equal(Ask.read('string', curl(0.9, 2)).rule, 'curl');
    assert.equal(Ask.read('string', curl(0.5, 2)).rule, 'curl');
  }
  near(Ask.read('string', curl(0.8, 2)).amount, 0.8, 0.15);
  near(Ask.read('string', line(60, 2)).amount, 60, 6);
});

test('an unusable answer asks again instead of guessing', () => {
  assert.equal(Ask.read('string', [{ x: 1, y: 0 }]).ok, false);
  assert.equal(Ask.read('runner', range(20, (s) => ({ x: s, y: 1.225 - 0.2 * s }))).ok, false); // never reaches the floor
  const loop = range(60, (s) => ({ x: 1 + 0.8 * Math.sin(9 * s), y: 0.8 * (1 - Math.cos(9 * s)) }));
  assert.equal(Ask.read('string', loop.reverse()).ok, false);
});

test('starting odds match the published rates', () => {
  const p = Ask.odds([], {});
  near(p.runner, 0.4, 0.02); near(p.weights, 0.65, 0.02); near(p.string, 0.5, 0.02);
});

test('what they drew changes which question comes first', () => {
  assert.equal(Ask.next(['keep-accel'], {}).scene, 'weights');
  assert.equal(Ask.next(['fade-wait', 'keep-accel'], {}).scene, 'string');
  assert.equal(Ask.next(['keep-steady', 'keep-accel'], {}).scene, 'weights');
});

test('never repeats a question, stops after two or at the first wrong rule', () => {
  const first = Ask.next(['keep-accel'], {}).scene;
  const second = Ask.next(['keep-accel'], { [first]: null }).scene;
  assert.notEqual(first, second);
  assert.equal(Ask.next(['keep-accel'], { [first]: null, [second]: null }), null);
  assert.equal(Ask.next(['keep-accel'], { [first]: 'heavy' }), null);
});

test('played back, each answer shows the law it stands for', () => {
  const a = Ask.play('runner', ours), b = Ask.play('runner', WL.hide(ours, 'carry', 0));
  near(a.run.at(-1).x, 1.5, 1e-9); near(b.run.at(-1).x, 0, 1e-9); near(a.run.at(-1).y, 0, 1e-9);
  const c = Ask.play('weights', WL.hide(ours, 'heavy', 0.252));
  near(WL.at(c.light, 1).y, 2.45, 0.02); near(WL.at(c.heavy, 1).y, 0, 0.03);
  const d = Ask.play('string', ours), e = Ask.play('string', WL.hide(ours, 'out', 90)), f = Ask.play('string', WL.hide(ours, 'curl', 1));
  near(d.run.at(-1).x, 1, 1e-9); assert.ok(d.run.at(-1).y > 2);
  near(e.run.at(-1).y, 0, 1e-9); assert.ok(e.run.at(-1).x > 3);
  for (const p of f.run) near(Math.hypot(p.x, p.y), 1, 0.01);
});
