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

/** The whole path. Each lesson gets one wrong answer first, then right ones. */
async function whole(t, shape) {
  const is = async (step) => { const r = await t.read(); assert.equal(r.step, step, r.ask); await t.tidy(); await t.snap(step); };
  await is('drop'); await t.draw(shape); await t.settle(); assert.equal((await t.read()).idea, shape); await t.tidy(); await t.snap('compare'); await t.go();
  if (shape !== 'right') { assert.match((await t.read()).ask, /^Then /); await t.page.waitForTimeout(700); await t.snap('what-if'); await t.go(); }
  for (const step of ['steady', 'waits'].includes(shape) ? ['down', 'forward'] : ['forward', 'down']) {
    await is(step); await t.mark(step === 'forward' ? -0.09 : 0.1); assert.doesNotMatch((await t.read()).ask, /^Yes/); await t.go();
    assert.equal((await t.read()).step, step, 'a wrong answer must not open the next step'); await t.mark(0); assert.match((await t.read()).ask, /got/); await t.snap(step); await t.go();
  }
  await is('both'); await t.page.click('[data-choice="drop"]'); await t.settle(); await t.go(); await t.page.click('[data-choice="same"]'); await t.settle(); await t.go();
  await is('again'); await t.draw('right', 1); await t.settle(); assert.match((await t.read()).ask, /farther/); await t.go(); await t.draw('right', 1.04 / 0.7); await t.settle(); await t.go();
  await is('shot'); await t.pull(0.9, 0); await t.go(); await t.tidy(); assert.match((await t.read()).ask, /push/); await t.go(); await t.pull(0, -0.9); await t.go(); await t.go();
  await is('car'); { const m = await t.scene(); await t.pull(m.truth / 2 - m.put, 0); await t.go(); assert.match((await t.read()).ask, /doubled/); await t.snap('car'); await t.go(); const n = await t.scene(); await t.pull(n.truth - n.put, 0); await t.go(); await t.go(); }
  await is('moon'); await t.pull(0.45, 0); await t.go(); await t.page.waitForFunction(() => /landed/.test(document.getElementById('ask').textContent)); await t.go();
  await t.pull(0.95, 0); await t.go(); await t.page.waitForFunction(() => /never lands/.test(document.getElementById('ask').textContent), null, { timeout: 9000 }); await t.snap('orbit'); await t.go();
  await t.page.click('[data-choice="none"]'); await t.settle(); assert.match((await t.read()).ask, /straight/); await t.go();
  { const m = await t.scene(), k = 0.7 / m.r; await t.pull(-m.from.x * k, (1.68 - m.from.y) * k); await t.go(); assert.match((await t.read()).ask, /^Yes/); await t.go(); assert.match((await t.read()).ask, /falling ball/); await t.go(); }
  await is('tricks'); let wrong = true;
  for (let i = 0; i < 6; i++) {
    const m = await t.scene(), { ask } = await t.read(); if (/Nothing left/.test(ask)) break; await t.snap('trick');
    if (m.kind === 'weights') { const a = m.put; await t.pull(0, wrong ? -a * 0.3 : -a); await t.go(); }
    if (m.kind === 'runner') await t.drag(Array.from({ length: 16 }, (_, k) => ({ x: wrong ? 0.01 : 1.5 * k / 15, y: 1.225 * (1 - (k / 15) ** 2) - (k === 15 ? 0.05 : 0) })));
    if (m.kind === 'string') await t.drag(Array.from({ length: 16 }, (_, k) => { const a = k / 15; return wrong ? { x: Math.cos(a * 1.2), y: 1.2 + Math.sin(a * 1.2) } : { x: 1, y: 1.2 + 1.1 * a }; }));
    await t.page.waitForTimeout(1300); const r = await t.read(); assert.equal(/^Yes/.test(r.ask), !wrong, `${m.kind}: ${r.ask}`); await t.snap('trick-told'); await t.tidy(); wrong = false; await t.go();
  }
  await t.go(); await is('open'); assert.match((await t.read()).ask, shape === 'right' ? /right from your first/ : /started with the red/);
}

