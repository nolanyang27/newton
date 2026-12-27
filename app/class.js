/* The class page: a paste of codes becomes a map of what the class believes, and a plan for the next ten minutes.
   Nothing is stored or sent. summarize() has no page access, so the tests can run it. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'), require('./code.js'), require('./words.js'), require('./reader.js'));
  else { root.WLClass = factory(root.WL, root.WLCode, root.WLWords, root.WLReader); root.WLClass.start(); }
})(typeof self !== 'undefined' ? self : this, function (WL, Code, W, Reader) {
  'use strict';
  const OURS = 'keep-accel';
  const WRONG = { // each wrong idea, said the way a student would
    quit: 'Motion stops as soon as nothing carries it', fade: 'Motion runs out on its own', grow: 'Something keeps pushing the ball',
    steady: 'Things fall at one speed', wait: 'Weight waits before it acts',
    carry: 'A thing you let go of loses your motion', heavy: 'Heavy things fall faster', curl: 'Circling things keep curving', out: 'Circling things fly outward',
  };
  const SHOWN = { quit: 'car', fade: 'car', grow: 'basketball', steady: 'moon', wait: 'basketball', carry: 'jump', heavy: 'feather', curl: 'hammer', out: 'hammer' };
  const WORLD = { basketball: 'Basketball', car: 'Car', moon: 'Moon', jump: 'Jump', feather: 'Feather', hammer: 'Hammer' };
  const STRENGTH = { carry: 0, heavy: 0.25, curl: 0.8, out: 60 };
  const lawOf = (id) => id in STRENGTH ? WL.hide(WL.makeLaw('keep', 'accel'), id, STRENGTH[id]) : WL.makeLaw(...id.split('-'), id.startsWith('fade') ? { tau: 0.15 } : {});
  const slips = (c) => { const [s, f] = c.first.split('-'), out = []; if (s !== 'keep') out.push(s); if (f !== 'accel') out.push(f); for (const r of Object.values(c.hidden)) if (r) out.push(r); return out; };

  function summarize(codes) {
    const n = codes.length, counts = {}, asked = { carry: 0, heavy: 0, curl: 0, out: 0 };
    for (const c of codes) {
      for (const s of slips(c)) counts[s] = (counts[s] || 0) + 1;
      if ('runner' in c.hidden) asked.carry++; if ('weights' in c.hidden) asked.heavy++; if ('string' in c.hidden) { asked.curl++; asked.out++; }
    }
    // only people who got a question can miss it, so each idea counts out of those who could have shown it
    const ideas = Object.entries(counts).map(([id, k]) => ({ id, text: WRONG[id], count: k, of: asked[id] ?? n, world: SHOWN[id] })).sort((a, b) => b.count - a.count || b.count / b.of - a.count / a.of);
    // the best world to run first is the one the class would disagree about most
    const worlds = ['basketball', 'car', 'moon'].map((world) => {
      const groups = {};
      for (const c of codes) { const k = W.callOf(world, WL[world](lawOf(c.first))); groups[k] = (groups[k] || 0) + 1; }
      const split = -Object.values(groups).reduce((s, k) => s + k / n * Math.log2(k / n), 0);
      return { world, name: WORLD[world], groups, split: n ? split : 0 };
    }).sort((a, b) => b.split - a.split);
    // pairs: people whose first ideas are far apart, most different first
    const spot = (c) => [Math.min(2, c.kept) / 1, c.half / 0.3], left = codes.map((c, i) => i), pairs = [];
    const far = (a, b) => { const p = spot(codes[a]), q = spot(codes[b]); return codes[a].first === codes[b].first ? 0 : 0.2 + Math.hypot(p[0] - q[0], p[1] - q[1]); };
    while (left.length > 1) {
      let best = null;
      for (let i = 0; i < left.length; i++) for (let j = i + 1; j < left.length; j++) { const d = far(left[i], left[j]); if (!best || d > best.d) best = { d, i, j }; }
      if (!best.d) break;
      pairs.push([codes[left[best.i]], codes[left[best.j]]]); left.splice(best.j, 1); left.splice(best.i, 1);
    }
    const start = codes.filter((c) => c.first === OURS && !slips(c).length).length, now = codes.filter((c) => c.last === OURS).length;
    return { n, ideas, worlds, pairs, alone: left.map((i) => codes[i]), start, drewOurs: codes.filter((c) => c.first === OURS).length, now, changed: codes.filter((c) => c.first !== OURS && c.last === OURS).length, unseen: codes.filter((c) => c.test).length, finished: codes.filter((c) => c.won).length };
  }

  /** A made-up class, for trying the page. How often each idea turns up is loosely based on published studies; the students are invented. */
  function madeUp(seed = 6) {
    const r = Reader.rng(seed), pick = (table) => { let u = r.u(); for (const [v, p] of table) if ((u -= p) < 0) return v; return table[0][0]; }, out = [];
    for (let i = 0; i < 24; i++) {
      const first = pick([['fade-accel', 0.25], ['keep-accel', 0.25], ['fade-wait', 0.17], ['keep-steady', 0.13], ['quit-accel', 0.12], ['keep-wait', 0.08]]), won = r.u() < 0.6, law = lawOf(first), v = Reader.numbers(law), hidden = {};
      if (first === OURS || won) { hidden.weights = r.u() < 0.6 ? 'heavy' : null; if (hidden.weights === null) hidden.string = pick([[null, 0.65], ['curl', 0.25], ['out', 0.1]]); }
      out.push(Code.write({ first, kept: Math.max(0, v.kept + 0.12 * r.n()), half: Math.max(0, v.half + 0.03 * r.n()), last: won ? OURS : first, hidden, won, test: won && r.u() < 0.5, called: Math.floor(r.u() * 4), tag: Math.floor(r.u() * 4096) }));
    }
    return out;
  }

  /* ---------- the page ---------- */
  const NS = 'http://www.w3.org/2000/svg';
  function start() {
    const $ = (id) => document.getElementById(id), el = (tag, cls, words) => { const e = document.createElement(tag); if (cls) e.className = cls; if (words !== undefined) e.textContent = words; return e; };
    const svg = (tag, at, words) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(at)) e.setAttribute(k, v); if (words !== undefined) e.textContent = words; return e; };
    const some = (k, one, many = `${one}s`) => `${k} ${k === 1 ? one : many}`;
    let sample = false;

    function map(codes) {
      const box = $('map'), Wd = 640, Hd = 460, L = 64, R = 616, T = 24, B = 396, X = (k) => L + (R - L) * Math.min(2, k) / 2, Y = (h) => T + (B - T) * Math.min(0.6, h) / 0.6;
      box.textContent = '';
      const s = svg('svg', { viewBox: `0 0 ${Wd} ${Hd}`, role: 'img', 'aria-label': `Map of ${codes.length} first ideas. The table below says the same in words.` });
      for (const k of [0, 1, 2]) { s.append(svg('line', { x1: X(k), x2: X(k), y1: T, y2: B, class: 'grid' }), svg('text', { x: X(k), y: B + 24, 'text-anchor': 'middle' }, ['none', 'all of it', 'double'][k])); }
      for (const h of [0, 0.25, 0.5]) s.append(svg('line', { x1: L, x2: R, y1: Y(h), y2: Y(h), class: 'grid' }), svg('text', { x: L - 10, y: Y(h) + 5, 'text-anchor': 'end' }, `${100 * h}%`));
      s.append(svg('text', { x: (L + R) / 2, y: B + 52, 'text-anchor': 'middle', class: 'axis' }, 'Sideways speed left at the floor'), svg('text', { x: 16, y: (T + B) / 2, 'text-anchor': 'middle', class: 'axis', transform: `rotate(-90 16 ${(T + B) / 2})` }, 'Fallen by half time'));
      const put = (c) => { const a = 2.4 * c.tag, d = 3 + (c.tag % 5) * 2.4; return [X(c.kept) + d * Math.cos(a), Y(c.half) + d * Math.sin(a)]; }, home = [X(1), Y(0.25)];
      for (const c of codes) if (c.last === OURS && c.first !== OURS) { const [x, y] = put(c); s.append(svg('path', { d: `M${x} ${y}Q${(x + home[0]) / 2} ${(y + home[1]) / 2 - 30} ${home[0]} ${home[1]}`, class: 'moved' })); }
      s.append(svg('circle', { cx: home[0], cy: home[1], r: 26, class: 'home' }), svg('text', { x: home[0], y: home[1] - 36, 'text-anchor': 'middle', class: 'axis' }, 'Our universe'));
      for (const c of codes) { const [x, y] = put(c), g = svg('g', { 'data-universe': c.first, class: 'student', 'data-code': c.code }); g.append(svg('circle', { cx: x, cy: y, r: 9 }), svg('title', {}, `${c.code}: ${WL.NAMES[c.first]}`)); s.append(g); }
      box.append(s);
    }

    function show() {
      const { codes, twice, broken } = Code.readAll($('codes').value), r = summarize(codes);
      $('found').textContent = [codes.length ? `${some(codes.length, 'student')}.` : $('codes').value.trim() ? 'No codes in there yet. A code looks like 7K2M-Q9XD.' : '', twice ? `${some(twice, 'code')} pasted twice, counted once.` : '', broken ? `${some(broken, 'code')} mistyped. Ask for ${broken === 1 ? 'it' : 'them'} again.` : ''].filter(Boolean).join(' ');
      $('result').hidden = !codes.length; $('madeUp').hidden = !sample;
      if (!codes.length) return;
      // the map shows only what a falling ball can show, so the headline comes from there; hidden ideas get their own line
      const top = r.ideas.find((i) => i.id in WL.SIDEWAYS || i.id in WL.FALLING), under = r.ideas.find((i) => i.id in STRENGTH), first = r.worlds[0];
      $('headline').textContent = top ? top.text : 'Everyone drew our universe';
      $('headSay').textContent = top ? `That is the most common wrong idea here: ${top.count} of ${top.of}. ${r.drewOurs} drew our universe on the first try.` : 'One falling ball can\u2019t show everything they believe, though.';
      $('underSay').textContent = under ? `Under the surface: ${under.text.toLowerCase()}. ${under.count} of the ${under.of} who got that far said so.` : '';
      map(codes);
      // plan
      const plan = $('plan'); plan.textContent = '';
      const step = (h, words, extra) => { const li = el('li'); li.append(el('h3', '', h), el('p', 'say', words)); if (extra) li.append(extra); plan.append(li); };
      const NAME = Object.fromEntries(W.CALL[first.world].options), groups = Object.entries(first.groups).sort((a, b) => b[1] - a[1]), common = codes.map((c) => c.first).filter((id) => id !== OURS), most = common.sort((a, b) => common.filter((v) => v === b).length - common.filter((v) => v === a).length)[0];
      if (r.n > 1 && first.split > 0) {
        const bars = el('ul', 'split'); for (const [k, count] of groups) { const li = el('li'); li.style.setProperty('--share', `${100 * count / r.n}%`); li.append(el('span', '', NAME[k] || 'Hangs still'), el('b', '', String(count))); bars.append(li); }
        step(`Start with the ${first.name === 'Basketball' ? 'basketball shot' : first.name === 'Car' ? 'braking cars' : 'Moon'}`, 'Your class\u2019s universes disagree about it most. Ask for a show of hands, then run it.', bars);
      } else step('Start with the basketball shot', 'Ask for a show of hands, then run it.');
      if (most) { const a = el('a', 'quiet', `Run it in ${WL.NAMES[most]}, your class\u2019s most common one`); a.href = `lab.html#${most}.${first.world}`; a.target = '_blank'; a.rel = 'noopener'; plan.lastElementChild.append(a); }
      if (r.pairs.length) {
        const list = el('ul', 'pairs'); r.pairs.forEach(([a, b]) => { const li = el('li'); li.append(el('span', 'code', a.code), el('span', '', WL.NAMES[a.first]), el('span', 'code', b.code), el('span', '', WL.NAMES[b.first])); list.append(li); });
        step('Pair people who disagree', `Each pair drew two different universes. Give them two minutes to convince each other. Put this list on the board so students can find their own code.${r.alone.length ? ` ${some(r.alone.length, 'student')} left over: ${r.alone.map((c) => c.code).join(', ')}.` : ''}`, list);
      }
      if (top && W.HINT[top.id]) step('Then ask', W.HINT[top.id]);
      // table
      const body = $('ideas'); body.textContent = '';
      for (const i of r.ideas) { const tr = el('tr'); tr.append(el('th', '', i.text), el('td', '', `${i.count} of ${i.of}`), el('td', '', WORLD[i.world])); body.append(tr); }
      $('ideasBox').hidden = !r.ideas.length;
      $('change').textContent = `${r.now} of ${r.n} ended on our universe, up from ${r.drewOurs}. ${r.finished ? `${r.unseen} of the ${r.finished} who finished got a table they had never seen right on the first try.` : ''}`;
    }
    $('codes').addEventListener('input', () => { sample = false; show(); });
    $('sample').addEventListener('click', () => { sample = true; $('codes').value = madeUp().join('\n'); show(); $('headline').focus({ preventScroll: true }); $('result').scrollIntoView({ block: 'start' }); });
    $('clear').addEventListener('click', () => { sample = false; $('codes').value = ''; show(); $('codes').focus(); });
    show(); // the browser may bring back what was typed before a reload
  }
  return { summarize, madeUp, lawOf, start };
});
