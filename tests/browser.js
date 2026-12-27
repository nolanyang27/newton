/* Drives the real page in Chromium. node tests/browser.js [outDir]
   Needs Playwright (npm i -g playwright). Saves screenshots when outDir is given. */
const path = require('path'), fs = require('fs'), assert = require('node:assert/strict');
const { execSync } = require('child_process');
let pw; try { pw = require('playwright'); } catch (_) { pw = require(path.join(execSync('npm root -g').toString().trim(), 'playwright')); }
const WL = require('../app/engine.js');
const URL = 'file://' + path.resolve(__dirname, '../app/lab.html'), OUT = process.argv[2] !== "-" && process.argv[2], ONLY = new RegExp(process.argv[3] || ".");
if (OUT) fs.mkdirSync(OUT, { recursive: true });

const SIZES = { laptop: [1366, 768], small: [1280, 640], phone: [390, 844], tiny: [360, 640], tablet: [768, 1024], sideways: [844, 390] };
const drop = (id, v, x) => { const run = WL.tableDrop(WL.makeLaw(...id.split('-'), x), v); return { stroke: run, flashes: [0.1, 0.2, 0.3].map((t) => WL.at(run, t)) }; };

async function open(browser, size, opts = {}) {
  const [width, height] = SIZES[size], touch = width < 800 && size !== 'small';
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1, ...opts });
  const page = await ctx.newPage(), log = { errors: [], requests: [] };
  page.on('pageerror', (e) => log.errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && log.errors.push(m.text()));
  page.on('request', (r) => log.requests.push(r.url()));
  await page.addInitScript(() => { let v; Object.defineProperty(window, 'WLScene', { get: () => v, set(o) { const c = o.create; o.create = (k) => (window.__scene = c(k)); v = o; } }); });
  if (process.env.WL3D) await page.addInitScript(() => { window.WL3D_ANY = true; }); // draw in 3D even without a graphics card (slow)
  await page.goto(URL); await page.waitForTimeout(150);
  const snap = async (n) => { if (OUT) await page.screenshot({ path: path.join(OUT, `${size}-${n}.png`) }); };
  // Where a point of the scene sits on screen. The 3D view has perspective, so close in on it step by step.
  const px = (p) => page.evaluate((q) => { let x = innerWidth / 2, y = innerHeight / 3; for (let i = 0; i < 8; i++) { const o = __scene.toWorld(x, y), a = __scene.toWorld(x + 5, y), b = __scene.toWorld(x, y + 5); x += 5 * (q.x - o.x) / (a.x - o.x); y += 5 * (q.y - o.y) / (b.y - o.y); } return { x, y }; }, p);
  const step = () => page.evaluate(() => document.body.dataset.step);
  const heading = () => page.evaluate(() => { const s = document.querySelector(`#panel > [data-step="${document.body.dataset.step}"]`); return (s.querySelector('.ask, .law-name') || {}).textContent; });
  const until = (s) => page.waitForFunction((n) => document.body.dataset.step === n, s, { timeout: 5000 });
  const pen = async (stroke) => {
    await page.waitForTimeout(200); // let the table be drawn before aiming at it
    let a = await px(stroke[0]); await page.mouse.move(a.x, a.y); await page.mouse.down();
    for (let i = 4; i < stroke.length; i += 4) { a = await px(stroke[i]); await page.mouse.move(a.x, a.y); }
    a = await px({ x: stroke.at(-1).x, y: -0.02 }); await page.mouse.move(a.x, a.y); await page.mouse.up();
  };
  const tap = async (p) => { const a = await px(p); await page.mouse.click(a.x, a.y); };
  const drawLaw = async (id, v, x) => { const d = drop(id, v, x); await pen(d.stroke); await until('flash'); for (const f of d.flashes) await tap(f); await page.click('#find'); };
  const drag = async (pts) => { let a = await px(pts[0]); await page.mouse.move(a.x, a.y); await page.mouse.down(); for (const p of pts) { a = await px(p); await page.mouse.move(a.x, a.y); } await page.mouse.up(); };
  const line = (f) => Array.from({ length: 25 }, (_, i) => f(i / 24));
  const RIGHT = { weights: () => tap({ x: 0.7, y: 0.08 }), string: () => drag(line((s) => ({ x: 1, y: 2 * s }))), runner: () => drag(line((s) => ({ x: 1.5 * s, y: 1.225 * (1 - s * s) - 0.01 * s }))) };
  const WRONG = { weights: () => tap({ x: 0.7, y: 2.5 }), string: () => drag(line((s) => ({ x: Math.cos(1.6 * s), y: Math.sin(1.6 * s) }))), runner: () => drag(line((s) => ({ x: 0.02 * s, y: 1.225 - 1.24 * s }))) };
  /** Answers one hidden-rule question; returns which one it was. */
  const answer = async (right = true, name) => {
    await until('probe'); const scene = await page.evaluate(() => document.body.dataset.world);
    await page.waitForTimeout(2600); if (name) await snap(`${name}-${scene}`);
    await (right ? RIGHT : WRONG)[scene](); if (scene === 'weights') await page.click('#probeGo');
    if (right) { await page.waitForTimeout(600); if (name) await snap(`${name}-${scene}-right`); }
    return scene;
  };
  const rightTwice = async (name) => { const a = await answer(true, name); await page.click('#probeGo'); const c = await answer(true, name); await page.click('#probeGo'); await until('worlds'); return [a, c]; };
  const result = (w) => page.waitForFunction((n) => document.querySelector('#outcome').dataset.result && document.body.dataset.world === n, w, { timeout: 15000 });
  /** On to the next world: Next, or a call about it. Either way it is one tap. */
  const next = async (call) => { await page.waitForTimeout(450); const b = page.locator('#callBox button:visible'); if (await b.count()) await (call ? page.click(`[data-call="${call}"]`) : b.first().click()); else await page.click('#next'); };
  return { next, page, log, snap, px, step, heading, until, pen, tap, drawLaw, result, drag, answer, rightTwice, close: () => ctx.close() };
}

