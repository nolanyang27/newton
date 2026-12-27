/* Newton: draws every world on a canvas. No state of the visit, no physics, no input.
   Colors come from styles.css ([data-universe] variables), so they live in one place. */
(function (root) {
  'use strict';

  var FONT = '"National Park", "Trebuchet MS", sans-serif';
  var TAU = Math.PI * 2;
  var TICK = 0.1; // the strobe flashes every tenth of a second

  /* Where things are, in meters. engine.js (WL.GEO) owns the physics; these match INTERFACE.md. */
  var TABLE = { edgeY: 0.784, ballR: 0.04, left: -0.62 };
  var HOOP = { releaseY: 2.1, x: 4.19, y: 3.05, rim: 0.23, clean: 0.11, board: 4.57, ballR: 0.12 };
  var ROAD = { from: -8, to: 75, stops: [14, 55] };

  /* What the other scenes show, in meters. floor: stands on the ground at y = 0. */
  var BOX = {
    string: { x0: -1.45, x1: 3.4, y0: -1.45, y1: 2.8 },
    weights: { x0: -2.1, x1: 2.1, y0: 0, y1: 5.5, floor: true },
    runner: { x0: -1.9, x1: 2.5, y0: 0, y1: 2.05, floor: true },
    jump: { x0: -325, x1: 45, y0: 0, y1: 0, floor: true },
    feather: { x0: -1.3, x1: 1.3, y0: 0, y1: 2.05, floor: true },
    hammer: { x0: -9, x1: 92, y0: -33, y1: 33 }
  };
  var AIR = { table: 1, basketball: 1, car: 1, runner: 1, jump: 1 }; // worlds with a side view and a sky for clouds
  var SECTOR = 34.92 * Math.PI / 360, THROW = { circle: 1.0675, r: 1.8 };

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function easeOut(t) { return 1 - Math.pow(1 - clamp(t, 0, 1), 3); }
  function has(a) { return !!(a && a.length); }

  function at(run, t) {
    if (t <= run[0].t) return run[0];
    for (var i = 1; i < run.length; i++) {
      if (run[i].t >= t) {
        var a = run[i - 1], b = run[i], k = (t - a.t) / ((b.t - a.t) || 1);
        return { t: t, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
      }
    }
    return run[run.length - 1];
  }

  /* ---------- colors ---------- */
  var probe, cache = {};
  function palette(id) {
    var key = id || 'blank';
    if (cache[key]) return cache[key];
    if (!probe) { probe = document.createElement('i'); probe.hidden = true; document.body.appendChild(probe); }
    probe.setAttribute('data-universe', key);
    var s = getComputedStyle(probe), p = { real: key === 'keep-accel' };
    ['sky', 'ground', 'ink', 'pen', 'paper'].forEach(function (n) { p[n] = s.getPropertyValue('--' + n).trim(); });
    if (p.sky) cache[key] = p; // not cached until the stylesheet has loaded
    return p;
  }

  /* ---------- drawing tools: everything is one round-ended stroke ---------- */
  function Tools(ctx, pen) {
    var T = {};
    T.stroke = function (color, w, dash) {
      ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.setLineDash(dash ? [0.1, w * 2.6] : []);
    };
    T.line = function (x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
    T.circle = function (x, y, r) { ctx.beginPath(); ctx.arc(x, y, Math.max(r, 0.5), 0, TAU); };
    T.path = function (pts) {
      if (!pts.length) return;
      ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
      for (var i = 1; i < pts.length - 1; i++) {
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, (pts[i].x + pts[i + 1].x) / 2, (pts[i].y + pts[i + 1].y) / 2);
      }
      var e = pts[pts.length - 1];
      ctx.lineTo(e.x, e.y); ctx.stroke();
    };
    /* Solid ball: obeys the visitor's law. Hollow ball: what our universe does. */
    T.solid = function (p, x, y, r, now) {
      T.circle(x, y, r); ctx.fillStyle = p.pen; ctx.fill();
      T.stroke(now ? p.ink : p.sky, pen * (now ? 0.75 : 0.4)); ctx.stroke();
    };
    T.hollow = function (p, x, y, r, now) {
      T.circle(x, y, r);
      if (now) { ctx.fillStyle = p.paper; ctx.fill(); }
      T.stroke(p.ink, now ? pen * 0.75 : pen * 0.5); ctx.stroke();
    };
    T.text = function (s, x, y, size, color, align, weight) {
      ctx.font = (weight || 600) + ' ' + size + 'px ' + FONT;
      ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = color;
      ctx.fillText(s, x, y);
    };
    /* A strobe photograph of a run up to time t: one ball per equal slice of time. */
    T.strobe = function (p, run, t, gap, pos, r, real) {
      if (!has(run)) return;
      var ball = real ? T.hollow : T.solid, end = Math.min(t, run[run.length - 1].t), q, s, pts = [];
      if (real) {
        for (var i = 0; i < run.length && run[i].t <= end; i++) pts.push(pos(run[i]));
        T.stroke(p.ink, pen * 0.6, true); T.path(pts);
      }
      for (q = run[0].t; q < end - gap * 0.3; q += gap) { s = pos(at(run, q)); ball(p, s.x, s.y, r * 0.74, false); }
      s = pos(at(run, end)); ball(p, s.x, s.y, r, true);
    };
    T.cloud = function (p, x, y, s) {
      ctx.fillStyle = p.paper; ctx.beginPath();
      ctx.arc(x - 46 * s, y, 24 * s, Math.PI / 2, Math.PI * 1.5);
      ctx.arc(x - 14 * s, y - 24 * s, 32 * s, Math.PI, Math.PI * 1.75);
      ctx.arc(x + 30 * s, y - 12 * s, 27 * s, Math.PI * 1.3, Math.PI * 2);
      ctx.arc(x + 58 * s, y + 6 * s, 18 * s, Math.PI * 1.5, Math.PI / 2);
      ctx.closePath(); ctx.fill();
    };
    return T;
  }

  /* ---------- small table drop for the attempts strip ---------- */
  function thumb(canvas, o) {
    var w = canvas.clientWidth || 120, h = canvas.clientHeight || 90, d = Math.min(root.devicePixelRatio || 1, 2);
    canvas.width = w * d; canvas.height = h * d;
    var ctx = canvas.getContext('2d'), p = palette(o.lawId), T = Tools(ctx, 2.4);
    ctx.scale(d, d);
    var id = o.scene || 'table', box = { table: [1.05, 0.86, 0.27, 16], runner: [2.6, 1.75, 0.34, 14], weights: [2.4, 5.6, 0.5, 14], string: [3.1, 3.4, 0.36, h * 0.36] }[id];
    var k = Math.min((h - 26) / box[1], (w - 34) / box[0]), ox = w * box[2], oy = h - box[3];
    if (id === 'string') k = Math.min((h - 14) / box[1], (w - 14) / box[0]);
    function pos(q) { return { x: ox + q.x * k, y: oy - q.y * k }; }
    ctx.fillStyle = p.sky; ctx.fillRect(0, 0, w, h);
    if (id === 'string') {
      T.stroke(p.ink, 1.6, true); T.circle(ox, oy, k); ctx.stroke();
      T.stroke(p.ink, 2); T.line(ox, oy, ox + k * 0.6, oy + 2); T.circle(ox, oy, 3); ctx.fillStyle = p.ink; ctx.fill();
    } else {
      ctx.fillStyle = p.ground; ctx.fillRect(0, oy + 5, w, h);
      if (id === 'runner') {
        var f = { x: ox - 0.42 * k, y: oy + 1 };
        T.stroke(p.ink, 3.4); T.line(f.x - 0.36 * k, f.y - 1, f.x + 0.36 * k, f.y - 1);
        [[f.x, f.y - 0.8 * k, f.x + 0.16 * k, f.y - 3], [f.x, f.y - 0.8 * k, f.x - 0.2 * k, f.y - 3], [f.x, f.y - 0.85 * k, f.x + 0.06 * k, f.y - 1.22 * k], [f.x + 0.06 * k, f.y - 1.2 * k, ox, oy - 1.16 * k]].forEach(function (q) { T.line(q[0], q[1], q[2], q[3]); });
        T.circle(f.x + 0.1 * k, f.y - 1.56 * k, 0.15 * k); ctx.fillStyle = p.ink; ctx.fill();
      } else if (id === 'weights') {
        var a = pos({ x: -0.8, y: 0 }), b = pos({ x: 0.8, y: 0 });
        T.stroke(p.ink, 1.6, true); T.line(a.x, 12, a.x, oy); T.line(b.x, 12, b.x, oy);
        T.circle(a.x, oy - 4, 8); ctx.fillStyle = p.ink; ctx.fill();
        T.solid(p, b.x, Math.min(oy, pos({ x: 0, y: o.y || 0 }).y), 5.4, false);
      } else {
        var top = pos({ x: 0, y: TABLE.edgeY }).y + 5;
        T.stroke(p.ink, 4); T.line(7, top + 2, ox, top + 2); T.line(ox - 7, top + 3, ox - 7, oy + 3);
      }
    }
    if (has(o.stroke)) { T.stroke(p.pen, 3.4); T.path(o.stroke.map(pos)); }
    (o.flashes || []).forEach(function (q) { var s = pos(q); T.solid(p, s.x, s.y, 4.6, false); });
  }

  /* ---------- the stage ---------- */
  function create(canvas) {
    var ctx = canvas.getContext('2d'), T, W = 0, H = 0, dpr = 1, pen = 4;
    var wasPlain = null, settled = null;      // the universe showing before a flood starts
    var view = null;         // framing of the world drawn last, for toWorld

    function resize() {
      W = canvas.clientWidth; H = canvas.clientHeight;
      dpr = canvas.width / W || 1;
      pen = clamp(W / 300, 3, 4.5);
      T = Tools(ctx, pen);
      cache = {};
      if (deep) deep.resize(W, H, sharp = Math.min(dpr, sharp || dpr));
    }

    /* The part of the window the panel leaves free, and how each world fits into it. */
    function frame(s) {
      var i = s.inset || {}, L = i.left || 0, Tp = i.top || 0, R = W - (i.right || 0), B = H - (i.bottom || 0);
      var aw = R - L, ah = B - Tp, small = W <= 760 || (W <= 1000 && H > W), v = { L: L, T: Tp, R: R, B: B, aw: aw, ah: ah, small: small, W: W, H: H };
      var land = small ? 26 : clamp(ah * 0.14, 56, 120);
      v.floor = B - land;
      if (s.world === 'basketball') {
        v.k = Math.min((aw - 24) / 6.5, (v.floor - Tp) / 5.1);
        v.ox = L + (aw - 6.5 * v.k) / 2 + 1.0 * v.k; v.oy = v.floor;
      } else if (s.world === 'car') {
        v.car = Math.min(clamp(aw * 0.13, 58, 118), (v.floor - Tp) * 0.32);
        v.k = (aw - v.car - 26) / (ROAD.to - ROAD.from);
        v.ox = L + v.car + 6 - ROAD.from * v.k; v.oy = v.floor;
      } else if (s.world === 'moon') {
        v.k = Math.min(aw, ah) / 2.62;
        v.ox = L + aw / 2; v.oy = Tp + ah / 2;
      } else if (BOX[s.world]) {
        var b = BOX[s.world], pad = small ? 14 : 26, flat = !b.floor;
        v.floor = flat ? B : v.floor;
        var room = v.floor - Tp - (flat ? pad * 2 : pad);
        v.k = Math.min((aw - pad * 2) / (b.x1 - b.x0), room / (b.y1 - b.y0));
        v.ox = L + aw / 2 - (b.x0 + b.x1) / 2 * v.k;
        if (s.world === 'jump') v.k = (aw - pad * 2) / (b.x1 - b.x0);
        v.oy = flat ? Tp + (B - Tp) / 2 + (b.y0 + b.y1) / 2 * v.k : v.floor;
      } else {
        v.k = Math.min((aw - 20) / 2.2, (v.floor - Tp - 34) / 0.95);
        v.r = Math.max(TABLE.ballR * v.k, 9);
        v.ox = L + 0.68 * v.k + (small ? 6 : 14); v.oy = v.floor - v.r;
      }
      v.pos = function (q) { return { x: v.ox + q.x * v.k, y: v.oy - q.y * v.k }; };
      return v;
    }

    function toWorld(clientX, clientY) {
      if (deep && view) return deep.toWorld(clientX, clientY);
      var r = canvas.getBoundingClientRect(), v = view || frame({ world: 'table' });
      return { x: (clientX - r.left - v.ox) / v.k, y: (v.oy - (clientY - r.top)) / v.k };
    }

    /* ---------- backdrop ---------- */
    function sky(p, s, v) {
      ctx.fillStyle = p.sky; ctx.fillRect(0, 0, W, H);
      if (!p.real || !AIR[s.world]) return;
      var drift = s.calm ? 0 : Math.sin((s.clock || 0) / 9) * 14; // only the real universe has clouds
      var u = v.small ? 0.55 : clamp(v.ah / 700, 0.5, 1);
      if (s.world === 'basketball') T.cloud(p, v.L + v.aw * 0.17 + drift, v.T + v.ah * 0.12, u * 0.9);
      else if (s.world === 'car') T.cloud(p, v.L + v.aw * 0.7 + drift, v.T + (v.floor - v.T) * 0.74, u * 0.75);
      else if (v.ah < 230) T.cloud(p, v.L + v.aw * 0.84, v.T + v.ah * 0.16, 0.42);
      else { T.cloud(p, v.L + v.aw * 0.62 + drift, v.T + v.ah * 0.16, u); T.cloud(p, v.L + v.aw * 0.87 - drift, v.T + v.ah * 0.32, u * 0.7); }
    }

    /* Solid ground: a shelf that starts beside the panel and runs off the window. */
    function ground(p, v, y, bottom) {
      var left = v.small || v.L < 40 ? -30 : v.L - 14, h = (bottom || H + 40) - y;
      ctx.beginPath(); ctx.roundRect(left, y, W - left + 40, h, Math.min(24, h / 2));
      ctx.fillStyle = p.ground; ctx.fill();
      T.stroke(p.ink, pen); ctx.stroke();
    }

    /* ---------- every universe still possible: one ball each, sideways rule across, falling rule up ---------- */
    var fates = null, fateClock = 0;
    function universes(p, s, v) {
      var U = s.universes, odds = s.odds, now = s.clock || 0, dt = clamp(now - fateClock, 0, 0.1), n, i;
      fateClock = now;
      if (!has(U) || !odds) { fates = null; return; }
      n = U.length;
      if (!fates || fates.length !== n) { fates = []; for (i = 0; i < n; i++) fates.push({ size: 0, fall: 0, wait: (U[i].side + U[i].fall) * 0.25 }); }
      var x0 = v.L + 26, x1 = W - 26, y0 = v.floor - 40, y1 = v.T + 16, r = Math.min(9, Math.sqrt((x1 - x0) * (y0 - y1) / n) * 0.27);
      for (i = 0; i < n; i++) {
        var f = fates[i], out = odds[i] < 0.03, want = out ? 0 : 0.45 + 0.55 * Math.sqrt(odds[i]);
        if (s.calm) { f.size = want; f.fall = 0; }
        else if ((f.wait -= dt) > 0) continue;
        else if (out && f.size > 0.01) { f.fall += dt; f.size = Math.max(0, f.size - dt * 1.3); }
        else { f.fall = 0; f.size += (want - f.size) * Math.min(1, dt * 7); }
        if (f.size < 0.02) continue;
        var y = y0 + (y1 - y0) * U[i].fall + 900 * f.fall * f.fall;
        if (y > v.floor - r) continue;
        T.circle(x0 + (x1 - x0) * U[i].side, y, r * f.size); ctx.fillStyle = palette(U[i].lawId).ground; ctx.fill();
      }
    }

    /* ---------- table ---------- */
    function table(p, s, v) {
      universes(p, s, v);
      ground(p, v, v.floor);
      var r = v.r, k = v.k, edge = v.pos({ x: 0, y: TABLE.edgeY }), top = edge.y + r, slab = Math.max(9, k * 0.035);
      var x0 = v.ox + TABLE.left * k, running = has(s.run), ph = s.phase;

      T.stroke(p.ink, slab * 0.8);
      T.line(x0 + k * 0.09, top + slab, x0 + k * 0.09, v.floor - slab * 0.4);
      T.line(edge.x - k * 0.09, top + slab, edge.x - k * 0.09, v.floor - slab * 0.4);
      T.stroke(p.ink, slab); T.line(x0, top + slab / 2, edge.x - slab / 2, top + slab / 2);

      if (has(s.ghost)) { ctx.globalAlpha = 0.45; T.stroke(p.pen, pen * 0.9, true); T.path(s.ghost.map(v.pos)); ctx.globalAlpha = 1; }

      if (has(s.drawing)) {
        T.stroke(p.pen, pen * (running ? 0.8 : 1.8), running && has(s.fit)); T.path(s.drawing.map(v.pos));
      }
      if (has(s.fit)) { T.stroke(p.pen, pen * 0.7); T.path(s.fit.map(v.pos)); }

      // The ball reaches the edge at a steady speed: evenly spaced strobe balls on the table top.
      var ball = s.ball || { x: 0, y: TABLE.edgeY };
      if (ph === 'intro' || ph === 'draw') {
        for (var i = 1; i <= 3; i++) {
          var b = v.pos({ x: ball.x - i * 0.17, y: TABLE.edgeY });
          if (b.x < x0 + r * 0.6 || ball.y < TABLE.edgeY - 0.01) break;
          ctx.globalAlpha = 0.62 - i * 0.14; T.solid(p, b.x, b.y, r * 0.74, false);
        }
        ctx.globalAlpha = 1;
      }

      T.strobe(p, s.real, s.t == null ? 1e9 : s.t, TICK, v.pos, r, true);
      T.strobe(p, s.run, s.t == null ? 1e9 : s.t, TICK, v.pos, r, false);

      (s.pair || []).forEach(function (o, n) {
        var color = n ? p.ink : p.pen, q = v.pos(o.ball || o.path[0]), br = Math.max(r, 13);
        ctx.globalAlpha = 0.55; T.stroke(color, pen * 0.8, true); T.path((o.path || []).map(v.pos)); ctx.globalAlpha = 1;
        T.circle(q.x, q.y, br); ctx.fillStyle = color; ctx.fill(); T.stroke(p.paper, pen * 0.6); ctx.stroke();
        T.text(o.name, q.x, q.y + 1, br * 1.25, p.paper, 'center', 700);
      });

      if (!running && !has(s.pair)) {
        var c = v.pos(ball); T.solid(p, c.x, c.y, r, true);
        if (ph === 'draw' && !has(s.drawing) && !s.inking) {
          var pulse = s.calm ? 0 : 3 * Math.sin((s.clock || 0) * 3);
          T.stroke(p.ink, pen * 0.6, true); T.circle(c.x, c.y, r + 11 + pulse); ctx.stroke();
          T.text('Start here', c.x, c.y - r - 32, v.small ? 16 : 20, p.ink, 'center');
        }
      }

      var br = Math.max(r * 0.9, 13);
      if (s.hover) { var hv = v.pos(s.hover); ctx.globalAlpha = 0.45; T.solid(p, hv.x, hv.y, br, false); ctx.globalAlpha = 1; }
      (s.beads || []).forEach(function (q, n) {
        var a = v.pos(q);
        if (n === s.active) { T.stroke(p.ink, pen * 0.6, true); T.circle(a.x, a.y, br + 8); ctx.stroke(); }
        T.solid(p, a.x, a.y, br, true);
        T.text(String(n + 1), a.x, a.y + 1, br * 1.2, p.paper, 'center', 700);
      });
    }

    /* ---------- basketball ---------- */
    /* When a shot drops through the rim, the net catches it: the picture ends there. */
    function goal(run) {
      for (var i = 1; run && i < run.length; i++) {
        var a = run[i - 1], b = run[i];
        if (a.y >= HOOP.y && b.y < HOOP.y) {
          var k = (a.y - HOOP.y) / (a.y - b.y), x = a.x + (b.x - a.x) * k, t = a.t + (b.t - a.t) * k;
          if (Math.abs(x - HOOP.x) > HOOP.clean) continue;
          return { goal: t, run: run.slice(0, i).concat([{ t: t, x: x, y: HOOP.y }, { t: t + 0.16, x: HOOP.x, y: HOOP.y - 0.55 }]) };
        }
      }
      return { goal: null, run: run };
    }

    function basketball(p, s, v) {
      ground(p, v, v.floor);
      function P(x, y) { return v.pos({ x: x, y: y }); }
      function L(a, w, color) { T.stroke(color || p.ink, w); ctx.beginPath(); a.forEach(function (q, i) { var c = P(q[0], q[1]); ctx[i ? 'lineTo' : 'moveTo'](c.x, c.y); }); ctx.stroke(); }
      var r = Math.max(HOOP.ballR * v.k, 7), th = 0.15 * v.k, x = HOOP.x, y = HOOP.y;

      // A park-sign figure, arms up at the moment of release.
      L([[-0.45, 0.88], [-0.36, 0.48], [-0.42, 0.09]], th);
      L([[-0.45, 0.88], [-0.62, 0.5], [-0.76, 0.12]], th);
      L([[-0.44, 0.92], [-0.42, 1.28]], th * 1.5);
      L([[-0.4, 1.38], [-0.18, 1.56], [-0.12, 1.9]], th * 0.7);
      L([[-0.42, 1.36], [-0.29, 1.7], [-0.2, 1.94]], th * 0.7);
      var hd = P(-0.47, 1.63); T.circle(hd.x, hd.y, 0.13 * v.k); ctx.fillStyle = p.ink; ctx.fill();

      L([[HOOP.board + 0.5, 0.03], [HOOP.board + 0.5, y + 0.3], [HOOP.board, y + 0.3]], pen * 2);
      L([[HOOP.board, y - 0.1], [HOOP.board, y + 0.95]], pen * 2);
      var t = s.t == null ? 1e9 : s.t, mine = goal(s.run), theirs = goal(s.real);
      var since = mine.goal == null ? -1 : t - mine.goal, sway = 0, drop = 0;
      if (since >= 0) { // the net gives, then settles
        var fade = Math.exp(-since * 5);
        sway = 0.16 * fade * Math.sin(since * 22); drop = 0.16 * fade;
        T.stroke(p.ink, pen * 1.2);
        [[-0.52, 0.12, -0.74, 0.2], [-0.42, 0.34, -0.58, 0.5], [-0.17, 0.44, -0.21, 0.66], [0.1, 0.4, 0.17, 0.6]].forEach(function (q) {
          var a = P(x + q[0], y + q[1]), b = P(x + q[2], y + q[3]); T.line(a.x, a.y, b.x, b.y);
        });
      }
      for (var i = 0; i <= 4; i++) {
        var a = -HOOP.rim + i * HOOP.rim / 2;
        L([[x + a, y], [x + a * 0.55 + 0.06 + sway, y - 0.42 - drop]], pen * 0.55, p.paper);
        L([[x + a, y], [x + a * 0.55 - 0.06 + sway, y - 0.42 - drop]], pen * 0.55, p.paper);
      }
      T.strobe(p, theirs.run, t, TICK, v.pos, r, true);
      T.strobe(p, mine.run, t, TICK, v.pos, r, false);
      if (!has(s.run)) { var c = v.pos(s.ball || { x: 0, y: HOOP.releaseY }); T.solid(p, c.x, c.y, r, true); }
      L([[x - HOOP.rim, y], [HOOP.board, y]], pen * 1.5);
    }

    /* ---------- cars: two roads, one above the other, same scale ---------- */
    function car(p, s, v) {
      var cars = s.cars || [], gap = v.floor - v.T, tight = v.small || gap < 330, shelf = tight ? 26 : 44, y60 = v.T + gap * 0.45;
      var mast = Math.min(tight ? 62 : 98, v.floor - y60 - shelf - 34);
      [[y60, y60 + shelf, 1], [v.floor, 0, 0]].forEach(function (q) {
        var road = q[0], n = q[2], me = cars[n], real = s.realCars && s.realCars[n], fs = tight ? 14 : 19;
        ground(p, v, road, q[1]);
        flag(p, v, 0, road, 'Brakes on', false, 'right', mast, tight);
        flag(p, v, ROAD.stops[n], road, ROAD.stops[n] + ' m', true, 'center', mast, tight);
        if (me && me.x > 0) { T.stroke(p.pen, pen * 1.4); T.line(v.ox, road + 9, v.ox + Math.min(me.x, 200) * v.k, road + 9); }
        if (real) carBody(p, v.ox + real.x * v.k, road, v.car, true);
        carBody(p, v.ox + (me ? me.x : -5) * v.k, road, v.car, false);
        T.text((me && me.mph || (n ? 60 : 30)) + ' mph', v.R - 14, road + (tight ? 13 : 23), fs * 1.1, p.ink, 'right', 700);
      });
    }

    function flag(p, v, x, road, text, real, align, h, tight) {
      var sx = v.ox + x * v.k, size = tight ? 13 : 17;
      T.stroke(p.ink, pen * 0.7, real); T.line(sx, road - pen, sx, road - h);
      T.text(text, sx + (align === 'right' ? pen : 0), road - h - size * 0.8, size, p.ink, align);
    }

    function carBody(p, front, road, len, real) {
      var u = len / 100, y = road - 11 * u - pen * 0.4;
      function to(m) {
        var a = [];
        for (var i = 1; i < arguments.length; i += 2) a.push(front - (100 - arguments[i]) * u, y - arguments[i + 1] * u);
        ctx[m].apply(ctx, a);
      }
      ctx.beginPath();
      to('moveTo', 2, 0); to('lineTo', 2, 20); to('quadraticCurveTo', 2, 25, 9, 26);
      to('lineTo', 20, 45); to('quadraticCurveTo', 22, 48, 27, 48);
      to('lineTo', 55, 48); to('quadraticCurveTo', 60, 48, 63, 45);
      to('lineTo', 75, 27); to('lineTo', 93, 23); to('quadraticCurveTo', 100, 21, 100, 14);
      to('lineTo', 100, 0); ctx.closePath();
      if (real) { T.stroke(p.ink, pen * 0.7, true); ctx.stroke(); }
      else {
        ctx.fillStyle = p.pen; ctx.fill(); T.stroke(p.ink, pen * 0.75); ctx.stroke();
        ctx.beginPath();
        to('moveTo', 18, 28); to('lineTo', 25, 41); to('lineTo', 40, 41); to('lineTo', 40, 28); ctx.closePath();
        to('moveTo', 46, 28); to('lineTo', 46, 41); to('lineTo', 57, 41); to('lineTo', 66, 28); ctx.closePath();
        ctx.fillStyle = p.paper; ctx.fill();
      }
      [22, 78].forEach(function (a) {
        var x = front - (100 - a) * u;
        T.circle(x, y, 11 * u);
        if (real) { T.stroke(p.ink, pen * 0.6); ctx.stroke(); return; }
        ctx.fillStyle = p.ink; ctx.fill(); T.circle(x, y, 4 * u); ctx.fillStyle = p.paper; ctx.fill();
      });
    }

    /* ---------- moon ---------- */
    function moon(p, s, v) {
      var R = 0.23 * v.k, r = Math.max(0.075 * v.k, 9), small = v.small ? 13 : 16;
      ctx.save();
      T.circle(v.ox, v.oy, R); ctx.fillStyle = p.paper; ctx.fill(); ctx.clip();
      ctx.fillStyle = p.ground;
      [[-0.5, -0.42, 0.5], [-0.2, -0.05, 0.28], [-0.05, 0.5, 0.36], [0.75, -0.3, 0.4], [0.6, 0.5, 0.24]].forEach(function (b) {
        T.circle(v.ox + b[0] * R, v.oy + b[1] * R, b[2] * R); ctx.fill();
      });
      ctx.restore();
      T.stroke(p.ink, pen); T.circle(v.ox, v.oy, R); ctx.stroke();

      var t = s.t == null ? 1e9 : s.t, m;
      var mine = s.run; // the bodies are drawn large, so a falling Moon stops where the drawings touch
      if (has(mine)) for (var i = 1; i < mine.length; i++) if (Math.hypot(mine[i].x, mine[i].y) < 0.29) { mine = mine.slice(0, i + 1); break; }
      T.strobe(p, s.real, t, 2, v.pos, r, true);
      T.strobe(p, mine, t, 2, v.pos, r, false);
      if (has(mine)) m = v.pos(at(mine, t)); else { m = v.pos(s.ball || { x: 1, y: 0 }); T.solid(p, m.x, m.y, r, true); }
      ctx.fillStyle = p.ink; ctx.globalAlpha = 0.4;
      T.circle(m.x - r * 0.32, m.y - r * 0.22, r * 0.24); ctx.fill();
      T.circle(m.x + r * 0.34, m.y + r * 0.3, r * 0.16); ctx.fill();
      ctx.globalAlpha = 1;
      if (s.label != null) T.text('Day ' + Math.floor(s.label), v.ox, v.oy + R + small * 1.7, small * 1.35, p.ink, 'center', 700);
      T.text('Sizes not to scale', v.R - 14, v.B - (v.small ? 12 : 26), small, p.ink, 'right', 500);
    }

    /* ---------- question scenes ---------- */
    /* The park-sign figure. at: feet, u: pixels per meter, a: list of limbs in meters. */
    function figure(at, u, limbs, head, color) {
      limbs.forEach(function (l) {
        T.stroke(color, l[0] * u); ctx.beginPath();
        for (var i = 1; i < l.length; i++) ctx[i > 1 ? 'lineTo' : 'moveTo'](at.x + l[i][0] * u, at.y - l[i][1] * u);
        ctx.stroke();
      });
      T.circle(at.x + head[0] * u, at.y - head[1] * u, 0.13 * u); ctx.fillStyle = color; ctx.fill();
    }

    function runner(p, s, v) {
      ground(p, v, v.floor);
      var k = v.k, x = s.rider ? s.rider.x : 0, f = v.pos({ x: x - 0.42, y: 0.16 }), held = x <= 0.001, r = Math.max(0.05 * k, 9);
      if (f.x > v.L - k && f.x < W + k) {
        for (var i = 1; i <= 3; i++) { ctx.globalAlpha = 0.5 - i * 0.12; T.stroke(p.ink, pen * 0.7); T.line(f.x - (0.42 + i * 0.12) * k, f.y - (0.1 + i * 0.27) * k, f.x - (0.62 + i * 0.12) * k, f.y - (0.1 + i * 0.27) * k); }
        ctx.globalAlpha = 1;
        T.stroke(p.ink, 0.055 * k); T.line(f.x - 0.36 * k, f.y + 0.03 * k, f.x + 0.36 * k, f.y + 0.03 * k);
        [-0.24, 0.24].forEach(function (d) { T.circle(f.x + d * k, v.floor - 0.055 * k, 0.05 * k); ctx.fillStyle = p.ink; ctx.fill(); });
        figure(f, k, [[0.13, [-0.02, 0.8], [0.15, 0.44], [0.17, 0.07]], [0.13, [-0.02, 0.8], [-0.2, 0.46], [-0.2, 0.07]], [0.2, [0, 0.86], [0.06, 1.2]], [0.095, [0.08, 1.26], [0.24, 1.09], held ? [0.38, 1.06] : [0.36, 1.13]], [0.095, [0.04, 1.26], [-0.16, 1.05], [-0.3, 1.12]]], [0.1, 1.53], p.ink);
      }
      if (has(s.ghost)) { ctx.globalAlpha = 0.45; T.stroke(p.pen, pen * 0.9, true); T.path(s.ghost.map(v.pos)); ctx.globalAlpha = 1; }
      if (has(s.drawing)) { T.stroke(p.pen, pen * (has(s.run) ? 0.8 : 1.8), has(s.run)); T.path(s.drawing.map(v.pos)); }
      T.strobe(p, s.real, s.t == null ? 1e9 : s.t, TICK, v.pos, r, true);
      if (has(s.run)) T.strobe(p, s.run, s.t == null ? 1e9 : s.t, TICK, v.pos, r, false);
      else {
        var b = v.pos(s.ball || { x: 0, y: 1.225 }); T.solid(p, b.x, b.y, r, true);
        if (s.ball && Math.abs(s.ball.x) < 0.001 && !has(s.drawing) && !s.inking) start(p, s, b, r);
      }
    }
    function start(p, s, c, r) { T.stroke(p.ink, pen * 0.6, true); T.circle(c.x, c.y, r + 11 + (s.calm ? 0 : 3 * Math.sin((s.clock || 0) * 3))); ctx.stroke(); }

    /* One hop at the equator. Sideways is to scale; the jumper and the height are not. */
    function jump(p, s, v) {
      ground(p, v, v.floor);
      var tall = Math.min(v.floor - v.T, v.aw * 0.55) * 0.3, up = tall * 0.9 / 0.45, size = v.small ? 13 : 17;
      function at2(q) { return { x: v.ox + q.x * v.k, y: v.floor - pen * 0.5 - q.y * up }; }
      for (var m = 0; m >= -300; m -= 100) {
        var x = v.ox + m * v.k;
        T.stroke(p.ink, pen * 0.7); T.line(x, v.floor, x, v.floor + 11);
        T.text(m ? -m + ' m' : 'Start', x, v.floor + 11 + size * 0.8, size, p.ink, 'center', m ? 500 : 700);
      }
      var t = s.t == null ? 1e9 : s.t, i, q;
      if (has(s.run)) for (i = 0; i < s.run.length && s.run[i].t < t; i += Math.max(1, Math.round(s.run.length / 7))) { q = at2(s.run[i]); ctx.globalAlpha = 0.28; hop(q, tall, p.pen); ctx.globalAlpha = 1; }
      if (has(s.real)) { q = at2(at(s.real, t)); ctx.globalAlpha = 0.3; hop(q, tall, p.ink); ctx.globalAlpha = 1; }
      hop(at2(s.ball || { x: 0, y: 0 }), tall, p.pen);
      T.text('West', v.L + (v.small ? 14 : 30), v.floor - tall * 1.9, size, p.ink, 'left', 700);
    }
    function hop(f, tall, color) {
      figure(f, tall / 1.75, [[0.14, [-0.04, 0.84], [-0.16, 0.46], [-0.1, 0.07]], [0.14, [0.04, 0.84], [0.16, 0.46], [0.1, 0.07]], [0.24, [0, 0.9], [0, 1.24]], [0.1, [-0.1, 1.3], [-0.32, 1.5], [-0.36, 1.78]], [0.1, [0.1, 1.3], [0.32, 1.5], [0.36, 1.78]]], [0, 1.58], color);
    }

    function ballOf(p, v, q, m) { var c = v.pos(q); T.solid(p, c.x, c.y, Math.max(m * v.k, 11), true); }
    function marks(p, s, v) { // flashes the visitor has placed
      var br = v.small ? 13 : 15;
      if (s.hover) { var h = v.pos(s.hover); ctx.globalAlpha = 0.45; T.solid(p, h.x, h.y, br, false); ctx.globalAlpha = 1; }
      (s.beads || []).forEach(function (q, n) {
        var a = v.pos(q);
        if (n === s.active) { T.stroke(p.ink, pen * 0.6, true); T.circle(a.x, a.y, br + 8); ctx.stroke(); }
        T.solid(p, a.x, a.y, br, true);
        if (s.world !== 'weights') T.text(String(n + 1), a.x, a.y + 1, br * 1.2, p.paper, 'center', 700);
      });
    }

    function string(p, s, v) { // from above
      var c = v.pos({ x: 0, y: 0 }), e = v.pos({ x: 1, y: 0 }), size = v.small ? 14 : 18;
      T.stroke(p.ink, pen * 0.5, true); T.circle(c.x, c.y, v.k); ctx.stroke();
      if (has(s.ghost)) { ctx.globalAlpha = 0.45; T.stroke(p.pen, pen * 0.9, true); T.path(s.ghost.map(v.pos)); ctx.globalAlpha = 1; }
      if (has(s.drawing)) { T.stroke(p.pen, pen * (has(s.run) ? 0.8 : 1.8), has(s.run)); T.path(s.drawing.map(v.pos)); }
      var ball = s.ball || { x: 1, y: 0 }, b = v.pos(ball);
      T.stroke(p.ink, pen * 0.6);
      if (!s.snapped) T.line(c.x, c.y, b.x, b.y);
      else { // two loose ends
        T.line(c.x, c.y, c.x + v.k * 0.42, c.y + 5);
        T.line(e.x - v.k * 0.3, e.y + 4, e.x - v.k * 0.12, e.y);
        T.text('Snap', e.x + 20, e.y + 24, size, p.ink, 'left', 700);
      }
      T.circle(c.x, c.y, Math.max(6, v.k * 0.05)); ctx.fillStyle = p.ink; ctx.fill();
      T.strobe(p, s.real, s.t == null ? 1e9 : s.t, TICK, v.pos, Math.max(0.06 * v.k, 9), true);
      if (has(s.run)) T.strobe(p, s.run, s.t == null ? 1e9 : s.t, TICK, v.pos, Math.max(0.06 * v.k, 9), false);
      else {
        T.solid(p, b.x, b.y, Math.max(0.06 * v.k, 11), true);
        if (s.snapped && !has(s.drawing) && !s.inking) start(p, s, b, Math.max(0.06 * v.k, 11));
      }
    }

    function weights(p, s, v) {
      ground(p, v, v.floor);
      var y = 4.9, big = s.heavy || { x: -0.7, y: y }, size = v.small ? 14 : 18;
      [[-0.7, 0.2], [0.7, 0.08]].forEach(function (q) { // the shelf each ball was let go from, and its lane down
        var a = v.pos({ x: q[0], y: y - q[1] }), f = v.pos({ x: q[0], y: 0 });
        T.stroke(p.ink, pen * 0.5, true); T.line(a.x, a.y, f.x, f.y);
        T.stroke(p.ink, pen * 1.6); T.line(a.x - 0.42 * v.k, a.y + pen, a.x - 0.26 * v.k, a.y + pen); T.line(a.x + 0.26 * v.k, a.y + pen, a.x + 0.42 * v.k, a.y + pen);
      });
      var a = v.pos({ x: big.x, y: Math.max(big.y, 0.2) }); T.circle(a.x, a.y, Math.max(0.2 * v.k, 14)); ctx.fillStyle = p.ink; ctx.fill();
      if (s.light) ballOf(p, v, { x: s.light.x, y: Math.max(s.light.y, 0.08) }, 0.08);
      else if (!has(s.beads) && !s.hover) { var g = v.pos({ x: 0.7, y: y }); T.hollow(p, g.x, g.y, Math.max(0.08 * v.k, 9), true); }
      marks(p, s, v);
      T.text('Heavy', a.x, v.pos({ x: 0, y: 5.3 }).y, size, p.ink, 'center', 600);
      T.text('Light', v.pos({ x: 0.7, y: 0 }).x, v.pos({ x: 0, y: 5.3 }).y, size, p.ink, 'center', 600);
    }

    /* ---------- the hammer and the feather, on the Moon ---------- */
    function feather(p, s, v) {
      ground(p, v, v.floor);
      ctx.fillStyle = p.ink; ctx.globalAlpha = 0.16;
      [[0.14, 0.5, 34], [0.42, 0.7, 22], [0.66, 0.42, 40], [0.9, 0.66, 26]].forEach(function (q) { ctx.beginPath(); ctx.ellipse(v.L + q[0] * v.aw, v.floor + (v.B - v.floor) * q[1], q[2], q[2] * 0.3, 0, 0, TAU); ctx.fill(); });
      ctx.globalAlpha = 1;
      // an astronaut stands behind, hands apart
      var c = v.pos({ x: 0, y: 0 }), k = v.k; ctx.fillStyle = p.paper; T.stroke(p.ink, pen * 0.8);
      [[-0.17, 0, 0.14, 0.62], [0.03, 0, 0.14, 0.62], [-0.24, 0.56, 0.48, 0.72]].forEach(function (q) { ctx.beginPath(); ctx.roundRect(c.x + q[0] * k, c.y - (q[1] + q[3]) * k, q[2] * k, q[3] * k, 0.07 * k); ctx.fill(); ctx.stroke(); });
      T.circle(c.x, c.y - 1.5 * k, 0.21 * k); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.roundRect(c.x - 0.14 * k, c.y - 1.6 * k, 0.28 * k, 0.18 * k, 0.08 * k); ctx.fillStyle = p.ink; ctx.fill();
      [[-1], [1]].forEach(function (q) { T.stroke(p.ink, 0.13 * k); T.line(c.x + q[0] * 0.2 * k, c.y - 1.16 * k, c.x + q[0] * 0.6 * k, c.y - 1.72 * k); T.stroke(p.paper, 0.13 * k - pen * 1.4); T.line(c.x + q[0] * 0.2 * k, c.y - 1.16 * k, c.x + q[0] * 0.6 * k, c.y - 1.72 * k); });
      function wide(q, x, y) { return v.pos({ x: (q ? q.x : x) * 1.85, y: q ? q.y : y }); } // drawn apart, clear of the astronaut
      if (s.realHeavy) { hammerTool(p, wide(s.realHeavy), k, true); plume(p, wide(s.realLight), k, true); }
      hammerTool(p, wide(s.heavy, -0.35, 1.6), k, false);
      plume(p, wide(s.light, 0.35, 1.6), k, false);
    }
    function hammerTool(p, c, k, real) {
      T.stroke(p.ink, real ? pen * 0.6 : 0.035 * k, real); T.line(c.x - 0.02 * k, c.y - 0.03 * k, c.x + 0.24 * k, c.y - 0.03 * k);
      ctx.beginPath(); ctx.roundRect(c.x - 0.07 * k, c.y - 0.11 * k, 0.08 * k, 0.16 * k, 3);
      if (!real) { ctx.fillStyle = p.pen; ctx.fill(); } T.stroke(p.ink, pen * 0.6, real); ctx.stroke();
    }
    function plume(p, c, k, real) {
      ctx.beginPath(); ctx.moveTo(c.x - 0.15 * k, c.y - 0.01 * k);
      ctx.quadraticCurveTo(c.x - 0.02 * k, c.y - 0.11 * k, c.x + 0.15 * k, c.y - 0.05 * k);
      ctx.quadraticCurveTo(c.x + 0.02 * k, c.y + 0.04 * k, c.x - 0.15 * k, c.y - 0.01 * k); ctx.closePath();
      if (!real) { ctx.fillStyle = p.pen; ctx.fill(); }
      T.stroke(p.ink, pen * 0.6, real); ctx.stroke();
      T.stroke(p.ink, pen * 0.5, real); T.line(c.x - 0.2 * k, c.y, c.x + 0.09 * k, c.y - 0.045 * k);
    }

    /* ---------- hammer throw, from above ---------- */
    function hammer(p, s, v) {
      var o = v.pos({ x: 0, y: 0 }), size = v.small ? 12 : 16, far = 90 * v.k;
      ctx.fillStyle = p.ground; ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.arc(o.x, o.y, far, -SECTOR, SECTOR); ctx.closePath(); ctx.fill();
      T.stroke(p.ink, pen * 0.8); ctx.stroke();
      for (var m = 20; m <= 80; m += 20) {
        T.stroke(p.paper, pen * 0.6); ctx.beginPath(); ctx.arc(o.x, o.y, m * v.k, -SECTOR, SECTOR); ctx.stroke();
        T.text(m + ' m', o.x + m * v.k * Math.cos(SECTOR) + 4, o.y + m * v.k * Math.sin(SECTOR) + size, size, p.ink, 'left', 600);
      }
      var cr = Math.max(THROW.circle * v.k, 8); ctx.fillStyle = p.paper; T.circle(o.x, o.y, cr); ctx.fill(); T.stroke(p.ink, pen * 0.7); ctx.stroke();
      T.stroke(p.ink, pen * 0.7); ctx.beginPath(); ctx.arc(o.x, o.y, cr * 2.6, 0.7, TAU - 0.7); ctx.stroke(); // the cage
      ctx.save(); ctx.beginPath(); ctx.rect(v.small ? 0 : v.L - 12, 0, W, v.B); ctx.clip(); // a wild throw leaves the picture, not the words
      T.strobe(p, s.real, s.t == null ? 1e9 : s.t, 0.4, v.pos, 7, true);
      T.strobe(p, s.run, s.t == null ? 1e9 : s.t, 0.4, v.pos, 7, false);
      ctx.restore();
    }

    var WORLDS = { table: table, basketball: basketball, car: car, moon: moon, string: string, weights: weights, runner: runner, jump: jump, feather: feather, hammer: hammer };

    function paint(p, s, v) {
      sky(p, s, v);
      var e = s.enter == null || s.calm ? 1 : easeOut(s.enter);
      ctx.save(); ctx.translate((1 - e) * v.aw * 0.25, 0);
      (WORLDS[s.world] || table)(p, s, v);
      ctx.restore();
    }

    /* ---------- 3D ----------
       world3d.js draws the same state in 3D on a canvas behind this one. Until it has loaded, or if
       the device can't run it, the flat drawing above is what people see. */
    var deep = null, deepFailed = false, back = null, sharp = 0, slow = 0, seen = 0, last = 0;
    function start3D() {
      if (deep || deepFailed || !root.WL3D) return;
      try {
        back = document.createElement('canvas'); back.setAttribute('aria-hidden', 'true');
        back.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:block;pointer-events:none';
        canvas.parentNode.insertBefore(back, canvas);
        deep = root.WL3D.create(back); sharp = Math.min(dpr, W <= 760 ? 1.75 : 2); deep.resize(W, H, sharp);
        back.addEventListener('webglcontextlost', stop3D);
      } catch (e) { stop3D(); }
    }
    function stop3D() { deepFailed = true; deep = null; if (back) back.remove(); back = null; }

    /* Keep it smooth: if frames come late, draw fewer pixels, and as a last resort go back to 2D. */
    function pace() {
      var now = performance.now(), gap = now - last; last = now;
      if (gap > 250 || root.WL3D_ANY) return; // a pause, not a slow frame
      seen++; if (gap > 24) slow++;
      if (seen < 45) return;
      if (slow > 25) { if (sharp > 1) deep.resize(W, H, sharp = Math.max(1, sharp * 0.75)); else if (slow > 40) stop3D(); }
      seen = slow = 0;
    }

    function render3D(s, next, f) {
      view.pen = pen; view.br = view.small ? 13 : 15;
      var o = deep.render(s, view, palette(next), palette(settled), next === settled ? 1 : f, palette), p = palette(next);
      ctx.clearRect(0, 0, W, H);
      if (next) { // plain margins for the words, like the edge of a print
        var edge = !view.small && view.L > 40 ? view.L - 12 : 0, top = view.T < 20 ? -20 : Math.max(view.T - 10, H < 480 ? 50 : 0);
        ctx.save(); if (o.flood) { T.circle(o.flood.x, o.flood.y, o.flood.r); ctx.clip(); }
        ctx.fillStyle = p.sky; ctx.fillRect(0, 0, W, top); ctx.fillRect(0, 0, edge, H); T.stroke(p.ink, pen);
        ctx.beginPath(); ctx.moveTo(W + 9, top); ctx.lineTo(edge || -9, top); if (edge) ctx.lineTo(edge, H + 9); ctx.stroke();
        ctx.restore();
      }
      if (o.flood && o.flood.r > 1) { T.stroke(p.ink, pen); T.circle(o.flood.x, o.flood.y, o.flood.r); ctx.stroke(); }
      o.rings.forEach(function (q) { T.stroke(p.ink, pen * 0.6, true); T.circle(q.x, q.y, q.r); ctx.stroke(); });
      o.labels.forEach(function (q) { T.text(q.str, q.x + (q.dx || 0), q.y + (q.dy || 0), q.size, q.color || p.ink, q.align, q.weight); });
    }

    /* One frame. While flood runs 0 to 1, the new universe grows out of the visitor's line. */
    function render(s) {
      if (!T) resize();
      if (!W) return;
      view = frame(s);
      // Scenes with no ground: the phone's panel then sits on the sky color instead (styles.css).
      var plain = s.world === 'moon' || s.world === 'string' || (s.world === 'hammer' && !deep);
      if (plain !== wasPlain) root.document.documentElement.toggleAttribute('data-plain', wasPlain = plain);
      var next = s.lawId || null, f = s.calm || s.flood == null ? 1 : s.flood;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      start3D();
      if (deep) pace();
      if (deep) { render3D(s, next, f); if (f >= 1) settled = next; return; }
      if (f >= 1 || next === settled) {
        if (f >= 1) settled = next;
        paint(palette(next), s, view);
        return;
      }
      paint(palette(settled), s, view);
      if (f <= 0) return;
      var c = view.pos(s.floodFrom || { x: 0, y: 0 });
      var rad = Math.hypot(Math.max(c.x, W - c.x), Math.max(c.y, H - c.y)) * easeOut(f);
      ctx.save(); T.circle(c.x, c.y, rad); ctx.clip();
      paint(palette(next), s, view);
      ctx.restore();
      T.stroke(palette(next).ink, pen); T.circle(c.x, c.y, rad); ctx.stroke();
    }

    return { resize: resize, render: render, toWorld: toWorld };
  }

  root.WLScene = { create: create, thumb: thumb };
})(window);
