/* The later steps of the guided path: free throw, braking, the Moon, trick questions, and the end where everything opens.
   Same shape every time: they show what they think, their version runs next to the real one, then a new case. */
window.WLWorlds = function (app) {
  'use strict';
  const { S, P, W, say, button, choices, show, act, finish } = app, WL = window.WL, L = window.WLLessons, Ask = window.WLAsk, G = WL.G;
  const { ctx, calm, INK, RED, WHITE, X, Y, paint, disc, stroke, label, arrow, ballR } = P, px = (p) => [X(p.x), Y(p.y)];
  const upTo = (run, t) => { const cut = run.filter((p) => p.t <= t); if (run.length && t < run[run.length - 1].t) cut.push(WL.at(run, Math.max(0, t))); return cut; };
  const rounds = (list, asked) => { let i = 0; const next = () => asked(list[i % list.length], i++); return next; };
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
        if (good && i > 0) { say(W.shot.done); return button(W.next, finish); }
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
    if (s.good) { label('Its weight', a[0] - 54, a[1] + 0.45 * h, 'center', 17); return; }
    let b; inside(() => { b = part(s.own, RED); drawPush(b, s.push, 0.6 * h, r, RED); }); tag('Yours', b, RED, 1); if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 70) tag('Real', a, INK, -1);
  };

  /* ---------- braking ---------- */
  function car() {
    const next = rounds([{ v: 30, w: W.car.ask }, { v: 20, w: W.car.ask2 }, { v: 30, w: W.car.ask3 }], (r, i) => {
      const known = L.stopping(r.v), truth = L.stopping(2 * r.v), most = truth * 1.32, scene = { kind: 'road', v: r.v, known, truth, put: known }, view = { x0: -truth * 0.2, x1: most, y1: truth * 0.5 };
      const tool = { step: truth / 50, at: () => ({ x: S.scene.put, y: 0 }), move: (q) => { S.scene.put = Math.min(most * 0.97, Math.max(known * 0.4, q.x)); document.getElementById('go').disabled = false; } };
      say(r.w); act('drag'); show({ ...scene, tool }, view);
      button(W.check, () => {
        const put = S.scene.put, id = L.readCar(put, known); act(null); show({ ...scene, put, told: true }, view);
        if (id === 'right' && i > 0) { say(W.car.done); return button(W.next, finish); }
        say(W.car[id]); button(W.oneMore, next);
      }, true);
    });
    next();
  }
  const carSize = () => Math.max(62, Math.min(128, P.size().wide * 0.095));
  function drawCar(nose, y, color, ghost) {
    const w = carSize(), h = w * 0.27, x = nose - w; ctx.globalAlpha = ghost ? 0.45 : 1; ctx.fillStyle = color; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(x + w * 0.18, y - h * 1.25); ctx.lineTo(x + w * 0.3, y - h * 2.1); ctx.lineTo(x + w * 0.64, y - h * 2.1); ctx.lineTo(x + w * 0.8, y - h * 1.25); ctx.closePath(); ctx.fillStyle = '#e6f4fd'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(x, y - h * 1.35, w, h, 5); ctx.fillStyle = color; ctx.fill(); ctx.stroke();
    for (const k of [0.22, 0.78]) { disc(x + w * k, y - h * 0.32, h * 0.38, INK, 0); disc(x + w * k, y - h * 0.32, h * 0.15, WHITE, 0); } ctx.globalAlpha = 1;
  }
  paint.road = (s, t) => {
    const { wide, floor } = P.size(), T = L.stopSeconds(2 * s.v), loop = T * 1.3 + 2, now = !s.told || calm ? 99 : Math.max(0, (t % loop) - 0.5) / 1.3, size = carSize(), back = floor - Math.max(96, size * 1.25);
    ctx.fillStyle = INK; ctx.fillRect(0, back, wide, 9); for (let x = 0.4 * wide; x < wide; x += Math.max(200, wide * 0.27)) ctx.fillRect(x, back, 11, floor - back);
    const line = (y, name) => { stroke([[X(0), y - size * 0.62], [X(0), y]], INK, 2.5, [5, 6]); label(name, X(0) - 6, y - size * 0.62 - 12, 'center', 17); };
    line(back, `${s.v} mph`); line(floor, `${2 * s.v} mph`);
    const skid = (a, b, y, color) => stroke([[a, y - 3], [b, y - 3]], color, 5), end = (m, y, color, text) => label(text || `${Math.round(m)} m`, X(m), y + 24, 'center', 18, color);
    const slow = L.carAt(s.v, now); skid(X(0), X(slow), back, '#5f7f9b'); drawCar(X(slow), back, WHITE); if (now > L.stopSeconds(s.v)) label(`${Math.round(s.known)} m`, X(s.known) + 34, back - 16, 'center', 18);
    if (!s.told) { const x = X(s.put); skid(X(0), x, floor, RED); if (!S.grab) { pulse([x - size / 2, floor - size * 0.27], size * 0.42, t); } drawCar(x, floor, RED); end(s.put, floor, RED); return; }
    const fast = L.carAt(2 * s.v, now), done = now > T; drawCar(X(s.put), floor, RED, true); skid(X(0), X(fast), floor, '#5f7f9b'); drawCar(X(fast), floor, WHITE);
    for (let k = 1; k < Math.min(now, T); k++) { stroke([[X(L.carAt(2 * s.v, k)), floor - 9], [X(L.carAt(2 * s.v, k)), floor + 5]], INK, 3); if (k < L.stopSeconds(s.v)) stroke([[X(L.carAt(s.v, k)), back - 9], [X(L.carAt(s.v, k)), back + 3]], INK, 3); }
    if (Math.abs(X(s.put) - X(s.truth)) > 90 || !done) end(s.put, floor, RED, `Yours: ${Math.round(s.put)} m`); if (done) end(s.truth, floor, INK);
  };

  /* ---------- around the Earth ---------- */
  const SPACE = { x0: -1.8, x1: 1.8, y1: 3.4 }, MID = { x: 0, y: 1.68 }, put = (p) => px({ x: p.x + MID.x, y: p.y + MID.y }), SKY = '#cfe8fb', LONG = 0.95;
  function moon() { S.tosses = []; aim(); }
  function aim(help) {
    const from = { x: MID.x, y: MID.y + L.LEDGE }, tool = { step: 0.06, tip: { x: from.x + 0.02, y: from.y }, at: () => tool.tip, move: (q) => { tool.tip = q; S.scene.speed = Math.min(1.6, Math.max(0, (q.x - from.x) / LONG)); document.getElementById('go').disabled = S.scene.speed < 0.08; } };
    say(help || W.moon.ask); act('drag'); show({ kind: 'space', bare: SKY, speed: 0, tosses: S.tosses, tool }, SPACE);
    button(W.moon.throwIt, () => {
      const run = L.toss(S.scene.speed); act(null); say(W.moon.gone); button(null); show({ kind: 'space', bare: SKY, speed: S.scene.speed, tosses: S.tosses, own: run }, SPACE);
      setTimeout(() => {
        if (S.step !== 'moon') return; S.tosses = [...S.tosses, run].slice(-6);
        const far = Math.max(...run.run.map((p) => Math.hypot(p.x, p.y))), id = run.fate === 'circles' ? (far > 2 ? 'wide' : 'circles') : run.fate === 'leaves' ? 'leaves' : run.angle < 0.5 ? 'drops' : 'lands', w = W.moon[id]; say(w);
        if (run.fate === 'circles') button(W.next, pulls); else button(W.moon.again, () => aim({ h: W.moon.free, p: 'Your last throws stay on the map.' }));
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
    const list = [{ r: 1.62, a: 38, w: W.moon.pull, body: 'moon' }, { r: 1.25, a: 118, w: W.moon.pull2, body: 'station' }, { r: 1.62, a: 160, w: W.moon.pull3, body: 'moon' }];
    const next = rounds(list, (r, i) => {
      const c = L.circling(r.r, r.a, 1, null), from = { x: MID.x + r.r * c.out.x, y: MID.y + r.r * c.out.y }, to = { x: -c.out.x, y: -c.out.y }, scene = { kind: 'orbit', bare: SKY, r: r.r, a: r.a, body: r.body, from, on: c.on };
      say(r.w); note(W.moon.scale); act('drag'); choices([['none', W.shot.none]], () => told(null)); show({ ...scene, push: null, tool: arrowTool(from, 0.5) }, SPACE); button(W.shot.let, () => told(S.scene.push), true);
      const told = (push) => {
        const id = L.readPush(push, to, c.on), good = id === 'right'; act(null); choices(null); note(null);
        show({ ...scene, push, told: true, good, own: L.circling(r.r, r.a, 1, push), real: L.circling(r.r, r.a, 1, to) }, SPACE);
        if (good && i > 0) { say(r.body === 'station' ? W.moon.station : W.moon.done); return button(W.next, r.body === 'station' ? () => { say(W.moon.done); button(W.next, finish); } : finish); }
        say(W.moon[id === 'mix' || id === 'other' ? 'along' : id]); button(W.oneMore, next);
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
    if (!s.good) { const own = s.own.run, w = now % (lap * 0.7), cut = own.filter((q) => q.t <= w); if (cut.length > 1) inside(() => stroke(cut.map(put), RED, 6)); const q = cut[cut.length - 1] || own[0], z = put(q); if (w < s.own.seconds) inside(() => disc(z[0], z[1], 12, RED)); if (z[1] > P.size().top - 20) tag('Yours', z, RED); }
    body(p, s.body); drawPush(p, { x: -e.x / d, y: -e.y / d }, 0.3 * k, r, WHITE);
  };

  /* ---------- trick questions: the next one is whichever is most likely to catch them ---------- */
  function tricks() {
    const drawn = S.first ? [S.first.law.id] : [], answers = {}; let right = 0;
    const next = () => {
      const p = Ask.odds(drawn, answers), fresh = Object.keys(p).filter((k) => !(k in answers)).sort((a, b) => p[b] - p[a])[0], left = fresh || Object.keys(answers).find((k) => answers[k]);
      if (right >= 2 || !left) { say(W.tricks.done); return button(W.next, finish); }
      const first = !Object.keys(answers).length; ask(left, first && drawn.length ? W.tricks.picked.first : fresh && !first ? W.tricks.picked.next : null);
    };
    const ask = (id, why) => {
      const w = W.tricks[id]; say({ h: w.ask.h, p: w.ask.p }); note(why); act('drag'); button(null);
      const told = (answer) => {
        const a = Ask.read(id, answer); if (!a.ok) { ask(id); say({ h: W.drop.wild.h, p: W.tricks.redo }); return; }
        act(null); note(null); if (!a.rule) right++; answers[id] = a.rule; if (!(id in S.tricks)) S.tricks[id] = a.rule;
        const law = Object.assign(WL.makeLaw('keep', 'accel'), { hidden: a.rule ? { [a.rule]: a.amount } : {} });
        show({ ...SCENE[id].scene, told: true, good: !a.rule, line: S.scene.line, put: S.scene.put, own: Ask.play(id, law), real: Ask.play(id, WL.makeLaw('keep', 'accel')) }, SCENE[id].view);
        say(a.rule ? w[a.rule] || w.wrong : w.right); button(W.next, next);
      };
      show({ ...SCENE[id].scene, ...SCENE[id].fresh(told) }, SCENE[id].view); if (id === 'weights') button(W.check, () => told(S.scene.put), true);
    };
    next();
  }
  const note = (text) => { const n = document.getElementById('note'); n.hidden = !text; n.textContent = text || ''; P.layout(); };
  /** A free line, drawn from a starting point. done(line) runs when the hand lets go, or when the line reaches the ground. */
  function line(start, ground, done) {
    const pts = [{ ...start }], t = { step: 0.06, at: () => pts[pts.length - 1], move: (q) => {
      const last = t.at(), p = ground ? { x: q.x, y: Math.max(0, Math.min(last.y, q.y)) } : q; if (Math.hypot(p.x - last.x, p.y - last.y) < 0.01) return;
      pts.push(p); if (ground && p.y <= 0.012) { S.grab = null; done(pts); } else if (!ground && !S.grab && WL.along && size(pts) > 1.2) done(pts);
    }, up: () => { if (!ground && size(pts) > 0.45) done(pts); else if (pts.length > 3) say({ p: ground ? 'Keep going, all the way to the ground.' : 'Keep going a little farther.' }, true); } };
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
    ball(DROP.small.x, at(s.real.light), r, steel); if (!s.good) { ball(DROP.small.x + 0.55, at(s.own.light), r, RED); label('Yours', X(DROP.small.x + 0.55), P.size().floor + 20, 'center', 17, RED); label('Real', X(DROP.small.x) - 6, P.size().floor + 20, 'center', 17); }
  };
  paint.string = (s, t) => {
    const k = P.size().k, r = Math.max(10, 0.09 * k), c = on({ x: 0, y: 0 }), a0 = on({ x: 1, y: 0 }), arc = Array.from({ length: 50 }, (_, i) => on({ x: Math.cos(-i * 0.09), y: Math.sin(-i * 0.09) }));
    stroke(arc, WHITE, 5); disc(c[0], c[1], 0.13 * k, INK, 0); stroke([c, [c[0] + 0.12 * k, c[1] + 0.02 * k]], INK, 0.07 * k);
    if (!s.told) { stroke(s.line.map(px), RED, 6); const p = px(s.line[s.line.length - 1]); if (s.line.length < 2) { stroke([c, a0], INK, 3); arrow(a0[0] + r + 14, a0[1] + 0.2 * k, 0, -0.42 * k, WHITE); label('?', p[0], p[1] - r - 26, 'center', 32); } if (!S.grab) pulse(p, r, t); disc(p[0], p[1], r, RED); return; }
    const T = s.real.seconds * 0.72, now = calm ? T : Math.min(T, Math.max(0, (t % (T * 2.6 + 1.7)) - 0.4) / 2.6), snap = [[c[0], c[1]], [c[0] + 0.3 * k, c[1] + 0.12 * k], [c[0] + 0.42 * k, c[1] + 0.02 * k]]; stroke(snap, INK, 3);
    if (!s.good) { const o = upTo(s.own.run, now); stroke(o.map(on), RED, 6); const q = on(o[o.length - 1]); disc(q[0], q[1], r, RED); tag('Yours', q, RED, -1); }
    const o = upTo(s.real.run, now), p = on(o[o.length - 1]); stroke(o.map(on), WHITE, 6); disc(p[0], p[1], r, WHITE); if (!s.good) tag('Real', p, INK);
  };

  /* ---------- everything opens ---------- */
  /** Their first idea and their first answer to each trick question, in eight letters and digits for the class page. */
  const classCode = () => window.WLCode.write({ first: S.first.law.id, ...window.WLReader.numbers(S.first.law), last: 'keep-accel', hidden: S.tricks, won: true, test: true, tag: S.tag });
  function open() {
    const same = !S.first || S.first.idea === 'right', v = S.first ? app.leaving(S.first) : 1.7; say(same ? W.open.same : W.open.changed); note(W.open.rail); act(null); S.done.add('open'); app.rail();
    show({ kind: 'table', balls: [...(same ? [] : [app.mine(S.first, v)]), { who: 'real', at: P.real(v), speed: v }] }, app.reach(v * 0.4));
    const law = S.first && !same && S.first.law.id ? `#${S.first.law.id}.basketball` : ''; button(W.open.lab, () => { location.href = `lab.html${law}`; });
    document.getElementById('links').hidden = false; const code = document.getElementById('code'); code.hidden = !S.first; if (S.first) code.textContent = `Class code: ${classCode()}`;
  }

  return { shot, car, moon, tricks, open, note };
};
