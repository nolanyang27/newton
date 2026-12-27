/* Walks the whole guided path in a real browser, the way a visitor would.
   node tests/path.js <folder for screenshots, or -> <filter, such as phone.*waits> */
'use strict';
const { execSync } = require('node:child_process'), path = require('node:path'), assert = require('node:assert/strict');
const { chromium } = require(path.join(execSync('npm root -g').toString().trim(), 'playwright'));
const URL = 'file://' + path.resolve(__dirname, '../app/index.html'), OUT = process.argv[2] && process.argv[2] !== '-' && process.argv[2], ONLY = new RegExp(process.argv[3] || '.');
const SIZES = { laptop: { viewport: { width: 1366, height: 768 } }, phone: { viewport: { width: 390, height: 844 }, hasTouch: true }, small: { viewport: { width: 1024, height: 600 } } };
// Drawings, as x in meters and y as a share of the table's height. s runs from 0 to 1.
const SHAPES = {
  right: (s) => [0.7 * s, 1 - s * s], stops: (s) => [0.01 * s, 1 - s], steady: (s) => [0.7 * s, 1 - s], swoop: (s) => [0.9 * s, (1 - s) ** 2],
  runsout: (s) => [0.6 * (1 - (1 - s) ** 2.2), 1 - s ** 2.2], waits: (s) => (s < 0.35 ? [1.2 * s, 1] : [1.2 * s, 1 - ((s - 0.35) / 0.65) ** 1.6]),
};
const H = 0.784, tests = [], test = (name, run) => ONLY.test(name) && tests.push([name, run]);

async function open(browser, size, hash = '', more = {}) {
  const page = await browser.newPage({ ...SIZES[size], ...more }), errors = []; let shot = 0;
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(URL + hash); await page.waitForFunction(() => window.__path && window.__path.S.goal && document.fonts.status === 'loaded');
  const settle = () => page.waitForTimeout(850); await settle();
  const t = {
    page, errors, settle, read: () => page.evaluate(() => ({ ask: document.getElementById('ask').textContent, say: document.getElementById('say').textContent, step: window.__path.S.step, idea: window.__path.S.read && window.__path.S.read.idea })),
    snap: async (name) => { if (OUT) await page.screenshot({ path: path.join(OUT, `${size}-${name}-${shot++}.png`) }); },
    drag: async (pts) => { // world points
      const at = await page.evaluate((q) => q.map((p) => [window.__path.X(p.x), window.__path.Y(p.y) - (p.up ? window.__path.ballR() : 0)]), pts);
      await page.mouse.move(...at[0]); await page.mouse.down(); for (const p of at.slice(1)) await page.mouse.move(...p, { steps: 3 }); await page.mouse.up();
    },
    draw: (shape, wide = 1) => t.drag(Array.from({ length: 31 }, (_, i) => { const [x, y] = SHAPES[shape](i / 30); return { x: x * wide, y: y * H - (i === 30 ? 0.03 : 0), up: true }; })),
    pull: async (dx, dy) => { const a = await page.evaluate(() => window.__path.S.scene.tool.at()); await t.drag([a, { x: a.x + dx, y: a.y + dy }]); },
    go: async () => { await page.waitForTimeout(400); await page.click('#go', { timeout: 6000 }); await settle(); },
    scene: () => page.evaluate(() => { const { kind, put, truth, from, r } = window.__path.S.scene; return { kind, put, truth, from, r }; }),
    mark: async (off) => { const m = await t.scene(), at = (v) => (m.kind === 'floor' ? { x: v, y: 0 } : { x: 1.2, y: v, up: true }); await t.drag([at(m.put), at(m.truth + off)]); await t.go(); },
    /** Nothing may sit on top of the words, and every button must be on the screen. */
    tidy: async () => { const bad = await page.evaluate(() => { const a = document.getElementById('panel').getBoundingClientRect(), b = [...document.querySelectorAll('#actions button, #actions a')].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect()); return b.some((r) => r.top < a.bottom || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth) || document.documentElement.scrollWidth > innerWidth; }); assert.equal(bad, false, 'words and buttons overlap or leave the screen'); },
  };
  return t;
}

