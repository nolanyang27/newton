/* How it works: a live reading of simulated drawings, the test results, and every test drawing as a dot. */
(function () {
  'use strict';
  const WL = window.WL, Net = window.WLNet, P = window.WLPractice, DATA = window.WLResults;
  const $ = (id) => document.getElementById(id), H = WL.GEO.table.height, FALL = WL.GEO.table.fall;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const INK = css('--ink'), PEN = css('--pen'), GROUND = css('--ground'), PAPER = css('--paper');
  const pct = (v) => `${(100 * v).toFixed(v > 0.995 && v < 1 ? 1 : 0)}%`;

  /** Sizes a canvas for the screen and returns its context in page pixels. */
  function fit(canvas) {
    const d = Math.min(window.devicePixelRatio || 1, 2), w = canvas.clientWidth, h = canvas.clientHeight, ctx = canvas.getContext('2d');
    if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) { canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); }
    ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  }
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

  /* ---------- one drawing, read live ---------- */
  const r = P.rng(Math.floor(Math.random() * 1e9)), rows = {}, tally = { n: 0, net: 0, simple: 0 };
  let now = null;
  for (const id of WL.LAWS) {
    const li = el('li', 'chance'), name = el('span', 'chance-name', WL.NAMES[id]), track = el('span', 'chance-track'), bar = el('span', 'chance-bar'), value = el('span', 'chance-value');
    track.append(bar); li.append(name, track, value); $('chances').append(li);
    rows[id] = { li, bar, value };
  }
  function show(chances, truth) {
    WL.LAWS.forEach((id, i) => {
      const p = chances ? chances[i] : 0;
      rows[id].bar.style.width = `${(100 * p).toFixed(1)}%`; rows[id].value.textContent = p >= 0.005 ? pct(p) : '';
      rows[id].li.classList.toggle('is-truth', id === truth);
    });
  }
  function deal() {
    const s = +$('shake').value, a = P.HANDS.normal, b = P.HANDS.shaky, hand = {};
    for (const k of Object.keys(a)) hand[k] = a[k] * 0.4 + (b[k] * 1.1 - a[k] * 0.4) * s;
    P.HANDS.page = hand;
    const d = P.drawing(WL.LAWS[Math.floor(r.u() * 12)], r, 'page');
    now = { d, at: performance.now(), stage: -1, line: WL.resample(d.stroke, 90) };
    $('demoSay').textContent = ''; show(null);
    if (calm) finish();
  }
  function finish() {
    const { d } = now, read = Net.infer(d), simple = P.nearestTemplate(d), chances = Net.read(d.stroke, { flashes: d.flashes }).p;
    now.done = true; show(chances, d.id);
    const net = read.top[0].id, truth = WL.NAMES[d.id];
    tally.n++; tally.net += net === d.id; tally.simple += simple === d.id;
    $('demoSay').textContent = `It was ${truth}. The network ${net === d.id ? 'got it' : `said ${WL.NAMES[net]}`}. The simple method ${simple === d.id ? 'got it' : `said ${WL.NAMES[simple]}`}.`;
    $('score').textContent = `So far here: network ${tally.net} of ${tally.n}, simple method ${tally.simple} of ${tally.n}.`;
  }
  /** The table, a line growing across it, and its flashes. */
  function sketch(stage, line, n, flashes) {
    const { ctx, w, h } = fit(stage), k = Math.min((h - 60) / 0.9, (w - 90) / 1.5), ox = 62, oy = h - 34, at = (p) => [ox + p.x * k, oy - p.y * k];
    ctx.fillStyle = GROUND; ctx.fillRect(0, oy + 7, w, h);
    ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 7;
    const top = oy - H * k + 11; ctx.beginPath(); ctx.moveTo(8, top); ctx.lineTo(ox, top); ctx.moveTo(ox - 12, top); ctx.lineTo(ox - 12, oy + 4); ctx.stroke();
    ctx.strokeStyle = PEN; ctx.lineWidth = 4; ctx.beginPath(); line.slice(0, n).forEach((p, i) => { const [x, y] = at(p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke();
    flashes.forEach((p, i) => { const [x, y] = at(p); ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.fillStyle = PEN; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = PAPER; ctx.stroke(); ctx.fillStyle = PAPER; ctx.font = '700 13px "National Park", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(i + 1, x, y + 1); });
  }
  const growth = (e) => ({ n: Math.max(2, Math.min(90, Math.round(e / 1.4 * 90))), flashes: Math.max(0, Math.min(3, Math.floor((e - 1.5) / 0.35))) });
  function frame(t) {
    drawFree(t);
    if (now && document.visibilityState === 'visible') {
      const e = calm ? 99 : (t - now.at) / 1000, { n, flashes } = growth(e);
      sketch($('demoStage'), now.line, n, now.d.flashes.slice(0, flashes));
      if (!now.done) {
        const stage = n < 90 ? Math.floor(n / 6) : 20 + flashes; // read again as the line grows and as each flash lands
        if (flashes === 3 && e > 2.9) finish();
        else if (stage !== now.stage) { now.stage = stage; show(Net.read(n < 90 ? now.line.slice(0, n) : now.d.stroke, { done: n >= 90, flashes: now.d.flashes.slice(0, flashes) }).p); }
      }
    }
    requestAnimationFrame(frame);
  }
  $('demoNext').onclick = deal;
  $('shake').addEventListener('input', () => { const v = +$('shake').value; $('shakeOut').textContent = v < 0.15 ? 'steady' : v < 0.45 ? 'normal' : v < 0.8 ? 'shaky' : 'very shaky'; });
  $('shake').addEventListener('change', deal);

  /* ---------- motions with no name: a random smooth speed on each axis, never one of the 12 laws ---------- */
  const Reader = window.WLReader, free = { n: 0, held: 0, of: 0 };
  let odd = null;
  function speeds() { // four random speeds, joined smoothly
    const k = Array.from({ length: 4 }, () => Math.exp(r.in(-1, 1)));
    return (s) => { const u = Math.min(2.999, 3 * s), i = Math.floor(u), f = u - i, q = f * f * (3 - 2 * f); return k[i] + (k[i + 1] - k[i]) * q; };
  }
  function dealFree() {
    const a = speeds(), b = speeds(), n = 120, X = [0], Y = [0], reach = r.in(0.5, 1.15);
    for (let i = 1; i <= n; i++) { const m = (i - 0.5) / n; X.push(X[i - 1] + a(m)); Y.push(Y[i - 1] + b(m) * (0.25 + m)); }
    const run = X.map((x, i) => ({ t: FALL * i / n, x: reach * x / X[n], y: H * (1 - Y[i] / Y[n]) }));
    // a steady hand: a slow wobble in the line and taps a little early or late
    const wob = [r.n(), r.n(), r.in(0, 6), r.in(0, 6)], stroke = WL.cleanStroke(WL.resample(run, 90).map((p, i) => { const s = i / 89, q = Math.sin(Math.PI * s); return { x: p.x + 0.008 * q * wob[0] * Math.sin(5 * s + wob[2]), y: p.y + 0.008 * q * wob[1] * Math.sin(6 * s + wob[3]) }; }));
    let from = 0;
    const flashes = [0.1, 0.2, 0.3].map((t) => { from = WL.nearestShare(stroke, WL.at(run, t + 0.008 * r.n()), from); return WL.along(stroke, from); });
    odd = { stroke, flashes, line: WL.resample(stroke, 90), truth: { side: X.map((x) => x / X[n]), fall: Y.map((y) => y / Y[n]) }, at: performance.now(), stage: -1 };
    $('freeSay').textContent = '';
    if (calm) drawFree(1e9);
  }
  function plot(canvas, band, truth) {
    const { ctx, w, h } = fit(canvas), L = 4, R = w - 4, T = 6, B = h - 22, X = (s) => L + (R - L) * s, Y = (v) => B + (T - B) * v;
    ctx.strokeStyle = GROUND; ctx.lineWidth = 1; for (const v of [0, 0.5, 1]) { ctx.beginPath(); ctx.moveTo(L, Y(v)); ctx.lineTo(R, Y(v)); ctx.stroke(); }
    ctx.fillStyle = INK; ctx.font = '600 13px "National Park", sans-serif'; ctx.textBaseline = 'top'; ctx.textAlign = 'left'; ctx.fillText('edge', L, B + 5); ctx.textAlign = 'right'; ctx.fillText('floor', R, B + 5);
    ctx.textAlign = 'left'; ctx.fillText('all the way', L, Y(1) + 3);
    if (!band) return;
    const pts = [[0, 0, 0], ...band, [1, 1, 1]], s = (i) => i / (pts.length - 1);
    ctx.beginPath(); pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](X(s(i)), Y(p[0]))); pts.slice().reverse().forEach((p, i) => ctx.lineTo(X(s(pts.length - 1 - i)), Y(p[2]))); ctx.closePath(); ctx.globalAlpha = 0.22; ctx.fillStyle = INK; ctx.fill(); ctx.globalAlpha = 1;
    ctx.lineJoin = 'round'; ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.beginPath(); pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](X(s(i)), Y(p[1]))); ctx.stroke();
    if (truth) { ctx.strokeStyle = PEN; ctx.lineWidth = 3; ctx.setLineDash([2, 6]); ctx.lineCap = 'round'; ctx.beginPath(); truth.forEach((v, i) => ctx[i ? 'lineTo' : 'moveTo'](X(i / (truth.length - 1)), Y(v))); ctx.stroke(); ctx.setLineDash([]); }
  }
  function drawFree(t) {
    if (!odd || document.visibilityState !== 'visible') return;
    const e = calm ? 99 : (t - odd.at) / 1000, { n, flashes } = growth(e);
    sketch($('freeStage'), odd.line, n, odd.flashes.slice(0, flashes));
    const stage = n < 90 ? Math.floor(n / 6) : 20 + flashes, last = flashes === 3 && e > 2.9;
    if (stage !== odd.stage && !odd.done) { odd.stage = stage; odd.read = Reader.read(n < 90 ? { stroke: odd.line.slice(0, n), done: false } : { stroke: odd.stroke, flashes: odd.flashes.slice(0, flashes) }); }
    plot($('plotSide'), odd.read && odd.read.side, last && odd.truth.side); plot($('plotFall'), odd.read && odd.read.fall, last && odd.truth.fall);
    if (last && !odd.done) {
      odd.done = true; let miss = 0, held = 0;
      for (const axis of ['side', 'fall']) odd.read[axis].forEach((b, i) => { const v = odd.truth[axis][15 * (i + 1)]; miss += Math.abs(v - b[1]) / 14; held += v >= b[0] && v <= b[2]; });
      free.n++; free.held += held; free.of += 14;
      $('freeSay').textContent = `Off by ${(100 * miss).toFixed(1)}% of the way on average. The truth was inside the band at ${held} of 14 checks.`;
      $('freeScore').textContent = `So far here: inside the band ${Math.round(100 * free.held / free.of)}% of the time. It aims for 80%.`;
    }
  }
  $('freeNext').onclick = dealFree;

  /* ---------- results ---------- */
  const TESTS = [['pen', 'Wobble from real pens'], ['normal', 'Normal hand'], ['shaky', 'Very shaky hand']], METHODS = [['network', 'Neural network'], ['older', 'Our older method'], ['closest', 'Closest picture']];
  const legend = el('p', 'bars-legend');
  for (const [key, name] of METHODS) { const s = el('span', `key key-${key}`, name); legend.append(s); }
  $('bars').append(legend);
  for (const [test, title] of TESTS) {
    const group = el('div', 'bar-group'); group.append(el('p', 'bar-title', title));
    for (const [key, name] of METHODS) {
      const v = DATA.first[test][key], row = el('div', 'bar-row'), track = el('span', 'bar-track'), bar = el('span', `bar bar-${key}`);
      bar.style.width = `${v}%`; track.append(bar); row.append(track, el('span', 'bar-value', `${v.toFixed(1)}%`)); row.title = `${title}. ${name}: ${v.toFixed(1)}%`;
      group.append(row);
    }
    $('bars').append(group);
  }

  /* ---------- every test drawing as a dot ---------- */
  const cells = Array.from({ length: 144 }, () => 0); DATA.dots.forEach(([a, b]) => { cells[b * 12 + a]++; });
  let picked = -1;
  function drawDots() {
    const { ctx, w, h } = fit($('dotsStage')), s = Math.min(w, h) / 12, seen = cells.map(() => 0), j = P.rng(5);
    ctx.strokeStyle = GROUND; ctx.lineWidth = 1;
    for (let i = 0; i <= 12; i++) { ctx.beginPath(); ctx.moveTo(i * s, 0); ctx.lineTo(i * s, 12 * s); ctx.moveTo(0, i * s); ctx.lineTo(12 * s, i * s); ctx.stroke(); }
    if (picked >= 0) { ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.strokeRect((picked % 12) * s, Math.floor(picked / 12) * s, s, s); }
    const side = Math.ceil(Math.sqrt(Math.max(...cells)));
    for (const [a, b] of DATA.dots) {
      const c = b * 12 + a, i = seen[c]++, few = cells[c] < 12;
      const x = few ? j.in(0.2, 0.8) : (i % side + 0.8) / (side + 0.6), y = few ? j.in(0.2, 0.8) : (Math.floor(i / side) + 0.8) / (side + 0.6);
      ctx.fillStyle = a === b ? INK : PEN; ctx.beginPath(); ctx.arc((a + x) * s, (b + y) * s, a === b ? Math.max(1, s / side * 0.36) : Math.max(2.4, s * 0.06), 0, 7); ctx.fill();
    }
  }
  const pick = (e) => {
    const q = $('dotsStage').getBoundingClientRect(), s = Math.min(q.width, q.height) / 12, a = Math.floor((e.clientX - q.left) / s), b = Math.floor((e.clientY - q.top) / s);
    if (a < 0 || b < 0 || a > 11 || b > 11 || b * 12 + a === picked) return;
    picked = b * 12 + a; drawDots();
    const n = cells[picked];
    $('dotsSay').textContent = a === b ? `${WL.NAMES[WL.LAWS[a]]}: read right ${n} times of ${DATA.dots.filter((d) => d[0] === a).length}.` : `${WL.NAMES[WL.LAWS[a]]} read as ${WL.NAMES[WL.LAWS[b]]}: ${n || 'never'}${n === 1 ? ' time' : n ? ' times' : ''}.`;
  };
  $('dotsStage').addEventListener('pointermove', pick); $('dotsStage').addEventListener('pointerdown', pick);
  window.addEventListener('resize', drawDots);
  drawDots(); deal(); dealFree(); requestAnimationFrame(frame);
})();