for (const size of ['laptop', 'phone']) for (const shape of Object.keys(SHAPES)) test(`${size}: whole path, first line ${shape}`, async (b) => {
  const t = await open(b, size); await whole(t, shape);
  const code = await t.page.textContent('#code'); const { read } = require('../app/code.js'), c = read(code.split(': ')[1]);
  assert.equal(c.first, { right: 'keep-accel', stops: 'quit-accel', runsout: c.first, waits: 'keep-wait', steady: 'keep-steady', swoop: 'grow-steady' }[shape]); assert.equal(Object.values(c.hidden).filter(Boolean).length, 1);
  await t.page.click('.rail li:nth-child(6) button'); await t.settle(); assert.equal((await t.read()).step, 'shot'); assert.deepEqual(t.errors, []);
});
test('small laptop: whole path fits', async (b) => { const t = await open(b, 'small'); await whole(t, 'runsout'); assert.deepEqual(t.errors, []); });
test('laptop: the lab opens in the universe of their first line', async (b) => {
  const t = await open(b, 'laptop'); await t.draw('steady'); await t.settle(); await t.page.evaluate(() => window.__path.start('open')); await t.settle(); await t.page.click('#go'); await t.page.waitForURL(/lab\.html#keep-steady/); await t.page.waitForTimeout(1200);
  assert.equal(await t.page.evaluate(() => document.body.dataset.world), 'basketball'); assert.deepEqual(t.errors, []);
});
test('laptop: later steps are locked until the end', async (b) => { const t = await open(b, 'laptop'); assert.equal(await t.page.locator('.rail button').count(), 0); assert.equal(await t.page.locator('.rail .locked').count(), 9); assert.equal(await t.page.locator('button:visible').count(), 0); });
for (const [name, path, says] of [['zigzag', Array.from({ length: 25 }, (_, i) => ({ x: i % 2 ? 0.7 : 0.05, y: 0.78 - i * 0.034 })), /all over the place/], ['stops in the air', [{ x: 0, y: H }, { x: 0.3, y: 0.6 }], /Where does it go/], ['tap', [{ x: 0, y: H }], /Where does it go/], ['up and away', [{ x: 0, y: H }, { x: 0.3, y: 1 }, { x: 0.9, y: 1.1 }], /Where does it go/]])
  test(`laptop: a scribble doesn't count: ${name}`, async (b) => { const t = await open(b, 'laptop'); await t.drag(path.map((p) => ({ ...p, up: true }))); await t.settle(); const r = await t.read(); assert.match(r.ask, says); assert.equal(await t.page.isVisible('#go'), false); assert.deepEqual(t.errors, []); });
test('laptop: keyboard only', async (b) => {
  const t = await open(b, 'laptop'), key = async (k, n) => { for (let i = 0; i < n; i++) await t.page.keyboard.press(k); }; await t.page.focus('#stage');
  for (let i = 0; i < 40 && await t.page.evaluate(() => window.__path.S.act === 'drag'); i++) { await key('ArrowRight', 1); await key('ArrowDown', 1 + (i > 6) + (i > 12)); }
  await t.settle(); assert.ok((await t.read()).idea);
  await t.page.evaluate(() => window.__path.start('shot')); await t.settle(); await t.page.focus('#stage'); await key('ArrowDown', 3); await t.page.focus('#go'); await key('Enter', 1); await t.settle(); assert.match((await t.read()).ask, /^Yes/); assert.deepEqual(t.errors, []);
});
test('phone: reduced motion shows each answer without playing it', async (b) => { const t = await open(b, 'phone', '', { reducedMotion: 'reduce' }); await t.draw('runsout'); await t.settle(); await t.snap('still'); await t.go(); await t.snap('still'); assert.deepEqual(t.errors, []); });
test('laptop: how it read the line opens and closes', async (b) => { const t = await open(b, 'laptop'); await t.draw('waits'); await t.settle(); await t.page.click('#how'); assert.equal(await t.page.isVisible('#know'), true); assert.equal(await t.page.locator('#bars li').count(), 3); await t.page.click('#knowClose'); assert.equal(await t.page.isVisible('#know'), false); });

(async () => {
  let failed = 0;
  await Promise.all([0, 1, 2].map(async () => { while (tests.length) { const [name, run] = tests.shift(); const browser = await chromium.launch(); try { await run(browser); console.log('ok  ', name); } catch (e) { failed++; console.log('FAIL', name, '\n    ', e.message.split('\n').slice(0, 6).join(' ').slice(0, 400)); } await browser.close(); } }));
  console.log(failed ? `${failed} failed` : 'all passed'); process.exit(failed ? 1 : 0);
})();