/** The whole path. slips: give one wrong answer in every lesson first. Without it, every answer after the first line is right. */
async function whole(t, shape, slips = true) {
  const is = async (step) => { const r = await t.read(); assert.equal(r.step, step, r.ask); await t.tidy(); await t.snap(step); }, got = async (re) => { const r = await t.read(); assert.match(r.ask, re); await t.tidy(); };
  await is('drop'); await t.draw(shape); await t.settle(); if (OUT) { await t.snap('reading'); } await t.page.waitForSelector('#go', { timeout: 6000 }); await t.settle(); assert.equal((await t.read()).idea, shape); assert.match(await t.page.textContent('#note'), /% sure/); await t.tidy(); await t.snap('compare'); await t.go();
  if (shape !== 'right') { await got(/^Then /); await t.page.waitForTimeout(700); await t.snap('what-if'); await t.go(); }
  await is('apart'); const place = async (dx, dy) => { const m = await t.scene(); await t.drag([{ ...m.put, up: true }, { x: m.truth.x + dx, y: m.truth.y + dy, up: true }]); await t.snap('apart-put'); await t.go(); };
  if (slips) { await place(-0.12, 0); await got(/^Down is right/); await t.go(); assert.equal((await t.read()).step, 'apart', 'a wrong answer must not open the next step'); await place(0, 0.15); await got(/^Forward is right/); await t.snap('apart-told'); await t.go(); }
  await place(0, 0); await got(/^You got it/); await t.snap('apart-told'); await t.go();
  await is('race'); if (slips) for (const pick of ['drop', 'fast', 'fast']) { await t.page.click(`[data-choice="${pick}"]`); await t.settle(); await got(/^They all/); await t.go(); assert.equal((await t.read()).step, 'race', 'only a right answer opens the next step'); await t.snap('race'); } await t.page.click('[data-choice="same"]'); await t.settle(); await got(/^You got it/); await t.snap('race-told'); await t.go();
  await is('lunar'); if (slips) { await t.draw('right', 0.63); await t.settle(); await got(/farther/); await t.go(); } await t.draw('right', 1.08 / 0.7); await t.settle(); await got(/^You got it/); await t.snap('lunar-told'); assert.equal(await t.page.isVisible('#note'), shape !== 'right'); await t.go();
  await is('shot'); if (slips) { await t.pull(0.9, 0); await t.go(); await got(/push/); await t.snap('shot-told'); await t.go(); } await t.pull(0, -0.9); await t.go(); await got(/^You got it/); await t.snap('shot-told'); await t.go();
  await is('car'); { const m = await t.scene(); if (slips) { await t.pull(m.truth / 2, 0); await t.go(); await got(/^Not twice/); await t.page.waitForTimeout(1500); await t.snap('car-told'); await t.go(); } const n = await t.scene(); await t.pull(n.truth, 0); await t.snap('car-put'); await t.go(); await got(/^You got it/); await t.snap('car-told'); await t.go(); }
  await is('orbit'); const said = (re) => t.page.waitForFunction((r) => new RegExp(r).test(document.getElementById('ask').textContent), re, { timeout: 9000 });
  if (slips) { await t.pull(0.45, 0); await t.go(); await said('landed'); await t.settle(); await t.snap('orbit-landed'); } await t.pull(0.95, 0); await t.go(); await said('never lands'); await t.snap('orbit-told'); await t.go();
  if (slips) { await t.page.click('[data-choice="none"]'); await t.settle(); await got(/straight/); await t.go(); } { const m = await t.scene(), k = 0.7 / m.r; await t.pull(-m.from.x * k, (1.68 - m.from.y) * k); await t.go(); await got(/^You got it/); await t.snap('pull-told'); await t.go(); }
  await is('tricks'); let wrong = slips;
  for (let i = 0; i < 3 && (await t.read()).step === 'tricks'; i++) {
    const m = await t.scene(); await t.snap('trick');
    if (m.kind === 'weights') { const a = m.put; await t.pull(0, wrong ? -a * 0.3 : -a); await t.go(); }
    if (m.kind === 'runner') await t.drag(Array.from({ length: 16 }, (_, k) => ({ x: wrong ? 0.01 : 1.5 * k / 15, y: 1.225 * (1 - (k / 15) ** 2) - (k === 15 ? 0.05 : 0) })));
    if (m.kind === 'string') await t.drag(Array.from({ length: 16 }, (_, k) => { const a = k / 15; return wrong ? { x: Math.cos(a * 1.2), y: 1.2 + Math.sin(a * 1.2) } : { x: 1, y: 1.2 + 1.1 * a }; }));
    await t.page.waitForTimeout(1300); const r = await t.read(); assert.equal(/^You got it/.test(r.ask), !wrong, `${m.kind}: ${r.ask}`); await t.snap('trick-told'); await t.tidy(); wrong = false; await t.go();
  }
  await is('open'); assert.match((await t.read()).ask, shape === 'right' ? /right from the start/ : /started with the red/);
}

