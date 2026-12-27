/* A class code: eight letters and digits that hold one learner's first idea, last idea and answers.
   No name, no account, nothing sent. The learner reads it out or pastes it, and the class page unpacks it. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'));
  else root.WLCode = factory(root.WL);
})(typeof self !== 'undefined' ? self : this, function (WL) {
  'use strict';
  const SIGNS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // no I, L, O or U, so nothing looks like something else
  const LAWS = WL.LAWS, ASKED = { runner: [null, 'carry'], weights: [null, 'heavy'], string: [null, 'curl', 'out'] };
  // name, how many values. Together 34 bits, plus a 6-bit check: 40 bits, 8 signs of 5 bits each.
  // tag is random, so two students with the same answers still get different codes.
  const FIELDS = [['tag', 4096], ['first', 12], ['kept', 16], ['half', 16], ['ours', 2], ['runner', 3], ['weights', 3], ['string', 4], ['won', 2], ['test', 2], ['called', 4]];
  const check = (n) => { let h = 7n; for (let k = 0n; k < 34n; k += 5n) h = (h * 33n + ((n >> k) & 31n)) % 61n; return h; };
  const clamp = (v, top) => Math.min(top, Math.max(0, Math.round(v)));

  /** o: { first, kept, half, last, hidden: { scene: rule or null }, won, test, called, tag } */
  function write(o) {
    const v = { first: LAWS.indexOf(o.first), ours: +(o.last === 'keep-accel'), kept: clamp(o.kept / 2 * 15, 15), half: clamp(o.half / 0.6 * 15, 15), won: +Boolean(o.won), test: +Boolean(o.test), called: clamp(o.called || 0, 3), tag: (o.tag || 0) % 4096 };
    for (const q of Object.keys(ASKED)) v[q] = q in (o.hidden || {}) ? 1 + ASKED[q].indexOf(o.hidden[q]) : 0;
    let n = 0n;
    for (const [name, size] of FIELDS) n = n * BigInt(size) + BigInt(v[name]);
    n = (n << 6n) | check(n);
    let out = '';
    for (let i = 7; i >= 0; i--) out += SIGNS[Number((n >> BigInt(5 * i)) & 31n)];
    return `${out.slice(0, 4)}-${out.slice(4)}`;
  }
  /** One code back to what it holds, or null if it isn't a code. */
  function read(text) {
    const s = String(text).toUpperCase().replace(/[\s-]/g, '').replace(/[IL]/g, '1').replace(/O/g, '0');
    if (s.length !== 8 || [...s].some((c) => !SIGNS.includes(c))) return null;
    let n = 0n;
    for (const c of s) n = (n << 5n) | BigInt(SIGNS.indexOf(c));
    const sum = n & 63n; n >>= 6n;
    if (check(n) !== sum) return null;
    const v = {};
    for (const [name, size] of [...FIELDS].reverse()) { v[name] = Number(n % BigInt(size)); n /= BigInt(size); }
    if (n) return null;
    const hidden = {};
    for (const q of Object.keys(ASKED)) if (v[q]) hidden[q] = ASKED[q][v[q] - 1];
    return { code: `${s.slice(0, 4)}-${s.slice(4)}`, first: LAWS[v.first], last: v.ours ? 'keep-accel' : null, kept: v.kept * 2 / 15, half: v.half * 0.6 / 15, hidden, won: Boolean(v.won), test: Boolean(v.test), called: v.called, tag: v.tag };
  }
  /** Every code in a pasted chat, email or list. Other words are ignored; a code pasted twice counts once. */
  function readAll(text) {
    const seen = new Map(); let twice = 0, broken = 0;
    const parts = String(text).toUpperCase().split(/([^0-9A-Z]+)/); // word, gap, word, gap
    const add = (c) => { if (seen.has(c.code)) twice++; else seen.set(c.code, c); };
    for (let i = 0; i < parts.length; i += 2) {
      if (parts[i].length === 8 && /[0-9]/.test(parts[i])) { const c = read(parts[i]); if (c) add(c); else broken++; continue; } // typed without the dash
      if (i + 2 >= parts.length) break;
      if (parts[i].length !== 4 || parts[i + 2].length !== 4 || !/^\s?[-\u2010-\u2015 ]\s?$/.test(parts[i + 1])) continue;
      const c = read(parts[i] + parts[i + 2]);
      if (!c) { if (parts[i + 1] !== ' ') broken++; continue; }
      add(c); i += 2;
    }
    return { codes: [...seen.values()], twice, broken };
  }
  return { write, read, readAll, SIGNS };
});
