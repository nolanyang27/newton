/* Wrong Law: screens, input and the clock. Physics lives in engine.js, drawing in scene.js. */
(function () {
  'use strict';
  const WL = window.WL, W = window.WLWords, H = WL.GEO.table.height, FALL = WL.GEO.table.fall;
  const $ = (id) => document.getElementById(id);
  const canvas = $('stage'), panel = $('panel'), scene = window.WLScene.create(canvas);
  const calmQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  const WORLDS = ['basketball', 'car', 'moon'];
  const OURS = 'keep-accel', EDGE = { x: 0, y: H };
  const SLOW = 4;            // the table drop is shown four times slower than life
  const REST = 0.7;          // pause between loops, in seconds
  const FLOOD = 0.9;
  const SAMPLES = {
    cliff: { law: WL.makeLaw('fade', 'wait', { hard: true, tau: 0.2, wait: 0.2 }), v: 2.6 },
    slant: { law: WL.makeLaw('keep', 'steady'), v: 2.1 },
    down: { law: WL.makeLaw('quit', 'accel'), v: 0 },
  };
  const DEFAULT_V = { keep: 2, fade: 2.6, quit: 0, grow: 0.6 };

  const fresh = () => ({
    step: 'draw', ink: [], inking: false, line: null, shares: [], active: -1, hover: null, sample: null,
    law: null, v: 0, read: null, drawn: false, attempts: [], rejected: new Set(), won: false, breaking: false, guess: null,
    world: 'basketball', results: {}, seen: new Set(), shown: null, dial: null, settled: false,
    since: 0, floodAt: -9, floodFrom: EDGE, check: false,
  });
  let S = fresh(), clock = 0, inset = {}, calm = calmQuery.matches;
  const ours = WL.makeLaw('keep', 'accel');
  const oursIn = { basketball: WL.basketball(ours), car: WL.car(ours), moon: WL.moon(ours) };

  /* ---------- small helpers ---------- */
  const elapsed = () => clock - S.since;
  const points = (run) => run.map(({ x, y }) => ({ x, y }));
  const beads = () => S.shares.map((s) => WL.along(S.line, s));
  const text = (id, value) => { if ($(id).textContent !== value) $(id).textContent = value; };
  const loop = (t) => calm ? FALL : Math.min(FALL, (t % (FALL * SLOW + REST)) / SLOW);

  /** Share of the line covered at time t: smooth, never backward, exact at every flash. */
  function shareAt(t) {
    const y = [0, ...S.shares, 1], h = FALL / 4, i = Math.min(3, Math.floor(t / h)), d = y.slice(1).map((v, k) => v - y[k]);
    const slope = (k) => k === 0 ? d[0] : k === 4 ? d[3] : d[k - 1] * d[k] <= 0 ? 0 : 2 * d[k - 1] * d[k] / (d[k - 1] + d[k]);
    const u = Math.min(1, t / h - i), a = slope(i), b = slope(i + 1);
    return y[i] + u * a + u * u * (3 * d[i] - 2 * a - b) + u * u * u * (a + b - 2 * d[i]);
  }

  function setLaw(law, v, from) {
    const changed = !law || !S.law || law.id !== S.law.id || !document.documentElement.dataset.universe;
    S.law = law; S.v = v; S.results = {}; S.seen = new Set();
    if (!law) { delete document.documentElement.dataset.universe; return; }
    for (const w of WORLDS) S.results[w] = WL[w](law);
    if (changed) { S.floodAt = clock; S.floodFrom = from || EDGE; }
    document.documentElement.dataset.universe = law.id;
  }
  const kept = () => WORLDS.filter((w) => S.results[w] && S.results[w].outcome === 'kept');

  /* ---------- moving between screens ---------- */
  const TRAIL = { draw: 'draw', flash: 'flash', pair: 'flash', unknown: 'flash', law: 'law', worlds: 'worlds', change: 'change', win: 'change' };
  const LABEL = {
    draw: 'A ball at the edge of a table. Draw its path to the floor. With a keyboard, use the arrow keys to draw and Enter to finish.',
    flash: 'Your line. Tap it where the ball is at flashes 1, 2 and 3. With a keyboard, use the left and right arrows to move a flash and Enter for the next one.',
    pair: 'Two balls, A and B, fall from the table under two different laws.', unknown: 'Your line and flashes.',
    law: 'The ball falls from the table under your law.', change: 'The ball falls from the table under this law.', win: 'The ball falls from the table in our universe.',
  };

  function go(step, focus = true) {
    S.step = step; S.since = clock; S.hover = null;
    document.body.dataset.step = step;
    for (const el of panel.children) el.hidden = el.dataset.step !== step;
    for (const li of document.querySelectorAll('.steps li')) {
      if (li.dataset.for === TRAIL[step]) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    }
    canvas.setAttribute('aria-label', LABEL[step] || '');
    panel.scrollTop = 0;
    measure();
    if (focus) { const head = panel.querySelector(`[data-step="${step}"] [tabindex="-1"]`); if (head) head.focus({ preventScroll: true }); }
  }

  function startDraw(again) {
    const hintFrom = S.law;
    S.ghost = again ? S.line : null;
    S.rejected = new Set();
    S.ink = []; S.inking = false; S.line = null; S.shares = []; S.active = -1; S.sample = null; S.read = null;
    const wrong = again && hintFrom && hintFrom.id !== OURS;
    text('drawAsk', again ? 'Draw it again' : 'Draw how the ball falls');
    text('drawSay', again ? (wrong ? hint(hintFrom) : 'Draw the path you think the ball takes to the floor.')
      : 'It rolls off the table. Draw the path you think it takes to the floor. Then live in a universe where you\u2019re right.');
    text('drawHint', '');
    $('samples').hidden = $('sampleNote').hidden = Boolean(again);
    setLaw(null);
    go('draw');
  }
  const hint = (law) => W.HINT[law.sideways] || W.HINT[law.falling] || '';

  /* ---------- 1. draw ---------- */
  function finishInk() {
    S.inking = false;
    const c = WL.checkStroke(S.ink);
    if (!c.ok) {
      text('drawHint', W.PROBLEM[c.problem]);
      if (c.problem !== 'floor') S.ink = [];
      return;
    }
    S.line = WL.cleanStroke(S.ink);
    startFlash();
  }

  function playSample(name) {
    const { law, v } = SAMPLES[name], run = WL.tableDrop(law, v);
    S.ink = []; S.sample = { run: points(run), at: clock, shares: [] };
    text('drawHint', '');
    S.sample.done = () => {
      S.line = points(run);
      S.sample = null;
      let from = 0;
      S.shares = [0.1, 0.2, 0.3].map((t) => (from = WL.nearestShare(S.line, WL.at(run, t), from)));
      startFlash(true);
    };
  }

  /* ---------- 2. flashes ---------- */
  function startFlash(placed) {
    if (!placed) S.shares = [];
    S.active = -1;
    const n = WL.lineOnly(S.line).length;
    text('flashSay', `${n > 1 ? `Your line alone fits ${n} different laws, because a line has no time in it. ` : ''}A camera flashes every tenth of a second. The fourth flash catches the ball at the floor.`);
    flashChanged();
    go('flash');
  }
  /** They say the law isn't what they meant: believe them, forget it, and let them fix the timing. */
  function misread() {
    S.rejected.add(S.law.id); S.attempts.pop();
    setLaw(null);
    S.active = -1;
    flashChanged();
    text('flashCount', '');
    text('flashSay', 'Sorry, I misread you. Drag a flash to change the timing, or draw a new line.');
    go('flash');
  }
  function flashChanged() {
    const n = S.shares.length;
    text('flashCount', n < 3 ? `Tap your line where the ball is at flash ${n + 1}.` : 'Watch your ball. Drag a flash to change its timing.');
    $('find').disabled = n < 3;
    if (n === 3) S.since = clock;
  }
  function addFlash(share) {
    if (S.shares.length >= 3) return;
    S.shares.push(share); S.shares.sort((a, b) => a - b);
    S.active = S.shares.indexOf(share);
    flashChanged();
  }
  function moveFlash(i, share) {
    const lo = i ? S.shares[i - 1] : 0, hi = i < S.shares.length - 1 ? S.shares[i + 1] : 1;
    S.shares[i] = Math.min(hi, Math.max(lo, share));
  }

  function find() {
    if (S.shares.length < 3) return;
    const read = WL.infer({ stroke: S.line, flashes: beads() });
    const [a, b] = read.top, close = (p) => p && p.pathOff < WL.TUNE.maxPath && p.flashOff < WL.TUNE.maxFlash;
    if (read.status === 'law' && S.rejected.has(a.id) && close(b)) { read.status = 'pair'; read.pair = [a, b]; } // don't insist on a law they turned down
    S.read = read;
    if (read.status === 'law') return accept(read.law, read.v);
    if (read.status === 'pair') {
      const [a, b] = read.pair.map((p) => p.law), part = a.falling !== b.falling ? 'falling' : 'sideways';
      const words = (l) => a.falling !== b.falling && a.sideways !== b.sideways
        ? `${WL.SIDEWAYS[l.sideways].label}. ${WL.FALLING[l.falling].label}.`
        : (part === 'falling' ? WL.FALLING[l.falling] : WL.SIDEWAYS[l.sideways]).label;
      text('pairA', `A. ${words(a)}`); text('pairB', `B. ${words(b)}`);
      return go('pair');
    }
    text('unknownSay', W.UNKNOWN[read.reason]);
    $('moveFlashes').hidden = read.reason === 'up' || read.reason === 'back';
    go('unknown');
  }

  /* ---------- 3. the law ---------- */
  function accept(law, v) {
    S.drawn = true; S.breaking = false;
    setLaw(law, v, S.line[S.line.length - 1]);
    S.attempts.push({ stroke: S.line, flashes: beads(), lawId: law.id, kept: kept().length, v });
    showLaw();
  }
  function showLaw() {
    const l = S.law;
    text('lawName', WL.NAMES[l.id]);
    text('ruleSide', WL.SIDEWAYS[l.sideways].text); text('ruleFall', WL.FALLING[l.falling].text);
    text('lawCompany', W.COMPANY[l.id] || '');
    $('lawCompany').hidden = S.breaking || !W.COMPANY[l.id];
    text('lawNote', S.breaking ? 'One rule switched' : 'You drew');
    $('misread').hidden = $('live').hidden = S.breaking; $('guess').hidden = !S.breaking;
    go('law');
  }

  /* ---------- 4. worlds ---------- */
  function enterWorlds(first) {
    for (const b of document.querySelectorAll('.world')) b.dataset.result = 'wait';
    openWorld(first, true);
  }
  function openWorld(world, stepIn) {
    S.world = world; S.dial = null; S.seen.add(world);
    document.body.dataset.world = world;
    for (const b of document.querySelectorAll('.world')) {
      const on = b.dataset.world === world;
      b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1;
    }
    buildDials(world);
    const left = WORLDS.filter((w) => !S.seen.has(w));
    text('next', left.length ? `Next: ${{ basketball: 'basketball', car: 'the car', moon: 'the Moon' }[left[0]]}` : S.drawn && S.law.id === OURS ? 'Finish' : S.law.id === OURS ? (S.won ? 'Finish' : 'Now draw it') : S.won ? 'Switch another rule' : 'Change your law');
    const same = S.law.id === OURS;
    $('showReal').parentElement.hidden = $('key').hidden = same;
    if (stepIn) go('worlds'); else { S.since = clock; measure(); }
    startRun(S.results[world]);
  }
  function startRun(result) {
    S.shown = result; S.since = clock; S.settled = false;
    canvas.setAttribute('aria-label', { basketball: 'A basketball free throw', car: 'Two cars braking', moon: 'The Moon and Earth' }[S.world]);
    $('outcome').removeAttribute('data-result');
    if (!S.dial) say(W.START[S.world]);
  }
  function say([ask, line]) { text('outAsk', ask); text('outSay', line); }
  function settle() {
    if (S.settled) return;
    S.settled = true;
    const r = S.shown;
    $('outcome').dataset.result = r.outcome;
    document.querySelector(`.world[data-world="${S.world}"]`).dataset.result = S.results[S.world].outcome; // the mark is always the standard test
    if (S.dial) return say(W.DIAL[S.world](r));
    let [ask, line] = W.RESULT[S.world](S.law, r);
    if (!S.drawn) line = line.replace('In your universe', 'In this universe'); // a switched rule isn't their idea
    say([ask, S.world === 'moon' && S.guess ? `You said it would ${W.GUESS[S.guess]}${S.guess === r.kind ? ', and it did' : ''}. ${line}` : line]);
  }

  const DIALS = {
    basketball: [['angle', 'Aim', 10, 85, 1, Math.round(WL.GEO.basketball.angle), (v) => `${v}\u00b0`], ['speed', 'Throw', 3, 15, 0.1, +WL.GEO.basketball.speed.toFixed(1), (v) => `${(+v).toFixed(1)} m/s`]],
    car: [['brakes', 'Brakes', 0.2, 3, 0.1, 1, (v) => `${(+v).toFixed(1)}\u00d7`]],
    moon: [['speed', 'Moon speed', 0, 2, 0.05, 1, (v) => `${(+v).toFixed(2)}\u00d7`]],
  };
  function buildDials(world) {
    const box = $('controls');
    box.textContent = '';
    for (const [key, name, min, max, step, value, show] of DIALS[world]) {
      const label = document.createElement('label'), span = document.createElement('span'), input = document.createElement('input'), out = document.createElement('output');
      label.className = 'dial'; span.textContent = name;
      Object.assign(input, { type: 'range', min, max, step, value }); input.dataset.key = key;
      input.setAttribute('aria-valuetext', show(value)); out.textContent = show(value);
      input.addEventListener('input', () => {
        out.textContent = show(input.value); input.setAttribute('aria-valuetext', show(input.value));
        S.dial = Object.fromEntries([...box.querySelectorAll('input')].map((i) => [i.dataset.key, +i.value]));
        startRun(WL[world](S.law, S.dial));
        if (!calm) say(['\u2026', W.DIAL[world](S.shown)[1]]);
      });
      label.append(span, out, input); box.append(label);
    }
  }

  /** Turns seconds on screen into time in the world, and says when the learner's run is over. */
  function worldTime(world, result, real, e) {
    if (calm) e = 1e9;
    if (world === 'basketball') {
      const out = result.run.find((p) => p.x > 7.2 || p.y > 6.6), end = result.made !== null ? result.made + 0.2 : out ? out.t : result.run[result.run.length - 1].t;
      const t = e * 0.75;
      return { t: Math.min(t, 6), over: t >= end };
    }
    if (world === 'car') {
      const end = Math.max(...result.cars.map((c) => { const p = c.run.find((q) => q.x > 95); return p ? p.t : c.stop !== null ? c.seconds : 7; }));
      return { t: Math.min(e, 12), over: e >= Math.min(end + 0.2, 7) };
    }
    const quick = result.days < 1, t = quick ? (e < 1.6 ? result.days * e / 1.6 : result.days + (e - 1.6) * 3.2) : e * 3.2;
    // After a crash both Moons stop, so the day label is true for both.
    return { t: Math.min(t, result.kind === 'hit' ? result.days : Math.max(real.days, result.days)), over: t >= result.days };
  }
  function carAt(c, t) {
    const last = c.run[c.run.length - 1], p = WL.at(c.run.map((q) => ({ t: q.t, x: q.x, y: q.v })), t);
    return { x: t > last.t && c.stop === null ? last.x + last.v * (t - last.t) : p.x, v: p.y, stopped: c.stop !== null && t >= c.seconds, mph: c.mph };
  }

  /* ---------- 5. change ---------- */
  function startChange() {
    showChange(); go('change');
  }
  function showChange() {
    const n = kept().length, right = S.law.id === OURS;
    text('changeAsk', right ? 'This one keeps all three' : `Kept ${n} of 3 worlds`);
    text('changeName', WL.NAMES[S.law.id]);
    text('changeSay', S.won ? 'One switched rule is enough to break it. Pick another and live in it.' : right ? 'You found it by switching rules. Can you draw how a ball falls under it?' : hint(S.law));
    text('changeDraw', S.won ? 'Back to our universe' : right ? 'Now draw it' : 'Draw a new line');
    text('tally', 'Or switch a rule and watch the drop:');
    for (const [box, set, key] of [['pickSide', WL.SIDEWAYS, 'sideways'], ['pickFall', WL.FALLING, 'falling']]) {
      if (!$(box).children.length) for (const id of Object.keys(set)) {
        const label = document.createElement('label'), input = document.createElement('input'), span = document.createElement('span');
        label.className = 'pick'; Object.assign(input, { type: 'radio', name: key, value: id }); span.textContent = set[id].label;
        input.addEventListener('change', () => pickRule(key, id));
        label.append(input, span); $(box).append(label);
      }
      for (const input of $(box).querySelectorAll('input')) input.checked = input.value === S.law[key];
    }
  }
  function pickRule(key, id) {
    const law = WL.makeLaw(key === 'sideways' ? id : S.law.sideways, key === 'falling' ? id : S.law.falling, { hard: S.law.hard });
    S.drawn = false; S.guess = null;
    setLaw(law, DEFAULT_V[law.sideways], EDGE);
    S.since = clock;
    showChange();
  }

  /* ---------- 6. win ---------- */
  function win() {
    const list = $('attempts');
    list.textContent = '';
    const first = S.attempts.length === 1 && !S.won;
    S.won = true;
    list.hidden = S.attempts.length === 1;
    text('winMain', first ? 'Now break it' : 'Start over'); text('winOther', first ? 'Start over' : 'Try another law');
    S.check = false;
    for (const b of document.querySelectorAll('.answer[data-answer]')) { b.removeAttribute('aria-disabled'); delete b.dataset.right; }
    text('checkSay', '');
    go('win');
    for (const a of S.attempts) {
      const li = document.createElement('li'), c = document.createElement('canvas'), span = document.createElement('span');
      span.textContent = `${WL.NAMES[a.lawId]}, kept ${a.kept} of 3`;
      li.append(c, span); list.append(li);
      window.WLScene.thumb(c, a);
    }
    list.scrollLeft = list.scrollWidth;
  }
  /** Someone who draws it right first time still gets to see a law fail: one rule switched, one guess, then the Moon. */
  function breakIt() {
    pickRule('sideways', 'fade');
    S.breaking = true;
    showLaw();
  }
  function home() { // back to the universe they drew
    setLaw(ours, S.attempts[S.attempts.length - 1].v, EDGE); S.drawn = true;
    win();
  }
  const restart = () => { S = Object.assign(fresh(), { since: clock }); startDraw(false); };
  function answer(button) {
    if (S.check) return;
    const ok = button.dataset.answer === 'same';
    for (const b of document.querySelectorAll('.answer[data-answer]')) { b.setAttribute('aria-disabled', 'true'); if (b.dataset.answer === 'same') b.dataset.right = 'true'; }
    if (!ok) button.dataset.right = 'false';
    S.check = true; S.since = clock;
    text('checkSay', `${ok ? 'Right.' : 'They land together.'} Weight adds the same falling speed to both. Rolling only changes how far each one goes.`);
    $('checkSay').scrollIntoView({ block: 'center' });
  }

  /* ---------- pointer and keyboard ---------- */
  const world = (e) => scene.toWorld(e.clientX, e.clientY);
  let dragging = false;

  function ink(p) {
    const last = S.ink[S.ink.length - 1];
    if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 0.004) S.ink.push(p);
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    const p = world(e);
    if (S.step === 'draw' && !S.sample) {
      const last = S.ink[S.ink.length - 1];
      if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 0.15) S.ink = [];
      S.inking = true; ink(p); text('drawHint', '');
    } else if (S.step === 'flash') {
      // The first three taps always place a flash, however close together. After that, a tap moves the nearest one.
      const share = WL.nearestShare(S.line, p);
      if (S.shares.length < 3) addFlash(share);
      else { S.active = S.shares.reduce((best, v, i, a) => Math.abs(v - share) < Math.abs(a[best] - share) ? i : best, 0); moveFlash(S.active, share); }
      dragging = true; S.hover = null;
    } else return;
    try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* pointer already gone */ }
    e.preventDefault();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (S.step === 'draw' && S.inking) {
      const all = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      for (const q of all.length ? all : [e]) {
        ink(world(q));
        if (S.ink[S.ink.length - 1].y <= -0.005) return finishInk(); // reached the floor
      }
    } else if (S.step === 'flash') {
      const share = WL.nearestShare(S.line, world(e));
      if (dragging && S.active >= 0) { moveFlash(S.active, share); if (S.shares.length === 3) S.since = clock; }
      else S.hover = S.shares.length < 3 && e.pointerType === 'mouse' ? WL.along(S.line, share) : null;
    }
  });
  const lift = () => { if (S.inking) finishInk(); dragging = false; };
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);
  canvas.addEventListener('pointerleave', () => { S.hover = null; });

  canvas.addEventListener('keydown', (e) => {
    const move = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (S.step === 'draw' && !S.sample) {
      if (move) {
        if (!S.ink.length) S.ink = [{ ...EDGE }];
        const p = S.ink[S.ink.length - 1];
        ink({ x: p.x + 0.03 * move[0], y: p.y + 0.03 * move[1] });
        if (S.ink[S.ink.length - 1].y <= -0.005) finishInk();
      } else if (e.key === 'Enter' && S.ink.length) finishInk();
      else return;
    } else if (S.step === 'flash') {
      if (move) {
        if (S.active < 0) { if (S.shares.length < 3) addFlash(Math.min(0.95, (S.shares[S.shares.length - 1] || 0) + 0.2)); else S.active = 0; }
        else { moveFlash(S.active, S.shares[S.active] + 0.02 * (move[0] || -move[1])); if (S.shares.length === 3) S.since = clock; }
      } else if (e.key === 'Enter' || e.key === ' ') {
        if (S.shares.length < 3) addFlash(Math.min(0.95, (S.shares[S.shares.length - 1] || 0) + 0.2)); else S.active = (S.active + 1) % 3;
      } else return;
      if (S.active >= 0) text('announce', `Flash ${S.active + 1} at ${Math.round(100 * S.shares[S.active])}% of your line.`);
    } else return;
    e.preventDefault();
  });

  panel.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.sample) { if (!S.sample) playSample(b.dataset.sample); }
    else if (b.id === 'changeDraw' && S.won) home();
    else if (b.dataset.go === 'redraw') startDraw(true);
    else if (b.dataset.go === 'misread') misread();
    else if (b.dataset.guess) { S.guess = b.dataset.guess; enterWorlds('moon'); }
    else if (b.dataset.world) openWorld(b.dataset.world);
    else if (b.dataset.answer) answer(b);
  });
  $('find').onclick = find;
  $('pairA').onclick = () => accept(S.read.pair[0].law, S.read.pair[0].v);
  $('pairB').onclick = () => accept(S.read.pair[1].law, S.read.pair[1].v);
  $('moveFlashes').onclick = () => { S.active = -1; flashChanged(); go('flash'); };
  $('live').onclick = $('changeLive').onclick = () => { S.breaking = false; enterWorlds('basketball'); };
  $('again').onclick = () => startRun(S.shown);
  $('next').onclick = () => {
    settle();
    const left = WORLDS.filter((w) => !S.seen.has(w));
    if (left.length) return openWorld(left[0]);
    for (const w of WORLDS) document.querySelector(`.world[data-world="${w}"]`).dataset.result = S.results[w].outcome;
    if (S.law.id === OURS && S.won) home(); else if (S.law.id === OURS && S.drawn) win(); else if (S.law.id === OURS) startDraw(true); else startChange();
  };
  $('home').onclick = (e) => { e.preventDefault(); restart(); };
  const explore = () => { pickRule('sideways', 'fade'); startChange(); };
  for (const id of ['winMain', 'winOther']) $(id).onclick = () => ({ 'Now break it': breakIt, 'Start over': restart, 'Try another law': explore })[$(id).textContent]();
  document.querySelector('.worlds').addEventListener('keydown', (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!d) return;
    openWorld(WORLDS[(WORLDS.indexOf(S.world) + d + 3) % 3]);
    document.querySelector(`.world[data-world="${S.world}"]`).focus();
    e.preventDefault();
  });

  /* ---------- what the scene shows ---------- */
  function picture() {
    const e = elapsed(), flood = calm ? 1 : Math.min(1, (clock - S.floodAt) / FLOOD);
    const s = { world: 'table', phase: S.step, inset, lawId: S.law ? S.law.id : null, clock, calm, flood: S.law ? flood : 1, floodFrom: S.floodFrom, enter: Math.min(1, e / 0.5), outcome: null, ball: { ...EDGE }, active: -1, inking: S.inking };
    if (S.step === 'draw') {
      s.ghost = S.ghost; s.drawing = S.ink; s.enter = 1;
      if (S.sample) {
        const k = calm ? 1 : Math.min(1, (clock - S.sample.at) / 0.9), n = Math.max(2, Math.round(k * S.sample.run.length));
        s.drawing = S.sample.run.slice(0, n);
        if (k >= 1) S.sample.done();
      }
      if (!S.attempts.length && !S.ink.length && !S.sample && !calm && clock < 0.8) { s.phase = 'intro'; const k = clock / 0.8; s.ball = { x: -0.55 * (1 - k), y: H }; }
    } else if (S.step === 'flash' || S.step === 'unknown') {
      s.phase = 'flash'; s.enter = 1;
      s.drawing = S.line; s.beads = beads(); s.active = S.step === 'flash' ? S.active : -1; s.hover = S.hover;
      if (S.shares.length === 3 && !dragging) s.ball = WL.along(S.line, shareAt(loop(e)));
    } else if (S.step === 'pair') {
      s.enter = 1; s.t = loop(e);
      s.pair = S.read.pair.map((p, i) => { const run = WL.tableDrop(p.law, p.v); return { name: 'AB'[i], ball: WL.at(run, s.t), path: points(run) }; });
    } else if (S.step === 'law' || S.step === 'change') {
      s.phase = 'law'; s.enter = 1; s.t = loop(Math.max(0, e - (calm ? 0 : 0.5)));
      s.run = WL.tableDrop(S.law, S.v); s.drawing = S.drawn ? S.line : null; s.fit = points(s.run);
    } else if (S.step === 'win') {
      s.enter = 1; s.t = loop(e);
      if (S.check) {
        const a = WL.tableDrop(WL.makeLaw('quit', 'accel'), 0), b = WL.tableDrop(ours, 2.4);
        s.pair = [{ name: 'A', ball: WL.at(a, s.t), path: points(a) }, { name: 'B', ball: WL.at(b, s.t), path: points(b) }];
      } else { s.run = WL.tableDrop(S.law, S.v); s.drawing = S.line; }
    } else {
      const r = S.shown, real = oursIn[S.world], { t, over } = worldTime(S.world, r, real, Math.max(0, e - 0.35));
      if (over) settle();
      s.world = S.world; s.t = t; s.outcome = over ? r.outcome : null;
      const showReal = $('showReal').checked && (S.law.id !== OURS || S.dial);
      if (S.world === 'car') {
        s.cars = r.cars.map((c) => carAt(c, t)); s.realCars = showReal ? real.cars.map((c) => carAt(c, t)) : null;
      } else {
        s.run = r.run; s.ball = WL.at(r.run, t); s.real = showReal ? real.run : null;
        if (S.world === 'moon') { s.label = t; }
      }
    }
    return s;
  }

  /* ---------- size and clock ---------- */
  function measure() {
    const r = panel.getBoundingClientRect(), under = r.left < 8 && r.width > innerWidth * 0.9;
    inset = under ? { top: 52, left: 0, right: 0, bottom: Math.max(0, innerHeight - r.top) } : { top: innerHeight < 480 ? 44 : 70, left: r.right + 24, right: 0, bottom: 0 };
  }
  function resize() {
    const d = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvas.clientWidth * d); canvas.height = Math.round(canvas.clientHeight * d);
    scene.resize(); measure();
  }
  window.addEventListener('resize', resize);
  calmQuery.addEventListener('change', () => { calm = calmQuery.matches; });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);

  let before = null;
  function frame(now) {
    if (before !== null) clock += Math.min(0.1, (now - before) / 1000); // a hidden tab pauses instead of jumping
    before = now;
    scene.render(picture());
    requestAnimationFrame(frame);
  }
  resize();
  go('draw', false);
  requestAnimationFrame(frame);
})();