for (const size of ['laptop', 'phone']) for (const shape of Object.keys(SHAPES)) test(`${size}: whole path, first line ${shape}`, async (b) => {
  const t = await open(b, size); await whole(t, shape);
  const code = await t.page.textContent('#code'); const { read } = require('../app/code.js'), c = read(code.split(': ')[1]);
  assert.equal(c.first, { right: 'keep-accel', stops: 'quit-accel', runsout: c.first, waits: 'keep-wait', steady: 'keep-steady', swoop: 'grow-steady' }[shape]); assert.equal(Object.values(c.hidden).filter(Boolean).length, 1); assert.equal(c.test, false, 'the Moon table took a second try');
  await t.page.click('.rail li:nth-child(5) button'); await t.settle(); assert.equal((await t.read()).step, 'shot'); assert.deepEqual(t.errors, []);
});
test('small laptop: whole path fits, every answer right after the first line', async (b) => { const t = await open(b, 'small'); await whole(t, 'runsout', false); assert.deepEqual(t.errors, []); });
const WORLDS = [['Low gravity', (s) => [1.3 * s, H * (1 - s * s)]], ['High gravity', (s) => [0.35 * s, H * (1 - s * s)]], ['No gravity', (s) => [1.95 * s, H]], ['Upside-down gravity', (s) => [1.2 * s, H + 0.7 * s * s]], ['Sideways gravity', (s) => [0.5 * Math.sin(3 * s) - 0.05 * s, H * (1 - s * s)]], ['Thick air', (s) => [0.5 * (1 - Math.exp(-4 * s)), H * (1 - s ** 1.8)]], ['Late gravity', (s) => (s < 0.35 ? [1.5 * s, H] : [1.5 * s, H * (1 - ((s - 0.35) / 0.65) ** 1.7)])]];
for (const size of ['laptop', 'phone', 'small']) test(`${size}: draw your own universe, seven kinds, then a scribble`, async (b) => {
  const t = await open(b, size); await t.page.evaluate(() => window.__path.start('open')); await t.settle(); assert.equal(await t.page.locator('#actions button:visible').count(), 1); await t.page.click('#go'); await t.settle(); assert.match((await t.read()).ask, /own universe/); await t.snap('universe');
  const go = (f) => t.drag(Array.from({ length: 31 }, (_, i) => { const [x, y] = f(i / 30); return { x, y, up: true }; }));
  for (const [i, [name, f]] of WORLDS.entries()) {
    await go(f); await t.page.waitForSelector('#go', { timeout: 6000 }); await t.settle(); const title = (await t.read()).ask; assert.ok(title.startsWith(name), title); await t.tidy(); await t.page.waitForTimeout(900); await t.snap('universe'); assert.equal(await t.page.locator('#actions button:visible').count(), 1);
    assert.equal(/: (over |)[\d.]+ times Earth/.test(title), !/^(No gravity|Thick)/.test(name)); const turn = () => t.page.waitForFunction(() => window.__path.S.scene.kind === 'leap' && window.__path.S.act === 'drag', null, { timeout: 12000 }); await turn(); assert.match(await t.page.textContent('#note'), /Your turn/);
    await t.settle(); await t.pull(0.62, 0.62); await t.page.waitForTimeout(700); await t.snap('jump'); await turn(); const said = await t.page.textContent('#note'); assert.match(said, { 'High gravity': /^Splash\. On Earth, the same jump makes it/, 'Low gravity': /^You made it/, 'No gravity': /never coming down/, 'Upside-down gravity': /never coming down/, 'Late gravity': /^You made it/, 'Thick air': /^Splash/, 'Sideways gravity': /side you started from/ }[name]); await t.settle(); await t.tidy(); await t.snap('jumped');
    await t.go(); assert.match(await t.page.textContent('#note'), new RegExp(`found ${i + 1} of 7`));
  }
  assert.match((await t.read()).say, /found them all/); await go((s) => [0.5 * s + 0.35 * Math.sin(6.28 * s), H - 0.3 * s + 0.24 * (1 - Math.cos(6.28 * s))]); await t.settle(); assert.match((await t.read()).ask, /No gravity does that/); assert.deepEqual(t.errors, []);
});
test('laptop: later steps are locked until the end', async (b) => { const t = await open(b, 'laptop'); assert.equal(await t.page.locator('.rail button').count(), 0); assert.equal(await t.page.locator('.rail .locked').count(), 8); assert.equal(await t.page.locator('button:visible').count(), 0); });
for (const [name, path, says] of [['zigzag', Array.from({ length: 25 }, (_, i) => ({ x: i % 2 ? 0.7 : 0.05, y: 0.78 - i * 0.034 })), /too messy/], ['stops in the air', [{ x: 0, y: H }, { x: 0.3, y: 0.6 }], /Where does it go/], ['tap', [{ x: 0, y: H }], /Where does it go/], ['up and away', [{ x: 0, y: H }, { x: 0.3, y: 1 }, { x: 0.9, y: 1.1 }], /Where does it go/]])
  test(`laptop: a scribble doesn't count: ${name}`, async (b) => { const t = await open(b, 'laptop'); await t.drag(path.map((p) => ({ ...p, up: true }))); await t.settle(); const r = await t.read(); assert.match(r.ask, says); assert.equal(await t.page.isVisible('#go'), false); assert.deepEqual(t.errors, []); });
