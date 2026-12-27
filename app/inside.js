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
    now.stage = 9; show(chances, d.id);
    const net = read.top[0].id, truth = WL.NAMES[d.id];
    tally.n++; tally.net += net === d.id; tally.simple += simple === d.id;
    $('demoSay').textContent = `It was ${truth}. The network ${net === d.id ? 'got it' : `said ${WL.NAMES[net]}`}. The simple method ${simple === d.id ? 'got it' : `said ${WL.NAMES[simple]}`}.`;
    $('score').textContent = `So far here: network ${tally.net} of ${tally.n}, simple method ${tally.simple} of ${tally.n}.`;
  }
  function frame(t) {
    if (now && document.visibilityState === 'visible') {
      const e = calm ? 99 : (t - now.at) / 1000, n = Math.max(2, Math.min(90, Math.round(e / 1.4 * 90))), flashes = Math.max(0, Math.min(3, Math.floor((e - 1.5) / 0.35)));
      const { ctx, w, h } = fit($('demoStage')), k = Math.min((h - 60) / 0.9, (w - 90) / 1.5), ox = 62, oy = h - 34, at = (p) => [ox + p.x * k, oy - p.y * k];
      ctx.fillStyle = GROUND; ctx.fillRect(0, oy + 7, w, h);
      ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 7;
      const top = oy - H * k + 11; ctx.beginPath(); ctx.moveTo(8, top); ctx.lineTo(ox, top); ctx.moveTo(ox - 12, top); ctx.lineTo(ox - 12, oy + 4); ctx.stroke();
      ctx.strokeStyle = PEN; ctx.lineWidth = 4; ctx.beginPath(); now.line.slice(0, n).forEach((p, i) => { const [x, y] = at(p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke();
      now.d.flashes.slice(0, flashes).forEach((p, i) => { const [x, y] = at(p); ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.fillStyle = PEN; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = PAPER; ctx.stroke(); ctx.fillStyle = PAPER; ctx.font = '700 13px "National Park", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(i + 1, x, y + 1); });
      if (now.stage < 9) {
        const stage = n < 90 ? Math.floor(n / 6) : 20 + flashes; // read again as the line grows and as each flash lands
        if (flashes === 3 && e > 2.9) finish();
        else if (stage !== now.stage) { now.stage = stage; show(Net.read(n < 90 ? now.line.slice(0, n) : now.d.stroke, { done: n >= 90, flashes: now.d.flashes.slice(0, flashes) }).p); if (now.stage === 9) now.stage = 8; }
      }
    }
    requestAnimationFrame(frame);
  }
  $('demoNext').onclick = deal;
  $('shake').addEventListener('input', () => { const v = +$('shake').value; $('shakeOut').textContent = v < 0.15 ? 'steady' : v < 0.45 ? 'normal' : v < 0.8 ? 'shaky' : 'very shaky'; });
  $('shake').addEventListener('change', deal);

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
  drawDots(); deal(); requestAnimationFrame(frame);
})();
