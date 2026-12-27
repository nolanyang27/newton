/* The worlds. Each has a group, says what must be in view, and moves its parts to match the state.
   Meters as in INTERFACE.md; the visitor's motion is always at depth z = 0. */
import { THREE, TAU, mat, ink, place, drawn, clamp, ease, smooth, has, random, at, mesh, rod, box, ball, merge, figure, Tube, Balls, strobe, PEN, INK, PAPER } from './kit.js';
import land from './coast.js';
import { Shadows, Fan } from './why.js';

const TICK = 0.1;
const group = (...kids) => { const g = new THREE.Group(); g.add(...kids); return g; };
const pose = (o, x = 0, y = 0, z = 0) => { o.position.set(x, y, z); return o; };
const flat = (geo, m) => new THREE.Mesh(geo, m);
/** A flat patch of ground that shadows fall on. */
export function patch(geo, material) {
  const shade = new THREE.Mesh(geo, new THREE.ShadowMaterial({ color: INK, opacity: 0.3, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); shade.receiveShadow = true;
  return group(new THREE.Mesh(geo, material), shade);
}
/* ---------- lines and balls every table-like scene uses ---------- */
export class Marks {
  constructor(max = 70) {
    this.draw = new Tube(mat.line); this.fit = new Tube(mat.line); this.guess = new Tube(mat.flatInk); this.ghost = new Tube(mat.faint); this.fan = new Fan();
    this.mine = new Balls(max); this.ours = new Balls(max, true);
    this.group = group(this.draw.group, this.fit.group, this.guess.group, this.ghost.group, this.mine.group, this.ours.group, this.fan.group);
    this.ghost.group.traverse((o) => { o.castShadow = false; });
  }
  update(s, v, r, L, gap = TICK, place) {
    const px = 1 / v.k, running = has(s.run), t = s.t == null ? 1e9 : s.t;
    this.draw.set(s.drawing, v.pen * (running ? 0.42 : 0.9) * px);
    this.fit.set(running && s.fit, v.pen * 0.38 * px); this.guess.set(!running && s.fit, v.pen * 0.42 * px); // without a run it is Newton's guess
    this.ghost.set(s.ghost, v.pen * 0.5 * px);
    this.fan.set(s.fan, v.pen * 0.42 * px);
    this.mine.begin(); this.ours.begin();
    strobe(this.ours, s.real, t, gap, r * 0.95, place); strobe(this.mine, s.run, t, gap, r, place);
    const br = v.br * px;
    if (s.hover) this.mine.add(s.hover.x, s.hover.y, 0, br * 0.85);
    (s.beads || []).forEach((q, n) => {
      this.mine.add(q.x, q.y, 0, br);
      if (n === s.active) L.ring(q.x, q.y, 0, v.br + 8);
      if (s.world !== 'weights') L.text(String(n + 1), q.x, q.y, br, { size: v.br * 1.2, align: 'center', weight: 700, color: '#fff' });
    });
  }
  end() { this.mine.end(); this.ours.end(); }
}

/* ---------- table ---------- */
export class Table {
  constructor() {
    const R = 0.04;
    this.marks = new Marks();
    this.a = drawn(ball(1), mat.pen); this.b = drawn(ball(1), mat.ink);
    this.pathA = new Tube(mat.faint); this.pathB = new Tube(ink({ base: INK, dark: INK, opacity: 0.3 }));
    this.furniture = new THREE.Group(); this.tables = {}; this.why = new Shadows();
    this.group = group(this.furniture, this.why.group, this.marks.group, this.a, this.b, this.pathA.group, this.pathB.group);
    this.group.position.y = R; // the floor is where the ball's center stops, one radius up
    this.furniture.position.y = -R; this.size = 2.2; this.marks.mine.floor = -R; this.R = R;
  }
  /** A table of any height. */
  stand(H) {
    for (const k in this.tables) this.tables[k].visible = Number(k) === H;
    if (this.tables[H]) return;
    const top = H - this.R, leg = (x, z) => rod([x, 0.02, z], [x * 0.97 - 0.01, top - 0.04, z], 0.016);
    this.furniture.add(this.tables[H] = mesh(merge([box(0.66, 0.036, 0.46, 0.016, -0.33, top - 0.018, -0.12), leg(-0.58, 0.05), leg(-0.09, 0.05), leg(-0.58, -0.29), leg(-0.09, -0.29), rod([-0.58, 0.3, -0.29], [-0.09, 0.3, -0.29], 0.01), rod([-0.58, 0.3, -0.29], [-0.58, 0.3, 0.05], 0.01), rod([-0.09, 0.3, -0.29], [-0.09, 0.3, 0.05], 0.01)]), mat.ink));
  }
  view(s, v) {
    this.size = Math.max(2.2, v.span + 0.7);
    if (s.shadows && has(s.run)) return { yaw: -0.52, pitch: 0.3, sway: 0.04, pad: v.small ? 14 : 34, fit: [[-0.62, 0, 0], [v.wall + 0.02, 0, 0.28], [v.wall, v.H * 1.2 + 0.04, 0.28], [0, -0.03, 0.28]] };
    return s.phase === 'law' || s.phase === 'win' ? { yaw: -0.24, pitch: 0.13, sway: 0.05 } : { yaw: 0, pitch: 0.085, exact: true }; }
  update(s, v, L) {
    const r = Math.max(0.04, 9 / v.k), pr = Math.max(r, 13 / v.k), m = this.marks;
    m.mine.floor = m.ours.floor = (s.shadows ? 0.012 + v.pen / v.k : 0) - this.R; // room for the outline above the paper
    this.stand(v.H); m.update(s, v, r, L); this.why.update(s, v, L, this.R);
    const split = this.why.group.visible; // the two lights replace the sun for the ball itself
    for (const g of [m.mine.sets[0], m.fit.mesh, m.fit.a, m.fit.b, m.draw.mesh, m.draw.a, m.draw.b]) g.castShadow = !split; m.ours.sets[0].castShadow = !split;
    const pair = s.pair || [];
    [[this.a, this.pathA], [this.b, this.pathB]].forEach(([o, tube], n) => {
      const p = pair[n]; o.visible = Boolean(p); tube.set(p && p.path, 0.006);
      if (!p) return;
      const q = p.ball || p.path[0]; o.position.set(q.x, q.y, n * 0.001); o.scale.setScalar(pr);
      L.text(p.name, q.x, q.y, pr, { size: pr * v.k * 1.25, align: 'center', weight: 700, color: '#fff' });
    });
    if (!has(s.run) && !pair.length) {
      const q = s.ball || { x: 0, y: v.H }, ph = s.phase, roll = Math.min(r * 0.72, v.step * 0.42); // slow balls bunch up
      m.mine.add(q.x, q.y, 0, r);
      if (ph === 'intro' || ph === 'draw') for (let i = 1; i <= v.before; i++) if (q.x - i * v.step > -0.6 && q.y > v.H - 0.014) m.mine.add(q.x - i * v.step, s.drop ? q.y - r + roll : q.y - r * (0.18 + i * 0.12), 0, s.drop ? roll : r * (0.82 - i * 0.12));
      if (ph === 'draw' && !has(s.drawing) && !s.inking) {
        L.ring(q.x, q.y, 0, r * v.k + 11 + (s.calm ? 0 : 3 * Math.sin((s.clock || 0) * 3)));
        L.text('Start here', q.x, q.y, 0, { dy: -r * v.k - 32, size: v.small ? 16 : 20, align: 'center' });
      }
    }
    m.end();
  }
}

/* ---------- every universe still possible ---------- */
export class Universes {
  constructor() {
    this.max = 600;
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), ink({ dark: '#b9bccb' }), this.max);
    this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.mesh.count = 0;
    this.group = group(this.mesh); this.fates = null; this.m = new THREE.Matrix4(); this.v = new THREE.Vector3(); this.best = { i: 0, r: 0.02 };
  }
  update(s, v, dt, toPlane, colorOf, flood) {
    const U = s.universes, odds = s.odds;
    if (!has(U) || s.lawId) {
      // The law is known: the last universe standing grows into the flood, and the rest go.
      if (!this.fates || !s.lawId || s.calm || flood >= 1) { this.fates = this.last = null; this.group.visible = false; return; }
      this.fates.forEach((f, i) => { f.size = Math.max(0, f.size - dt * 3); const q = i === this.best.i ? this.best.r * (1 + 5 * flood) * (1 - flood) : f.size * this.best.r; this.mesh.getMatrixAt(i, this.m); this.v.setFromMatrixPosition(this.m); this.mesh.setMatrixAt(i, this.m.makeScale(q, q, q).setPosition(this.v)); });
      this.mesh.instanceMatrix.needsUpdate = true; this.last = this.best;
      return;
    }
    this.last = null;
    const n = Math.min(U.length, this.max), Z = -0.75;
    this.group.visible = true;
    if (!this.fates || this.fates.length !== n || this.of !== U) {
      this.of = U; this.fates = [];
      for (let i = 0; i < n; i++) { this.fates.push({ size: 0, fall: 0, wait: 0.05 + (U[i].side + U[i].fall) * 0.22 }); this.mesh.setColorAt(i, colorOf(U[i].lawId)); }
      this.mesh.instanceColor.needsUpdate = true; this.mesh.count = n;
    }
    const a = toPlane(v.L + 30, v.floor - 44, Z), low = 0.05, b = toPlane(v.R - 30, v.T + v.crowd, Z), r = Math.min(0.03 + 0 * v.k, Math.sqrt(Math.abs((b.x - a.x) * (b.y - a.y)) / n) * 0.29);
    let top = 0; for (let i = 1; i < n; i++) if (odds && odds[i] > odds[top]) top = i;
    this.best = { i: top, r };
    for (let i = 0; i < n; i++) {
      const f = this.fates[i], o = odds ? odds[i] : 0.35, out = o < 0.03, want = out ? 0 : 0.42 + 0.58 * Math.sqrt(o), at = v.spot(U[i]);
      if (s.calm) { f.size = want; f.fall = 0; }
      else if ((f.wait -= dt) > 0) f.size = 0;
      else if (out && f.size > 0.01) { f.fall += dt; f.size = Math.max(0, f.size - dt * 0.85); }
      else { f.fall = 0; f.size += (want - f.size) * Math.min(1, dt * 7); }
      const q = f.size > 0.01 ? f.size * r : 0, y0 = Math.max(a.y, low), y = y0 + (b.y - y0) * at.y - 2.6 * f.fall * f.fall;
      this.mesh.setMatrixAt(i, this.m.makeScale(q, q, q).setPosition(a.x + (b.x - a.x) * at.x, Math.max(y, q), Z + 0.45 * f.fall));
      if (i === top) Object.assign(this.best, { x: a.x + (b.x - a.x) * at.x, y, z: Z });
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/* ---------- basketball ---------- */
const HOOP = { x: 4.19, y: 3.05, rim: 0.23, clean: 0.11, board: 4.57 };
/** When a shot drops through the rim, the net catches it: the picture ends there. */
function goal(run) {
  for (let i = 1; run && i < run.length; i++) {
    const a = run[i - 1], b = run[i];
    if (a.y >= HOOP.y && b.y < HOOP.y) {
      const k = (a.y - HOOP.y) / (a.y - b.y), x = a.x + (b.x - a.x) * k, t = a.t + (b.t - a.t) * k;
      if (Math.abs(x - HOOP.x) > HOOP.clean) continue;
      return { goal: t, run: run.slice(0, i).concat([{ t, x, y: HOOP.y }, { t: t + 0.16, x: HOOP.x, y: HOOP.y - 0.55 }]) };
    }
  }
  return { goal: null, run };
}
export class Court {
  constructor() {
    const y = HOOP.y, x = HOOP.x;
    const slab = patch(box(7.6, 0.06, 5, 0.03, 1.9, 0, -0.1), place(0.36, 0.2));
    const line = (w, d, cx, cz) => box(w, 0.008, d, 0.003, cx, 0.033, cz);
    const ring = (r) => new THREE.RingGeometry(r - 0.025, r + 0.025, 64).rotateX(-Math.PI / 2).translate(0, 0.036, 0);
    const paint = flat(merge([line(0.05, 3.66, 0, 0), line(4.9, 0.05, 2.45, 1.83), line(4.9, 0.05, 2.45, -1.83), line(0.05, 4.6, 4.9, -0.1), ring(1.83)]), mat.white);
    this.group = group(slab, paint,
      mesh(figure([
        [0.075, [-0.45, 0.88, 0.09], [-0.34, 0.48, 0.1], [-0.42, 0.09, 0.1]], [0.075, [-0.45, 0.88, -0.09], [-0.62, 0.5, -0.1], [-0.76, 0.12, -0.1]],
        [0.125, [-0.44, 0.95, 0], [-0.42, 1.3, 0]], [0.055, [-0.41, 1.38, 0.13], [-0.16, 1.56, 0.12], [-0.1, 1.92, 0.05]], [0.055, [-0.41, 1.38, -0.13], [-0.25, 1.7, -0.12], [-0.16, 1.95, -0.05]]], [-0.47, 1.65, 0]), mat.ink),
      mesh(merge([rod([5.35, 0.03, 0], [5.35, y + 0.1, 0], 0.07), rod([5.35, y + 0.1, 0], [4.66, y + 0.45, 0], 0.05), box(0.5, 0.12, 0.7, 0.04, 5.35, 0.06, 0), rod([HOOP.board, y - 0.03, 0], [x + HOOP.rim, y, 0], 0.025),
        new THREE.TorusGeometry(HOOP.rim, 0.017, 10, 40).rotateX(Math.PI / 2).translate(x, y, 0)]), mat.ink));
    const bx = HOOP.board + 0.045, frame = (w, h, cy, t) => [[0, cy + h / 2, w, t], [0, cy - h / 2, w, t]].map(([z, cy2, len, th]) => box(0.05, th, len, 0.01, bx, cy2, z)).concat([-1, 1].map((q) => box(0.05, h, t, 0.01, bx, cy, q * w / 2)));
    this.board = drawn(box(0.03, 1.05, 1.8, 0.012, bx, 3.44, 0), mat.paper);
    this.group.add(this.board, mesh(merge([...frame(1.8, 1.05, 3.44, 0.045), ...frame(0.6, 0.45, 3.32, 0.035).map((g) => g.translate(-0.012, 0, 0))]), mat.ink));
    this.net = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0085, 0.0085, 1, 5), mat.white, 96);
    this.net.frustumCulled = false; this.net.castShadow = true; this.group.add(this.net);
    this.marks = new Marks(); this.group.add(this.marks.group);
    this.size = 6.6; this.o = new THREE.Object3D();
  }
  view(s, v) {
    return { yaw: v.small ? -0.4 : -0.46, pitch: 0.12, sway: 0.03, fit: [[-0.95, 0, 0], [5.5, 0, 0], [4.57, 4.0, 0], [2, 4.5, 0], [-0.6, 2.1, 0]] };
  }
  update(s, v, L) {
    const t = s.t == null ? 1e9 : s.t, mine = goal(s.run), theirs = goal(s.real), since = mine.goal == null ? -1 : t - mine.goal;
    let sway = 0, drop = 0;
    if (since >= 0) { const fade = Math.exp(-since * 4.5); sway = 0.13 * fade * Math.sin(since * 20); drop = 0.2 * fade; }
    const N = 12, R = 4, P = (i, j) => {
      const a = (i + j * 0.5) / N * TAU, k = j / R, r = HOOP.rim * (1 - 0.5 * k + 0.12 * k * k);
      return new THREE.Vector3(HOOP.x + Math.cos(a) * r + sway * k * k, HOOP.y - (0.43 + drop) * k, Math.sin(a) * r);
    };
    let n = 0;
    for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) for (const d of [0, -1]) {
      const a = P(i, j), b = P(i + d, j + 1), o = this.o;
      o.position.copy(a).lerp(b, 0.5); o.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, b.clone().sub(a).normalize()); o.scale.set(1, a.distanceTo(b), 1); o.updateMatrix();
      this.net.setMatrixAt(n++, o.matrix);
    }
    this.net.instanceMatrix.needsUpdate = true;
    const r = Math.max(0.12, 6.5 / v.k);
    this.marks.update({ ...s, run: mine.run, real: theirs.run, beads: null, drawing: null }, v, r, L);
    if (!has(s.run)) { const q = s.ball || { x: 0, y: 2.1 }; this.marks.mine.add(q.x, q.y, 0, r); }
    this.marks.end();
  }
}

