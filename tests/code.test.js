const test = require('node:test'), assert = require('node:assert/strict');
const WL = require('../app/engine.js'), Code = require('../app/code.js'), D = require('../train/drawings.js');
const r = D.rng(3), pick = (a) => a[Math.floor(r.u() * a.length)];
const make = () => { const hidden = {}; if (r.u() < 0.5) hidden.runner = pick([null, 'carry']); if (r.u() < 0.5) hidden.weights = pick([null, 'heavy']); if (r.u() < 0.5) hidden.string = pick([null, 'curl', 'out']);
  return { first: pick(WL.LAWS), last: pick(WL.LAWS), kept: r.in(0, 3), half: r.in(0, 0.7), hidden, won: r.u() < 0.5, test: r.u() < 0.5, called: Math.floor(r.u() * 5), tag: Math.floor(r.u() * 4096) }; };

test('a code gives back what went in', () => {
  for (let i = 0; i < 2000; i++) {
    const o = make(), code = Code.write(o), c = Code.read(code);
    assert.match(code, /^[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/);
    for (const k of ['first', 'won', 'test', 'tag']) assert.equal(c[k], o[k]);
    assert.equal(c.last === 'keep-accel', o.last === 'keep-accel'); assert.deepEqual(c.hidden, o.hidden); assert.equal(c.called, Math.min(3, o.called));
    assert.ok(Math.abs(c.kept - Math.min(2, o.kept)) < 0.07); assert.ok(Math.abs(c.half - Math.min(0.6, o.half)) < 0.021);
  }
});
test('a mistyped code is turned away at least 98 times in 100', () => {
  let slipped = 0, n = 0;
  for (let i = 0; i < 500; i++) { const code = Code.write(make()).replace('-', ''); for (let k = 0; k < 8; k++) { const c = pick([...Code.SIGNS]); if (c === code[k]) continue; n++; if (Code.read(code.slice(0, k) + c + code.slice(k + 1))) slipped++; } }
  assert.ok(slipped / n < 0.02, `${slipped} of ${n}`);
});
test('codes are found in a messy paste, and small letters and look-alikes are forgiven', () => {
  const a = Code.write(make()), b = Code.write(make());
  const got = Code.readAll(`Hi class! 9:02 Ana: ${a.toLowerCase()}\nBen - ${b.replace(/0/g, 'O').replace(/1/g, 'l')} thanks\n${a}\nWELL-DONE 2026-1228 <b>x</b>`);
  assert.deepEqual(got.codes.map((c) => c.code), [a, b]); assert.equal(got.twice, 1);
  assert.deepEqual(Code.readAll(a.replace('-', '')).codes.map((c) => c.code), [a]);
});

const Class = require('../app/class.js');
test('the class page counts ideas out of the people who could have shown them', () => {
  const code = (first, hidden = {}, last = first) => Code.read(Code.write({ first, last, kept: 1, half: 0.25, hidden, tag: Math.floor(r.u() * 4096) }));
  const s = Class.summarize([code('fade-wait'), code('fade-accel', {}, 'keep-accel'), code('keep-accel', { weights: 'heavy' }), code('keep-accel', { weights: null, string: 'out' }), code('keep-steady')]);
  const idea = Object.fromEntries(s.ideas.map((i) => [i.id, [i.count, i.of]]));
  assert.deepEqual(idea, { fade: [2, 5], wait: [1, 5], heavy: [1, 2], out: [1, 1], steady: [1, 5] });
  assert.equal(s.ideas[0].id, 'fade'); assert.equal(s.drewOurs, 2); assert.equal(s.changed, 1); assert.equal(s.now, 3);
});
test('pairs always disagree, and everyone is in one pair or left over', () => {
  for (let k = 0; k < 40; k++) {
    const codes = Code.readAll(Class.madeUp(k).join(' ')).codes, s = Class.summarize(codes), all = [...s.pairs.flat(), ...s.alone].map((c) => c.code);
    assert.equal(new Set(all).size, codes.length); assert.equal(all.length, codes.length);
    for (const [a, b] of s.pairs) assert.notEqual(a.first, b.first);
  }
});
test('the world to run first is the one the class disagrees about most', () => {
  const s = Class.summarize(Code.readAll(Class.madeUp().join(' ')).codes);
  assert.ok(s.worlds[0].split >= s.worlds[1].split && s.worlds[1].split >= s.worlds[2].split);
  for (const w of s.worlds) assert.equal(Object.values(w.groups).reduce((a, b) => a + b, 0), s.n);
  assert.equal(Class.summarize([]).n, 0);
});
test('thirty students with the same answers almost never share a code', () => {
  let shared = 0; for (let k = 0; k < 300; k++) { const all = new Set(); for (let i = 0; i < 30; i++) all.add(Code.write({ first: 'fade-accel', last: 'fade-accel', kept: 0.2, half: 0.25, hidden: {}, tag: Math.floor(r.u() * 4096) })); if (all.size < 30) shared++; }
  assert.ok(shared < 60, `${shared} classes of 300`); // even the worst case, one answer for all 30
});