const tests = {
  async 'full path: sample, three broken worlds, redraw, win, last question'(b, size) {
    const t = await open(b, size), { page } = t;
    await page.waitForTimeout(900); await t.snap('1-draw');
    await page.click('[data-sample="cliff"]'); await t.until('flash'); await page.waitForTimeout(500); await t.snap('2-flash');
    await page.click('#find'); await t.until('law'); await page.waitForTimeout(450); await t.snap('3-flood'); await page.waitForTimeout(1300);
    assert.equal(await t.heading(), 'The Cartoon Cliff'); await t.snap('3-law');
    await page.click('#live');
    for (const w of ['basketball', 'car', 'moon']) {
      await t.result(w); await page.waitForTimeout(1500); await t.snap(`4-${w}`);
      assert.equal(await page.getAttribute('#outcome', 'data-result'), 'broken');
      await t.next();
    }
    await t.until('change'); await page.waitForTimeout(1500); await t.snap('5-change');
    assert.match(await t.heading(), /Kept 0 of 3/);
    await page.click('#changeDraw'); await t.until('draw'); await t.snap('6-redraw');
    await t.drawLaw('keep-accel', 2); await t.until('law'); await page.waitForTimeout(1800);
    assert.equal(await t.heading(), 'Our Universe'); await t.snap('7-ours');
    await page.click('#live'); assert.deepEqual(await t.rightTwice('7'), ['string', 'weights']);
    for (const w of ['hammer', 'feather', 'basketball']) {
      await t.result(w); await page.waitForTimeout(300); await t.snap(`8-${w}`);
      assert.equal(await page.getAttribute('#outcome', 'data-result'), 'kept', w);
      await t.next();
    }
    await t.until('win'); await page.waitForTimeout(900); await t.snap('9-win');
    assert.equal(await page.locator('.attempts li').count(), 2);
    await page.click('[data-answer="same"]'); await page.waitForTimeout(900); await t.snap('9-answer');
    assert.equal(await page.textContent('#winMain'), 'One last test'); await page.click('#winMain'); await t.until('more'); await page.click('#moreAgain'); await t.until('end'); await page.waitForTimeout(400); await t.snap('9-end');
    await page.click('#endMain'); await t.until('draw');
    assert.deepEqual(t.log.errors, []);
    assert.ok(t.log.requests.every((u) => u.startsWith('file:') || u.startsWith('data:')), 'something left the device');
    await t.close();
  },
  async 'switching rules reaches our law, then asks for the drawing'(b, size) {
    const t = await open(b, size), { page } = t;
    await t.drawLaw('quit-steady', 0); await t.until('law');
    assert.equal(await t.heading(), 'The Elevator');
    await page.click('#live'); for (let i = 0; i < 3; i++) await t.next(); await t.until('change');
    await page.check('input[value="keep"]'); await page.check('input[value="accel"]');
    assert.equal(await t.heading(), 'This one keeps every world');
    await page.click('#changeLive'); await t.until('worlds'); for (let i = 0; i < 3; i++) await t.next();
    await t.until('draw');
    await t.drawLaw('keep-accel', 1.4); await t.until('law'); await page.click('#live'); await t.rightTwice(); for (let i = 0; i < 3; i++) await t.next();
    await t.until('win'); assert.deepEqual(t.log.errors, []); await t.close();
  },
  async 'a right first drawing goes on to break our universe'(b, size) {
    const t = await open(b, size), { page } = t;
    await t.drawLaw('keep-accel', 2); await t.until('law'); await page.click('#live'); await t.rightTwice(); for (let i = 0; i < 3; i++) await t.next();
    await t.until('win'); await page.waitForTimeout(200); await t.snap('b-first-win');
    assert.equal(await page.textContent('#winMain'), 'Now break it');
    await page.click('#winMain'); await t.until('law'); await page.waitForTimeout(1500); await t.snap('b-break');
    assert.equal(await t.heading(), 'The Leaky Push');
    assert.equal(await page.locator('[data-go="misread"]').isVisible(), false);
    await page.click('[data-guess="left"]'); await t.result('moon'); await page.waitForTimeout(700); await t.snap('b-moon');
    assert.match(await page.textContent('#outSay'), /You said it would fly away/);
    for (let i = 0; i < 3; i++) await t.next();
    await t.until('change'); await t.snap('b-change'); assert.equal(await page.textContent('#changeDraw'), 'Back to our universe');
    await page.check('input[name="falling"][value="steady"]'); await page.click('#changeLive'); await t.until('worlds'); for (let i = 0; i < 3; i++) await t.next();
    await page.click('#changeDraw'); await t.until('win'); assert.equal(await t.heading(), 'You drew our universe');
    assert.equal(await page.textContent('#winMain'), 'Start over'); await page.click('#winMain'); await t.until('draw');
    assert.equal(await t.heading(), 'Draw how the ball falls'); assert.deepEqual(t.log.errors, []); await t.close();
  },
  async 'a hidden wrong idea is caught, breaks its worlds, and can be put right'(b, size) {
    const t = await open(b, size), { page } = t;
    await t.drawLaw('keep-accel', 2); await t.until('law'); await page.click('#live');
    assert.equal(await t.answer(false, 'h'), 'weights'); await t.until('law'); await page.waitForTimeout(1500); await t.snap('h-law');
    assert.equal(await t.heading(), 'Heavy First');
    await page.click('#live');
    for (const w of ['feather', 'basketball', 'moon']) { await t.result(w); await page.waitForTimeout(300); await t.snap(`h-${w}`); assert.equal(await page.getAttribute('#outcome', 'data-result'), 'broken', w); await t.next(); }
    await t.until('change'); await page.waitForTimeout(700); await t.snap('h-change'); assert.match(await t.heading(), /Kept 1 of 4/);
    await page.click('#changeDraw'); assert.equal(await t.answer(true), 'weights'); await page.click('#probeGo');
    await t.result('feather'); assert.equal(await page.getAttribute('#outcome', 'data-result'), 'kept');
    for (let i = 0; i < 3; i++) await t.next();
    await t.until('win'); await page.waitForTimeout(500); await t.snap('h-win'); assert.equal(await page.locator('.attempts li').count(), 3);
    assert.deepEqual(t.log.errors, []); await t.close();
  },
  async 'switching a hidden rule off still asks for the right answer'(b, size) {
    const t = await open(b, size), { page } = t;
    await t.drawLaw('keep-accel', 2); await t.until('law'); await page.click('#live'); await t.answer(false); await t.until('law');
    await page.click('#live'); for (let i = 0; i < 3; i++) await t.next(); await t.until('change');
    await page.check('input[name="hidden"][value="out"]'); assert.match(await t.heading(), /Kept 3 of 4/); await page.waitForTimeout(400); await t.snap('s-out');
    await page.check('input[name="hidden"][value=""]'); assert.equal(await t.heading(), 'This one keeps every world');
    await page.click('#changeLive'); await t.until('worlds'); for (let i = 0; i < 3; i++) await t.next();
    assert.equal(await t.answer(true), 'weights'); await page.click('#probeGo'); for (let i = 0; i < 3; i++) await t.next();
    await t.until('win'); assert.deepEqual(t.log.errors, []); await t.close();
  },
  async 'the other two questions catch their wrong ideas too'(b, size) {
    const t = await open(b, size), { page } = t;
    await t.drawLaw('keep-accel', 2); await t.until('law'); await page.click('#live'); await t.answer(true); await page.click('#probeGo');
    assert.equal(await t.answer(false), 'string'); await t.until('law'); assert.equal(await t.heading(), 'The Curveball'); await page.waitForTimeout(1500); await t.snap('c-law');
    await page.click('#misread'); await t.until('probe'); assert.match(await page.textContent('#probeWhy'), /misread/);
    await page.waitForTimeout(2500); await t.drag(Array.from({ length: 20 }, (_, i) => ({ x: 1 + i / 10, y: 0 }))); await t.until('law'); assert.equal(await t.heading(), 'The Fling'); await page.waitForTimeout(1200); await t.snap('c-fling');
    await page.click('#live'); await t.result('hammer'); await page.waitForTimeout(300); await t.snap('c-hammer'); assert.equal(await page.getAttribute('#outcome', 'data-result'), 'broken');
    await t.next(); await t.until('change'); await page.click('#changeDraw'); await t.answer(true); await page.click('#probeGo'); for (let i = 0; i < 3; i++) await t.next();
    await t.until('win'); await page.click('text=One more question'); assert.equal(await t.answer(false, 'c'), 'runner'); await t.until('law'); assert.equal(await t.heading(), 'Left Behind'); await page.waitForTimeout(1500); await t.snap('c-runner-law');
    await page.click('#live'); await t.result('jump'); await page.waitForTimeout(300); await t.snap('c-jump'); assert.match(await page.textContent('#outAsk'), /282\sm to the west/);
    assert.deepEqual(t.log.errors, []); await t.close();
  },
  async 'universes drop out as they draw'(b, size) {
    const t = await open(b, size), { page } = t, d = drop('keep-accel', 2);
    let a = await t.px(d.stroke[0]); await page.mouse.move(a.x, a.y); await page.mouse.down();
    for (let i = 1; i < 80; i++) { a = await t.px(d.stroke[i]); await page.mouse.move(a.x, a.y); await page.waitForTimeout(12); if (i === 14 || i === 45) await t.snap(`o-${i}`); }
    await page.mouse.up(); await t.until('flash'); await page.waitForTimeout(700); await t.snap('o-line');
    for (const f of d.flashes) await t.tap(f); await page.waitForTimeout(900); await t.snap('o-flashes');
    assert.deepEqual(t.log.errors, []); await t.close();
  },
  async 'a law they reject is dropped, and nobody corrects them'(b, size) {
    const t = await open(b, size), { page } = t;
    await t.drawLaw('quit-accel', 0); await t.until('law'); await page.click('[data-go="misread"]'); await t.until('flash');
    assert.match(await page.textContent('#flashSay'), /misread/); await t.snap('m-misread');
    await page.click('#find'); await t.until('pair'); await page.click('#panel > [data-step="pair"] [data-go="redraw"]'); await t.until('draw');
    assert.doesNotMatch(await page.textContent('#drawSay'), /What/);
    await t.drawLaw('keep-accel', 2); await t.until('law'); await page.click('#live'); await t.rightTwice(); for (let i = 0; i < 3; i++) await t.next();
    await t.until('win'); assert.equal(await page.locator('.attempts li').count(), 1); assert.deepEqual(t.log.errors, []); await t.close();
  },
  async 'a drawing between two laws asks which ball is yours'(b, size) {
    const t = await open(b, size), { page } = t, a = drop('quit-accel', 0), c = drop('quit-steady', 0);
    let seen = false;
    for (let k = 0.3; k <= 0.75 && !seen; k += 0.05) {
      await t.pen(a.stroke); await t.until('flash');
      for (let i = 0; i < 3; i++) await t.tap({ x: 0, y: a.flashes[i].y * k + c.flashes[i].y * (1 - k) });
      await page.click('#find'); await page.waitForTimeout(50);
      if (await t.step() === 'pair') { seen = true; await page.waitForTimeout(700); await t.snap('p-pair'); await page.click('#pairA'); await t.until('law'); }
      else { if (await t.step() === 'law') await page.click('#misread'); await page.click(`#panel > [data-step="${await t.step()}"] [data-go="redraw"]`); }
    }
    assert.ok(seen); assert.deepEqual(t.log.errors, []); await t.close();
  },
  async 'a line that follows no law gets "I can\'t tell"'(b, size) {
    const t = await open(b, size), { page } = t;
    await t.pen(Array.from({ length: 121 }, (_, i) => { const s = i / 120; return { x: 0.5 * s + 0.25 * Math.sin(12.566 * s), y: 0.784 * (1 - s) }; }));
    await t.until('flash'); for (const k of [0.6, 0.4, 0.2]) await t.tap({ x: 0.3, y: 0.784 * k });
    await page.click('#find'); await t.until('unknown'); await t.snap('u-unknown');
    await page.click('#panel > [data-step="unknown"] [data-go="redraw"]'); await t.until('draw'); assert.deepEqual(t.log.errors, []); await t.close();
  },
  async 'a dot, a short line and a line that stops midair get told what to do'(b, size) {
    const t = await open(b, size), { page } = t, hint = () => page.textContent('#drawHint');
    await t.tap({ x: 0, y: 0.784 }); assert.match(await hint(), /short/);
    await page.waitForTimeout(50);
    const d = drop('keep-accel', 2).stroke;
    const line = async (pts) => { let a = await t.px(pts[0]); await page.mouse.move(a.x, a.y); await page.mouse.down(); for (const p of pts) { a = await t.px(p); await page.mouse.move(a.x, a.y); } await page.mouse.up(); };
    await line([{ x: 0.9, y: 0.5 }, { x: 0.9, y: 0.2 }]); assert.match(await hint(), /at the ball/);
    await line(d.filter((p) => p.y > 0.4)); assert.match(await hint(), /Keep going/); assert.equal(await t.step(), 'draw');
    await line(d.filter((p) => p.y <= 0.4)); assert.equal(await t.step(), 'flash');
    assert.deepEqual(t.log.errors, []); await t.close();
  },
  async 'keyboard alone reaches a law'(b, size) {
    const t = await open(b, size), { page } = t;
    await page.focus('#stage');
    for (let i = 0; i < 27; i++) await page.keyboard.press('ArrowDown');
    await t.until('flash'); await page.focus('#stage');
    await page.keyboard.press('Enter'); await page.keyboard.press('Enter'); await page.keyboard.press('Enter');
    await page.focus('#find'); await page.keyboard.press('Enter'); await page.waitForTimeout(100);
    assert.ok(['law', 'pair'].includes(await t.step()), await t.step()); await t.close();
  },
  async 'keyboard alone answers the extra questions'(b, size) {
    const t = await open(b, size), { page } = t, press = async (k, n) => { for (let i = 0; i < n; i++) await page.keyboard.press(k); };
    await t.drawLaw('keep-accel', 2); await t.until('law'); await page.focus('#live'); await page.keyboard.press('Enter'); await t.until('probe');
    await page.focus('#stage'); await press('ArrowDown', 14); await page.keyboard.press('Enter'); assert.equal(await page.textContent('#probeAsk'), 'They land together');
    await page.focus('#probeGo'); await page.keyboard.press('Enter'); await page.focus('#stage'); await press('ArrowUp', 15); await page.keyboard.press('Enter');
    assert.equal(await page.textContent('#probeAsk'), 'It goes straight on'); assert.deepEqual(t.log.errors, []); await t.close();
  },
  async 'dials rerun the world without errors'(b, size) {
    const t = await open(b, size), { page } = t;
    await page.click('[data-sample="slant"]'); await t.until('flash'); await page.click('#find'); await t.until('law'); await page.click('#live');
    for (const w of ['basketball', 'car', 'moon']) {
      await page.click(`.world[data-world="${w}"]`);
      for (const input of await page.locator('#controls input').all()) for (const k of ['Home', 'End', 'ArrowLeft']) { await input.focus(); await page.keyboard.press(k); await page.waitForTimeout(60); }
    }
    await t.result('moon'); await t.snap('d-dial'); assert.deepEqual(t.log.errors, []); await t.close();
  },
  async 'reduced motion shows finished pictures at once'(b, size) {
    const t = await open(b, size, { reducedMotion: 'reduce' }), { page } = t;
    await page.click('[data-sample="down"]'); await t.until('flash'); await page.click('#find'); await t.until('law');
    await page.click('#live'); await page.waitForTimeout(120);
    assert.equal(await page.getAttribute('#outcome', 'data-result'), 'broken'); await t.snap('r-calm'); await t.close();
  },
  async 'fast double clicks do not break the path'(b, size) {
    const t = await open(b, size), { page } = t;
    await page.dblclick('[data-sample="cliff"]'); await t.until('flash'); await page.click('#find'); await t.until('law');
    await page.dblclick('#live'); await page.waitForTimeout(100); await page.waitForTimeout(500); await page.locator('#callBox button:visible').first().dblclick();
    await page.waitForTimeout(100); assert.equal(await page.evaluate(() => document.body.dataset.world), 'car');
    await page.waitForTimeout(200); assert.deepEqual(t.log.errors, []); await t.close();
  },
  async 'the same button twice in a row never breaks a screen'(b, size) {
    const t = await open(b, size), { page } = t, twice = (sel) => page.evaluate((q) => { const el = document.querySelector(q); el.click(); el.click(); }, sel);
    await t.drawLaw('fade-accel', 1.8, { tau: 0.15 }); await t.until('law'); await twice('#misread'); await t.until('flash'); await page.waitForTimeout(200);
    await twice('#find'); if (await t.step() === 'pair') await twice('#pairA'); await t.until('law'); assert.equal(await page.evaluate(() => document.querySelectorAll('[aria-current]').length), 1);
    await twice('#testMore'); await t.until('more'); await twice('#moreAgain'); await t.until('law'); await twice('#live'); await t.until('worlds');
    for (let i = 0; i < 3; i++) { await page.waitForTimeout(500); await page.evaluate(() => { const el = document.querySelector('#calls:not([hidden]) [data-call]') || document.querySelector('#next'); el.click(); el.click(); }); }
    await t.until('change'); await twice('#changeDraw'); await t.until('draw'); await t.drawLaw('keep-accel', 2); await twice('#live'); await t.until('probe');
    assert.deepEqual(t.log.errors, []); await t.close();
  },
  async 'a rule between the 12 names is run as it was drawn'(b, size) {
    const t = await open(b, size), { page } = t; // sideways speed falls to half, all at the same rate
    const run = Array.from({ length: 81 }, (_, i) => { const s = i / 80; return { t: 0.4 * s, x: 0.9 * (s - 0.25 * s * s) / 0.75, y: 0.784 * (1 - s * s) }; });
    await t.pen(run); await t.until('flash'); for (const k of [0.1, 0.2, 0.3]) await t.tap(WL.at(run, k)); await page.click('#find'); await page.waitForFunction(() => ['pair', 'law'].includes(document.body.dataset.step));
    if (await t.step() === 'pair') { await t.snap('n-pair'); await page.click('#pairA'); await t.until('law'); if (await t.heading() === 'Our Universe') { await page.click('#misread'); await t.until('flash'); await page.click('#find'); } } // ours isn't what they meant
    await t.until('law'); await page.waitForTimeout(1500); await t.snap('n-between');
    assert.notEqual(await t.heading(), 'Our Universe');
    const said = await page.textContent('#gaugeSideText'), [, lo, hi = lo] = said.match(/^(\d+)(?: to (\d+))?% of its speed left at the floor\. Ours:\s100%/); assert.ok(lo > 25 && hi < 85, `${said} Drawn with 50%.`); assert.match(await page.textContent('#gaugeFallText'), /Ours:\s25%/);
    await page.click('#live'); if (await t.step() === 'worlds') { await t.result('basketball'); assert.match(await page.textContent('#key'), /Thin lines also fit/); await t.snap('n-ball'); }
    assert.deepEqual(t.log.errors, []); await t.close();
  },
  async 'each sample button is described as what it draws'(b, size) {
    for (const [name, law, side, fall] of [['slant', 'The Ramp', 'Keeps going at the same speed.', 'Picks one falling speed and sticks to it.'], ['down', 'The Dead Drop', 'Ends the moment nothing carries it.', 'Adds speed every moment.'], ['cliff', 'The Cartoon Cliff', 'Gets used up, like fuel.', 'Does nothing for a moment, then takes over.']]) {
      const t = await open(b, size), { page } = t; await page.click(`[data-sample="${name}"]`); await t.until('flash'); await page.click('#find'); await t.until('law');
      assert.deepEqual([await t.heading(), await page.textContent('#ruleSide'), await page.textContent('#ruleFall')], [law, side, fall]);
      if (name === 'slant') { assert.equal(await page.textContent('#lawNote'), 'You drew'); await page.click('#live'); await t.result('basketball'); assert.doesNotMatch(await page.textContent('#outcome'), /gives up/); }
      assert.deepEqual(t.log.errors, []); await t.close();
    }
  },
  async 'a ball they chose is never called one they drew'(b, size) {
    const t = await open(b, size), { page } = t; // half the sideways speed is gone at the floor, and they say it kept going
    const run = Array.from({ length: 81 }, (_, i) => { const s = i / 80; return { t: 0.4 * s, x: 0.9 * (s - 0.25 * s * s) / 0.75, y: 0.784 * (1 - s * s) }; });
    await t.pen(run); await t.until('flash'); for (const k of [0.1, 0.2, 0.3]) await t.tap(WL.at(run, k)); await page.click('#find'); await t.until('pair');
    await page.click(/Keeps going/.test(await page.textContent('#pairA')) ? '#pairA' : '#pairB'); await t.until('law');
    assert.equal(await t.heading(), 'Our Universe'); assert.equal(await page.textContent('#lawNote'), 'You chose');
    await page.click('#live'); await t.rightTwice(); for (let i = 0; i < 3; i++) await t.next();
    await t.until('win'); assert.equal(await t.heading(), 'You picked our universe'); await page.click('[data-answer="b"]'); await page.click('#winMain'); await t.until('more');
    await t.pen(WL.tableDrop(WL.makeLaw('keep', 'accel'), 2, 80, { height: 1.568 })); await page.click('#moreGo'); await t.until('end'); await page.waitForTimeout(400); await t.snap('c-end');
    assert.equal(await t.heading(), 'You picked our universe'); assert.deepEqual(t.log.errors, []); await t.close();
  },
  async 'Newton guesses the next line, then the learner draws it'(b, size) {
    const t = await open(b, size), { page } = t, law = WL.makeLaw('fade', 'accel', { tau: 0.15 }), v = 1.8;
    await t.drawLaw('fade-accel', v, { tau: 0.15 }); await t.until('law'); await page.click('#testMore'); await t.until('more'); await page.waitForTimeout(400); await t.snap('g-ask');
    await t.pen(WL.tableDrop(law, 2 * v)); await page.waitForTimeout(700); await t.snap('g-guess');
    assert.match(await page.textContent('#moreSay'), /cm off on average/); assert.equal(await page.textContent('#moreGo'), 'Live in it');
    await page.click('#moreAgain'); await t.pen(WL.tableDrop(law, 2 * v)); await page.click('#moreGo'); await t.result('basketball'); await t.next('early'); await t.result('car');
    assert.match(await page.textContent('#outSay'), /You said the fast car would stop too soon, and you were right/); assert.deepEqual(t.log.errors, []); await t.close();
  },
  async 'after the win: an unseen table, first idea and last idea, and a class code'(b, size) {
    const t = await open(b, size), { page } = t, Code = require('../app/code.js');
    await t.drawLaw('keep-steady', 2); await t.until('law'); await page.click('#live'); for (let i = 0; i < 3; i++) await t.next();
    await t.until('change'); assert.equal(Code.read(await page.textContent('#changeCode')).first, 'keep-steady');
    await page.click('#changeDraw'); await t.drawLaw('keep-accel', 2); await t.until('law'); await page.click('#live'); await t.rightTwice(); for (let i = 0; i < 3; i++) await t.next();
    await t.until('win'); assert.equal(await t.heading(), 'You drew our universe'); await page.click('[data-answer="b"]'); await page.click('#winMain'); await t.until('more'); await page.waitForTimeout(400); await t.snap('e-table');
    await t.pen(WL.tableDrop(WL.makeLaw('keep', 'accel'), 2, 80, { height: 1.568 })); await page.waitForTimeout(700); await t.snap('e-right'); assert.match(await t.heading(), /1\.4 times/);
    await page.click('#moreGo'); await t.until('end'); await page.waitForTimeout(400); await t.snap('e-end'); assert.equal(await t.heading(), 'You changed your universe');
    const c = Code.read(await page.textContent('#endCode')); assert.deepEqual([c.first, c.last, c.won, c.test], ['keep-steady', 'keep-accel', true, true]); assert.deepEqual(c.hidden, { weights: null, string: null });
    await page.fill('#why', '<b>x</b>'.repeat(40)); await page.click('#endMain'); await t.until('draw'); assert.deepEqual(t.log.errors, []); assert.ok(t.log.requests.every((u) => u.startsWith('file:') || u.startsWith('data:'))); await t.close();
  },
  async 'the class page reads a messy paste, shows a made-up class, and opens a universe'(b, size) {
    const t = await open(b, size), { page } = t; await page.goto(URL.replace('lab.html', 'class.html'));
    await page.fill('#codes', '<img src=x onerror=alert(1)> \u202e hello 1234-5678 '.repeat(300)); assert.match(await page.textContent('#found'), /No codes|mistyped/); assert.equal(await page.isVisible('#result'), false);
    await page.click('#sample'); await page.waitForTimeout(300); await t.snap('t-class'); assert.equal(await page.isVisible('#madeUp'), true); assert.match(await page.textContent('#found'), /24 students/);
    assert.equal(await page.locator('.student').count(), 24); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    const link = await page.getAttribute('.plan a', 'href'); await page.goto(URL.replace('lab.html', link)); await t.until('worlds'); assert.equal(await page.evaluate(() => document.body.dataset.world), link.split('.').pop());
    assert.deepEqual(t.log.errors, []); assert.ok(t.log.requests.every((u) => u.startsWith('file:') || u.startsWith('data:'))); await t.close();
  },
  async 'the How it works page reads drawings live and shows the results'(b, size) {
    const t = await open(b, size), { page } = t;
    await page.click('.inside'); await page.waitForFunction(() => document.getElementById('score') && document.getElementById('score').textContent, null, { timeout: 9000 }); await t.snap('i-inside');
    assert.match(await page.textContent('#demoSay'), /^It was The|^It was Our/); assert.equal(await page.locator('.bar-row').count(), 9);
    assert.equal(await page.evaluate(() => [...document.querySelectorAll('[data-n]')].filter((e) => !e.textContent).length), 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await page.click('#demoNext'); assert.equal(await page.textContent('#demoSay'), '');
    await page.locator('#dotsStage').scrollIntoViewIfNeeded(); await page.locator('#dotsStage').click({ position: { x: 8, y: 8 } }); assert.match(await page.textContent('#dotsSay'), /Our Universe: read right/);
    await page.click('.back'); await page.waitForFunction(() => window.__path && window.__path.S.step === 'drop'); assert.deepEqual(t.log.errors, []); assert.ok(t.log.requests.every((u) => u.startsWith('file:') || u.startsWith('data:'))); await t.close();
  },
  async 'nothing overflows sideways and buttons are big enough'(b, size) {
    const t = await open(b, size), { page } = t;
    const check = async (n) => { const bad = await page.evaluate(() => { const out = []; if (document.documentElement.scrollWidth > innerWidth) out.push('page scrolls sideways'); const p = document.getElementById('panel'); if (p.scrollWidth > p.clientWidth + 1) out.push('panel scrolls sideways'); for (const b of document.querySelectorAll('#panel button, #panel label')) { const r = b.getBoundingClientRect(); if (r.width && r.height < 43.5) out.push(`${b.textContent.trim()} is ${r.height.toFixed(0)}px tall`); } const main = [...document.querySelectorAll('.primary')].find((b) => b.offsetParent); if (main) { const r = main.getBoundingClientRect(); if (r.bottom > innerHeight + 1 || r.top < 0) out.push(`main button off screen: ${main.textContent}`); } return out; }); assert.deepEqual(bad, [], `${n}: ${bad}`); };
    await check('draw'); await page.click('[data-sample="cliff"]'); await t.until('flash'); await check('flash');
    await page.click('#find'); await t.until('law'); await check('law'); await page.click('#live'); await t.result('basketball'); await check('basketball');
    await t.next(); await t.result('car'); await check('car'); await t.next(); await t.result('moon'); await check('moon'); await t.next(); await t.until('change'); await check('change'); await t.close();
  },
};

(async () => {
  const browser = await pw.chromium.launch(), all = Object.keys(SIZES), jobs = [];
  for (const [name, fn] of Object.entries(tests)) for (const size of /full path|overflows/.test(name) ? all : ['laptop', 'phone']) if (ONLY.test(`${size}: ${name}`)) jobs.push({ name, size, fn });
  let failed = 0;
  const work = async () => { for (let j; (j = jobs.shift());) { try { await j.fn(browser, j.size); console.log(`ok   ${j.size}: ${j.name}`); } catch (e) { failed++; console.log(`FAIL ${j.size}: ${j.name}\n     ${String(e.stack).split('\n').slice(0, 9).join('\n     ')}`); } } };
  await Promise.all([1, 2, 3, 4].map(work));
  await browser.close();
  console.log(failed ? `${failed} failed` : 'all passed'); process.exit(failed ? 1 : 0);
})();