/* ---------- cars ---------- */
function carShape() {
  const u = 0.044, S = new THREE.Shape(), P = (x, y) => [(x - 100) * u, y * u + 0.42];
  S.moveTo(...P(2, -4)); S.lineTo(...P(2, 18)); S.quadraticCurveTo(...P(2, 25), ...P(9, 26)); S.lineTo(...P(75, 26)); S.lineTo(...P(93, 22)); S.quadraticCurveTo(...P(100, 20), ...P(100, 13)); S.lineTo(...P(100, -4)); S.closePath();
  const T = new THREE.Shape();
  T.moveTo(...P(11, 25)); T.lineTo(...P(20, 44)); T.quadraticCurveTo(...P(22, 48), ...P(27, 48)); T.lineTo(...P(54, 48)); T.quadraticCurveTo(...P(60, 48), ...P(63, 44)); T.lineTo(...P(76, 25)); T.closePath();
  const ex = (shape, w, b) => new THREE.ExtrudeGeometry(shape, { depth: w - b * 2, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 4, curveSegments: 8 }).translate(0, 0, -(w - b * 2) / 2);
  const W = (a, z, d) => { const w = new THREE.Shape(); a.forEach((q, i) => w[i ? 'lineTo' : 'moveTo'](...P(...q))); w.closePath(); return new THREE.ExtrudeGeometry(w, { depth: d, bevelEnabled: false }).translate(0, 0, z); };
  const glass = [];
  for (const z of [0.735, -0.765]) glass.push(W([[17.5, 28], [25, 43], [39, 43], [39, 28]], z, 0.03), W([[43, 28], [43, 43], [57, 43], [68, 28]], z, 0.03));
  const pane = (x0, y0, x1, y1) => { const a = P(x0, y0), b = P(x1, y1), g = new THREE.BoxGeometry(Math.hypot(b[0] - a[0], b[1] - a[1]), 0.03, 1.2); return g.rotateZ(Math.atan2(b[1] - a[1], b[0] - a[0])).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0); };
  glass.push(pane(76.2, 27.5, 64.6, 44.6), pane(9.8, 27.5, 18.4, 44.4));
  return { body: merge([ex(S, 1.72, 0.09), ex(T, 1.5, 0.08)]), glass: merge(glass), lamps: merge([ball(0.1, ...P(98.5, 13), 0.55), ball(0.1, ...P(98.5, 13), -0.55)]), front: P(78, 0)[0], back: P(22, 0)[0] };
}
class Car {
  constructor(shape, real) {
    this.group = new THREE.Group(); this.wheels = []; this.group.scale.setScalar(1.45); // drawn a little large, measured at the front bumper
    const tyre = merge([new THREE.CylinderGeometry(0.35, 0.35, 0.24, 28).rotateX(Math.PI / 2)]), hub = merge([new THREE.CylinderGeometry(0.19, 0.19, 0.27, 20).rotateX(Math.PI / 2)]), spoke = merge([box(0.34, 0.05, 0.285, 0.01), box(0.05, 0.34, 0.285, 0.01)]);
    this.group.add(drawn(shape.body, real ? mat.paper : mat.pen), mesh(shape.glass, real ? mat.ink : mat.paper, false), mesh(shape.lamps, real ? mat.ink : mat.paper, false));
    for (const x of [shape.front, shape.back]) for (const z of [0.74, -0.74]) {
      const w = group(mesh(tyre, mat.ink), mesh(hub, mat.paper, false), mesh(spoke, mat.ink, false)); w.position.set(x, 0.36, z); this.wheels.push(w); this.group.add(w);
    }
  }
  set(x, z) { this.group.position.set(x, 0, z); for (const w of this.wheels) w.rotation.z = -x / 0.5; }
}
const LANES = [[0, -3.6], [-9, -12.6]], STOPS = [14, 55];
export class Road {
  constructor() {
    const shape = carShape(), road = (z) => patch(box(420, 0.05, 7.6, 0.02, 100, 0, z - 1.8), place(0.22, 0.2));
    const dash = [];
    for (const [n, [a]] of LANES.entries()) { for (let x = -40; x < 200; x += 5) dash.push(box(2.4, 0.01, 0.14, 0.004, x, 0.03, a - 1.8)); dash.push(box(420, 0.01, 0.12, 0.004, 100, 0.03, a + 1.85), box(420, 0.01, 0.12, 0.004, 100, 0.03, a - 5.45), box(0.6, 0.012, 7.3, 0.005, 0, 0.032, a - 1.8), box(0.6, 0.012, 7.3, 0.005, STOPS[n], 0.032, a - 1.8)); }
    this.group = group(road(0), road(-9), flat(merge(dash), mat.white));
    this.mine = [0, 1].map(() => new Car(shape)); this.ours = [0, 1].map(() => new Car(shape, true));
    this.skids = [0, 1].map(() => { const m = flat(new THREE.BoxGeometry(1, 0.012, 1.1).translate(0.5, 0, 0), new THREE.MeshBasicMaterial({ color: PEN })); this.group.add(m); return m; });
    for (const c of [...this.mine, ...this.ours]) this.group.add(c.group);
    this.size = 70; this.shadow = 60; this.landX = 30;
  }
  view(s, v) {
    const far = Math.max(16, ...(s.cars || []).map((c) => c.x), ...(s.realCars || []).map((c) => c.x));
    const x1 = Math.min(far + 7, 84), k = v.small ? 0.5 : 0.62;
    return { yaw: v.small ? 0.5 : 0.36, pitch: v.small ? 0.34 : 0.24, sway: 0, fit: [[v.small ? -17 : -13, 0, 2], [-11, 4, -12], [x1 * k, 0, 2.6], [x1, 4, -12], [x1, 0, 0]] };
  }
  update(s, v, L) {
    const cars = s.cars || [], size = v.small ? 13 : 17;
    cars.forEach((c, n) => {
      this.mine[n].set(Math.min(c.x, 400), LANES[n][0]); this.skids[n].position.set(0, 0.034, LANES[n][0]); this.skids[n].scale.x = clamp(c.x - 5.6, 0.001, 300);
      const real = s.realCars && s.realCars[n]; this.ours[n].group.visible = Boolean(real); if (real) this.ours[n].set(real.x, LANES[n][1]);
      if (c.x < 90) L.text(`${c.mph || (n ? 60 : 30)} mph`, Math.min(c.x, 400) - (n ? 3.2 : 7), n ? 4.7 : 1.5, LANES[n][0], { dx: n ? 0 : -9, dy: n ? size * -0.7 : 0, size: size * 1.1, align: n ? 'center' : 'right', weight: 700 });
    });
    const low = { dy: size * 0.9, size, align: 'center', weight: 700 };
    L.text('Brakes on', 0, 0, 2.6, low); L.text('14 m', 14, 0, 2.6, low); L.text('55 m', 55, 0, -6.6, low);
  }
}

