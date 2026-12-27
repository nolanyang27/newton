/* The guided path. One step is open at a time, and the next opens when a new question is answered right. */
(function () {
  'use strict';
  const WL = window.WL, Ideas = window.WLIdeas, W = window.WLPathWords, H = Ideas.H, G = WL.G;
  const $ = (id) => document.getElementById(id);
  const ORDER = ['drop', 'apart', 'race', 'lunar', 'shot', 'car', 'orbit', 'tricks', 'open'];
  const V = 1.7;                      // the white ball's speed on the table, in m/s

  const S = { step: 'drop', at: 0, clock: 0, act: null, done: new Set(), read: null, first: null, scene: {}, tricks: {}, found: new Set(), tag: Math.floor(Math.random() * 4096) };
  let hand = [];
  const P = window.WLPicture(S), { canvas, real, lands, look, layout, world, X, Y, WALL } = P;

  /* ---------- words and buttons ---------- */
  function say({ h, p }, keep) { if (h) $('ask').textContent = h; else if (!keep) $('ask').textContent = ''; $('say').textContent = p || ''; layout(); }
  function button(text, then, off = false) { const b = $('go'); b.hidden = !text; b.textContent = text || ''; b.disabled = off; b.onclick = then ? () => { if (performance.now() - S.pressed < 350) return; S.pressed = performance.now(); then(); } : null; }
  function choices(options, then) {
    const box = $('choices'); box.hidden = !options; box.textContent = '';
    for (const [id, label] of options || []) { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.dataset.choice = id; b.onclick = () => then(id); box.append(b); }
  }
  function rail() {
    const list = $('rail'); list.textContent = '';
    ORDER.forEach((id, i) => {
      const li = document.createElement('li'), state = S.done.has(id) ? 'done' : id === S.step ? 'now' : 'locked', name = W.steps[id]; li.className = state;
      if (S.done.has('open') && id !== 'open') { const b = document.createElement('button'); b.type = 'button'; b.title = name; b.setAttribute('aria-label', `Step ${i + 1}, ${name}, open again`); b.onclick = () => start(id); li.append(b); }
      else { li.title = state === 'locked' ? 'Locked' : name; li.setAttribute('aria-label', `Step ${i + 1}, ${state === 'locked' ? 'locked' : name}${state === 'done' ? ', done' : ''}`); }
      list.append(li);
    });
  }
  function act(name) { S.act = name; document.body.dataset.act = name || ''; }
  function show(scene, view) { S.scene = scene; S.at = S.clock; if (view) look(view); }

  /* ---------- steps ---------- */
  /** Another case after every wrong answer, for as long as it takes. */
  const rounds = (list, asked) => { let i = 0; const next = () => asked(list[i % list.length], i++); return next; };
  function start(id) {
    S.step = id; S.pressed = 0; choices(null); button(null); $('links').hidden = true; note(null); document.body.dataset.step = id; rail(); (STEPS[id] || Worlds[id])(); $('ask').focus({ preventScroll: true });
  }
  function finish() { S.done.add(S.step); if (S.done.has('open')) return start('open'); const next = ORDER[ORDER.indexOf(S.step) + 1]; start(next); }

  const TABLE = { x0: -0.62, x1: 1.3, y1: 1.02 };
  function askDraw(words, scene, then) {
    say(words); button(null); S.ink = [{ x: 0, y: H }]; hand = []; S.grab = null; act('drag'); S.then = then;
    show({ kind: 'draw', ...scene }, scene.view || TABLE);
  }
  /** The line has reached the floor. */
  function drawn() {
    act(null);
    if (Ideas.wild(hand)) return askDraw(W.drop.wild, S.scene, S.then);
    const read = Ideas.read(S.ink);
    if (!read.idea) return askDraw(W.drop.wild, S.scene, S.then);
    S.then(read);
  }
  const mine = (read, v) => ({ who: 'mine', at: Ideas.ride(read.stroke, read.law), line: read.stroke, speed: v, law: read.law });
  /** How fast the real ball left the table, if it left the way theirs did. */
  const leaving = (read) => read.idea === 'stops' ? V : Math.min(2.6, Math.max(0.9, read.idea === 'runsout' ? read.law.speed : read.stroke[read.stroke.length - 1].x / 0.4));

  const MOON_G = WL.GEO.feather.g, FAST = 1.1, moonT = lands(H, MOON_G);
  const STEPS = {
    drop() {
      askDraw(W.drop.ask, { roll: V }, (read) => {
        S.read = read; S.first = S.first || read; say(W.drop.reading); show({ kind: 'reading', line: read.stroke, frames: Ideas.narrowing(read.stroke), seconds: P.calm ? 0.4 : 2.4, done: () => compare(read) });
      });
    },
    /** One drag of the ball places both of its shadows: how far forward, and how far down. */
    apart() {
      const list = [{ v: 1.5, h: H, ask: 3, w: W.apart.ask }, { v: 2.2, h: 1.1, ask: 4, w: W.apart.ask2 }, { v: 1, h: H, ask: 3, w: W.apart.ask3 }]; let i = 0;
      const next = () => {
        const m = list[i++ % list.length], at = real(m.v, m.h), truth = at(m.ask * 0.1), last = at((m.ask - 1) * 0.1), view = { x0: -0.62, x1: 1.42, y1: m.h + 0.24 }, put = { x: last.x + 0.05, y: last.y - 0.03 }, scene = { kind: 'apart', ...m, truth, put, from: put };
        say(m.w); act('drag');
        show({ ...scene, tool: { step: 0.02, at: () => S.scene.put, move: (q) => { S.scene.put = { x: Math.min(WALL - 0.06, Math.max(0, q.x)), y: Math.min(m.h, Math.max(0, q.y)) }; $('go').disabled = false; } } }, view);
        button(W.check, () => {
          const got = S.scene.put, forward = Math.abs(got.x - truth.x) <= Math.max(0.05, 0.4 * m.v * 0.1), down = Math.abs(got.y - truth.y) <= 0.3 * (last.y - truth.y); act(null); show({ ...scene, put: got, told: true }, view);
          if (forward && down) { say(W.apart.right); return button(W.next, finish); }
          say(W.apart[down ? 'forward' : forward ? 'down' : 'neither']); button(W.oneMore, next);
        }, true);
      };
      next();
    },
    race() {
      const next = rounds([[W.race.ask, H], [W.race.ask2, 2 * H], [W.race.ask3, 0.75 * H]], ([w, h]) => {
        const view = reach(2.7 * lands(h)), scene = { kind: 'race', h, v: [0.9, 2.7] }; view.y1 = h + 0.24;
        say(w); button(null); act(null); show({ ...scene, wait: true }, view);
        choices(W.race.options, (id) => { choices(null); show(scene, view); say(id === 'same' ? W.race.right : W.race.wrong); id === 'same' ? button(W.next, finish) : button(W.oneMore, next); });
      });
      next();
    },
    /** Both ideas at once: the forward speed stays, the fall is slower. Newton has already guessed what they'll draw, from their first line. */
    lunar() {
      let tries = 0; const far = FAST * moonT, view = reach(far), place = { moon: true, g: MOON_G }, was = S.first && S.first.idea !== 'right' ? expected(S.first.law) : null;
      const ask = (w) => askDraw(w, { ...place, roll: FAST, ghost: FAST, help: tries > 1 && FAST, view }, (read) => {
        const end = read.stroke.at(-1).x, k = end / far, good = read.idea === 'right', win = good && k >= 0.75 && k <= 1.3; say(win ? W.lunar.right : !good ? W.drop[read.idea] : k < 1 ? W.lunar.short : W.lunar.long);
        const own = mine(read, FAST), T = moonT; own.at = ((f) => (t) => f(0.4 * t / T))(own.at);
        show({ kind: 'table', ...place, balls: [own, { who: 'real', at: real(FAST, H, MOON_G), speed: FAST }], guess: win && was, slip: good ? null : slip(read) }, reach(Math.max(end, far)));
        if (!tries && !S.moon) S.moon = win ? 'first' : 'later'; if (win) { if (was) note(W.lunar.guess); return button(W.next, () => { note(null); finish(); }); }
        tries++; button(W.retry, () => ask(tries > 1 ? W.lunar.help : W.lunar.ask));
      });
      ask(W.lunar.ask);
    },
  };
  /** Their first idea, run on the Moon. */
  function expected(law) { const own = { ...law, speed: 1 }, out = []; for (let t = 0; t < 8; t += 0.02) { const p = { x: FAST * WL.push(own, t, 1), y: H - MOON_G * WL.weight(own, t) }; out.push(p); if (p.y <= 0 || p.x > 3) break; } return out; }
  function compare(read) {
    const v = leaving(read), w = W.drop[read.idea], p = Math.round(100 * read.chance[read.idea]); say(w); note(p >= 60 ? W.sure.yes(p) : W.sure.no(p));
    show({ kind: 'table', balls: [mine(read, v), { who: 'real', at: real(v), speed: v }], slip: slip(read), arrows: ['stops', 'runsout', 'swoop'].includes(read.idea) ? 'forward' : ['steady', 'waits'].includes(read.idea) ? 'down' : null }, reach(Math.max(read.stroke.at(-1).x, v * 0.4)));
    button(w.go, () => { note(null); read.idea === 'right' ? finish() : whatIf(); });
  }
  const slip = (read) => { const p = Ideas.slip(read); return p && { ...p, text: W.slip[read.idea] }; };
  const reach = (x) => ({ ...TABLE, x1: Math.max(1.3, x + 0.32) });
  const note = (text) => { $('note').hidden = !text; $('note').textContent = text || ''; layout(); };

  /** A free throw whose forward speed keeps growing. Up and down stay real, so the forward mistake is the only thing you see. */
  function tooFar(law) {
    const g = WL.GEO.basketball, a = g.angle * Math.PI / 180, run = [];
    for (let i = 0; i <= 200; i++) { const t = i / 100, p = { t, x: g.speed * Math.cos(a) * WL.push(law, t, g.speed), y: g.release.y + g.speed * Math.sin(a) * t - G * t * t / 2 }; if (p.y < g.r) break; run.push(p); }
    return { run, kind: 'long', landX: run[run.length - 1].x, seconds: run[run.length - 1].t };
  }
  /** The same mistake, somewhere else. */
  function whatIf() {
    const read = S.read, id = read.idea;
    say(W.what[id]);
    if (id === 'steady' || id === 'waits') {
      const tall = id === 'steady' ? 30 : 2, law = read.law, k = id === 'steady' ? null : 0.45;
      const own = (t) => ({ x: 0, y: Math.max(0, id === 'steady' ? tall - H / 0.4 * t : tall - G * Math.max(0, t - k) ** 2 / 2) }), T = id === 'steady' ? tall / (H / 0.4) : k + lands(tall);
      show({ kind: 'ledge', tall, own, real: real(0, tall), T, law }, id === 'steady' ? { x0: -16, x1: 16, y1: 34 } : { x0: -1.6, x1: 1.6, y1: 2.35 });
    } else {
      const law = id === 'runsout' ? read.law : id === 'stops' ? WL.makeLaw('quit', 'accel') : WL.makeLaw('grow', 'accel', { tau: 0.8 });
      show({ kind: 'shot', own: id === 'swoop' ? tooFar(law) : WL.basketball(law), real: WL.basketball(WL.makeLaw('keep', 'accel')), law }, { x0: -1.1, x1: 5.4, y1: 4.35 });
    }
    button(W.what.go, finish);
  }

  /* ---------- hand ---------- */
  function extend(p) {
    const q = Ideas.follow(S.ink, p), last = S.ink[S.ink.length - 1];
    if (Math.hypot(q.x - last.x, q.y - last.y) < 0.006) return;
    S.ink.push(q); if (q.y <= 0.012) { q.y = 0; S.grab = null; drawn(); }
  }
  /** What the hand is moving: the ball's path, or whatever the scene brings (scene.tool). at(): where it is now. move(q): put it there. */
  const pen = { step: 0.03, at: () => S.ink[S.ink.length - 1], down: () => hand.push(pen.at()), move: (q) => { hand.push(q); extend(q); }, up: () => { if (S.ink.length > 3) say(W.drop.more, true); }, key: (q) => extend(q) };
  const tool = () => S.scene.tool || pen;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button || S.act !== 'drag') return;
    const p = world(e), at = tool().at(); S.grab = { dx: at.x - p.x, dy: at.y - p.y }; canvas.setPointerCapture(e.pointerId); document.body.dataset.act = 'dragging'; if (tool().down) tool().down();
  });
  canvas.addEventListener('pointermove', (e) => {
    const all = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    for (const c of all.length ? all : [e]) { if (!S.grab) return; const p = world(c); tool().move({ x: p.x + S.grab.dx, y: p.y + S.grab.dy }); }
  });
  const up = () => { if (!S.grab) return; S.grab = null; if (S.act === 'drag') { document.body.dataset.act = 'drag'; if (tool().up) tool().up(); } };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('keydown', (e) => {
    const d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, -1], ArrowUp: [0, 1] }[e.key], t = tool(); if (S.act !== 'drag') return;
    if (e.key === 'Enter' && t.enter) { e.preventDefault(); return t.enter(); }
    if (!d) return; e.preventDefault(); const at = t.at(), q = { x: at.x + d[0] * t.step, y: at.y + d[1] * t.step }; (t.key || t.move)(q);
  });

  const Worlds = window.WLWorlds({ S, P, W, rounds, say, button, choices, show, act, finish, rail, mine, leaving, reach, note, start });
  start([...ORDER, 'universe'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'drop'); P.run();
  window.__path = { S, X, Y, ballR: P.ballR, start }; // for the tests
})();