test('laptop: keyboard only', async (b) => {
  const t = await open(b, 'laptop'), key = async (k, n) => { for (let i = 0; i < n; i++) await t.page.keyboard.press(k); }; await t.page.focus('#stage');
  for (let i = 0; i < 40 && await t.page.evaluate(() => window.__path.S.act === 'drag'); i++) { await key('ArrowRight', 1); await key('ArrowDown', 1 + (i > 6) + (i > 12)); }
  await t.page.waitForSelector('#go'); assert.ok((await t.read()).idea);
  await t.page.evaluate(() => window.__path.start('shot')); await t.settle(); await t.page.focus('#stage'); await key('ArrowDown', 3); await t.page.focus('#go'); await key('Enter', 1); await t.settle(); assert.match((await t.read()).ask, /^You got it/); assert.deepEqual(t.errors, []);
});
test('laptop: the jump by keyboard, and jumping again', async (b) => {
  const t = await open(b, 'laptop', '#universe'); await t.drag(Array.from({ length: 31 }, (_, i) => { const [x, y] = WORLDS[0][1](i / 30); return { x, y, up: true }; })); const turn = () => t.page.waitForFunction(() => window.__path.S.scene.kind === 'leap' && window.__path.S.act === 'drag', null, { timeout: 12000 });
  for (const n of [1, 5]) { await turn(); await t.page.focus('#stage'); for (let i = 0; i < n; i++) { await t.page.keyboard.press('ArrowRight'); await t.page.keyboard.press('ArrowUp'); } await t.page.keyboard.press('Enter'); await turn(); assert.match(await t.page.textContent('#note'), n === 1 ? /^Splash\. Jump harder/ : /^You made it/); } assert.deepEqual(t.errors, []);
});
test('phone: reduced motion shows each answer without playing it', async (b) => { const t = await open(b, 'phone', '', { reducedMotion: 'reduce' }); await t.draw('runsout'); await t.page.waitForSelector('#go'); await t.settle(); await t.snap('still'); await t.go(); await t.snap('still'); assert.deepEqual(t.errors, []); });
test('laptop: the reading narrows 400 ways down as it sees more of the line', async (b) => { const t = await open(b, 'laptop'); await t.draw('waits'); const f = await t.page.evaluate(() => window.__path.S.scene.frames.map((x) => x.fit)); assert.ok(f[0] > 60 && f.at(-1) < f[0] / 3, f.join(' ')); await t.page.waitForSelector('#go'); assert.deepEqual(t.errors, []); });

(async () => {
  let failed = 0;
  await Promise.all([0, 1, 2].map(async () => { while (tests.length) { const [name, run] = tests.shift(); const browser = await chromium.launch(); try { await run(browser); console.log('ok  ', name); } catch (e) { failed++; console.log('FAIL', name, '\n    ', e.message.split('\n').slice(0, 6).join(' ').slice(0, 400)); } await browser.close(); } }));
  console.log(failed ? `${failed} failed` : 'all passed'); process.exit(failed ? 1 : 0);
})();
