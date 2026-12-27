/* Draws every scene on the guided path. S is the path's state; S.scene says which scene and what is in it. */
window.WLPicture = function (S) {
  'use strict';
  const WL = window.WL, Ideas = window.WLIdeas, H = Ideas.H, R = 0.05, G = WL.G;
  const $ = (id) => document.getElementById(id), canvas = $('stage'), ctx = canvas.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const INK = '#16264a', RED = '#c9200a', WHITE = '#ffffff', YELLOW = '#ffd21f';
  const real = (v, h = H, g = G) => (t) => { const s = Math.min(t, Math.sqrt(2 * h / g)); return { x: v * s, y: h - g * s * s / 2 }; };
  const lands = (h = H, g = G) => Math.sqrt(2 * h / g), W = window.WLPathWords;
  let cam = null, camFrom = null, camAt = 0, dpr = 1, wide = 0, high = 0;
  const X = (x) => cam.ox + x * cam.k, Y = (y) => cam.oy - y * cam.k;
  const world = (e) => ({ x: (e.clientX - cam.ox) / cam.k, y: (cam.oy - e.clientY) / cam.k });
  function look(view) { camFrom = cam && { ...cam }; S.view = view; camAt = S.clock; layout(); }

  function layout() {
    dpr = Math.min(2.5, window.devicePixelRatio || 1); wide = innerWidth; high = innerHeight;
    if (canvas.width !== Math.round(wide * dpr) || canvas.height !== Math.round(high * dpr)) { canvas.width = Math.round(wide * dpr); canvas.height = Math.round(high * dpr); }
    if (!S.view) return;
    const box = $('panel').getBoundingClientRect(); S.top = box.bottom + 6;
    const low = high - Math.max(118, high * 0.17, $('actions').offsetHeight + 74), top = Math.min(box.bottom + 14, low - 120), v = S.view, pad = wide < 600 ? 10 : 40;
    const phone = wide < 600 && v.x0 === -0.62, x0 = phone ? -0.2 : v.x0, x1 = phone && v.x1 === 1.3 ? 1.1 : v.x1, k = Math.min((wide - 2 * pad) / (x1 - x0), (low - top) / v.y1), floor = low - Math.max(0, low - top - v.y1 * k) * 0.45;
    S.goal = { k, ox: (wide - (x1 + x0) * k) / 2, oy: floor }; if (!cam || calm) cam = { ...S.goal };
  }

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
    if (S.scene.bare) { ctx.fillStyle = S.scene.bare; ctx.fillRect(0, 0, wide, high); return; } // seen from above, or from far away
    const moon = S.scene.moon; ctx.fillStyle = moon ? '#d9dce8' : '#cfe8fb'; ctx.fillRect(0, 0, wide, high);
    const y = cam.oy, h = high;
    const cloud = (cx, cy, s) => { ctx.fillStyle = '#e6f4fd'; ctx.beginPath(); for (const [a, b, r] of [[-1, 0, .6], [0, -.35, .8], [1, 0, .6]]) { ctx.moveTo(cx + a * s + r * s, cy + b * s); ctx.arc(cx + a * s, cy + b * s, r * s, 0, 7); } ctx.rect(cx - s * 1.2, cy, s * 2.4, s * 0.6); ctx.fill(); };
    if (moon) { const r = Math.min(46, wide * 0.07), x = wide * 0.9, e = wide < 600 ? (S.top || 0) + r + 12 : Math.max(110, h * 0.2); disc(x, e, r, '#4f9fd8'); ctx.fillStyle = '#8fcfa0'; for (const [a, b, c] of [[-0.35, -0.3, 0.34], [0.3, 0.1, 0.38], [-0.2, 0.55, 0.22]]) { ctx.beginPath(); ctx.arc(x + a * r, e + b * r, c * r, 0, 7); ctx.fill(); } }
    else if (wide > 760) { cloud(wide * 0.09, h * 0.3, 34); cloud(wide * 0.92, h * 0.22, 42); }
    const hill = (color, lift, rise, span, from) => { ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, y); for (let x = 0; x <= wide + 12; x += 12) ctx.lineTo(x, y - lift - rise * (0.5 + 0.5 * Math.sin(x / span + from))); ctx.lineTo(wide, y); ctx.fill(); };
    hill(moon ? '#c9cddb' : '#b9e0d6', 34, 48, 190, 0.6); hill(moon ? '#bbc0d0' : '#a5d8bd', 8, 34, 130, 3.4);
    ctx.fillStyle = moon ? '#a9afc2' : '#8fcfa0'; ctx.fillRect(0, y, wide, h - y); stroke([[0, y], [wide, y]], INK, 3);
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

  /** A standing figure, the backboard and the hoop. */
  function court() {
    const g = WL.GEO.basketball, hx = g.hoop.x, person = [X(-0.32), Y(0)], h = cam.k;
    // a plain standing figure with its arm up
    stroke([[person[0], person[1] - 0.75 * h], [person[0], person[1] - 1.45 * h]], INK, 0.2 * h); stroke([[person[0] - 0.12 * h, person[1]], [person[0], person[1] - 0.8 * h], [person[0] + 0.14 * h, person[1]]], INK, 0.12 * h);
    stroke([[person[0], person[1] - 1.42 * h], [X(-0.06), Y(g.release.y - 0.14)]], INK, 0.1 * h); disc(person[0], person[1] - 1.75 * h, 0.15 * h, INK, 0);
    ctx.fillStyle = INK; ctx.fillRect(X(g.board.x) + 0.05 * h, Y(g.board.high), 0.09 * h, Y(0) - Y(g.board.high)); ctx.fillStyle = WHITE; ctx.fillRect(X(g.board.x), Y(g.board.high), 0.07 * h, (g.board.high - g.board.low) * h); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(X(g.board.x), Y(g.board.high), 0.07 * h, (g.board.high - g.board.low) * h);
    for (const k of [-1, -0.33, 0.33, 1]) stroke([[X(hx + k * g.hoop.r), Y(g.hoop.y)], [X(hx + k * g.hoop.r * 0.6), Y(g.hoop.y - 0.42)]], WHITE, 2.5);
    stroke([[X(hx - g.hoop.r), Y(g.hoop.y)], [X(g.board.x), Y(g.hoop.y)]], '#e0641c', 6);
  }

  const SLOW = 4;
  const paint = {
    draw(s, t) {
      const T = lands(H, s.g); table(H);
      if (s.ghost) { const u = lands(), p = up2(real(s.ghost)(9)); stroke(trail(real(s.ghost), u), WHITE, 4, [2, 9]); disc(p[0], p[1], ballR(), WHITE); label(W.lunar.earth, p[0], cam.oy + 20, 'center', 17); }
      if (s.help) for (let k = 1; k <= 5; k++) { const p = up2(real(s.help, H, s.g)(T * k / 5)); stroke([[p[0], Y(0)], [p[0], p[1]], [X(-0.02), p[1]]], '#5f7f9b', 2, [5, 6]); disc(p[0], p[1], 7, WHITE, 2.5); }
      const rolling = S.ink.length < 2 && !calm, k = Math.min(1, t / (0.5 / s.roll * 2.2)), x = rolling ? -0.5 * (1 - k) : 0, last = S.ink[S.ink.length - 1];
      stroke(S.ink.map(up2), RED, Math.max(5, 0.028 * cam.k));
      const p = S.ink.length > 1 ? up2(last) : up2({ x, y: H });
      if (!S.grab && (k >= 1 || !rolling)) { const w = 0.5 + 0.5 * Math.sin(t * 4); ctx.globalAlpha = 0.5 * (1 - w * 0.6); disc(p[0], p[1], ballR() + 8 + 9 * w, null, 3); ctx.globalAlpha = 1; if (S.ink.length < 2) label('?', p[0] + ballR() + 34, p[1] - 6, 'center', 34); }
      disc(p[0], p[1], ballR(), RED);
    },
    /** The reading, replayed along their line: every way on that still fits, dropping away until one is left. */
    reading(s, t) {
      const u = Math.min(1, t / s.seconds), f = s.frames[Math.min(s.frames.length - 1, Math.floor(u * s.frames.length))]; table(H);
      for (const w of f.ways) { ctx.globalAlpha = 0.12 + 0.4 * w.chance; stroke(w.way.map(up2), INK, 1.5); } ctx.globalAlpha = 0.35; stroke(s.line.map(up2), RED, 6); ctx.globalAlpha = 1;
      const seen = Array.from({ length: 31 }, (_, i) => up2(WL.along(s.line, f.share * i / 30))), p = seen[30]; stroke(seen, RED, Math.max(5, 0.028 * cam.k)); disc(p[0], p[1], ballR(), RED);
      label(f.fit === 1 ? '1 way fits' : `${f.fit} of 400 still fit`, wide / 2, cam.oy + 26, 'center', 22); if (t > s.seconds + 0.25 && s.done) { const then = s.done; s.done = null; then(); }
    },
    table(s, t) {
      const T = lands(H, s.g), slow = s.g ? 1.8 : SLOW, beat = T / 4, loop = T * slow + 1.6, u = calm ? T : Math.min(T, Math.max(0, (t % loop) - 0.35) / slow), roll = calm ? 1 : Math.min(1, (t % loop) / 0.35);
      table(H); if (s.guess) { stroke(s.guess.map(up2), INK, 3, [3, 8]); const g = up2(s.guess[Math.floor(s.guess.length * 0.55)]); label(W.lunar.expected, g[0] + 72, g[1] + 20, 'center', 17); }
      const ends = [];
      for (const b of [...s.balls].sort((a) => (a.who === 'real' ? -1 : 1))) {
        const line = b.line ? b.line.map(up2) : trail(b.at, T); ctx.globalAlpha = 0.35; stroke(line, b.who === 'real' ? WHITE : RED, 5); ctx.globalAlpha = 1;
        stroke(trail(b.at, Math.max(0.0001, u)), b.who === 'real' ? WHITE : RED, 6);
        for (let k = 1; k <= 4; k++) if (u >= k * beat - 1e-6) { const q = up2(b.at(k * beat)); disc(q[0], q[1], ballR() * 0.45, b.who === 'real' ? WHITE : RED, 2); }
        const p = u > 0 ? up2(b.at(u)) : up2({ x: -0.3 * (1 - roll), y: H });
        disc(p[0], p[1], ballR(), b.who === 'real' ? WHITE : RED);
        if (s.arrows && (u < T || calm)) {
          const len = 0.24 * cam.k, a = calm ? 0.2 : u;
          if (s.arrows === 'forward') { const f = b.law && u > 0 ? Ideas.forward(b.law, a) : 1; arrow(p[0] + ballR(), p[1], len * Math.min(1.9, f), 0, b.who === 'real' ? WHITE : RED); }
          else { const f = b.law ? WL.weightRate(b.law, a) / 0.4 : a / 0.4; if (u > 0) arrow(p[0] + (b.who === 'real' ? 1 : -1) * (ballR() + 13), p[1] - ballR(), 0, len * 1.5 * f, b.who === 'real' ? WHITE : RED); }
        }
        ends.push({ t: b.who === 'real' ? W.real : W.mine, x: X(b.at(T).x) });
      }
      if (s.balls.length > 1) names(ends); if (s.slip) mistake(s.slip);
    },
    shot(s, t) {
      const g = WL.GEO.basketball, loop = Math.max(s.real.seconds, Math.min(2, s.own.seconds)) * 1.6 + 1.7, now = calm ? 9 : Math.max(0, (t % loop) - 0.6) / 1.6;
      const px = (p) => [X(p.x), Y(p.y)], h = cam.k; court();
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
    /** The ball at each flash. The lamps above throw its shadow on the floor, the lamp at the side throws it on the wall. */
    apart(s, t) {
      const f = real(s.v, s.h), T = lands(s.h), n = Math.floor(T * 10 + 1e-6), loop = T * SLOW + 1.8, u = s.told ? (calm ? T : Math.min(T, Math.max(0, (t % loop) - 0.3) / SLOW)) : 0, above = Y(s.h + 0.17), r = ballR(); table(s.h);
      ctx.globalAlpha = 0.45; ctx.fillStyle = '#fff3b0'; ctx.fillRect(X(0.02), above, X(WALL) - X(0.02), Y(0) - above); ctx.globalAlpha = 1;
      ctx.fillStyle = WHITE; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.fillRect(X(WALL), above, 0.07 * cam.k, Y(0) - above); ctx.strokeRect(X(WALL), above, 0.07 * cam.k, Y(0) - above);
      for (const x of [0.25, 0.8]) lamp(X(x), above, 0); lamp(X(-0.13), Y(s.h + 0.1), -Math.PI / 2);
      const both = (p, color, k) => {
        const c = up2(p), a = [c[0], Y(0) + 1], b = [X(WALL) + 1, c[1]]; stroke([c, a], '#5f7f9b', 2.5, [5, 6]); stroke([c, b], '#5f7f9b', 2.5, [5, 6]);
        for (const [q, rx, ry] of [[a, 0.95, 0.42], [b, 0.42, 0.95]]) { ctx.beginPath(); ctx.ellipse(q[0], q[1], r * rx, r * ry, 0, 0, 7); ctx.fillStyle = color === WHITE ? INK : color; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke(); }
        disc(c[0], c[1], r, color); if (k) { const ink = color === WHITE ? INK : RED; label(String(k), a[0], a[1] + r * 0.42 + 15, 'center', 18, ink); label(String(k), b[0] + Math.max(0.07 * cam.k, r * 0.5) + 14, b[1], 'center', 18, ink); }
      };
      if (!s.told) { for (let k = 0; k < s.ask; k++) both(f(k * 0.1), WHITE, k); if (!S.grab) { const w = 0.5 + 0.5 * Math.sin(t * 4), c = up2(s.put); ctx.globalAlpha = 0.6 * (1 - 0.6 * w); disc(c[0], c[1], r + 8 + 8 * w, null, 3); ctx.globalAlpha = 1; } both(s.put, RED, S.scene.put === s.from ? 0 : s.ask); return; }
      ctx.globalAlpha = 0.55; both(s.put, RED); ctx.globalAlpha = 1;
      for (let k = 0; k <= n; k++) if (u >= k * 0.1 - 1e-6) { both(f(k * 0.1), WHITE, k); if (k) { const a = up2(f((k - 1) * 0.1)), b = up2(f(k * 0.1)); stroke([[a[0] + 5, Y(0) + 42], [b[0] - 5, Y(0) + 42]], INK, 6); stroke([[X(WALL) - 22, a[1] + 4], [X(WALL) - 22, b[1] - 4]], INK, 6); } }
      const c = up2(f(u)); disc(c[0], c[1], r, WHITE);
    },
    /** One dropped, two rolling, let go together. */
    race(s, t) {
      const T = lands(s.h), loop = T * SLOW + 1.7, u = s.wait ? 0 : calm ? T : Math.min(T, Math.max(0, (t % loop) - 0.4) / SLOW), run = Math.min(1, (t % loop) / 0.4); table(s.h);
      const balls = [{ color: WHITE, at: (q) => ({ x: 0.11, y: real(0, s.h)(q).y }), name: 'Dropped' }, ...s.v.map((v, i) => ({ color: [YELLOW, '#e0641c'][i], at: real(v, s.h), v, from: wide < 600 ? [-0.05, -0.17][i] : [-0.12, -0.38][i], name: ['Slow', 'Fast'][i] }))];
      for (let k = 1; k <= Math.floor(T * 10 + 1e-6); k++) if (u >= k * 0.1 - 1e-6) { const ps = balls.map((b) => up2(b.at(k * 0.1))); stroke([ps[0], ps[2]], '#5f7f9b', 2.5, [6, 6]); balls.forEach((b, i) => disc(ps[i][0], ps[i][1], ballR() * 0.45, b.color, 2)); }
      const now = balls.map((b) => up2(u > 0 || !b.v ? b.at(u) : { x: b.from * (s.wait ? 1 : 1 - run), y: s.h })); if (u > 0) stroke([now[0], now[2]], INK, 2.5, [6, 6]);
      balls.forEach((b, i) => { const p = now[i]; disc(p[0], p[1], ballR(), b.color); if (s.wait) b.v ? arrow(p[0], p[1] - ballR() - 12 - 20 * (i - 1), 0.09 * cam.k * b.v, 0, b.color) : arrow(p[0], p[1] + ballR() + 3, 0, 0.12 * cam.k, WHITE); });
      if (!s.wait) names(balls.map((b) => ({ t: b.name, x: X(b.at(T).x) })));
    },
  };
  const WALL = 1.2;
  function lamp(x, y, a) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); disc(0, 6, 9, YELLOW, 2.5); ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(-9, -12); ctx.lineTo(9, -12); ctx.lineTo(19, 6); ctx.lineTo(-19, 6); ctx.fill(); ctx.restore(); }
  /** Rings the spot on their line where it goes wrong. */
  function mistake(s) { const p = up2(s), r = ballR() * 1.35; ctx.setLineDash([5, 5]); disc(p[0], p[1], r, null, 3); ctx.setLineDash([]); ctx.font = '700 17px "National Park", sans-serif'; const half = ctx.measureText(s.text).width / 2; label(s.text, p[0] + r + half + 10, p[1] - r - 4, 'center', 17, RED); }

  let before = 0;
  function frame(ms) {
    S.clock += Math.min(0.1, (ms - before) / 1000); before = ms;
    if (S.goal) { const u = calm ? 1 : ease((S.clock - camAt) / 0.7); cam = camFrom ? { k: camFrom.k + (S.goal.k - camFrom.k) * u, ox: camFrom.ox + (S.goal.ox - camFrom.ox) * u, oy: camFrom.oy + (S.goal.oy - camFrom.oy) * u } : { ...S.goal }; }
    if ($('actions').offsetHeight !== S.bar) { S.bar = $('actions').offsetHeight; const c = cam && { ...cam }; layout(); if (S.clock - camAt > 0.7) { camFrom = c; camAt = S.clock; } } // the buttons grew or shrank: keep the floor clear of them
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); back(); paint[S.scene.kind](S.scene, S.clock - S.at); requestAnimationFrame(frame);
  }
  function run() {
    addEventListener('resize', () => { layout(); cam = { ...S.goal }; }); if (document.fonts) document.fonts.ready.then(layout);
    requestAnimationFrame((ms) => { before = ms; frame(ms); });
  }

  return { ctx, canvas, calm, INK, RED, WHITE, YELLOW, WALL, paint, X, Y, world, look, layout, run, real, lands, ballR, ease, disc, stroke, label, arrow, table, names, court, size: () => ({ wide, high, k: cam.k, floor: cam.oy, top: S.top || 0 }) };
};