/* ---------- Earth and Moon ---------- */
export function earthMesh(r) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 512); g.fillStyle = '#fff';
  for (const poly of land.split('|')) { const p = poly.split(' '); g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo((+p[i] + 180) / 360 * 1024, (90 - p[i + 1]) / 180 * 512); g.closePath(); g.fill(); }
  const map = new THREE.CanvasTexture(c); map.anisotropy = 4; map.wrapS = THREE.RepeatWrapping;
  const globe = mesh(new THREE.SphereGeometry(r, 64, 48), ink({ map, defines: { EARTH: 1 }, edge: 0.05 }));
  return { globe, group: group(globe, mesh(new THREE.SphereGeometry(r, 48, 32), mat.outline, false)) };
}
function moonShape() {
  const g = new THREE.IcosahedronGeometry(1, 20), p = g.attributes.position, r = random(5), holes = [], v = new THREE.Vector3();
  for (let i = 0; i < 30; i++) { const z = r() * 2 - 1, a = r() * TAU, q = Math.sqrt(1 - z * z); holes.push([new THREE.Vector3(q * Math.cos(a), q * Math.sin(a), z), 0.13 + 0.34 * r() ** 2]); }
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize(); let h = 0;
    for (const [c, w] of holes) { const d = Math.acos(clamp(v.dot(c), -1, 1)) / w; if (d < 1) h += w * 0.13 * (d * d - 1); else if (d < 1.45) h += w * 0.04 * (1.45 - d) / 0.45; }
    v.multiplyScalar(1 + h); p.setXYZ(i, v.x, v.y, v.z);
  }
  // Icosahedron corners are split; share normals by direction so craters look smooth.
  g.deleteAttribute('uv'); g.computeVertexNormals();
  const n = g.attributes.normal, sums = new Map(), key = (i) => `${Math.round(p.getX(i) * 4000)},${Math.round(p.getY(i) * 4000)},${Math.round(p.getZ(i) * 4000)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i), a = sums.get(k) || [0, 0, 0]; a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); sums.set(k, a); }
  for (let i = 0; i < p.count; i++) { const a = sums.get(key(i)), l = Math.hypot(...a) || 1; n.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); }
  return g;
}
export class Space {
  constructor() {
    this.earth = earthMesh(0.23); this.moon = drawn(moonShape(), mat.pen);
    this.marks = new Marks(60); this.trail = new Tube(mat.line, 240, 6); this.realTrail = new Tube(mat.flatInk, 240, 5);
    const r = random(12), stars = []; for (let i = 0; i < 90; i++) { const a = r() * TAU, d = 0.9 + r() * 3.6; stars.push(ball(0.012 + 0.022 * r() ** 3, Math.cos(a) * d * 1.3, Math.sin(a) * d * 0.9, -5 - r() * 3, 8)); }
    this.stars = flat(merge(stars), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9 }));
    this.plane = group(this.earth.group, this.moon, this.marks.group, this.trail.group, this.realTrail.group); this.plane.rotation.x = -0.72;
    this.fan = new Fan(); this.plane.add(this.fan.group);
    this.group = group(this.plane, this.stars); this.size = 3; this.space = true;
    this.earth.group.rotation.x = 1.13; this.earth.globe.rotation.y = 1.2;
  }
  view(s, v) {
    const c = Math.cos(0.72), z = Math.sin(0.72), fit = []; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, y = Math.sin(a) * 1.13; fit.push([Math.cos(a) * 1.13, y * c, -y * z]); }
    return { yaw: 0, pitch: 0, sway: 0, fit, centered: true, pad: v.small ? 8 : 26 };
  }
  update(s, v, L) {
    const t = s.t == null ? 1e9 : s.t, r = Math.max(0.075, 9 / v.k), size = v.small ? 13 : 16;
    let mine = s.run; // the bodies are drawn large, so a falling Moon stops where the drawings touch
    if (has(mine)) for (let i = 1; i < mine.length; i++) if (Math.hypot(mine[i].x, mine[i].y) < 0.29) { mine = mine.slice(0, i + 1); break; }
    if (s.fan !== this.fanOf) { this.fanOf = s.fan; this.fanRuns = has(s.fan) ? s.fan.map((run) => { const i = run.findIndex((q) => Math.hypot(q.x, q.y) < 0.29); return i < 0 ? run : run.slice(0, i + 1); }) : null; }
    this.fan.set(this.fanRuns, v.pen * 0.42 / v.k, -0.012);
    const m = this.marks; m.mine.begin(); m.ours.begin();
    const upto = (run) => { const a = run.filter((q) => q.t <= t); if (a.length < run.length) a.push(at(run, t)); return a; };
    this.trail.set(has(mine) ? upto(mine) : null, 0.007); this.realTrail.set(has(s.real) ? upto(s.real) : null, 0.0035);
    if (has(s.real)) { for (let q = 0; q < Math.min(t, s.real[s.real.length - 1].t); q += 2) { const p = at(s.real, q); m.ours.add(p.x, p.y, 0, r * 0.3, 0.3); } const p = at(s.real, t); m.ours.add(p.x, p.y, 0, r * 0.92, 0.1); }
    if (has(mine)) for (let q = 0; q < Math.min(t, mine[mine.length - 1].t); q += 2) { const p = at(mine, q); m.mine.add(p.x, p.y, 0, r * 0.32); }
    m.end();
    const p = has(mine) ? at(mine, t) : s.ball || { x: 1, y: 0 };
    this.moon.position.set(p.x, p.y, 0); this.moon.scale.setScalar(r); this.moon.rotation.z = Math.atan2(p.y, p.x);
    if (!s.calm) this.earth.globe.rotation.y = 1.2 + (s.clock || 0) * 0.12;
    if (s.label != null) L.text(`Day ${Math.floor(s.label)}`, 0, -0.23, 0.16, { dy: size * 1.9, size: size * 1.35, align: 'center', weight: 700 });
    L.corner('Sizes not to scale', size);
  }
}
