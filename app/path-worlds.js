/* The later steps of the guided path: free throw, stopping a car, the throw that never lands, trick questions, the end where everything opens, and the page where they draw a universe of their own.
   Same shape every time: they show what they think, their version runs next to the real one, then a new case. */
window.WLWorlds = function (app) {
  'use strict';
  const { S, P, W, rounds, say, button, choices, show, act, finish, note } = app, WL = window.WL, L = window.WLLessons, Ask = window.WLAsk, G = WL.G, H = window.WLIdeas.H;
  const { ctx, calm, INK, RED, WHITE, X, Y, paint, disc, stroke, label, arrow, ballR } = P, px = (p) => [X(p.x), Y(p.y)];
  const upTo = (run, t) => { const cut = run.filter((p) => p.t <= t); if (run.length && t < run[run.length - 1].t) cut.push(WL.at(run, Math.max(0, t))); return cut; };
  /** A soft ring that says "take hold here". */
  const pulse = (p, r, t) => { const w = 0.5 + 0.5 * Math.sin(t * 4); ctx.globalAlpha = 0.6 * (1 - 0.6 * w); disc(p[0], p[1], r + 8 + 8 * w, null, 3); ctx.globalAlpha = 1; };
  /** Draw something that may leave the scene, without letting it run through the words above. */
  const inside = (draw) => { ctx.save(); ctx.beginPath(); const { wide, high, top } = P.size(); ctx.rect(0, top, wide, high - top); ctx.clip(); draw(); ctx.restore(); };
  /** Keep a name on the screen, next to a point. */
  const tag = (text, p, color, side = 1) => { const { wide, floor, top } = P.size(); label(text, Math.min(wide - 40, Math.max(40, p[0] + side * 44)), Math.min(floor - 14, Math.max(top + 14, p[1] - 22)), 'center', 18, color); };

  /* ---------- drag an arrow out of something ---------- */
  function arrowTool(center, reach) {
    const t = { step: reach / 3, tip: { ...center }, at: () => t.tip, move: (q) => {
      t.tip = q; const d = { x: q.x - center.x, y: q.y - center.y }, n = Math.hypot(d.x, d.y);
      S.scene.push = n > reach * 0.3 ? { x: d.x / n, y: d.y / n } : null; window.document.getElementById('go').disabled = !S.scene.push;
    } };
    return t;
  }
  const drawPush = (p, push, len, r, color) => { if (push) arrow(p[0] + push.x * r, p[1] - push.y * r, push.x * len, -push.y * len, color); };

  /* ---------- free throw ---------- */
  const COURT = { x0: -1.1, x1: 5.4, y1: 4.35 };
  function shot() {
    const list = [{ t: L.TOP, w: W.shot.ask }, { t: 0.16, w: W.shot.ask2 }, { t: L.TOP + 0.24, w: W.shot.ask3 }];
    const next = rounds(list, (r, i) => {
      const from = L.shotAt(r.t), v = { x: from.vx, y: from.vy }; say(r.w); act('drag'); choices([['none', W.shot.none]], () => told(null));
      show({ kind: 'push', from, t0: r.t, push: null, tool: arrowTool(from, 0.7) }, COURT); button(W.shot.let, () => told(S.scene.push), true);
      const told = (push) => {
        const id = L.readPush(push, { x: 0, y: -1 }, v), good = id === 'right'; act(null); choices(null);
        show({ kind: 'push', from, t0: r.t, push, told: true, good, own: L.pushed(from, push), real: L.pushed(from, { x: 0, y: -1 }) }, COURT);
        if (good) { say(W.shot.right); return button(W.next, finish); }
        say(W.shot[id === 'none' ? 'none2' : id]); button(W.oneMore, next);
      };
    });
    next();
  }
  paint.push = (s, t) => {
    P.court(); const h = P.size().k, r = WL.GEO.basketball.r * h * 1.1, past = Array.from({ length: 31 }, (_, i) => L.shotAt(s.t0 * i / 30));
    ctx.globalAlpha = 0.6; stroke(past.map(px), WHITE, 5); ctx.globalAlpha = 1;
    const c = px(s.from);
    if (!s.told) { if (!s.push) { pulse(c, r, t); label('?', c[0] + r + 30, c[1] - 24, 'center', 32); } disc(c[0], c[1], r, WHITE); drawPush(c, s.push, 0.75 * h, r, RED); return; }
    const hoop = WL.GEO.basketball.hoop.y, made = s.real.findIndex((p) => p.y < hoop - 0.42), real = made > 0 ? s.real.slice(0, made) : s.real;
    const long = Math.max(real[real.length - 1].t, Math.min(1.1, s.own[s.own.length - 1].t)), now = calm ? long : Math.max(0, (t % (long * 1.8 + 1.9)) - 0.5) / 1.8;
    const part = (run, color) => { ctx.globalAlpha = 0.3; stroke(run.map(px), color, 5); ctx.globalAlpha = 1; const cut = upTo(run, now); stroke(cut.map(px), color, 6); const p = px(cut[cut.length - 1]); disc(p[0], p[1], r, color); return p; };
    const a = part(real, WHITE); drawPush(a, { x: 0, y: -1 }, 0.6 * h, r, WHITE);
    if (s.good) { label(W.shot.weight, a[0] - 54, a[1] + 0.45 * h, 'center', 17); return; }
    let b; inside(() => { b = part(s.own, RED); drawPush(b, s.push, 0.6 * h, r, RED); }); tag(W.mine, b, RED, 1); if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 70) tag('Real', a, INK, -1);
  };

  /* ---------- stopping a car: one road, and the speed shown the whole way ---------- */
  function car() {
    const next = rounds([{ v: 30, w: W.car.ask }, { v: 20, w: W.car.ask2 }], (r) => {
      const known = L.stopping(r.v), truth = 4 * known, scene = { kind: 'road', v: r.v, known, truth, put: 0 }, view = { x0: -truth * 0.36, x1: truth * 1.28, y1: truth * 0.3 };
      say(r.w); act('drag'); show({ ...scene, tool: { step: truth / 40, at: () => ({ x: S.scene.put, y: 0 }), move: (q) => { S.scene.put = Math.min(truth * 1.24, Math.max(0, q.x)); document.getElementById('go').disabled = S.scene.put < known * 0.2; } } }, view);
      button(W.check, () => {
        const put = S.scene.put, id = L.readCar(put, known); act(null); show({ ...scene, put, told: true }, view);
        say({ h: W.car[id].h, p: W.car.why(Math.round(L.speedAt(2 * r.v, known))) }); id === 'right' ? button(W.next, finish) : button(W.oneMore, next);
      }, true);
    });
    next();
  }
  const carSize = () => Math.max(66, Math.min(150, P.size().wide * 0.105));
  function drawCar(nose, y, color, clear = 1) {
    const w = carSize(), h = w * 0.27, x = nose - w; ctx.globalAlpha = clear; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(x + w * 0.18, y - h * 1.25); ctx.lineTo(x + w * 0.3, y - h * 2.1); ctx.lineTo(x + w * 0.64, y - h * 2.1); ctx.lineTo(x + w * 0.8, y - h * 1.25); ctx.closePath(); ctx.fillStyle = '#e6f4fd'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(x, y - h * 1.35, w, h, 5); ctx.fillStyle = color; ctx.fill(); ctx.stroke();
    for (const k of [0.22, 0.78]) { disc(x + w * k, y - h * 0.32, h * 0.38, INK, 0); disc(x + w * k, y - h * 0.32, h * 0.15, WHITE, 0); } ctx.globalAlpha = 1;
  }
  /** Its speed, on a sign above the roof. */
  function speedSign(nose, y, mph) { const w = carSize(), x = nose - w * 0.5, top = y - w * 0.57 - 34; ctx.beginPath(); ctx.roundRect(x - 40, top, 80, 28, 6); ctx.fillStyle = WHITE; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke(); label(W.car.mph(Math.round(mph)), x, top + 15, 'center', 18); }
  paint.road = (s, t) => {
    const { wide, floor } = P.size(), size = carSize(), far = floor - size * 0.32, near = floor + size * 0.3, fast = 2 * s.v, small = wide < 600;
    ctx.fillStyle = '#7d8aa5'; ctx.fillRect(0, far - size * 0.12, wide, near - far + size * 0.24); stroke([[0, far - size * 0.12], [wide, far - size * 0.12]], INK, 3); stroke([[0, near + size * 0.12], [wide, near + size * 0.12]], INK, 3);
    const roof = far - size * 0.57 - 46, brakes = X(0); stroke([[brakes, near + size * 0.12], [brakes, roof + 6]], INK, 2.5, [5, 6]); label(W.car.brakes, brakes, roof - 8, 'center', 17);
    stroke([[X(s.known), far - size * 0.12], [X(s.known), near + size * 0.12]], WHITE, 7);
    // the slow car rolls in, brakes and stops at the line
    const loop = L.stopSeconds(s.v) + 3.4, ts = s.told || calm ? 99 : (t % loop) - 0.9, xs = L.carAt(s.v, ts); drawCar(X(xs), far, WHITE); if (!s.told) speedSign(X(xs), far, L.speedAt(s.v, xs));
    if (!s.told) { const x = X(s.put); drawCar(x, near, RED); if (!S.grab) pulse([x - size / 2, near - size * 0.25], size * 0.42, t); label(W.car.mph(fast), x - size * 0.5, near + size * 0.12 + 18, 'center', 18, RED); return; }
    // the fast car: each stretch as long as the slow car's whole stop, with the speed it still has at the end of it
    const T = L.stopSeconds(fast), now = calm ? 99 : ((t % (T * 1.3 + 3.2)) - 0.7) / 1.3, x = L.carAt(fast, now), low = near + size * 0.12 + 12;
    for (let k = 1; k <= 4; k++) {
      const a = X((k - 1) * s.known) + 3, b = X(k * s.known) - 3, part = Math.min(1, Math.max(0, x / s.known - k + 1)); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(a, low, b - a, 12); ctx.fillStyle = INK; ctx.fillRect(a, low, (b - a) * part, 12);
      if (part > 0.995) label(k === 4 ? '0' : small ? String(Math.round(L.speedAt(fast, k * s.known))) : W.car.mph(Math.round(L.speedAt(fast, k * s.known))), X(k * s.known), low + 28, 'center', 18);
    }
    drawCar(X(s.put), near, RED, 0.45); drawCar(X(x), near, WHITE); speedSign(X(x), near, L.speedAt(fast, x)); if (x < s.put - s.known * 0.9 || x > s.put + s.known * 0.9) label(W.mine, X(s.put) - size * 0.5, near - size * 0.57 - 12, 'center', 17, RED);
  };

  /* ---------- around the Earth ---------- */
  const SPACE = { x0: -1.8, x1: 1.8, y1: 3.4 }, MID = { x: 0, y: 1.68 }, put = (p) => px({ x: p.x + MID.x, y: p.y + MID.y }), SKY = '#cfe8fb', LONG = 0.95;
  function orbit() { S.tosses = []; aim(); }
  function aim(help) {
    const from = { x: MID.x, y: MID.y + L.LEDGE }, tool = { step: 0.06, tip: { x: from.x + 0.02, y: from.y }, at: () => tool.tip, move: (q) => { tool.tip = q; S.scene.speed = Math.min(1.6, Math.max(0, (q.x - from.x) / LONG)); document.getElementById('go').disabled = S.scene.speed < 0.08; } };
    say(help || W.orbit.ask); act('drag'); show({ kind: 'space', bare: SKY, speed: 0, tosses: S.tosses, tool }, SPACE);
    button(W.orbit.throwIt, () => {
      const run = L.toss(S.scene.speed); act(null); say(W.orbit.gone); button(null); show({ kind: 'space', bare: SKY, speed: S.scene.speed, tosses: S.tosses, own: run }, SPACE);
      setTimeout(() => {
        if (S.step !== 'orbit') return; S.tosses = [...S.tosses, run].slice(-6);
        const far = Math.max(...run.run.map((p) => Math.hypot(p.x, p.y))), id = run.fate === 'circles' ? (far > 2 ? 'wide' : 'circles') : run.fate === 'leaves' ? 'leaves' : run.angle < 0.5 ? 'drops' : 'lands', w = W.orbit[id];
        if (run.fate === 'circles') { say(w); button(W.next, pulls); } else aim(w); // straight back to the ball, with their last throws still on the map
      }, calm ? 300 : 1000 * flight(run) + 250);
    }, true);
  }
  const flight = (run) => Math.min(run.fate === 'circles' ? 4.2 : 2.6, 0.7 + run.seconds * 0.45);
  const earth = () => {
    const c = put({ x: 0, y: 0 }), r = P.size().k; disc(c[0], c[1], r, '#4f9fd8', 0); ctx.save(); ctx.beginPath(); ctx.arc(c[0], c[1], r, 0, 7); ctx.clip(); ctx.fillStyle = '#8fcfa0';
    for (const [x, y, w, h, a] of [[-0.45, 0.42, 0.42, 0.3, 0.5], [-0.28, -0.38, 0.2, 0.4, -0.3], [0.45, 0.2, 0.32, 0.5, 0.2], [0.62, -0.62, 0.26, 0.15, 0], [0, 1, 0.5, 0.14, 0]]) { ctx.beginPath(); ctx.ellipse(c[0] + x * r, c[1] - y * r, w * r, h * r, a, 0, 7); ctx.fill(); }
    ctx.restore(); disc(c[0], c[1], r, null, 3);
  };
  paint.space = (s, t) => {
    const k = P.size().k, top = put({ x: 0, y: L.LEDGE }), ground = put({ x: 0, y: 1 }), r = Math.max(8, 0.05 * k); earth();
    ctx.fillStyle = INK; ctx.fillRect(top[0] - 0.34 * k, top[1] + r, 0.36 * k, 8); for (const x of [-0.29, -0.06]) ctx.fillRect(top[0] + x * k, top[1] + r, 6, ground[1] - top[1] - r + 0.05 * k);
    for (const o of s.tosses) { ctx.globalAlpha = 0.45; inside(() => stroke(o.run.map(put), RED, 3)); ctx.globalAlpha = 1; const e = o.run[o.run.length - 1]; if (o.fate === 'lands') { const p = put(e); disc(p[0], p[1], 5, RED, 2); } }
    if (!s.own) { if (!s.speed) pulse(top, r, t); disc(top[0], top[1], r, RED); if (s.speed) arrow(top[0] + r, top[1], s.speed * LONG * k, 0, RED); else label('?', top[0] + r + 30, top[1] - 8, 'center', 32); return; }
    const u = calm ? 1 : t / flight(s.own), now = s.own.fate === 'circles' && !calm ? (u * s.own.seconds) % s.own.seconds : Math.min(1, u) * s.own.seconds, run = upTo(s.own.run, now);
    inside(() => stroke((s.own.fate === 'circles' && u >= 1 ? s.own.run : run).map(put), RED, 5)); const e = run[run.length - 1], p = put(e), d = Math.hypot(e.x, e.y); inside(() => disc(p[0], p[1], r, RED));
    if (s.own.fate === 'circles') { drawPush(p, { x: -e.x / d, y: -e.y / d }, 0.26 * k, r, WHITE); } // it is still falling: the pull never lets up
  };

  function pulls() {
    const list = [{ r: 1.62, a: 38, w: W.orbit.pull, body: 'moon' }, { r: 1.25, a: 118, w: W.orbit.pull2, body: 'station' }, { r: 1.62, a: 160, w: W.orbit.pull3, body: 'moon' }];
    const next = rounds(list, (r, i) => {
      const c = L.circling(r.r, r.a, 1, null), from = { x: MID.x + r.r * c.out.x, y: MID.y + r.r * c.out.y }, to = { x: -c.out.x, y: -c.out.y }, scene = { kind: 'orbit', bare: SKY, r: r.r, a: r.a, body: r.body, from, on: c.on };
      say(r.w); note(W.orbit.scale); act('drag'); choices([['none', W.shot.none]], () => told(null)); show({ ...scene, push: null, tool: arrowTool(from, 0.5) }, SPACE); button(W.shot.let, () => told(S.scene.push), true);
      const told = (push) => {
        const id = L.readPush(push, to, c.on), good = id === 'right'; act(null); choices(null); note(null);
        show({ ...scene, push, told: true, good, own: L.circling(r.r, r.a, 1, push), real: L.circling(r.r, r.a, 1, to) }, SPACE);
        if (good) { say(r.body === 'station' ? W.orbit.station : W.orbit.right); return button(W.next, finish); }
        say(W.orbit[id === 'mix' || id === 'other' ? 'along' : id]); button(W.oneMore, next);
      };
    });
    next();
  }
  function body(p, kind) {
    if (kind === 'moon') { disc(p[0], p[1], 17, WHITE); for (const [x, y, r] of [[-5, -4, 4], [6, 3, 3], [-2, 8, 2.5]]) { ctx.fillStyle = '#c9d3df'; ctx.beginPath(); ctx.arc(p[0] + x, p[1] + y, r, 0, 7); ctx.fill(); } return; }
    ctx.fillStyle = '#f7e3a1'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5; for (const x of [-27, 11]) { ctx.fillRect(p[0] + x, p[1] - 11, 16, 22); ctx.strokeRect(p[0] + x, p[1] - 11, 16, 22); } ctx.fillStyle = WHITE; ctx.fillRect(p[0] - 11, p[1] - 7, 22, 14); ctx.strokeRect(p[0] - 11, p[1] - 7, 22, 14);
  }
  paint.orbit = (s, t) => {
    earth(); const k = P.size().k, r = 20, c = px(s.from), ring = Array.from({ length: 91 }, (_, i) => put({ x: s.r * Math.cos(i * Math.PI / 45), y: s.r * Math.sin(i * Math.PI / 45) }));
    if (!s.told) {
      const past = Array.from({ length: 25 }, (_, i) => { const a = (s.a - 60 + i * 2.5) * Math.PI / 180; return put({ x: s.r * Math.cos(a), y: s.r * Math.sin(a) }); }); ctx.globalAlpha = 0.7; stroke(past, WHITE, 5); ctx.globalAlpha = 1;
      if (!s.push) { pulse(c, 18, t); label('?', c[0] + s.on.x * 46, c[1] - s.on.y * 46, 'center', 32); } body(c, s.body); drawPush(c, s.push, 0.5 * k, r, RED); return;
    }
    const lap = s.real.seconds, now = calm ? lap * 0.3 : Math.max(0, t - 0.5) * lap / 6; ctx.globalAlpha = 0.5; stroke(ring, WHITE, 4); ctx.globalAlpha = 1;
    const at = (run, time) => run[Math.min(run.length - 1, Math.floor(time / run[run.length - 1].t * (run.length - 1)))], e = at(s.real.run, now % lap), p = put(e), d = Math.hypot(e.x, e.y);
    if (!s.good) { const own = s.own.run, w = now % (lap * 0.7), cut = own.filter((q) => q.t <= w); if (cut.length > 1) inside(() => stroke(cut.map(put), RED, 6)); const q = cut[cut.length - 1] || own[0], z = put(q); if (w < s.own.seconds) inside(() => disc(z[0], z[1], 12, RED)); if (z[1] > P.size().top - 20) tag(W.mine, z, RED); }
    body(p, s.body); drawPush(p, { x: -e.x / d, y: -e.y / d }, 0.3 * k, r, WHITE);
  };

  /* ---------- trick questions: the next one is whichever is most likely to catch them ---------- */
  function tricks() {
    const drawn = S.first ? [S.first.law.id] : [], answers = {}; let last = true;
    const next = () => {
      const p = Ask.odds(drawn, answers), fresh = Object.keys(p).filter((k) => !(k in answers)).sort((a, b) => p[b] - p[a])[0], left = fresh || Object.keys(answers).find((k) => answers[k]);
      if (!left || (last && Object.keys(answers).length >= 2)) return finish(); // two questions, and the latest one right
      const first = !Object.keys(answers).length; ask(left, first && drawn.length ? W.tricks.picked.first : fresh && !first ? W.tricks.picked.next : null);
    };
    const ask = (id, why) => {
      const w = W.tricks[id]; say({ h: w.ask.h, p: w.ask.p }); note(why); act('drag'); button(null);
      const told = (answer) => {
        const a = Ask.read(id, answer); if (!a.ok) { ask(id); say({ h: W.drop.wild.h, p: W.tricks.redo }); return; }
        act(null); note(null); last = !a.rule; answers[id] = a.rule; if (!(id in S.tricks)) S.tricks[id] = a.rule;
        const law = Object.assign(WL.makeLaw('keep', 'accel'), { hidden: a.rule ? { [a.rule]: a.amount } : {} });
        show({ ...SCENE[id].scene, told: true, good: !a.rule, line: S.scene.line, put: S.scene.put, own: Ask.play(id, law), real: Ask.play(id, WL.makeLaw('keep', 'accel')) }, SCENE[id].view);
        say(a.rule ? w[a.rule] || w.wrong : w.right); button(W.next, next);
      };
      show({ ...SCENE[id].scene, ...SCENE[id].fresh(told) }, SCENE[id].view); if (id === 'weights') button(W.check, () => told(S.scene.put), true);
    };
    next();
  }
  /** A free line, drawn from a starting point. done(line) runs when the hand lets go, or when the line reaches the ground. */
  function line(start, ground, done) {
    const pts = [{ ...start }], t = { step: 0.06, at: () => pts[pts.length - 1], move: (q) => {
      const last = t.at(), p = ground ? { x: q.x, y: Math.max(0, Math.min(last.y, q.y)) } : q; if (Math.hypot(p.x - last.x, p.y - last.y) < 0.01) return;
      pts.push(p); if (ground && p.y <= 0.012) { S.grab = null; done(pts); } else if (!ground && !S.grab && WL.along && size(pts) > 1.2) done(pts);
    }, up: () => { if (!ground && size(pts) > 0.45) done(pts); else if (pts.length > 3) say({ p: ground ? W.tricks.moreGround : W.tricks.more }, true); } };
    return { tool: t, line: pts };
  }
  const size = (pts) => pts.reduce((s, p, i) => s + (i ? Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y) : 0), 0);
  const RING = { x: 0, y: 1.2 }, off = (p) => ({ x: p.x - RING.x, y: p.y - RING.y }), on = (p) => px({ x: p.x + RING.x, y: p.y + RING.y }), RUN = Ask.SCENES.runner, DROP = Ask.SCENES.weights;
  const SCENE = {
    runner: { scene: { kind: 'runner' }, view: { x0: -1.1, x1: 2.4, y1: 2.05 }, fresh: (told) => line(RUN.start, true, told) },
    weights: { scene: { kind: 'weights' }, view: { x0: -2.2, x1: 2.2, y1: 5.7 }, fresh: () => ({ put: DROP.height / 2, tool: { step: 0.12, at: () => ({ x: DROP.small.x, y: S.scene.put }), move: (q) => { S.scene.put = Math.min(DROP.height, Math.max(0, q.y)); document.getElementById('go').disabled = false; } } }) },
    string: { scene: { kind: 'string', bare: '#8fcfa0' }, view: { x0: -1.25, x1: 2.1, y1: 3.5 }, fresh: (told) => line({ x: RING.x + 1, y: RING.y }, false, (pts) => told(pts.map(off))) },
  };
  function person(x, stride) { // a runner, seen from the side
    const h = P.size().k, y = Y(0), hip = [X(x), y - 0.85 * h], neck = [X(x + 0.1), y - 1.42 * h];
    stroke([hip, neck], INK, 0.17 * h); disc(X(x + 0.14), y - 1.68 * h, 0.13 * h, INK, 0);
    for (const s of [1, -1]) { const a = 0.5 * Math.sin(stride) * s; stroke([hip, [hip[0] + Math.sin(a) * 0.42 * h + 0.06 * h, hip[1] + 0.42 * h], [hip[0] + Math.sin(a) * 0.75 * h - (a < 0 ? 0.16 * h : 0), y - (a < 0 ? 0.14 * h : 0.03 * h)]], INK, 0.1 * h); }
    stroke([[neck[0], neck[1] + 0.05 * h], [neck[0] + 0.1 * h, neck[1] + 0.2 * h], [X(x + 0.2), Y(RUN.height + 0.1)]], INK, 0.08 * h);
  }
  paint.runner = (s, t) => {
    const start = RUN.start, r = Math.max(9, 0.06 * P.size().k), hand = -0.2;
    if (!s.told) {
      person(start.x + hand, 0.9); const p = px(s.line[s.line.length - 1]); stroke(s.line.map(px), RED, 6); if (!S.grab) pulse(p, r, t); if (s.line.length < 2) { label('?', p[0] + r + 30, p[1] - 6, 'center', 32); arrow(X(0.32), Y(1.62), 0.42 * P.size().k, 0, WHITE); } disc(p[0], p[1], r, RED); return;
    }
    const T = RUN.seconds, slow = 3.4, now = calm ? T : Math.min(T * 1.12, Math.max(0, (t % (T * slow + 1.8)) - 0.4) / slow), x = RUN.speed * Math.min(T, now);
    person(start.x + hand + x, 0.9 + now * 11); stroke(s.line.map(px), RED, 4, [3, 8]); const cut = upTo(s.real.run, Math.min(now, T)); stroke(cut.map(px), WHITE, 6); const p = px(cut[cut.length - 1]); disc(p[0], p[1], r, WHITE);
    if (!s.good) { const c = upTo(s.own.run, Math.min(now, T)); stroke(c.map(px), RED, 6); const q = px(c[c.length - 1]); disc(q[0], q[1], r, RED); if (now >= T) P.names([{ t: 'Yours', x: q[0] }, { t: 'Real', x: p[0] }]); }
  };
  paint.weights = (s, t) => {
    const k = P.size().k, R = DROP.big.r * k * 1.4, r = DROP.small.r * k * 1.4, top = DROP.height, T = DROP.seconds, now = !s.told ? T : calm ? T : Math.max(0, (t % (s.own.seconds * 1.6 + 1.9)) - 0.4) / 1.6;
    stroke([[X(-1.5), Y(top)], [X(1.5), Y(top)]], '#5f7f9b', 2.5, [6, 7]); const at = (run) => WL.at(run, Math.min(now, run[run.length - 1].t)).y, ball = (x, y, rad, color) => { stroke([[X(x), Y(top) - rad], [X(x), Y(y) - rad]], color === RED ? RED : WHITE, 4); disc(X(x), Y(y) - rad, rad, color); };
    const steel = '#9fb0c4', big = s.told ? at(s.real.heavy) : 0; ball(DROP.big.x, big, R, steel);
    if (!s.told) { if (!S.grab) pulse([X(DROP.small.x), Y(s.put) - r], r + 4, t); ball(DROP.small.x, s.put, r, RED); return; }
    ball(DROP.small.x, at(s.real.light), r, steel); if (!s.good) { ball(DROP.small.x + 0.55, at(s.own.light), r, RED); label(W.mine, X(DROP.small.x + 0.55), P.size().floor + 20, 'center', 17, RED); label('Real', X(DROP.small.x) - 6, P.size().floor + 20, 'center', 17); }
  };
  paint.string = (s, t) => {
    const k = P.size().k, r = Math.max(10, 0.09 * k), c = on({ x: 0, y: 0 }), a0 = on({ x: 1, y: 0 }), arc = Array.from({ length: 50 }, (_, i) => on({ x: Math.cos(-i * 0.09), y: Math.sin(-i * 0.09) }));
    stroke(arc, WHITE, 5); disc(c[0], c[1], 0.13 * k, INK, 0); stroke([c, [c[0] + 0.12 * k, c[1] + 0.02 * k]], INK, 0.07 * k);
    if (!s.told) { stroke(s.line.map(px), RED, 6); const p = px(s.line[s.line.length - 1]); if (s.line.length < 2) { stroke([c, a0], INK, 3); arrow(a0[0] + r + 14, a0[1] + 0.2 * k, 0, -0.42 * k, WHITE); label('?', p[0], p[1] - r - 26, 'center', 32); } if (!S.grab) pulse(p, r, t); disc(p[0], p[1], r, RED); return; }
    const T = s.real.seconds * 0.72, now = calm ? T : Math.min(T, Math.max(0, (t % (T * 2.6 + 1.7)) - 0.4) / 2.6), snap = [[c[0], c[1]], [c[0] + 0.3 * k, c[1] + 0.12 * k], [c[0] + 0.42 * k, c[1] + 0.02 * k]]; stroke(snap, INK, 3);
    if (!s.good) { const o = upTo(s.own.run, now); stroke(o.map(on), RED, 6); const q = on(o[o.length - 1]); disc(q[0], q[1], r, RED); tag(W.mine, q, RED, -1); }
    const o = upTo(s.real.run, now), p = on(o[o.length - 1]); stroke(o.map(on), WHITE, 6); disc(p[0], p[1], r, WHITE); if (!s.good) tag('Real', p, INK);
  };

  /* ---------- everything opens ---------- */
  /** Their first idea and their first answer to each trick question, in eight letters and digits for the class page. */
  const classCode = () => window.WLCode.write({ first: S.first.law.id, ...window.WLReader.numbers(S.first.law), last: 'keep-accel', hidden: S.tricks, won: true, test: S.moon === 'first', tag: S.tag });
  function open() {
    const same = !S.first || S.first.idea === 'right', v = S.first ? app.leaving(S.first) : 1.7; say(same ? W.open.same : W.open.changed); note(W.open.rail); act(null); S.done.add('open'); app.rail();
    show({ kind: 'table', balls: [...(same ? [] : [app.mine(S.first, v)]), { who: 'real', at: P.real(v), speed: v }] }, app.reach(v * 0.4));
    button(W.open.next, () => app.start('universe'));
    document.getElementById('links').hidden = false; const code = document.getElementById('code'); code.hidden = !S.first; if (S.first) code.textContent = `${W.open.code} ${classCode()}`;
  }

  /* ---------- draw your own universe ---------- */
  const U = window.WLUniverse, T = W.universe, FREE = { x0: -0.62, x1: 1.9, y1: 1.4 }, EDGE = { x0: -0.6, x1: 1.88, y1: 1.45 }, OTHERS = U.KINDS.filter((k) => k !== 'earth'), up2 = (p) => [X(p.x), Y(p.y) - ballR()];
  function universe() { S.done.add('open'); app.rail(); redraw(T.ask); }
  const ALL = U.PATHS.map((_, i) => i), OUTSIDE = { x0: -9, x1: 13, y1: 9 };
  function redraw(words) {
    const pts = [{ x: 0, y: H }], tool = { step: 0.05, at: () => pts[pts.length - 1], move: (q) => {
      const p = { x: q.x, y: Math.max(0, q.y) }, was = tool.at(); if (Math.hypot(p.x - was.x, p.y - was.y) < 0.008) return;
      pts.push(p); S.scene.fits = U.fits(pts); if (p.y <= 0.012 || p.x < EDGE.x0 || p.x > EDGE.x1 || p.y > EDGE.y1) { S.grab = null; solve(pts); }
    }, up: () => { if (size(pts) > 0.5) solve(pts); else if (pts.length > 3) say({ p: T.more }, true); } };
    say(words); act('drag'); button(null); show({ kind: 'free', line: pts, tool, fits: ALL, seen: ALL.map(() => 0) }, FREE);
  }
  function solve(pts) {
    const { fits, seen } = S.scene; act(null); note(null); const got = U.solve(pts); if (!got) return redraw(T.wild);
    say(T.solving); show({ kind: 'solving', line: pts, fits, seen, u: got.u, seconds: calm ? 0.2 : 1.3, done: () => enter(got) }, FREE);
  }
  function enter({ u, kind }) {
    const from = WL.GEO.basketball, a = from.angle * Math.PI / 180, g = kind === 'sideways' ? Math.hypot(u.gx, u.gy) : Math.abs(u.gy); S.found.add(kind);
    say({ h: T.title(kind, g), p: T.says(kind, u, g, U.like(g)) }); note(null);
    const shot = U.run(u, { ...from.release, vx: from.speed * Math.cos(a), vy: from.speed * Math.sin(a) }, { box: OUTSIDE, floor: from.r, seconds: 9 }), last = shot[shot.length - 1], back = last.y <= from.r + 0.01; // if it comes down, step back far enough to see it land
    show({ kind: 'universe', u, shot, jump: U.run(u, { x: -1.35, y: 0.001, vx: 0, vy: 3 }, { box: OUTSIDE, seconds: 9 }), done: () => leap(u) }, { x0: -2.1, x1: Math.max(5.3, back ? Math.min(11, last.x + 0.5) : 0), y1: Math.max(4.35, back ? Math.min(7.6, Math.max(...shot.map((p) => p.y)) + 0.5) : 0) });
    const left = OTHERS.filter((k) => !S.found.has(k)), n = OTHERS.length - left.length;
    button(T.go, () => { redraw({ h: T.redraw, p: left.length ? T.hints[left[0]] : T.all }); note(n ? T.found(n, OTHERS.length) : null); });
  }
  /** Their turn: an arrow out of the red figure, and it jumps when they let go. The same arrow is the same jump in every universe. */
  function leap(u) {
    const ready = (last) => {
      const tool = { step: 0.12, tip: { ...HIP }, at: () => tool.tip, move: (q) => { tool.tip = { x: q.x, y: q.y }; const d = { x: q.x - HIP.x, y: Math.max(0, q.y - HIP.y) }, n = Math.hypot(d.x, d.y), k = Math.min(1, U.ARM / (n || 1)); S.scene.push = n > 0.12 ? { x: d.x * k, y: d.y * k } : null; }, up: () => (S.scene.push ? go(S.scene.push) : ready(last)), enter: () => S.scene.push && go(S.scene.push) };
      act('drag'); show({ kind: 'leap', u, push: null, last, tool }, GAP);
    };
    const go = (push) => {
      const mine = U.leap(u, push), earth = U.leap(U.EARTH, push), tall = Math.max(...mine.run.map((p) => p.y)) + 2, far = mine.run[mine.run.length - 1].x + 1, seen = mine.end === 'across' || mine.end === 'back' ? { ...GAP, x1: Math.min(13, Math.max(GAP.x1, far)), y1: Math.min(7.5, Math.max(GAP.y1, tall)) } : GAP; act(null); note(null); // step back far enough to see it land
      show({ kind: 'leap', u, push, mine, earth, done: () => { note(T.jump[mine.end](earth.end === 'across')); ready({ mine, earth }); } }, seen);
    };
    note(T.jump.ask); ready(null);
  }
  /** The 60 paths. The ones the line has ruled out fade away. */
  function fan(s, fade = 1) {
    const on = new Set(s.fits); U.PATHS.forEach((p, i) => { s.seen[i] += ((on.has(i) ? 1 : 0) - s.seen[i]) * 0.16; if (s.seen[i] < 0.02) return; ctx.globalAlpha = fade * s.seen[i] * (s.line.length < 2 ? 0.16 : 0.42); stroke(p.path.map(up2), INK, 2); }); ctx.globalAlpha = 1;
  }
  paint.free = (s, t) => {
    if (s.line.length > 1) inside(() => fan(s)); P.table(H); { stroke(U.table(U.EARTH).map(up2), WHITE, 4, [2, 9]); label(T.earth, X(U.ROLL * 0.4), P.size().floor + 20, 'center', 17); }
    stroke(s.line.map(up2), RED, 6); const p = up2(s.line[s.line.length - 1]); if (!S.grab) pulse(p, ballR(), t); if (s.line.length < 2) label('?', p[0] + ballR() + 34, p[1] - 6, 'center', 34); disc(p[0], p[1], ballR(), RED);
  };
  /** From Earth's gravity to theirs, until the path lies on their line. */
  paint.solving = (s, t) => {
    const k = P.ease(t / s.seconds), mix = (key) => U.EARTH[key] + k * (s.u[key] - U.EARTH[key]), path = U.table({ gx: mix('gx'), gy: mix('gy'), air: mix('air'), wait: mix('wait') }, EDGE); inside(() => fan(s, 1 - k)); P.table(H);
    ctx.globalAlpha = 0.4; stroke(s.line.map(up2), RED, 8); ctx.globalAlpha = 1; stroke(path.map(up2), INK, 3, [7, 6]); const p = up2(path[path.length - 1]); disc(p[0], p[1], ballR(), RED);
    if (t > s.seconds + 0.45 && s.done) { const then = s.done; s.done = null; then(); }
  };
  /** The pull, as arrows all over the sky. They move the way things fall there: faster and faster, and sooner when the pull is strong. */
  function pullOfTheSky(u, t) {
    const { wide, floor, top } = P.size(), strong = Math.hypot(u.gx, u.gy), len = strong < 0.02 ? 0 : Math.min(46, 9 + 15 * Math.sqrt(strong)), gap = wide < 600 ? 78 : 118, ux = u.gx / (strong || 1), uy = -u.gy / (strong || 1), a = Math.atan2(uy, ux), each = Math.min(9, Math.max(0.7, 2.6 / Math.sqrt(strong || 1)));
    for (let y0 = top + 30, row = 0; y0 < floor - 30; y0 += gap * 0.72, row++) for (let x0 = gap / 2 + (row % 2) * gap / 2, col = 0; x0 < wide; x0 += gap, col++) {
      const f = calm || !len ? 0.6 : (t / each + ((row * 7 + col * 3) % 10) / 10) % 1, go = (f * f - 0.36) * gap * 0.6, x = x0 + ux * go, y = y0 + uy * go; ctx.globalAlpha = calm || !len ? 0.28 : 0.42 * Math.sin(Math.PI * f); if (y > floor - 8) continue;
      if (!len) { disc(x, y, 3, INK, 0); continue; }
      const dx = ux * len, dy = uy * len; stroke([[x - dx / 2, y - dy / 2], [x + dx / 2, y + dy / 2]], INK, 3); for (const w of [2.5, -2.5]) stroke([[x + dx / 2, y + dy / 2], [x + dx / 2 + 8 * Math.cos(a + w), y + dy / 2 + 8 * Math.sin(a + w)]], INK, 3);
    }
    ctx.globalAlpha = 1;
  }
  /** A figure with its feet at (x, y) on the screen. m: one meter. */
  function figure(x, y, m, color, up, turn = 0) {
    const leg = up ? 0.2 : 0.12, hand = up ? 1.85 : 0.95; ctx.save(); ctx.translate(x, y - 0.95 * m); ctx.rotate(turn); ctx.translate(0, 0.95 * m);
    for (const [c, w] of color === INK ? [[INK, 0]] : [[INK, 5], [color, 0]]) { stroke([[0, -0.75 * m], [0, -1.45 * m]], c, 0.2 * m + w); stroke([[-leg * m, 0], [0, -0.8 * m], [leg * m, 0]], c, 0.12 * m + w); stroke([[-0.42 * m, -hand * m], [0, -1.4 * m], [0.42 * m, -hand * m]], c, 0.1 * m + w); disc(0, -1.75 * m, 0.15 * m + w / 2, c, 0); }
    ctx.restore();
  }
  /** A free throw and a jump. Then it's their turn. */
  paint.universe = (s, t) => {
    const { k } = P.size(); pullOfTheSky(s.u, t); P.court(); const end = (r) => r[r.length - 1].t, long = Math.min(4, Math.max(end(s.shot), Math.min(3, end(s.jump)))), now = calm ? 0.45 : Math.max(0, t - 0.5) / 1.2, r = WL.GEO.basketball.r * k * 1.1;
    inside(() => {
      ctx.globalAlpha = 0.3; stroke(s.shot.map(px), RED, 5); ctx.globalAlpha = 1; const cut = upTo(s.shot, now), p = px(cut[cut.length - 1]); stroke(cut.map(px), RED, 6);
      ctx.globalAlpha = 0.45; for (let f = 0.15; f < Math.min(now, end(s.shot)); f += 0.15) { const q = px(WL.at(s.shot, f)); disc(q[0], q[1], r * 0.8, RED, 2); } ctx.globalAlpha = 1; disc(p[0], p[1], r, RED);
      const j = WL.at(s.jump, Math.min(now, end(s.jump))); figure(X(j.x), Y(j.y), k * 0.86, INK, j.y > 0.02);
    });
    if (s.done && (calm ? t > 2.5 : now > long + 0.6)) { const then = s.done; s.done = null; then(); }
  };
  /** The gap. Water below, and their jump beside the same jump on Earth. */
  const GAP = { x0: -1.5, x1: 5, y1: 3.6 }, HIP = { x: -0.02, y: 0.95 };
  paint.leap = (s, t) => {
    const { k, wide, high, floor } = P.size(), l = X(0), r = X(U.GAP), deep = Math.min(U.DEEP * k * 1.5, high - floor - 90), old = s.last, stands = s.u.gy > -0.06; pullOfTheSky(s.u, t);
    ctx.fillStyle = '#cfe8fb'; ctx.fillRect(l, floor - 2, r - l, deep); ctx.fillStyle = '#4f9fd8'; ctx.beginPath(); ctx.moveTo(l, floor + deep); for (let i = 0; i <= 24; i++) ctx.lineTo(l + (r - l) * i / 24, floor + deep * 0.45 + 3 * Math.sin(i * 1.3 + (calm ? 0 : t * 2.4))); ctx.lineTo(r, floor + deep); ctx.fill();
    stroke([[l, floor], [l, floor + deep], [r, floor + deep], [r, floor]], INK, 3); { const x = X(4.3), y = floor; stroke([[x, y], [x, y - 1.15 * k]], INK, 4); ctx.beginPath(); ctx.moveTo(x, y - 1.15 * k); ctx.lineTo(x - 0.5 * k, y - 0.98 * k); ctx.lineTo(x, y - 0.8 * k); ctx.fillStyle = WHITE; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke(); }
    if (stands) { const x = X(-0.45); stroke([[x, floor], [x, floor - 1.1 * k]], INK, 6); } // something to hold on to
    const track = (run) => run.filter((_, i) => i % 3 === 0 || i === run.length - 1).map((p) => [X(p.x), Y(p.y + 0.95)]), ghost = (e) => { stroke(track(e.run), WHITE, 4, [2, 9]); };
    inside(() => {
      if (!s.mine) {
        if (old) { ghost(old.earth); ctx.globalAlpha = 0.45; stroke(track(old.mine.run), RED, 5); ctx.globalAlpha = 1; const q = old.earth.run.reduce((a, b) => (b.y > a.y ? b : a)); label(T.jump.earth, X(Math.min(3.6, Math.max(0.9, q.x))), Math.max(P.size().top + 14, Y(q.y + 0.95) - 18), 'center', 17); if (old.mine.end !== 'splash') { const q2 = old.mine.run[old.mine.run.length - 1]; if (q2.y === 0 && X(q2.x) < wide + 20) figure(X(q2.x), Y(0), k * 0.86, RED, true); } }
        figure(X(0) - 0.16 * k, Y(0), k * 0.86, RED, false); const c = [X(HIP.x), Y(HIP.y)]; if (s.push) P.arrow(c[0], c[1], s.push.x * k, -s.push.y * k, RED); else if (!S.grab) { pulse(c, 0.24 * k, t); if (!old) label('?', c[0] + 0.55 * k, c[1] - 0.45 * k, 'center', 32); }
        return;
      }
      const run = s.mine.run, T1 = run[run.length - 1].t, seen = run.find((p) => X(p.x) > wide + 0.5 * k || X(p.x) < -0.5 * k || Y(p.y) < P.size().top - 1.2 * k), stop = seen ? seen.t : T1, pace = Math.max(1, stop / 3.2) / Math.max(1, 0.8 / stop), now = calm ? stop : Math.min(stop, Math.max(0, t - 0.1) * pace);
      const p = WL.at(run, now), e = WL.at(s.earth.run, now); ghost({ run: upTo(s.earth.run, now) }); const cut = upTo(run, now); stroke(track(cut), RED, 6);
      ctx.globalAlpha = 0.35; figure(X(e.x), Y(e.y), k * 0.86, WHITE, true); ctx.globalAlpha = 1; const wet = s.mine.end === 'splash' && now >= stop; if (!wet) figure(X(p.x), Y(p.y), k * 0.86, RED, true, s.u.gy > -0.06 && !calm ? now * 0.7 : 0);
      else for (const d of [-1, -0.4, 0.4, 1]) { const f = Math.min(1, (t - 0.1 - stop / pace) * 2); disc(X(p.x) + d * f * 0.5 * k, floor + deep * 0.45 - (1.2 - Math.abs(d)) * 0.7 * k * Math.sin(Math.PI * f), 5, WHITE, 2); }
      if (s.done && t > 0.1 + stop / pace + 1.1) { const then = s.done; s.done = null; then(); }
    });
  };

  return { shot, car, orbit, tricks, open, universe };
};
