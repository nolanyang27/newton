/* The guided path. One step is open at a time, and the next opens when a new question is answered right. */
(function () {
  'use strict';
  const WL = window.WL, Ideas = window.WLIdeas, W = window.WLPathWords, H = Ideas.H, R = 0.05, G = WL.G;
  const $ = (id) => document.getElementById(id), canvas = $('stage'), ctx = canvas.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const INK = '#16264a', RED = '#c9200a', WHITE = '#ffffff';
  const ORDER = ['drop', 'forward', 'down', 'both', 'again'];
  const V = 1.7;                      // the white ball's speed on the table, in m/s
  const real = (v, h = H) => (t) => { const s = Math.min(t, Math.sqrt(2 * h / G)); return { x: v * s, y: h - G * s * s / 2 }; };
  const lands = (h = H) => Math.sqrt(2 * h / G);

  const S = { step: 'drop', at: 0, clock: 0, act: null, order: ORDER.slice(), done: new Set(), read: null, first: null, scene: {}, tries: 0 };
  let cam = null, camFrom = null, camAt = 0, dpr = 1, wide = 0, high = 0, ink = [], hand = [], grab = null;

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
      const li = document.createElement('li'), state = S.done.has(id) ? 'done' : id === S.step ? 'now' : 'locked';
      li.className = state; li.title = state === 'locked' ? 'Locked' : W.steps[id];
      const sr = `Step ${i + 1}, ${state === 'locked' ? 'locked' : W.steps[id]}${state === 'done' ? ', done' : ''}`; li.setAttribute('aria-label', sr); list.append(li);
    });
  }
  function act(name) { S.act = name; document.body.dataset.act = name || ''; }
  function show(scene, view) { S.scene = scene; S.at = S.clock; if (view) look(view); }
  function look(view) { camFrom = cam && { ...cam }; S.view = view; camAt = S.clock; layout(); }

  /* ---------- steps ---------- */
  function start(id) {
    S.step = id; S.tries = 0; S.pressed = 0; $('how').hidden = true; know(false); choices(null); button(null); document.body.dataset.step = id; rail(); STEPS[id](); $('ask').focus({ preventScroll: true });
  }
  function finish() { S.done.add(S.step); const next = S.order[S.order.indexOf(S.step) + 1]; next ? start(next) : soon(); }
  function soon() { rail(); say(W.soon); button(W.soon.go, () => location.reload()); show({ kind: 'table', balls: [{ who: 'real', at: real(V), speed: V }] }, TABLE); act(null); }

  const TABLE = { x0: -0.62, x1: 1.3, y1: 1.02 };
  function askDraw(words, scene, then) {
    say(words); button(null); ink = [{ x: 0, y: H }]; hand = []; grab = null; act('drag'); S.then = then;
    show({ kind: 'draw', ...scene }, scene.view || TABLE);
  }
  /** The line has reached the floor. */
  function drawn() {
    act(null);
    if (Ideas.wild(hand)) return askDraw(W.drop.wild, S.scene, S.then);
    const read = Ideas.read(ink);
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
        S.order = ['steady', 'waits'].includes(read.idea) ? ['drop', 'down', 'forward', 'both', 'again'] : ORDER.slice(); rail();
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
      show({ ...m, mark: true }, { x0: -0.62, x1: name === 'down' ? 1.42 : 1.4, y1: m.h + 0.24 }); act('drag'); S.moved = false;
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
  const world = (e) => ({ x: (e.clientX - cam.ox) / cam.k, y: (cam.oy - e.clientY) / cam.k });
  const X = (x) => cam.ox + x * cam.k, Y = (y) => cam.oy - y * cam.k;
  function extend(p) {
    const q = Ideas.follow(ink, p), last = ink[ink.length - 1];
    if (Math.hypot(q.x - last.x, q.y - last.y) < 0.006) return;
    ink.push(q); if (q.y <= 0.012) { q.y = 0; grab = null; drawn(); }
  }
  function moveMark(p) {
    const m = S.scene; m.put = m.kind === 'floor' ? Math.min(m.max, Math.max(m.v * 0.1, p.x)) : Math.min(m.h - 0.05, Math.max(0, p.y));
    if (!S.moved) { S.moved = true; $('go').disabled = false; }
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button || S.act !== 'drag') return;
    const p = world(e), at = S.scene.mark ? (S.scene.kind === 'floor' ? { x: S.scene.put, y: 0 } : { x: WALL, y: S.scene.put }) : ink[ink.length - 1];
    grab = { dx: at.x - p.x, dy: at.y - p.y }; canvas.setPointerCapture(e.pointerId); document.body.dataset.act = 'dragging'; if (!S.scene.mark) hand.push(at);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!grab) return;
    for (const c of e.getCoalescedEvents ? e.getCoalescedEvents() : [e]) { if (!grab) break; const p = world(c), q = { x: p.x + grab.dx, y: p.y + grab.dy }; if (S.scene.mark) moveMark(q); else { hand.push(q); extend(q); } }
    if (grab && e.getCoalescedEvents && !e.getCoalescedEvents().length) { const p = world(e), q = { x: p.x + grab.dx, y: p.y + grab.dy }; if (S.scene.mark) moveMark(q); else { hand.push(q); extend(q); } }
  });
  const up = () => { if (!grab) return; grab = null; if (S.act === 'drag') { document.body.dataset.act = 'drag'; if (!S.scene.mark && ink.length > 3) say(W.drop.more, true); } };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('keydown', (e) => {
    const d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, -1], ArrowUp: [0, 1] }[e.key];
    if (!d || S.act !== 'drag') return; e.preventDefault();
    if (S.scene.mark) return moveMark({ x: S.scene.put + d[0] * 0.02, y: S.scene.put + d[1] * 0.02 });
    const q = ink[ink.length - 1]; extend({ x: q.x + d[0] * 0.03, y: q.y + d[1] * 0.03 });
  });

  /* ---------- picture ---------- */
  function layout() {
    dpr = Math.min(2.5, window.devicePixelRatio || 1); wide = innerWidth; high = innerHeight;
    if (canvas.width !== Math.round(wide * dpr) || canvas.height !== Math.round(high * dpr)) { canvas.width = Math.round(wide * dpr); canvas.height = Math.round(high * dpr); }
    if (!S.view) return;
    const box = $('panel').getBoundingClientRect(), low = high - Math.max(118, high * 0.17, $('actions').offsetHeight + 62), top = Math.min(box.bottom + 14, low - 120), v = S.view, pad = wide < 600 ? 10 : 40;
    const phone = wide < 600 && v.x0 === -0.62, x0 = phone ? -0.2 : v.x0, x1 = phone && v.x1 === 1.3 ? 1.1 : v.x1, k = Math.min((wide - 2 * pad) / (x1 - x0), (low - top) / v.y1), floor = low - Math.max(0, low - top - v.y1 * k) * 0.45;
    S.goal = { k, ox: (wide - (x1 + x0) * k) / 2, oy: floor }; if (!cam || calm) cam = { ...S.goal };
  }
  addEventListener('resize', () => { layout(); cam = { ...S.goal }; });
  if (document.fonts) document.fonts.ready.then(layout);

  const ease = (u) => 1 - (1 - Math.min(1, Math.max(0, u))) ** 3;
  function disc(x, y, r, fill, w = 3) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (w) { ctx.lineWidth = w; ctx.strokeStyle = INK; ctx.stroke(); } }
  function stroke(pts, color, w, dash) { if (pts.length < 2) return; ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.setLineDash(dash || []); ctx.lineWidth = w; ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = color; ctx.stroke(); ctx.setLineDash([]); }
  function label(t, x, y, align = 'center', size = 17, color = INK) { ctx.font = `700 ${size}px "National Park", sans-serif`; ctx.textAlign = align; ctx.textBaseline = 'middle'; const w = ctx.measureText(t).width; if (align === 'center') x = Math.min(wide - w / 2 - 8, Math.max(w / 2 + 8, x)); if (color === RED) { ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.strokeStyle = '#eaf3e4'; ctx.strokeText(t, x, y); } ctx.fillStyle = color; ctx.fillText(t, x, y); }
  function arrow(x, y, dx, dy, color) {
    const n = Math.hypot(dx, dy); if (n < 5) return; const ux = dx / n, uy = dy / n, a = Math.min(12, n * 0.6);
    for (const [c, w] of [[INK, 9], [color, 5]]) { stroke([[x, y], [x + dx - ux * 4, y + dy - uy * 4]], c, w); stroke([[x + dx - ux * a - uy * a * 0.8, y + dy - uy * a + ux * a * 0.8], [x + dx, y + dy], [x + dx - ux * a + uy * a * 0.8, y + dy - uy * a - ux * a * 0.8]], c, w); }
  }
  const ballR = () => Math.max(9, R * cam.k), up2 = (p) => [X(p.x), Y(p.y) - ballR()];
  const trail = (f, T, n = 40) => Array.from({ length: n + 1 }, (_, i) => up2(f(T * i / n)));

  function back() {
    ctx.fillStyle = '#cfe8fb'; ctx.fillRect(0, 0, wide, high);
    const y = cam.oy, h = high;
    const cloud = (cx, cy, s) => { ctx.fillStyle = '#e6f4fd'; ctx.beginPath(); for (const [a, b, r] of [[-1, 0, .6], [0, -.35, .8], [1, 0, .6]]) { ctx.moveTo(cx + a * s + r * s, cy + b * s); ctx.arc(cx + a * s, cy + b * s, r * s, 0, 7); } ctx.rect(cx - s * 1.2, cy, s * 2.4, s * 0.6); ctx.fill(); };
    if (wide > 760) { cloud(wide * 0.09, h * 0.3, 34); cloud(wide * 0.92, h * 0.22, 42); }
    const hill = (color, lift, rise, span, from) => { ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, y); for (let x = 0; x <= wide + 12; x += 12) ctx.lineTo(x, y - lift - rise * (0.5 + 0.5 * Math.sin(x / span + from))); ctx.lineTo(wide, y); ctx.fill(); };
    hill('#b9e0d6', 34, 48, 190, 0.6); hill('#a5d8bd', 8, 34, 130, 3.4);
    ctx.fillStyle = '#8fcfa0'; ctx.fillRect(0, y, wide, h - y); stroke([[0, y], [wide, y]], INK, 3);
  }
  function table(h) {
    const L = X(-2), t = Math.max(8, 0.05 * cam.k), y = Y(h), leg = Math.max(7, 0.04 * cam.k);
    ctx.fillStyle = INK; ctx.fillRect(Math.max(-20, L), y, X(0.02) - Math.max(-20, L), t);
    for (const x of [-0.07, -0.5]) ctx.fillRect(X(x) - leg / 2, y, leg, Y(0) - y);
  }
  function names(list) { // under the floor, pushed apart so they never touch
    const s = [...list].sort((a, b) => a.x - b.x), need = 74; if (s.length > 1 && s[1].x - s[0].x < need) { const m = (s[0].x + s[1].x) / 2; s[0].x = m - need / 2; s[1].x = m + need / 2; if (s[0].x < 40) { s[1].x += 40 - s[0].x; s[0].x = 40; } }
    for (const n of s) label(n.t, n.x, cam.oy + 20, 'center', 18, n.color);
  }

  const SLOW = 4;
  const paint = {
    draw(s, t) {
      table(H);
      if (s.ghost) { stroke(trail(real(s.ghost), lands()), WHITE, 4, [2, 9]); disc(...up2(real(s.ghost)(9)), ballR(), WHITE); label('Before', X(s.ghost * 0.4), cam.oy + 20, 'center', 17); }
      if (s.help) for (let k = 1; k <= 4; k++) { const p = up2(real(s.help)(k * 0.1)); stroke([[p[0], Y(0)], [p[0], p[1]], [X(-0.02), p[1]]], '#5f7f9b', 2, [5, 6]); disc(p[0], p[1], 7, WHITE, 2.5); }
      const rolling = ink.length < 2 && !calm, k = Math.min(1, t / (0.5 / s.roll * 2.2)), x = rolling ? -0.5 * (1 - k) : 0, last = ink[ink.length - 1];
      stroke(ink.map(up2), RED, Math.max(5, 0.028 * cam.k));
      const p = ink.length > 1 ? up2(last) : up2({ x, y: H });
      if (!grab && (k >= 1 || !rolling)) { const w = 0.5 + 0.5 * Math.sin(t * 4); ctx.globalAlpha = 0.5 * (1 - w * 0.6); disc(p[0], p[1], ballR() + 8 + 9 * w, null, 3); ctx.globalAlpha = 1; if (ink.length < 2) label('?', p[0] + ballR() + 34, p[1] - 6, 'center', 34); }
      disc(p[0], p[1], ballR(), RED);
    },
    table(s, t) {
      const T = lands(), loop = T * SLOW + 1.6, u = calm ? T : Math.min(T, Math.max(0, (t % loop) - 0.35) / SLOW), roll = calm ? 1 : Math.min(1, (t % loop) / 0.35);
      table(H);
      const ends = [];
      for (const b of [...s.balls].sort((a) => (a.who === 'real' ? -1 : 1))) {
        const line = b.line ? b.line.map(up2) : trail(b.at, T); ctx.globalAlpha = 0.35; stroke(line, b.who === 'real' ? WHITE : RED, 5); ctx.globalAlpha = 1;
        stroke(trail(b.at, Math.max(0.0001, u)), b.who === 'real' ? WHITE : RED, 6);
        for (let k = 1; k <= 4; k++) if (u >= k * 0.1 - 1e-6) { const q = up2(b.at(k * 0.1)); disc(q[0], q[1], ballR() * 0.45, b.who === 'real' ? WHITE : RED, 2); }
        const p = u > 0 ? up2(b.at(u)) : up2({ x: -0.3 * (1 - roll), y: H });
        disc(p[0], p[1], ballR(), b.who === 'real' ? WHITE : RED);
        if (s.arrows && (u < T || calm)) {
          const len = 0.24 * cam.k, a = calm ? 0.2 : u;
          if (s.arrows === 'forward') { const f = b.law && u > 0 ? Ideas.forward(b.law, a) : 1; arrow(p[0] + ballR(), p[1], len * Math.min(1.9, f), 0, b.who === 'real' ? WHITE : RED); }
          else { const f = b.law ? WL.weightRate(b.law, a) / 0.4 : a / 0.4; if (u > 0) arrow(p[0] + (b.who === 'real' ? 1 : -1) * (ballR() + 13), p[1] - ballR(), 0, len * 1.5 * f, b.who === 'real' ? WHITE : RED); }
        }
        ends.push({ t: b.who === 'real' ? 'Real ball' : 'Yours', x: X(b.at(T).x) });
      }
      if (s.balls.length > 1) names(ends);
    },
    shot(s, t) {
      const g = WL.GEO.basketball, loop = Math.max(s.real.seconds, Math.min(2, s.own.seconds)) * 1.6 + 1.7, now = calm ? 9 : Math.max(0, (t % loop) - 0.6) / 1.6;
      const px = (p) => [X(p.x), Y(p.y)], hx = g.hoop.x, person = [X(-0.32), Y(0)], h = cam.k;
      // a plain standing figure with its arm up
      stroke([[person[0], person[1] - 0.75 * h], [person[0], person[1] - 1.45 * h]], INK, 0.2 * h); stroke([[person[0] - 0.12 * h, person[1]], [person[0], person[1] - 0.8 * h], [person[0] + 0.14 * h, person[1]]], INK, 0.12 * h);
      stroke([[person[0], person[1] - 1.42 * h], [X(-0.06), Y(g.release.y - 0.14)]], INK, 0.1 * h); disc(person[0], person[1] - 1.75 * h, 0.15 * h, INK, 0);
      ctx.fillStyle = INK; ctx.fillRect(X(g.board.x) + 0.05 * h, Y(g.board.high), 0.09 * h, Y(0) - Y(g.board.high)); ctx.fillStyle = WHITE; ctx.fillRect(X(g.board.x), Y(g.board.high), 0.07 * h, (g.board.high - g.board.low) * h); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(X(g.board.x), Y(g.board.high), 0.07 * h, (g.board.high - g.board.low) * h);
      for (const k of [-1, -0.33, 0.33, 1]) stroke([[X(hx + k * g.hoop.r), Y(g.hoop.y)], [X(hx + k * g.hoop.r * 0.6), Y(g.hoop.y - 0.42)]], WHITE, 2.5);
      stroke([[X(hx - g.hoop.r), Y(g.hoop.y)], [X(g.board.x), Y(g.hoop.y)]], '#e0641c', 6);
      const cut = (run, sec) => run.filter((p) => p.t <= sec);
      for (const [who, r] of [['real', s.real], ['mine', s.own]]) {
        const color = who === 'real' ? WHITE : RED, end = who === 'real' && r.made ? r.made + 0.16 : 99, run = cut(r.run, end); ctx.globalAlpha = 0.3; stroke(run.map(px), color, 5); ctx.globalAlpha = 1;
        const part = cut(run, now); stroke(part.map(px), color, 6); const p = part.length ? px(WL.at(run, Math.min(now, run[run.length - 1].t))) : px(g.release);
        if (p[1] > -40) disc(p[0], p[1], g.r * h * 1.1, color);
        if (now < run[run.length - 1].t && (who === 'mine' || p[0] < X(3.5))) arrow(p[0] + g.r * h, p[1], 0.6 * h * (who === 'real' || now <= 0 ? 1 : Math.min(2, Ideas.forward(s.law, now))), 0, color);
      }
      label('Yours', s.own.kind === 'short' ? X(Math.max(0.35, s.own.landX)) : X(4.0), s.own.kind === 'short' ? cam.oy + 20 : Y(4.05), 'center', 18); label('Real shot', X(s.own.kind === 'short' ? 1.55 : 2.2), Y(s.own.kind === 'short' ? 3.98 : 3.3), 'center', 18);
    },
    ledge(s, t) {
      const near = s.tall < 5, T = lands(s.tall), h = cam.k, r = near ? ballR() : 11, now = calm ? T * 0.98 : near ? Math.max(0, (t % (s.T * 2.5 + 1.8)) - 0.5) / 2.5 : (() => { const u = Math.max(0, (t % 11) - 0.6); return u < T ? u : T + (u - T) * 2.2; })();
      ctx.fillStyle = INK;
      if (near) { ctx.fillRect(X(-0.9), Y(s.tall), 0.62 * h, 0.07 * h); ctx.fillRect(X(-0.85), Y(s.tall), 0.09 * h, Y(0) - Y(s.tall)); ctx.fillRect(X(0.28), Y(s.tall), 0.62 * h, 0.07 * h); ctx.fillRect(X(0.76), Y(s.tall), 0.09 * h, Y(0) - Y(s.tall)); }
      else { ctx.fillStyle = '#5a6f95'; ctx.fillRect(X(-5), Y(s.tall), 10 * h, s.tall * h); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(X(-5), Y(s.tall), 10 * h, s.tall * h); ctx.fillStyle = '#f7e3a1'; for (let f = 0; f < 10; f++) for (let c = 0; c < 4; c++) ctx.fillRect(X(-4 + c * 2.2), Y(s.tall - 0.8 - f * 3), 1.3 * h, 1.4 * h); }
      const xs = near ? { mine: -0.14, real: 0.14 } : { mine: -7, real: 7 };
      for (const [who, f, end] of [['real', s.real, T], ['mine', s.own, s.T]]) {
        const p = f(Math.min(now, end)), x = X(xs[who]), color = who === 'real' ? WHITE : RED; stroke([[x, Y(s.tall) - r], [x, Y(p.y) - r]], color, 5); disc(x, Y(p.y) - r, r, color);
        label(near ? (who === 'real' ? 'Real' : 'Yours') : `${who === 'real' ? 'Real ball' : 'Yours'}: ${Math.min(now, end).toFixed(1)} s`, near ? x + (who === 'real' ? 30 : -30) : x, cam.oy + 20, 'center', 18);
      }
    },
    floor(s, t) { flashes(s, t, true); }, wall(s, t) { flashes(s, t, false); },
    race(s, t) {
      const T = lands(), loop = T * SLOW + 1.7, u = s.wait ? 0 : calm ? T : Math.min(T, Math.max(0, (t % loop) - 0.4) / SLOW), a = real(s.v);
      table(H); const X2 = 0.16; // the dropped ball starts just off the edge
      const d = (q) => ({ x: X2 - 0.05, y: real(0)(q).y }), roll = (q) => ({ x: a(q).x, y: a(q).y });
      for (let k = 1; k <= 4; k++) if (u >= k * 0.1 - 1e-6) { const p = up2(d(k * 0.1)), q = up2(roll(k * 0.1)); stroke([p, q], '#5f7f9b', 2.5, [6, 6]); disc(p[0], p[1], ballR() * 0.45, WHITE, 2); disc(q[0], q[1], ballR() * 0.45, '#ffd21f', 2); }
      const p = up2(d(u)), q = up2(u > 0 ? roll(u) : { x: (wide < 600 ? -0.12 : -0.34) * (s.wait ? 1 : 1 - Math.min(1, (t % loop) / 0.4)), y: H });
      if (u > 0) stroke([p, q], INK, 2.5, [6, 6]);
      disc(p[0], p[1], ballR(), WHITE); disc(q[0], q[1], ballR(), '#ffd21f'); if (!s.wait) names([{ t: 'Dropped', x: X(X2 - 0.05) }, { t: 'Rolling', x: X(a(T).x) }]); if (s.wait) { arrow(q[0] + ballR() + 3, q[1], 0.1 * cam.k * s.v / 1.4, 0, '#ffd21f'); arrow(p[0], p[1] + ballR() + 3, 0, 0.12 * cam.k, WHITE); }
    },
  };
  const WALL = 1.2;
  /** The ball at each flash, with its shadow on the floor (lamp above) or on the wall (lamp at the side). */
  function flashes(s, t, down) {
    const f = real(s.v, s.h), T = lands(s.h), n = Math.floor(T * 10 + 1e-6), loop = T * SLOW + 1.8, u = s.told ? (calm ? T : Math.min(T, Math.max(0, (t % loop) - 0.3) / SLOW)) : 0;
    table(s.h);
    const lit = (pts) => { ctx.globalAlpha = 0.45; ctx.fillStyle = '#fff3b0'; ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.fill(); ctx.globalAlpha = 1; };
    const lamp = (x, y, a) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); disc(0, 6, 9, '#ffd21f', 2.5); ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(-9, -12); ctx.lineTo(9, -12); ctx.lineTo(19, 6); ctx.lineTo(-19, 6); ctx.fill(); ctx.restore(); };
    const far = Math.min(1.2, s.max ? 1.2 : 1), above = Y(s.h + 0.17);
    if (down) { lit([[X(0.02), above], [X(far), above], [X(far), Y(0)], [X(0.02), Y(0)]]); for (const x of [0.15, 0.6, 1.05]) lamp(X(x), above, 0); }
    else { lit([[X(0.03), Y(s.h + 0.1)], [X(WALL), Y(s.h + 0.1)], [X(WALL), Y(0)], [X(0.03), Y(0)]]); ctx.fillStyle = WHITE; ctx.fillRect(X(WALL), Y(s.h + 0.14), 0.07 * cam.k, Y(0) - Y(s.h + 0.14)); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(X(WALL), Y(s.h + 0.14), 0.07 * cam.k, Y(0) - Y(s.h + 0.14)); lamp(X(-0.13), Y(s.h + 0.1), -Math.PI / 2); }
    const spot = (p) => (down ? [X(p.x), Y(0) + 1] : [X(WALL) + 1, Y(p.y) - ballR()]);
    const shade = (p, color, w = 2.5) => { const [x, y] = spot(p); ctx.beginPath(); ctx.ellipse(x, y, down ? ballR() * 0.95 : ballR() * 0.42, down ? ballR() * 0.42 : ballR() * 0.95, 0, 0, 7); ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = w; ctx.strokeStyle = INK; ctx.stroke(); return [x, y]; };
    const num = (k, p, color) => { const [x, y] = spot(p); label(String(k), down ? x : x + Math.max(0.07 * cam.k, ballR() * 0.5) + 14, down ? y + ballR() * 0.42 + 15 : y, 'center', 18, color); };
    const shown = s.told ? Array.from({ length: n + 1 }, (_, k) => k).filter((k) => u >= k * 0.1 - 1e-6) : s.seen;
    for (const k of shown) { const p = f(k * 0.1), c = up2(p), q = spot(p); stroke([[c[0], c[1]], q], '#5f7f9b', 2.5, [5, 6]); disc(c[0], c[1], ballR(), WHITE); shade(p, INK); if (k) num(k, p); }
    if (s.told) { const c = up2(f(u)); disc(c[0], c[1], ballR(), WHITE); }
    if (s.told) for (const k of shown.slice(1)) { // the gaps, side by side
      const a = spot(f((k - 1) * 0.1)), b = spot(f(k * 0.1)); if (down) stroke([[a[0] + 5, a[1] + 42], [b[0] - 5, b[1] + 42]], INK, 6); else stroke([[a[0] - 26, a[1] + 4], [b[0] - 26, b[1] - 4]], INK, 6);
    }
    const mine = down ? { x: s.put, y: 0 } : { x: 0, y: s.put }, at = spot(mine);
    if (!s.told) { const w = 0.5 + 0.5 * Math.sin(t * 4); ctx.globalAlpha = 0.6 * (1 - 0.6 * w); disc(at[0], at[1], ballR() + 8 + 8 * w, null, 3); ctx.globalAlpha = 1; num(s.ask, mine, RED); }
    if (s.told) { ctx.globalAlpha = 0.85; } shade(mine, RED, 3); ctx.globalAlpha = 1; if (s.told) label('Yours', at[0] - (down ? 0 : ballR() + 46), at[1] + (down ? -24 : 0), 'center', 17, RED);
  }

  let before = 0;
  function frame(ms) {
    S.clock += Math.min(0.1, (ms - before) / 1000); before = ms;
    if (S.goal) { const u = calm ? 1 : ease((S.clock - camAt) / 0.7); cam = camFrom ? { k: camFrom.k + (S.goal.k - camFrom.k) * u, ox: camFrom.ox + (S.goal.ox - camFrom.ox) * u, oy: camFrom.oy + (S.goal.oy - camFrom.oy) * u } : { ...S.goal }; }
    if ($('actions').offsetHeight !== S.bar) { S.bar = $('actions').offsetHeight; const c = cam && { ...cam }; layout(); if (S.clock - camAt > 0.7) { camFrom = c; camAt = S.clock; } } // the buttons grew or shrank: keep the floor clear of them
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); back(); paint[S.scene.kind](S.scene, S.clock - S.at); requestAnimationFrame(frame);
  }
  start('drop'); requestAnimationFrame((ms) => { before = ms; frame(ms); });
  window.__path = { S, X: (x) => X(x), Y: (y) => Y(y), ballR, start }; // for the tests
})();
