/* Newton: screens, input and the clock. Physics lives in engine.js, drawing in scene.js. */
(function () {
  'use strict';
  const WL = window.WL, Net = window.WLNet, Reader = window.WLReader, Ask = window.WLAsk, W = window.WLWords, H = WL.GEO.table.height, FALL = WL.GEO.table.fall;
  const $ = (id) => document.getElementById(id);
  const canvas = $('stage'), panel = $('panel'), scene = window.WLScene.create(canvas);
  const calmQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  const BASE = ['basketball', 'car', 'moon'];
  const NEXT = { basketball: 'basketball', car: 'the car', moon: 'the Moon', jump: 'the jump', feather: 'the feather', hammer: 'the hammer' };
  const SHOWS = { carry: 'runner', heavy: 'weights', curl: 'string', out: 'string' }; // which question shows each hidden rule
  const STRENGTH = { carry: 0, heavy: 0.25, curl: 0.8, out: 60 };               // when a hidden rule is switched on by hand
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
    law: null, v: 0, read: null, look: null, pool: null, fans: {}, more: null, tested: null, drawn: false, attempts: [], rejected: new Set(), won: false, breaking: false, calls: {}, called: {},
    answers: {}, probe: null, odds: null, oddsAt: -1, worlds: BASE, tour: 3,
    world: 'basketball', results: {}, seen: new Set(), shown: null, dial: null, settled: false,
    since: 0, floodAt: -9, floodFrom: EDGE, check: false, exact: true, broke: false, firstAnswers: {}, tag: Math.floor(Math.random() * 4096),
  });
  let S = fresh(), clock = 0, inset = {}, calm = calmQuery.matches;
  const ours = WL.makeLaw('keep', 'accel');
  const oursIn = Object.fromEntries([...BASE, 'jump', 'feather', 'hammer'].map((w) => [w, WL[w](ours)]));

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
    S.law = law; S.v = v; S.results = {}; S.seen = new Set(); S.look = S.pool = S.tableFan = null; S.fans = {}; S.calls = {};
    if (!law) { delete document.documentElement.dataset.universe; return; }
    // Three worlds always, plus one for each hidden rule that has come up. The ones that break come first.
    const asked = law.rule ? [SHOWS[law.rule]] : law.id === OURS ? Object.keys(S.answers) : [], extra = asked.map((q) => Ask.SCENES[q].world);
    S.worlds = [...extra, ...BASE];
    for (const w of S.worlds) S.results[w] = WL[w](law);
    if (law.rule) S.worlds.sort((a, b) => (S.results[a].outcome === 'kept') - (S.results[b].outcome === 'kept'));
    S.tour = law.rule ? S.worlds.length - kept().length : 3;
    if (changed) { S.floodAt = clock; S.floodFrom = from || EDGE; }
    document.documentElement.dataset.universe = law.id;
  }
  const kept = () => S.worlds.filter((w) => S.results[w] && S.results[w].outcome === 'kept');

  /* ---------- moving between screens ---------- */
  const TRAIL = { draw: 'draw', flash: 'flash', pair: 'flash', unknown: 'flash', law: 'law', probe: 'law', worlds: 'worlds', change: 'change', win: 'change', more: 'law', end: 'change' };
  const LABEL = {
    draw: 'A ball at the edge of a table. Draw its path to the floor. With a keyboard, use the arrow keys to draw and Enter to finish.',
    flash: 'Your line. Tap it where the ball is at flashes 1, 2 and 3. With a keyboard, use the left and right arrows to move a flash and Enter for the next one.',
    pair: 'Two balls, A and B, fall from the table under two different laws.', unknown: 'Your line and flashes.',
    law: 'The ball moves under your law.', change: 'The ball falls from the table under this law.', win: 'The ball falls from the table in our universe.',
    more: 'The same ball in a new set-up. Draw its path to the floor. With a keyboard, use the arrow keys to draw and Enter to finish.', end: 'Your line on the taller table, and our universe\u2019s.',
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
    S.rejected = new Set(); S.probe = null; S.odds = null;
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
  const hint = (law) => W.HINT[law.rule] || W.HINT[law.sideways] || W.HINT[law.id.split('-')[1]] || '';

  /* ---------- 1. draw ---------- */
  function finishInk() {
    S.inking = false;
    const c = WL.checkStroke(S.ink);
    if (!c.ok) {
      text('drawHint', W.PROBLEM[c.problem]);
      if (c.problem !== 'floor') S.ink = [];
      return;
    }
    S.line = WL.cleanStroke(S.ink); S.borrowed = false;
    startFlash();
  }

  function playSample(name) {
    const { law, v } = SAMPLES[name], run = WL.tableDrop(law, v);
    S.ink = []; S.sample = { run: points(run), at: clock, shares: [] };
    text('drawHint', '');
    S.sample.done = () => {
      S.line = points(run);
      S.sample = null; S.borrowed = true;
      let from = 0;
      S.shares = [0.1, 0.2, 0.3].map((t) => (from = WL.nearestShare(S.line, WL.at(run, t), from)));
      startFlash(true);
    };
  }

  /* ---------- 2. flashes ---------- */
  function startFlash(placed) {
    if (!placed) S.shares = [];
    S.active = -1;
    const n = Net.lineOnly(S.line).length;
    text('flashSay', `${n > 1 ? `Your line alone fits ${n} different laws, because a line has no time in it. ` : ''}A camera flashes every tenth of a second. The fourth flash catches the ball at the floor.`);
    flashChanged();
    go('flash');
  }
  /** They say the law isn't what they meant: believe them, forget it, and let them fix the timing. */
  function misread() {
    if (S.step !== 'law' || !S.law) return; // a second press of the same button
    if (S.law.rule) { S.attempts.pop(); delete S.answers[S.probe.scene]; return startProbe(S.probe.scene, 'Sorry, I misread you. Try that one again.'); }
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

  /** Once they've picked a law, only the universes with that name still fit. */
  const poolOf = (pool, law) => pool && pool.filter((l) => Reader.nameOf(l) === Reader.nameOf(law));
  function find() {
    if (S.step !== 'flash' || S.shares.length < 3) return;
    const drawing = { stroke: S.line, flashes: beads() }, first = Net.infer(drawing);
    if (!window.WLReaderWeights && !S.gaveUp) { // the reader is still loading: wait for it, but not for long
      const line = S.line; S.waited = (S.waited || 0) + 1; S.gaveUp = S.waited > 30;
      return setTimeout(() => { if (S.step === 'flash' && S.line === line) find(); }, 100);
    }
    const read = window.WLReaderWeights ? Reader.settle(first, Reader.read(drawing)) : { ...first, exact: true };
    const close = (p) => p && p.pathOff < WL.TUNE.maxPath && p.flashOff < WL.TUNE.maxFlash;
    if (read.status === 'law' && S.rejected.has(read.law.id)) { // don't insist on a law they turned down
      const id = read.law.id, other = read.top.find((p) => p.id !== id && !S.rejected.has(p.id) && close(p));
      if (other) { read.status = 'pair'; read.pair = [{ id, law: read.law, v: read.v }, other]; }
    }
    else if (read.status === 'pair') { // they turned one of the two down already: it's the other one
      const left = read.pair.filter((p) => !S.rejected.has(p.law.id));
      if (left.length === 1) { read.status = 'law'; read.law = left[0].law; read.v = left[0].v ?? left[0].law.speed; read.picked = true; read.pool = poolOf(read.pool, read.law); }
    }
    S.read = read;
    if (read.status === 'law') return accept(read.law, read.v, read);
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
  function accept(law, v, read) {
    if (S.step !== 'flash' && S.step !== 'pair') return;
    S.drawn = true; S.breaking = false; S.probe = null;
    setLaw(law, v, S.line[S.line.length - 1]);
    S.look = S.read.look; S.pool = read && read.pool; S.exact = !read || read.exact; S.picked = Boolean(read && read.picked);
    S.attempts.push({ borrowed: S.borrowed, stroke: S.line, flashes: beads(), law, lawId: law.id, picked: S.picked, kept: kept().length, of: S.worlds.length, v });
    showLaw();
  }
  function showLaw() {
    const l = S.law;
    text('lawName', WL.NAMES[l.id]);
    text('ruleSide', WL.SIDEWAYS[l.sideways].text); text('ruleFall', W.falling(l));
    showGauges();
    for (const row of document.querySelectorAll('.rule')) row.hidden = (row.id === 'hiddenRule') !== Boolean(l.rule);
    if (l.rule) { text('hiddenLabel', WL.HIDDEN[l.rule].label); text('hiddenText', WL.HIDDEN[l.rule].text); }
    const more = nextQuestion();
    $('lawSay').hidden = !more && !l.rule;
    text('lawSay', l.rule ? 'Everything else works the way it does here.' : 'So far, so good. But one falling ball can\u2019t show everything you believe.');
    text('live', more ? 'Keep going' : 'Live in it');
    text('lawNote', S.breaking ? 'One rule switched' : l.rule ? 'Your answer means you live in' : !S.drawn ? 'You switched to' : S.picked ? 'You chose' : !S.exact ? 'Closest of my 12 laws' : l.id === OURS ? 'Your line fits' : 'You drew');
    $('testMore').hidden = !S.drawn || Boolean(l.rule) || l.id === OURS || Boolean(S.more) || !S.look;
    $('misread').hidden = $('live').hidden = S.breaking; $('guess').hidden = !S.breaking;
    go('law');
  }

  /** Two numbers that tell every universe apart, with how sure Newton is. The hollow mark is ours. */
  function showGauges() {
    if (S.law.rule) return;
    const c = Reader.numbers(S.law), look = S.drawn && !S.picked && S.look; // once they pick a ball, their word settles it
    for (const [id, you, band, real, top] of [['Side', c.kept, look && c.kept > 0 && look.kept, 1, 2], ['Fall', c.half, look && look.fall[Reader.HALF], 0.25, 1]]) {
      const lo = band ? Math.min(band[0], you) : you, hi = band ? Math.max(band[2], you) : you, at = (v) => `${100 * Math.min(1, v / top)}%`, box = $(`gauge${id}`);
      box.style.setProperty('--lo', at(lo)); box.style.setProperty('--hi', at(hi)); box.style.setProperty('--you', at(you)); box.style.setProperty('--real', at(real));
      const n = (v) => Math.round(100 * Math.min(3, v)), much = hi - lo > 0.03 ? `${n(lo)} to ${n(hi)}%` : `${n(you)}%`;
      text(`gauge${id}Text`, id === 'Side' ? `${much} of its speed left at the floor. Ours:\u00a0100%` : `${much} of the way down at half time. Ours:\u00a025%`);
    }
  }

  /* ---------- the second look: a right table drop can still hide a wrong idea ---------- */
  const drawnLaws = () => S.attempts.filter((a) => !a.scene).map((a) => a.lawId);
  const nextQuestion = (limit) => S.drawn && S.law && S.law.id === OURS && (limit || !S.won) ? Ask.next(drawnLaws(), S.answers, limit) : null;

  function startProbe(scene, why, again) {
    const ghost = again && S.probe ? S.probe.line : null;
    S.probe = { scene, ink: [], line: null, y: null, hoverY: null, ghost, run: null, at: clock };
    setLaw(null);
    const w = W.PROBE[scene];
    text('probeWhy', why); $('probeWhy').hidden = false;
    text('probeAsk', w.ask); text('probeSay', w.say); text('probeHint', '');
    $('probeGo').hidden = scene !== 'weights'; $('probeGo').disabled = true; text('probeGo', 'That\u2019s my answer');
    $('probeAgain').hidden = false;
    document.body.dataset.world = scene;
    go('probe');
    canvas.setAttribute('aria-label', `${w.say} ${scene === 'weights' ? 'With a keyboard, use the up and down arrows to move the small ball and Enter to finish.' : 'With a keyboard, use the arrow keys to draw and Enter to finish.'}`);
  }
  function askNext(limit) {
    const q = nextQuestion(limit);
    if (!q) return enterWorlds(S.worlds[0]);
    startProbe(q.scene, limit ? W.WHY.extra : Object.keys(S.answers).length ? W.WHY.second : q.motionSlip && q.scene !== 'weights' ? W.WHY.slip : W.WHY.first);
  }
  function answerProbe() {
    const q = S.probe, read = Ask.read(q.scene, q.scene === 'weights' ? Math.max(0, q.y - Ask.SCENES.weights.small.r) : q.ink);
    S.inking = false;
    if (!read.ok) { text('probeHint', W.PROBE_PROBLEM[read.problem]); if (read.problem !== 'floor') q.ink = []; return; }
    q.line = q.scene === 'weights' ? null : q.ink;
    S.answers[q.scene] = read.rule; if (!(q.scene in S.firstAnswers)) S.firstAnswers[q.scene] = read.rule; S.drawn = true; S.breaking = false;
    const law = read.rule ? WL.hide(ours, read.rule, read.amount) : ours, v = lastDraw().v;
    setLaw(law, v, q.scene === 'weights' ? { x: Ask.SCENES.weights.small.x, y: q.y } : q.ink[q.ink.length - 1]);
    q.run = Ask.play(q.scene, law);
    if (read.rule) {
      S.attempts.push({ scene: q.scene, stroke: q.line, y: q.y, lawId: law.id, kept: kept().length, of: S.worlds.length, v });
      return showLaw();
    }
    if (S.attempts.some((a) => a.scene === q.scene)) S.attempts.push({ scene: q.scene, stroke: q.line, y: q.y, lawId: OURS, kept: kept().length, of: S.worlds.length, v });
    const [ask, say] = W.PROBE[q.scene].right;
    $('probeWhy').hidden = true; $('probeAgain').hidden = true; $('probeGo').hidden = false; $('probeGo').disabled = false;
    text('probeAsk', ask); text('probeSay', say); text('probeHint', '');
    text('probeGo', q.fixed || !nextQuestion() ? 'Live in it' : 'Next question');
    S.since = clock;
    panel.querySelector('#probeAsk').focus({ preventScroll: true });
  }
  /** The question they last answered with a wrong rule. Finding our universe by switching rules doesn't settle it. */
  const unsettled = () => Object.keys(S.answers).find((q) => S.answers[q]);
  function retry() {
    const scene = unsettled(), old = S.probe && S.probe.scene === scene ? S.probe : { scene, line: null };
    S.probe = old; startProbe(scene, W.WHY.again, true); S.probe.fixed = true;
  }
  const lastDraw = () => S.attempts.filter((a) => !a.scene).pop();
  function probeGo() {
    if (S.step !== 'probe') return;
    if (!S.law) return answerProbe();
    if (S.probe.fixed || !nextQuestion()) enterWorlds(S.worlds[0]); else askNext();
  }

  /* ---------- 4. worlds ---------- */
  function enterWorlds(first) {
    const tabs = document.querySelector('.worlds');
    for (const b of tabs.children) { b.hidden = !S.worlds.includes(b.dataset.world); if (b.dataset.world === 'basketball') b.textContent = S.worlds.length > 4 ? 'Shot' : 'Basketball'; } // five tabs need short names
    for (const w of S.worlds) tabs.append(tabs.querySelector(`[data-world="${w}"]`));
    for (const b of document.querySelectorAll('.world')) b.dataset.result = 'wait';
    openWorld(first, true);
  }
  const tooSoon = () => elapsed() < 0.35; // the second half of a double click must not skip a world
  const toSee = () => S.worlds.slice(0, S.tour).filter((w) => !S.seen.has(w));
  function openWorld(world, stepIn) {
    S.world = world; S.dial = null; S.seen.add(world);
    document.body.dataset.world = world;
    for (const b of document.querySelectorAll('.world')) {
      const on = b.dataset.world === world;
      b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1;
      if (on) b.parentElement.scrollLeft = b.offsetLeft - 40;
    }
    buildDials(world);
    const left = toSee();
    text('next', left.length ? `Next: ${NEXT[left[0]]}` : S.drawn && S.law.id === OURS ? 'Finish' : S.law.id === OURS ? (S.won ? 'Finish' : unsettled() ? 'Answer it again' : 'Now draw it') : S.won ? 'Switch another rule' : 'Change your law');
    const call = left.length && !S.calls[left[0]] ? W.CALL[left[0]] : null;
    $('calls').hidden = !call; $('next').hidden = Boolean(call);
    if (call) {
      text('callAsk', call.ask);
      [...$('callBox').children].forEach((b, i) => { b.hidden = !call.options[i]; if (call.options[i]) { b.dataset.call = call.options[i][0]; b.textContent = call.options[i][1]; } });
    }
    const same = S.law.id === OURS;
    $('showReal').parentElement.hidden = $('key').hidden = same;
    if (stepIn) go('worlds'); else { S.since = clock; measure(); }
    startRun(S.results[world]);
  }
  function startRun(result) {
    S.shown = result; S.since = clock; S.settled = false;
    canvas.setAttribute('aria-label', { basketball: 'A basketball free throw', car: 'Two cars braking', moon: 'The Moon and Earth', jump: 'Someone jumping at the equator', feather: 'A hammer and a feather falling on the Moon', hammer: 'A hammer throw from above' }[S.world]);
    $('outcome').removeAttribute('data-result');
    if (!S.dial) say(W.START[S.world]);
  }
  function say([ask, line]) { text('sure', ''); text('key', `Red is your universe. Hollow is ours.${fan(S.world) && fan(S.world).runs ? ' Thin lines also fit your drawing.' : ''}`); text('outAsk', ask); text('outSay', line); }
  function settle() {
    if (S.settled) return;
    S.settled = true;
    const r = S.shown;
    $('outcome').dataset.result = r.outcome;
    document.querySelector(`.world[data-world="${S.world}"]`).dataset.result = S.results[S.world].outcome; // the mark is always the standard test
    if (S.dial) return say(W.DIAL[S.world](r));
    let [ask, line] = W.RESULT[S.world](S.law, r);
    if (!S.drawn) line = line.replace('In your universe', 'In this universe'); // a switched rule isn't their idea
    const said = S.calls[S.world];
    if (said) { const ok = W.callOf(S.world, r) === said; S.called[S.world] = ok; line = `${W.CALL[S.world].said(said)}${ok ? ', and you were right.' : '. That\u2019s not what happened.'} ${line}`; }
    say([ask, line]);
    text('sure', agree());
  }

  /** The same world in other universes that also fit their drawing: how many end the same way? */
  function fan(world) {
    if (!S.pool || S.pool.length < 5 || S.dial) return null; // too few to say anything
    if (!S.fans[world]) {
      const all = S.pool.slice(0, 20).map((law) => WL[world](law)), same = all.filter((r) => W.callOf(world, r) === W.callOf(world, S.results[world])).length;
      S.fans[world] = { runs: world === 'car' ? null : all.slice(0, 10).map((r) => r.run), same, of: all.length };
    }
    return S.fans[world];
  }
  function agree() {
    const f = fan(S.world);
    return f && f.same < f.of ? `I also ran ${f.of} other universes that fit your line. ${f.same || 'None'} end${f.same === 1 ? 's' : ''} this way.` : ''; // silent when they agree
  }

  const DIALS = {
    basketball: [['angle', 'Aim', 10, 85, 1, Math.round(WL.GEO.basketball.angle), (v) => `${v}\u00b0`], ['speed', 'Throw', 3, 15, 0.1, +WL.GEO.basketball.speed.toFixed(1), (v) => `${(+v).toFixed(1)} m/s`]],
    car: [['brakes', 'Brakes', 0.2, 3, 0.1, 1, (v) => `${(+v).toFixed(1)}\u00d7`]],
    moon: [['speed', 'Moon speed', 0, 2, 0.05, 1, (v) => `${(+v).toFixed(2)}\u00d7`]],
  };
  function buildDials(world) {
    const box = $('controls');
    box.textContent = '';
    for (const [key, name, min, max, step, value, show] of DIALS[world] || []) {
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
    if (world === 'jump') return { t: Math.min(e / 3, result.seconds), over: e / 3 >= result.seconds };
    if (world === 'feather') { const end = Math.max(result.heavy.seconds, result.light.seconds); return { t: Math.min(e / 1.5, end), over: e / 1.5 >= end }; }
    if (world === 'hammer') return { t: Math.min(e * 1.5, result.seconds), over: e * 1.5 >= result.seconds };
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
    const n = kept().length, right = S.law.id === OURS, rule = S.law.rule;
    text('changeAsk', right ? 'This one keeps every world' : `Kept ${n} of ${S.worlds.length} worlds`);
    text('changeName', WL.NAMES[S.law.id]);
    text('changeSay', S.won ? 'One switched rule is enough to break it. Pick another and live in it.' : right ? (unsettled() ? 'You found it by switching rules. Can you answer the question under it?' : 'You found it by switching rules. Can you draw how a ball falls under it?') : hint(S.law));
    text('changeCompany', S.won || right ? '' : W.COMPANY[S.law.id] || '');
    text('changeDraw', S.won ? 'Back to our universe' : (right || rule) && unsettled() ? 'Answer it again' : right ? 'Now draw it' : 'Draw a new line');
    text('tally', 'Or switch a rule and watch the drop:');
    text('changeCode', classCode()); $('changeCodeBox').hidden = !classCode();
    // Hidden rules sit on top of our two; show them once one has come up, or after the win.
    $('pickSide').parentElement.hidden = $('pickFall').parentElement.hidden = Boolean(rule);
    $('pickHiddenBox').hidden = !((S.law.id === OURS || rule) && (S.won || rule));
    if (!$('pickHidden').children.length) for (const id of ['', ...Object.keys(WL.HIDDEN)]) {
      const label = document.createElement('label'), input = document.createElement('input'), span = document.createElement('span');
      label.className = 'pick'; Object.assign(input, { type: 'radio', name: 'hidden', value: id });
      span.textContent = id ? { carry: 'Dropped things lose your motion', heavy: 'Heavy falls faster', curl: 'Circling things keep curving', out: 'Circling things fly outward' }[id] : 'None';
      input.addEventListener('change', () => pickRule('hidden', id));
      label.append(input, span); $('pickHidden').append(label);
    }
    for (const input of $('pickHidden').querySelectorAll('input')) input.checked = input.value === (rule || '');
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
    let law = WL.makeLaw(key === 'sideways' ? id : S.law.sideways, key === 'falling' ? id : S.law.falling, { hard: S.law.hard });
    if (key === 'hidden' && id) law = WL.hide(ours, id, STRENGTH[id]);
    S.drawn = false;
    S.probe = law.rule ? { scene: SHOWS[law.rule], ink: [], line: null, y: null, run: Ask.play(SHOWS[law.rule], law) } : null;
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
    text('winAsk', S.attempts[S.attempts.length - 1].picked ? 'You picked our universe' : 'You drew our universe');
    text('winMain', first ? 'Now break it' : 'Start over');
    text('winOther', nextQuestion(3) ? 'One more question' : first ? 'Start over' : 'Try another law');
    text('winSay', `Motion keeps going. Weight keeps adding speed. Both happen at once. That one law runs all ${['', '', '', 'three', 'four', 'five', 'six'][S.worlds.length]} worlds.`);
    S.check = false;
    for (const b of document.querySelectorAll('.answer[data-answer]')) { b.removeAttribute('aria-disabled'); delete b.dataset.right; }
    text('checkSay', '');
    go('win');
    for (const a of S.attempts) {
      const li = document.createElement('li'), c = document.createElement('canvas'), span = document.createElement('span');
      span.textContent = a.lawId === OURS && a.kept === a.of ? WL.NAMES[a.lawId] : `${WL.NAMES[a.lawId]}, kept ${a.kept} of ${a.of}`;
      li.append(c, span); list.append(li);
      window.WLScene.thumb(c, a);
    }
    list.scrollLeft = list.scrollWidth;
  }
  /** Someone who draws it right first time still gets to see a law fail: one rule switched, one guess, then the Moon. */
  function breakIt() {
    S.broke = true;
    pickRule('sideways', 'fade');
    S.breaking = true;
    showLaw();
  }
  function home() { // back to the universe they drew
    setLaw(ours, lastDraw().v, EDGE); S.drawn = true; S.probe = null;
    win();
  }
  const restart = () => { S = Object.assign(fresh(), { since: clock }); startDraw(false); };
  function answer(button) {
    if (S.check) return;
    const ok = button.dataset.answer === 'same';
    for (const b of document.querySelectorAll('.answer[data-answer]')) { b.setAttribute('aria-disabled', 'true'); if (b.dataset.answer === 'same') b.dataset.right = 'true'; }
    if (!ok) button.dataset.right = 'false';
    S.check = true; S.since = clock;
    if (!S.tested) text('winMain', 'One last test');
    text('checkSay', `${ok ? 'Right.' : 'They land together.'} Weight adds the same falling speed to both. Rolling only changes how far each one goes.`);
    $('checkSay').scrollIntoView({ block: 'center' });
  }

  /* ---------- one more line: Newton guesses it first, or our universe checks it ---------- */
  function startMore(mode) {
    const last = lastDraw(), test = mode === 'test', set = Reader.SETUPS[test ? 0 : 1];
    S.more = { mode, set: test ? 0 : 1, height: set.height, v: test ? Math.max(0.6, last.v) : S.v, speed: set.speed, ink: [], line: null, law: S.law, pool: S.pool, look: S.look, exact: S.exact };
    if (!test) S.more.guess = WL.tableDrop(S.pool ? Reader.guess(S.pool.slice(0, 60), 1) : S.law, S.v, 80, set);
    const w = W.MORE[mode];
    text('moreAsk', w.ask); text('moreSay', w.say); text('moreHint', '');
    $('moreGo').hidden = true; $('moreAgain').hidden = false; text('moreAgain', test ? 'Skip this' : 'Back to my law');
    setLaw(null);
    go('more');
  }
  function finishMore() {
    const q = S.more, c = WL.checkStroke(q.ink, q.height);
    S.inking = false;
    if (!c.ok) { text('moreHint', W.PROBLEM[c.problem]); if (c.problem !== 'floor') q.ink = []; return; }
    q.line = WL.cleanStroke(q.ink, q.height); q.at = clock;
    if (q.mode === 'test') {
      q.real = WL.tableDrop(ours, q.v, 80, q); q.kind = W.farther(q.line[q.line.length - 1].x / (q.v * FALL));
      S.tested = q.kind; const [ask, line] = W.MORE.test[q.kind];
      text('moreAsk', ask); text('moreSay', line); text('moreGo', 'Finish');
    } else {
      const miss = Reader.gap(q.guess, q.line), drawing = { stroke: S.line, flashes: lastDraw().flashes, second: { setup: q.set, stroke: q.line } }, look = Reader.read(drawing);
      const now = Reader.settle({ status: 'law', law: q.law, v: q.v, top: [{ id: q.law.id, p: 1 }] }, look, { keep: q.law.id });
      const [ask, line] = W.MORE.guess.result(100 * miss, now.law);
      q.next = now; text('moreAsk', ask); text('moreSay', line); text('moreGo', 'Live in it');
    }
    text('moreHint', ''); $('moreGo').hidden = false; $('moreAgain').hidden = q.mode === 'test'; text('moreAgain', 'Draw it again');
    S.since = clock;
    $('moreAsk').focus({ preventScroll: true });
  }
  function backToLaw(now) { // the law they drew, sharpened by the second line if there was one
    const q = S.more;
    setLaw(now ? now.law : q.law, q.v, EDGE);
    S.look = now ? now.look : q.look; S.pool = now ? now.pool : q.pool; S.exact = now ? now.exact : q.exact; S.drawn = true;
  }
  function moreGo() {
    if (S.step !== 'more' || !S.more.line) return;
    if (S.more.mode === 'test') { setLaw(ours, lastDraw().v, EDGE); S.drawn = true; return showEnd(); }
    backToLaw(S.more.next); enterWorlds(S.worlds[0]);
  }
  function moreAgain() {
    if (S.step !== 'more') return;
    const q = S.more;
    if (q.line) { q.ink = []; q.line = null; return startMoreAgain(); }
    if (q.mode === 'test') { S.tested = S.tested || 'skipped'; setLaw(ours, lastDraw().v, EDGE); S.drawn = true; return showEnd(); }
    backToLaw(null); S.more = null; showLaw();
  }
  function startMoreAgain() { const w = W.MORE[S.more.mode]; text('moreAsk', w.ask); text('moreSay', w.say); text('moreHint', ''); $('moreGo').hidden = true; text('moreAgain', 'Back to my law'); }

  /* ---------- 7. first idea and last idea ---------- */
  const ownLines = () => S.attempts.filter((a) => !a.scene && !a.borrowed); // a sample button is not somebody's idea
  function classCode() {
    const line = ownLines(), n = (a) => Reader.numbers(a.law);
    const first = line[0], last = line[line.length - 1];
    if (!first) return '';
    return window.WLCode.write({ first: first.lawId, ...n(first), last: last.lawId, hidden: S.firstAnswers, won: S.won, test: S.tested === 'right', called: Object.values(S.called).filter(Boolean).length, tag: S.tag });
  }
  function showEnd() {
    const line = ownLines(), first = line[0], last = line[line.length - 1], one = first === last;
    text('endAsk', one ? (last.picked ? 'You picked our universe' : 'You had it from the start') : 'You changed your universe');
    const calls = Object.values(S.called), right = calls.filter(Boolean).length;
    text('endSay', `${calls.length ? `You called ${right} of ${calls.length} ${calls.length === 1 ? 'world' : 'worlds'} right before you saw ${calls.length === 1 ? 'it' : 'them'}. ` : ''}${W.MORE.end[S.tested] || ''}`);
    text('endCode', classCode()); document.querySelector('.compare').open = false; $('why').value = '';
    $('endFirst').hidden = one;
    text('endFirstName', one ? '' : `First idea: ${WL.NAMES[first.lawId]}`); text('endLastName', one ? WL.NAMES[last.lawId] : `Now: ${WL.NAMES[last.lawId]}`);
    text('endMain', S.attempts.length === 1 && !S.broke ? 'Now break it' : 'Start over'); text('endOther', 'Try another law');
    go('end');
    if (!one) window.WLScene.thumb($('endFirst').querySelector('canvas'), first);
    window.WLScene.thumb($('endLast').querySelector('canvas'), last);
  }

  /* ---------- pointer and keyboard ---------- */
  const world = (e) => scene.toWorld(e.clientX, e.clientY);
  let dragging = false;

  const CLIP = { runner: 1.6, weights: 1.6, string: 2.4 }; // seconds before a question waits for an answer
  const probeReady = () => calm || clock - S.probe.at >= CLIP[S.probe.scene];
  const smallAt = (y) => Math.min(Ask.SCENES.weights.height, Math.max(Ask.SCENES.weights.small.r, y));
  function placeSmall(y) { S.probe.y = smallAt(y); S.probe.hoverY = null; $('probeGo').disabled = false; }
  function probeInk(p) {
    const list = S.probe.ink, last = list[list.length - 1];
    if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 0.012) list.push(p);
  }
  function ink(p, list = S.ink) {
    const last = list[list.length - 1];
    if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 0.004) list.push(p);
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    const p = world(e);
    if (S.step === 'draw' && !S.sample) {
      const last = S.ink[S.ink.length - 1];
      if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 0.15) S.ink = [];
      S.inking = true; ink(p); text('drawHint', '');
    } else if (S.step === 'probe' && !S.law) {
      const q = S.probe;
      if (!probeReady()) q.at = -99; // they already know what to do: skip the clip
      if (q.scene === 'weights') placeSmall(p.y); else {
        const last = q.ink[q.ink.length - 1];
        if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 0.3) q.ink = [];
        S.inking = true; probeInk(p); text('probeHint', '');
      }
      dragging = true;
    } else if (S.step === 'more' && !S.more.line) {
      const q = S.more, last = q.ink[q.ink.length - 1];
      if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 0.15) q.ink = [];
      S.inking = true; ink(p, q.ink); text('moreHint', '');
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
    } else if (S.step === 'more' && S.inking) {
      const all = e.getCoalescedEvents ? e.getCoalescedEvents() : [], list = S.more.ink;
      for (const q of all.length ? all : [e]) { ink(world(q), list); if (list[list.length - 1].y <= -0.005) return finishMore(); }
    } else if (S.step === 'probe' && !S.law) {
      const q = S.probe;
      if (q.scene === 'weights') { if (dragging) placeSmall(world(e).y); else q.hoverY = e.pointerType === 'mouse' && q.y === null && probeReady() ? smallAt(world(e).y) : null; }
      else if (S.inking) {
        const all = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
        for (const c of all.length ? all : [e]) { probeInk(world(c)); if (q.scene === 'runner' && q.ink[q.ink.length - 1].y <= 0) return answerProbe(); }
      }
    } else if (S.step === 'flash') {
      const share = WL.nearestShare(S.line, world(e));
      if (dragging && S.active >= 0) { moveFlash(S.active, share); if (S.shares.length === 3) S.since = clock; }
      else S.hover = S.shares.length < 3 && e.pointerType === 'mouse' ? WL.along(S.line, share) : null;
    }
  });
  const lift = () => { if (S.inking) { if (S.step === 'probe') answerProbe(); else if (S.step === 'more') finishMore(); else finishInk(); } dragging = false; };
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
    } else if (S.step === 'more' && !S.more.line) {
      const list = S.more.ink;
      if (move) {
        if (!list.length) list.push({ x: 0, y: S.more.height });
        const p = list[list.length - 1];
        ink({ x: p.x + 0.04 * move[0], y: p.y + 0.04 * move[1] }, list);
        if (list[list.length - 1].y <= -0.005) finishMore();
      } else if (e.key === 'Enter' && list.length) finishMore();
      else return;
    } else if (S.step === 'probe' && !S.law) {
      const q = S.probe;
      if (q.scene === 'weights') {
        if (move && move[1]) { placeSmall((q.y ?? 2.5) + 0.2 * move[1]); text('announce', `Small ball ${q.y.toFixed(1)} meters up.`); }
        else if (e.key === 'Enter' && q.y !== null) answerProbe(); else return;
      } else if (move) {
        if (!q.ink.length) q.ink = [{ ...Ask.SCENES[q.scene].start }];
        const p = q.ink[q.ink.length - 1];
        probeInk({ x: p.x + 0.1 * move[0], y: p.y + 0.1 * move[1] });
        if (q.scene === 'runner' && q.ink[q.ink.length - 1].y <= 0) answerProbe();
      } else if (e.key === 'Enter' && q.ink.length) answerProbe(); else return;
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
    else if (b.id === 'changeDraw' && unsettled() && (S.law.rule || S.law.id === OURS)) retry();
    else if (b.dataset.go === 'redraw') startDraw(true);
    else if (b.dataset.go === 'misread') misread();
    else if (b.dataset.guess) { if (S.step !== 'law') return; S.calls.moon = b.dataset.guess; enterWorlds('moon'); }
    else if (b.dataset.call) { const w = toSee()[0]; if (!w || tooSoon()) return; settle(); S.calls[w] = b.dataset.call; openWorld(w); }
    else if (b.dataset.world) openWorld(b.dataset.world);
    else if (b.dataset.answer) answer(b);
  });
  $('find').onclick = find;
  const pick = (i) => { if (S.step !== 'pair') return; const p = S.read.pair[i]; accept(p.law, p.v, { exact: true, picked: true, pool: poolOf(S.read.pool, p.law) }); };
  $('pairA').onclick = () => pick(0);
  $('pairB').onclick = () => pick(1);
  $('moveFlashes').onclick = () => { S.active = -1; flashChanged(); go('flash'); };
  $('testMore').onclick = () => { if (S.step === 'law' && S.law) startMore('guess'); };
  $('moreGo').onclick = moreGo;
  $('moreAgain').onclick = moreAgain;
  $('live').onclick = () => { if (S.step !== 'law' || !S.law) return; S.breaking = false; if (nextQuestion()) askNext(); else enterWorlds(S.worlds[0]); };
  $('changeLive').onclick = () => { S.breaking = false; enterWorlds(S.worlds[0]); };
  $('probeGo').onclick = probeGo;
  $('probeAgain').onclick = () => { S.probe.at = clock; S.probe.ink = []; };
  $('again').onclick = () => startRun(S.shown);
  $('next').onclick = () => {
    if (S.step !== 'worlds' || tooSoon()) return;
    settle();
    const left = toSee();
    if (left.length) return openWorld(left[0]);
    for (const w of S.worlds) document.querySelector(`.world[data-world="${w}"]`).dataset.result = S.results[w].outcome;
    if (S.law.id === OURS && S.won) home(); else if (S.law.id === OURS && S.drawn) win(); else if (S.law.id === OURS) { if (unsettled()) retry(); else startDraw(true); } else startChange();
  };
  $('home').onclick = (e) => { e.preventDefault(); restart(); };
  const explore = () => { pickRule('sideways', 'fade'); startChange(); };
  for (const id of ['winMain', 'winOther', 'endMain', 'endOther']) $(id).onclick = () => ({ 'Now break it': breakIt, 'One last test': () => startMore('test'), 'One more question': () => { setLaw(ours, lastDraw().v, EDGE); S.drawn = true; askNext(3); S.probe.fixed = true; }, 'Start over': restart, 'Try another law': explore })[$(id).textContent]();
  document.querySelector('.worlds').addEventListener('keydown', (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!d) return;
    openWorld(S.worlds[(S.worlds.indexOf(S.world) + d + S.worlds.length) % S.worlds.length]);
    document.querySelector(`.world[data-world="${S.world}"]`).focus();
    e.preventDefault();
  });

  /* ---------- what the scene shows ---------- */
  const TICKS = 10; // guesses a second while they draw
  /** Which of 400 universes could still be theirs, given the line so far and any flashes. */
  function ruleOut(s, stroke, given) {
    if (stroke.length < 4) return;
    if (!S.odds || clock - S.oddsAt > 1 / TICKS) { S.odds = Net.odds(Net.read(stroke, given)); S.oddsAt = clock; }
    s.universes = Net.UNIVERSES; s.odds = S.odds;
    const n = S.odds.reduce((k, v) => k + (v >= 0.03), 0);
    for (const id of ['drawOdds', 'flashOdds']) text(id, `Each dot is a universe. ${n} of 400 still fit.`); // drawn in the scene; this is for screen readers
  }
  const loopFor = (t, seconds, slow) => calm ? seconds : Math.min(seconds, (t % (seconds * slow + REST)) / slow);

  /** A question's scene: the clip, their answer, then their law played back. */
  function probePicture(s, e) {
    const q = S.probe, C = Ask.SCENES[q.scene];
    s.world = q.scene; s.ghost = q.ghost; s.enter = 1;
    s.drawing = q.ink.length ? q.ink : null;
    if (S.law) {
      const r = q.run, t = s.t = loopFor(e, r.seconds, 2.5);
      if (q.scene === 'weights') { s.heavy = WL.at(r.heavy, t); s.light = WL.at(r.light, t); }
      else { s.run = r.run; s.ball = WL.at(r.run, t); }
      if (q.scene === 'runner') s.rider = { x: C.speed * t };
      s.snapped = true;
      return;
    }
    const k = calm ? 1 : Math.min(1, (clock - q.at) / CLIP[q.scene]);
    if (q.scene === 'runner') { s.rider = { x: -1.5 * (1 - k) }; s.ball = { x: s.rider.x, y: C.height }; }
    else if (q.scene === 'weights') {
      const fall = Math.max(0, (k - 0.25) / 0.75);
      s.heavy = { x: C.big.x, y: C.height * (1 - fall * fall) };
      s.beads = q.y !== null ? [{ x: C.small.x, y: q.y }] : []; s.hover = q.hoverY !== null && q.y === null ? { x: C.small.x, y: q.hoverY } : null;
    } else { const a = -4.8 * Math.PI / 2 * (1 - k); s.ball = { x: Math.cos(a), y: Math.sin(a) }; s.snapped = k >= 1; }
  }

  function picture() {
    const e = elapsed(), flood = calm ? 1 : Math.min(1, (clock - S.floodAt) / FLOOD);
    const s = { world: 'table', phase: S.step, inset, lawId: S.law ? S.law.id : null, clock, calm, flood: S.law ? flood : 1, floodFrom: S.floodFrom, enter: Math.min(1, e / 0.5), outcome: null, ball: { ...EDGE }, active: -1, inking: S.inking };
    if (S.step === 'draw') {
      s.ghost = S.ghost; s.drawing = S.ink; s.enter = 1;
      if (S.ink.length) ruleOut(s, WL.pinStart(S.ink), { done: false }); else { S.odds = null; text('drawOdds', ''); }
      if (S.sample) {
        const k = calm ? 1 : Math.min(1, (clock - S.sample.at) / 0.9), n = Math.max(2, Math.round(k * S.sample.run.length));
        s.drawing = S.sample.run.slice(0, n);
        if (k >= 1) S.sample.done();
      }
      if (!S.attempts.length && !S.ink.length && !S.sample && !calm && clock < 0.8) { s.phase = 'intro'; const k = clock / 0.8; s.ball = { x: -0.55 * (1 - k), y: H }; }
    } else if (S.step === 'flash' || S.step === 'unknown') {
      s.phase = 'flash'; s.enter = 1;
      s.drawing = S.line; s.beads = beads(); s.active = S.step === 'flash' ? S.active : -1; s.hover = S.hover;
      if (S.step === 'flash') ruleOut(s, S.line, { flashes: beads() });
      if (S.shares.length === 3 && !dragging) s.ball = WL.along(S.line, shareAt(loop(e)));
    } else if (S.step === 'pair') {
      s.enter = 1; s.t = loop(e);
      s.pair = S.read.pair.map((p, i) => { const run = WL.tableDrop(p.law, p.v); return { name: 'AB'[i], ball: WL.at(run, s.t), path: points(run) }; });
    } else if (S.step === 'probe') probePicture(s, e);
    else if ((S.step === 'law' || S.step === 'change') && S.law.rule) { s.phase = 'law'; probePicture(s, Math.max(0, e - (calm ? 0 : 0.5))); }
    else if (S.step === 'law' || S.step === 'change') {
      s.phase = 'law'; s.enter = 1; s.t = loop(Math.max(0, e - (calm ? 0 : 0.5)));
      s.run = WL.tableDrop(S.law, S.v); s.drawing = S.drawn ? S.line : null; s.fit = points(s.run);
      if (S.step === 'law') { s.shadows = true; s.real = WL.tableDrop(ours, S.v || 1.5); if (S.pool) s.fan = S.tableFan || (S.tableFan = S.pool.slice(0, 12).map((law) => points(WL.tableDrop(law, law.speed, 48)))); }
    } else if (S.step === 'more') {
      const q = S.more, end = q.height > 1 ? FALL * Math.SQRT2 : FALL, t = calm ? end : Math.min(end, (e % (end * SLOW + REST)) / SLOW);
      s.phase = 'draw'; s.enter = 1; s.drop = { height: q.height, speed: q.v * q.speed }; s.ball = { x: 0, y: q.height };
      s.drawing = q.line || q.ink;
      if (q.line) { s.phase = 'law'; s.t = t; if (q.real) s.real = q.real; else s.fit = q.fit || (q.fit = points(q.guess)); }
    } else if (S.step === 'win' || S.step === 'end') {
      s.enter = 1; s.t = loop(e);
      if (S.check && S.step === 'win') {
        const a = WL.tableDrop(WL.makeLaw('quit', 'accel'), 0), b = WL.tableDrop(ours, 2.4);
        s.pair = [{ name: 'A', ball: WL.at(a, s.t), path: points(a) }, { name: 'B', ball: WL.at(b, s.t), path: points(b) }];
      } else { s.run = WL.tableDrop(S.law, S.v); s.drawing = S.line; }
    } else {
      const r = S.shown, real = oursIn[S.world], { t, over } = worldTime(S.world, r, real, Math.max(0, e - 0.35));
      if (over) settle();
      s.world = S.world; s.t = t; s.outcome = over ? r.outcome : null;
      const showReal = $('showReal').checked && (S.law.id !== OURS || S.dial);
      if (S.world === 'feather') {
        s.heavy = WL.at(r.heavy.run, t); s.light = WL.at(r.light.run, t);
        if (showReal) { s.realHeavy = WL.at(real.heavy.run, t); s.realLight = WL.at(real.light.run, t); }
      } else if (S.world === 'car') {
        s.cars = r.cars.map((c) => carAt(c, t)); s.realCars = showReal ? real.cars.map((c) => carAt(c, t)) : null;
      } else {
        s.run = r.run; s.ball = WL.at(r.run, t); s.real = showReal ? real.run : null;
        const f = fan(S.world); if (f && f.runs) s.fan = f.runs;
        if (S.world === 'moon') { s.label = t; }
      }
    }
    if (S.law) s.move = (t, vx, vy) => ({ x: vx * WL.push(S.law, t), y: vy * WL.push(S.law, t) - WL.G * WL.weight(S.law, t) });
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
  /* Two big files wait until the page is ready to use: the reader's numbers, needed after the first line,
     then the 3D worlds, which never swap in while someone is drawing. */
  const add = (src) => { const tag = document.createElement('script'); tag.src = src; document.body.append(tag); return tag; };
  function load3D() { if (S.inking || S.sample || dragging) setTimeout(load3D, 700); else add('world3d.js'); }
  window.addEventListener('load', () => { const tag = add('reader-weights.js'); tag.onload = tag.onerror = () => setTimeout(load3D, 600); });
  resize();
  go('draw', false);
  /** A link such as #fade-wait.moon opens one universe, for a teacher to show the class. */
  const link = /^#([a-z]+-[a-z]+)(?:\.([a-z]+))?$/.exec(location.hash);
  if (link && WL.LAWS.includes(link[1])) { S.worlds = BASE; setLaw(WL.makeLaw(...link[1].split('-')), DEFAULT_V[link[1].split('-')[0]], EDGE); enterWorlds(BASE.includes(link[2]) ? link[2] : 'basketball'); }
  requestAnimationFrame(frame);
})();
