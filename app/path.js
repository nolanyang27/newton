/* The guided path. One step is open at a time, and the next opens when a new question is answered right. */
(function () {
  'use strict';
  const WL = window.WL, Ideas = window.WLIdeas, W = window.WLPathWords, H = Ideas.H, G = WL.G;
  const $ = (id) => document.getElementById(id);
  const ORDER = ['drop', 'forward', 'down', 'both', 'again', 'shot', 'car', 'moon', 'tricks', 'open'];
  const V = 1.7;                      // the white ball's speed on the table, in m/s

  const S = { step: 'drop', at: 0, clock: 0, act: null, order: ORDER.slice(), done: new Set(), read: null, first: null, scene: {}, tries: 0, tricks: {}, tag: Math.floor(Math.random() * 4096) };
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
    S.order.forEach((id, i) => {
      const li = document.createElement('li'), state = S.done.has(id) ? 'done' : id === S.step ? 'now' : 'locked', name = W.steps[id]; li.className = state;
      if (S.done.has('open') && id !== 'open') { const b = document.createElement('button'); b.type = 'button'; b.title = name; b.setAttribute('aria-label', `Step ${i + 1}, ${name}, open again`); b.onclick = () => start(id); li.append(b); }
      else { li.title = state === 'locked' ? 'Locked' : name; li.setAttribute('aria-label', `Step ${i + 1}, ${state === 'locked' ? 'locked' : name}${state === 'done' ? ', done' : ''}`); }
      list.append(li);
    });
  }
  function act(name) { S.act = name; document.body.dataset.act = name || ''; }
  function show(scene, view) { S.scene = scene; S.at = S.clock; if (view) look(view); }

  /* ---------- steps ---------- */
  function start(id) {
    S.step = id; S.tries = 0; S.pressed = 0; $('how').hidden = true; know(false); choices(null); button(null); $('links').hidden = true; Worlds.note(null); document.body.dataset.step = id; rail(); (STEPS[id] || Worlds[id])(); $('ask').focus({ preventScroll: true });
  }
  function finish() { S.done.add(S.step); if (S.done.has('open')) return start('open'); const next = S.order[S.order.indexOf(S.step) + 1]; start(next); }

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

  const STEPS = {
    drop() {
      askDraw(W.drop.ask, { roll: V }, (read) => {
        S.read = read; S.first = S.first || read;
        const v = leaving(read), w = W.drop[read.idea], pair = [mine(read, v), { who: 'real', at: real(v), speed: v }];
        S.order = ['steady', 'waits'].includes(read.idea) ? ['drop', 'down', 'forward', ...ORDER.slice(3)] : ORDER.slice(); rail();
        say(w); show({ kind: 'table', balls: pair, arrows: ['stops', 'runsout', 'swoop'].includes(read.idea) ? 'forward' : ['steady', 'waits'].includes(read.idea) ? 'down' : null }, reach(Math.max(read.stroke.at(-1).x, v * 0.4)));
        $('how').hidden = false; bars(read);
        button(w.go, read.idea === 'right' ? finish : whatIf);
      });
    },
    forward() {
      const rounds = [{ v: 2, seen: [0, 1, 2], ask: 3 }, { v: 1.25, seen: [0, 1, 2], hide: [2], ask: 3 }, { v: 2.5, seen: [0, 1], ask: 3 }, { v: 1.6, seen: [0, 1, 2], ask: 3 }];
      marks('forward', rounds, (r) => ({ kind: 'floor', v: r.v, h: H, seen: r.seen.filter((k) => !(r.hide || []).includes(k)), ask: r.ask, start: r.v * 0.1 * (r.ask - 1) + 0.07, truth: r.v * 0.1 * r.ask, step: r.v * 0.1 * (r.hide || r.seen.length < 3 ? 2 : 1), max: 1.3 }));
    },
    down() {
      const tall = G * 0.25 / 2, rounds = [{ h: H, seen: [0, 1, 2], ask: 3 }, { h: tall, seen: [0, 1, 2, 3], ask: 4 }, { h: H, seen: [0, 1, 2], ask: 3 }];
      const d = (k) => G * (k * 0.1) ** 2 / 2;
      marks('down', rounds, (r) => ({ kind: 'wall', v: 1.5, h: r.h, seen: r.seen, ask: r.ask, start: r.h - d(r.ask - 1) - 0.06, truth: r.h - d(r.ask), last: d(r.ask - 1) - d(r.ask - 2), step: d(r.ask) - d(r.ask - 1), before: r.h - d(r.ask - 1) }));
    },
    both() {
      const round = (w, v, then) => {
        say(w); button(null); act(null); show({ kind: 'race', v, wait: true }, reach(v * 0.4));
        choices(w.options, (id) => { choices(null); show({ kind: 'race', v }, reach(v * 0.4)); then(id); });
      };
      const last = (id) => { if (id === 'same') { say(W.both.done); button(W.next, finish); } else { say(W.both[id]); button(W.oneMore, () => round(W.both.ask2, 3 * 0.9, last)); } };
      round(W.both.ask, 1.4, (id) => { say(id === 'same' ? W.both.right : W.both[id]); button(W.oneMore, () => round(W.both.ask2, 3 * 0.9, last)); });
    },
    again() {
      const slow = 1.3, fast = 2 * slow, ask = (w, help) => askDraw(w, { roll: fast, ghost: slow, help: help && fast, view: reach(fast * 0.4) }, (read) => {
        const end = read.stroke.at(-1).x, k = end / (fast * 0.4), good = read.idea === 'right', w = !good ? W.drop[read.idea] : k < 0.78 ? W.again.short : k > 1.3 ? W.again.long : W.again.right;
        say(w); show({ kind: 'table', balls: [mine(read, fast), { who: 'real', at: real(fast), speed: fast }], arrows: good ? null : ['stops', 'runsout', 'swoop'].includes(read.idea) ? 'forward' : 'down' }, reach(Math.max(end, fast * 0.4)));
        if (w === W.again.right) return button(W.next, finish);
        S.tries++; button(W.retry, () => ask(S.tries > 1 ? W.again.help : W.again.ask, S.tries > 1));
      });
      ask(W.again.ask);
    },
  };
  const reach = (x) => ({ ...TABLE, x1: Math.max(1.3, x + 0.32) });

  /** Forward and down work the same way: some shadows are shown, and they place the next one. */
  function marks(name, rounds, make) {
    let i = 0;
    const ask = () => {
      const m = make(rounds[i % rounds.length]); m.put = m.start; say(i ? W[name].ask2 : { h: S.done.has(name === 'down' ? 'forward' : 'down') ? W[name].second : W[name].first, p: W[name].ask.p }); if (i > 1) $('ask').textContent = 'One more.', $('say').textContent = `Drag the red shadow to flash ${m.ask}.`;
      show({ ...m, mark: true }, { x0: -0.62, x1: name === 'down' ? 1.42 : 1.4, y1: m.h + 0.24 }); act('drag');
      button(W.check, () => {
        m.put = S.scene.put; const off = name === 'forward' ? (m.put - m.truth) / m.step : ((m.before - m.put) - m.step) / m.step, room = name === 'forward' ? 0.3 : 0.22, good = Math.abs(off) <= room;
        act(null); show({ ...m, mark: true, told: true }); i++;
        if (good && i > 1) { say(W[name].done); return button(W.next, finish); }
        say(good ? W[name].right : off < 0 ? W[name].near : W[name].far); button(W.oneMore, ask);
      }, true);
    };
    ask();
  }

  /** A free throw whose forward speed keeps growing. Up and down stay real, so the forward mistake is the only thing you see. */
  function tooFar(law) {
    const g = WL.GEO.basketball, a = g.angle * Math.PI / 180, run = [];
    for (let i = 0; i <= 200; i++) { const t = i / 100, p = { t, x: g.speed * Math.cos(a) * WL.push(law, t, g.speed), y: g.release.y + g.speed * Math.sin(a) * t - G * t * t / 2 }; if (p.y < g.r) break; run.push(p); }
    return { run, kind: 'long', landX: run[run.length - 1].x, seconds: run[run.length - 1].t };
  }
  /** The same mistake, somewhere else. */
  function whatIf() {
    const read = S.read, id = read.idea; $('how').hidden = true; know(false);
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

  /* ---------- how it knew ---------- */
  function bars(read) {
    const list = $('bars'); list.textContent = '';
    for (const [id, p] of Object.entries(read.chance).sort((a, b) => b[1] - a[1]).slice(0, 3)) {
      const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('span'), i = document.createElement('i');
      a.textContent = W.ideas[id]; b.textContent = p < 0.01 ? 'under 1%' : `${Math.round(100 * p)}%`; i.style.setProperty('--p', 100 * p); li.append(a, b, i); list.append(li);
    }
  }
  function know(open) { $('know').hidden = !open; $('how').setAttribute('aria-expanded', String(open)); if (open) $('knowClose').focus(); }
  $('how').onclick = () => know($('know').hidden); $('knowClose').onclick = () => { know(false); $('how').focus(); };

  /* ---------- hand ---------- */
  function extend(p) {
    const q = Ideas.follow(S.ink, p), last = S.ink[S.ink.length - 1];
    if (Math.hypot(q.x - last.x, q.y - last.y) < 0.006) return;
    S.ink.push(q); if (q.y <= 0.012) { q.y = 0; S.grab = null; drawn(); }
  }
  /** What the hand is moving: the ball's path, a shadow, or whatever the scene brings (scene.tool). at(): where it is now. move(q): put it there. */
  const pen = { step: 0.03, at: () => S.ink[S.ink.length - 1], down: () => hand.push(pen.at()), move: (q) => { hand.push(q); extend(q); }, up: () => { if (S.ink.length > 3) say(W.drop.more, true); }, key: (q) => extend(q) };
  const mark = {
    step: 0.02, at: () => (S.scene.kind === 'floor' ? { x: S.scene.put, y: 0 } : { x: WALL, y: S.scene.put }),
    move: (p) => { const m = S.scene; m.put = m.kind === 'floor' ? Math.min(m.max, Math.max(m.v * 0.1, p.x)) : Math.min(m.h - 0.05, Math.max(0, p.y)); ready(); },
  };
  /** They have moved it, so there is something to check. */
  const ready = () => { $('go').disabled = false; };
  const tool = () => S.scene.tool || (S.scene.mark ? mark : pen);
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
    const d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, -1], ArrowUp: [0, 1] }[e.key]; if (!d || S.act !== 'drag') return;
    e.preventDefault(); const t = tool(), at = t.at(), q = { x: at.x + d[0] * t.step, y: at.y + d[1] * t.step }; (t.key || t.move)(q);
  });

  const Worlds = window.WLWorlds({ S, P, W, say, button, choices, show, act, finish, rail, mine, leaving, reach });
  start(ORDER.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'drop'); P.run();
  window.__path = { S, X, Y, ballR: P.ballR, start }; // for the tests
})();
