/* The question scenes, and the worlds that break when a hidden rule is wrong. */
import { THREE, TAU, mat, ink, place, drawn, clamp, ease, has, random, at, mesh, rod, box, ball, merge, figure, Tube, Balls, INK, PEN, PAPER } from './kit.js';
import { drop } from './place.js';
import { Marks, earthMesh, patch } from './places.js';

const group = (...kids) => { const g = new THREE.Group(); g.add(...kids); return g; };
const flat = (geo, m) => new THREE.Mesh(geo, m);
const pulse = (s) => (s.calm ? 0 : 3 * Math.sin((s.clock || 0) * 3));

/* ---------- someone on a skateboard lets go of a ball ---------- */
export class Rider {
  constructor() {
    const wheel = (x, z) => new THREE.CylinderGeometry(0.05, 0.05, 0.05, 16).rotateX(Math.PI / 2).translate(x, 0.05, z);
    const deck = merge([box(0.62, 0.035, 0.24, 0.016, 0, 0.13, 0), box(0.16, 0.035, 0.23, 0.016).rotateZ(0.38).translate(0.36, 0.155, 0), box(0.16, 0.035, 0.23, 0.016).rotateZ(-0.38).translate(-0.36, 0.155, 0)]);
    this.board = group(drawn(deck, mat.paper), mesh(merge([wheel(0.23, 0.08), wheel(0.23, -0.08), wheel(-0.23, 0.08), wheel(-0.23, -0.08)]), mat.ink));
    const body = (arm) => figure([
      [0.065, [-0.02, 0.8, 0.02], [0.15, 0.48, 0.05], [0.18, 0.22, 0.02]], [0.065, [-0.02, 0.8, -0.03], [-0.22, 0.5, -0.03], [-0.2, 0.22, 0]],
      [0.11, [0, 0.9, 0], [0.06, 1.2, 0]], [0.05, [0.08, 1.27, 0.1], [0.24, 1.08, 0.11], arm], [0.05, [0.04, 1.27, -0.11], [-0.17, 1.06, -0.18], [-0.32, 1.13, -0.22]]], [0.1, 1.55, 0]);
    this.hold = mesh(body([0.4, 1.15, 0.03]), mat.ink); this.open = mesh(body([0.4, 1.22, 0.08]), mat.ink);
    this.rider = group(this.board, this.hold, this.open);
    this.marks = new Marks(); this.group = group(this.rider, this.marks.group); this.size = 3.6;
  }
  view(s) { return has(s.run) ? { yaw: -0.3, pitch: 0.13, sway: 0.04 } : { yaw: 0, pitch: 0.085, exact: true }; }
  update(s, v, L) {
    const x = s.rider ? s.rider.x : 0, r = Math.max(0.05, 9 / v.k);
    this.rider.position.x = x - 0.42; this.hold.visible = x <= 0.001; this.open.visible = !this.hold.visible;
    this.marks.update({ ...s, beads: null }, v, r, L);
    if (!has(s.run)) {
      const q = s.ball || { x: 0, y: 1.225 }; this.marks.mine.add(q.x, q.y, 0, r);
      if (s.ball && Math.abs(q.x) < 0.001 && !has(s.drawing) && !s.inking) L.ring(q.x, q.y, 0, r * v.k + 11 + pulse(s));
    }
    this.marks.end();
  }
}

/* ---------- two iron balls, one heavy, one light ---------- */
export class Weights {
  constructor() {
    const grip = (x, r) => [rod([x - r - 0.05, 5.02, -0.02], [x - r - 0.02, 4.8, -0.02], 0.03), rod([x + r + 0.05, 5.02, -0.02], [x + r + 0.02, 4.8, -0.02], 0.03), box(r * 2 + 0.3, 0.09, 0.3, 0.03, x, 5.06, -0.1)];
    const frame = merge([rod([-1.7, 0, -0.5], [-1.7, 5.25, -0.5], 0.06), rod([1.7, 0, -0.5], [1.7, 5.25, -0.5], 0.06), rod([-1.7, 5.25, -0.5], [1.7, 5.25, -0.5], 0.06), rod([-0.7, 5.25, -0.5], [-0.7, 5.08, -0.12], 0.035), rod([0.7, 5.25, -0.5], [0.7, 5.08, -0.12], 0.035), box(0.6, 0.08, 1.2, 0.03, -1.7, 0.04, -0.5), box(0.6, 0.08, 1.2, 0.03, 1.7, 0.04, -0.5), ...grip(-0.7, 0.2), ...grip(0.7, 0.08)]);
    this.heavy = mesh(ball(0.2, 0, 0, 0, 40), mat.ink); this.light = drawn(ball(1, 0, 0, 0, 32), mat.pen);
    const lane = []; for (const x of [-0.7, 0.7]) for (let y = 0.15; y < 4.6; y += 0.24) lane.push(box(0.022, 0.1, 0.022, 0.008, x, y, -0.35));
    this.lanes = mesh(merge(lane), mat.flatInk, false);
    this.marks = new Marks(6); this.group = group(mesh(frame, mat.ink), this.heavy, this.light, this.lanes, this.marks.group); this.size = 6;
  }
  view(s) { return s.light ? { yaw: 0.22, pitch: 0.1, sway: 0.03 } : { yaw: 0, pitch: 0.07, exact: true }; }
  update(s, v, L) {
    const h = s.heavy || { x: -0.7, y: 4.9 }, r = Math.max(0.08, 9 / v.k), size = v.small ? 14 : 18;
    this.heavy.position.set(h.x, Math.max(h.y, 0.2), 0);
    this.light.visible = Boolean(s.light) || (!has(s.beads) && !s.hover);
    const q = s.light || { x: 0.7, y: 4.9 }; this.light.position.set(q.x, Math.max(q.y, r), 0); this.light.scale.setScalar(r);
    this.marks.update(s, v, r, L); this.marks.end();
    L.text('Heavy', -0.7, 5.6, -0.5, { size, align: 'center' }); L.text('Light', 0.7, 5.6, -0.5, { size, align: 'center' });
  }
}

/* ---------- a ball on a string, from above ---------- */
export class StringBoard {
  constructor() {
    this.back = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), ink({ place: 1, depth: 0 })); this.back.position.z = -0.09;
    this.shade = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ color: INK, opacity: 0.2 })); this.shade.receiveShadow = true; this.shade.position.z = -0.085;
    const dots = []; for (let i = 0; i < 72; i++) dots.push(new THREE.CircleGeometry(0.011, 10).translate(Math.cos(i / 72 * TAU), Math.sin(i / 72 * TAU), -0.08));
    this.dots = flat(merge(dots), mat.flatInk);
    this.post = mesh(merge([new THREE.CylinderGeometry(0.075, 0.09, 0.2, 32).rotateX(Math.PI / 2), ball(0.05, 0, 0, 0.1)]), mat.ink);
    this.string = new Tube(mat.ink, 40, 6); this.end = new Tube(mat.ink, 40, 6); this.marks = new Marks();
    this.group = group(this.back, this.shade, this.dots, this.post, this.string.group, this.end.group, this.marks.group); this.size = 4.6; this.plate = true;
  }
  view(s) { return has(s.run) ? { yaw: -0.16, pitch: -0.3, sway: 0.03 } : { yaw: 0, pitch: 0, exact: true }; }
  update(s, v, L) {
    const q = s.ball || { x: 1, y: 0 }, r = Math.max(0.06, 11 / v.k), wave = (a, b, amp) => Array.from({ length: 30 }, (_, i) => { const k = i / 29; return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k + amp * Math.sin(k * 9) * k * (1 - k) * 4 }; });
    this.string.set(s.snapped ? wave([0, 0], [0.62, -0.06], 0.05) : wave([0, 0], [q.x, q.y], 0), 0.013);
    this.end.set(s.snapped && !has(s.run) ? wave([1, 0], [0.8, -0.05], 0.02) : null, 0.013);
    this.marks.update({ ...s, beads: null }, v, r, L);
    if (!has(s.run)) {
      this.marks.mine.add(q.x, q.y, 0, r);
      if (s.snapped && !has(s.drawing) && !s.inking) L.ring(1, 0, 0, r * v.k + 11 + pulse(s));
    }
    if (s.snapped) L.text('Snap', 1, 0, 0, { dx: r * v.k + 12, dy: r * v.k + 16, size: v.small ? 14 : 18, align: 'left', weight: 700 });
    this.marks.end();
  }
}

/* ---------- one hop at the equator ----------
   Sideways is to scale at 50 m to a unit; the jumper and the height are drawn large. */
const FAR = 1 / 50;
export class Jump {
  constructor() {
    const hop = figure([
      [0.07, [-0.05, 0.84, 0], [-0.18, 0.47, 0.04], [-0.1, 0.09, -0.02]], [0.07, [0.05, 0.84, 0], [0.18, 0.47, 0.04], [0.1, 0.09, -0.02]], [0.12, [0, 0.93, 0], [0, 1.24, 0]],
      [0.052, [-0.12, 1.3, 0], [-0.32, 1.48, 0], [-0.36, 1.78, 0.04]], [0.052, [0.12, 1.3, 0], [0.32, 1.48, 0], [0.36, 1.78, 0.04]]], [0, 1.62, 0]);
    this.me = drawn(hop, mat.pen); this.me.scale.setScalar(0.85);
    
    this.trail = Array.from({ length: 6 }, () => { const m = mesh(hop, mat.faint, false); m.scale.setScalar(0.85); return m; });
    this.real = drawn(hop, mat.paper); this.real.scale.setScalar(0.85);
    const tape = [box(7.4, 0.02, 0.5, 0.01, -2.9, 0.01, 0)]; for (let m = 0; m <= 300; m += 50) tape.push(box(0.03, 0.03, 0.5, 0.01, -m * FAR, 0.012, 0));
    const road = patch(tape[0], place(0.4, 0.2));
    this.group = group(road, flat(merge(tape.slice(1)), mat.white), this.me, this.real, ...this.trail); this.size = 7; this.landX = -2.7;
  }
  view(s, v) { return { yaw: v.small ? 0.3 : 0.24, pitch: 0.16, sway: 0.03, fit: [[-6.3, 0, 0.4], [0.7, 0, 0.4], [-6.3, 2.7, 0], [0.5, 2.7, 0]] }; }
  update(s, v, L) {
    const up = 2.2, t = s.t == null ? 1e9 : s.t, put = (o, q) => o.position.set(q.x * FAR, q.y * up, 0), size = v.small ? 13 : 17;
    put(this.me, s.ball || { x: 0, y: 0 });
    this.real.visible = has(s.real); if (has(s.real)) { put(this.real, at(s.real, t)); this.real.position.z = -0.35; }
    this.trail.forEach((m, i) => { const q = has(s.run) && s.run[s.run.length - 1].t * i / 6; m.visible = has(s.run) && q < t - 0.03 && Math.abs(s.run[s.run.length - 1].x) > 5; if (m.visible) put(m, at(s.run, q)); });
    for (const m of [0, 100, 200, 300]) L.text(m ? `${m} m` : 'Start', -m * FAR, 0, 0.3, { dy: size * 1.1, size, align: 'center', weight: m ? 500 : 700 });
    L.text('West', -6.2, 0, 0.3, { dy: size * 2.5, size, align: 'center', weight: 700 });
  }
}

/* ---------- the hammer and the feather, on the Moon ---------- */
const APART = 1.85; // drawn further apart than 0.7 m, so the astronaut never hides them
export class Feather {
  constructor() {
    const r = random(41);
    const body = merge([rod([-0.12, 0.16, 0], [-0.11, 0.62, 0], 0.095), rod([0.12, 0.16, 0], [0.11, 0.62, 0], 0.095), rod([0, 0.76, 0], [0, 1.18, 0], 0.175), box(0.44, 0.6, 0.24, 0.07, 0, 1.06, -0.26), ball(0.205, 0, 1.52, 0, 32),
      rod([-0.2, 1.22, 0], [-0.46, 1.4, 0.12], 0.075), rod([-0.46, 1.4, 0.12], [-0.64, 1.72, 0.3], 0.062), rod([0.2, 1.22, 0], [0.46, 1.4, 0.12], 0.075), rod([0.46, 1.4, 0.12], [0.64, 1.72, 0.3], 0.062)]);
    const dark = merge([box(0.2, 0.13, 0.34, 0.05, -0.12, 0.07, 0.04), box(0.2, 0.13, 0.34, 0.05, 0.12, 0.07, 0.04), ball(0.072, -0.65, 1.76, 0.32), ball(0.072, 0.65, 1.76, 0.32), box(0.2, 0.12, 0.06, 0.02, 0, 1.08, 0.19)]);
    const visor = mesh(new THREE.SphereGeometry(0.19, 32, 24).scale(1, 0.72, 0.8).translate(0, 1.53, 0.07), mat.ink);
    this.man = group(drawn(body, mat.paper), mesh(dark, mat.ink), visor); this.man.position.z = -0.4;
    const tool = [merge([rod([-0.02, 0.02, 0], [0.27, 0.02, 0], 0.014)]), merge([box(0.085, 0.17, 0.075, 0.018, -0.03, 0.02, 0)])];
    const plume = () => { // a curved vane with a quill
      const s = new THREE.Shape(); s.moveTo(-0.15, 0); s.quadraticCurveTo(-0.04, 0.085, 0.16, 0.03); s.quadraticCurveTo(0.03, -0.06, -0.15, 0);
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 16 }), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + 0.9 * p.getY(i) ** 2 * 6 + 0.35 * p.getX(i) ** 2);
      g.computeVertexNormals(); return [merge([g]), merge([rod([-0.22, -0.006, 0.02], [0.12, 0.022, 0.02], 0.005)])];
    };
    for (const g of tool) g.rotateZ(Math.PI / 2);
    const f = plume().map((g) => g.rotateZ(1.75)), pair = (a, m1, b, m2) => group(drawn(a, m1), drawn(b, m2));
    this.hammer = pair(tool[0], mat.paper, tool[1], mat.pen); this.feather = pair(f[0], mat.pen, f[1], mat.paper);
    this.realHammer = pair(tool[0], mat.paper, tool[1], mat.paper); this.realFeather = pair(f[0], mat.paper, f[1], mat.paper);
    const stars = []; for (let i = 0; i < 80; i++) stars.push(ball(0.008 + 0.014 * r() ** 3, (r() - 0.5) * 9, r() * 4.4, -7 - r() * 2, 8));
    this.stars = flat(merge(stars), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    const pits = []; for (let i = 0; i < 26; i++) { const x = (r() - 0.5) * 7, z = -0.9 - r() * 1.4 + (i % 4 === 0 ? 2.1 : 0), w = 0.05 + 0.2 * r() ** 2; if (Math.abs(x) < 0.7 && z > -1) continue; pits.push(new THREE.TorusGeometry(w, w * 0.26, 8, 28).rotateX(Math.PI / 2).scale(1, 0.32, 1).translate(x, drop(x / 1.18, z / 1.18) * 1.18, z)); }
    this.pits = mesh(merge(pits), place(0.3, 0.3), false);
    this.earth = earthMesh(0.34); this.earth.group.position.set(2.1, 1.5, -6);
    this.group = group(this.man, this.hammer, this.feather, this.realHammer, this.realFeather, this.pits, this.stars, this.earth.group); this.size = 2.6; this.bare = true;
  }
  view(s, v) { return { yaw: 0.06, pitch: 0.1, sway: 0.05, fit: [[-1.3, 0, 0], [1.3, 0, 0], [0, 2.05, 0]] }; }
  update(s, v) {
    const put = (o, q, x, z) => { o.visible = Boolean(q); if (q) o.position.set((q.x == null ? x : q.x) * APART, Math.max(q.y, 0.05), z); };
    put(this.hammer, s.heavy || { x: -0.35, y: 1.6 }, -0.35, 0); put(this.feather, s.light || { x: 0.35, y: 1.6 }, 0.35, 0);
    put(this.realHammer, s.realHeavy, -0.35, -0.16); put(this.realFeather, s.realLight, 0.35, -0.16);
    if (!s.calm) this.earth.globe.rotation.y = 1 + (s.clock || 0) * 0.05;
  }
}

/* ---------- hammer throw ----------
   The state is seen from above (x along the field, y across, z up); here the field lies on the ground. */
const lay = (q) => [q.x, Math.max(q.z || 0, 0.9), -q.y];
export class Field {
  constructor() {
    const a = 34.92 * Math.PI / 360, S = (r0, r1, y) => new THREE.RingGeometry(r0, r1, 40, 1, -a, a * 2).rotateX(-Math.PI / 2).translate(0, y, 0);
    const lawn = patch(S(0, 90, 0.05), place(0.38, 0));
    const lines = [box(90, 0.05, 0.5, 0.02, 45, 0.08, 0).rotateY(a), box(90, 0.05, 0.5, 0.02, 45, 0.08, 0).rotateY(-a)]; for (const r of [20, 40, 60, 80]) lines.push(S(r - 0.22, r + 0.22, 0.09));
    const cage = []; for (let i = 0; i <= 8; i++) { const w = 0.75 + (TAU - 1.5) * i / 8, x = Math.cos(w) * 4.6, z = Math.sin(w) * 4.6; cage.push(rod([x, 0, z], [x, 6.5, z], 0.13)); if (i) { const u = 0.75 + (TAU - 1.5) * (i - 1) / 8; for (const y of [2.2, 4.4, 6.4]) cage.push(rod([x, y, z], [Math.cos(u) * 4.6, y, Math.sin(u) * 4.6], 0.05)); } }
    const man = mesh(figure([
      [0.075, [0, 0.88, 0.09], [0.12, 0.48, 0.12], [0.02, 0.08, 0.14]], [0.075, [0, 0.88, -0.09], [-0.12, 0.48, -0.12], [-0.2, 0.08, -0.14]], [0.125, [0, 0.95, 0], [-0.06, 1.3, 0]],
      [0.055, [-0.05, 1.38, 0.13], [0.15, 1.45, 0.4], [0.3, 1.5, 0.7]], [0.055, [-0.05, 1.38, -0.13], [0.2, 1.42, 0.2], [0.3, 1.5, 0.66]]], [-0.1, 1.65, 0]), mat.ink); man.scale.setScalar(2.4);
    this.group = group(lawn, flat(merge(lines), mat.white), mesh(merge(cage), mat.ink), drawn(new THREE.CylinderGeometry(1.7, 1.7, 0.12, 40), mat.paper), man);
    this.mine = new Balls(40); this.ours = new Balls(40, true); this.path = new Tube(mat.line); this.realPath = new Tube(mat.flatInk);
    this.group.add(this.mine.group, this.ours.group, this.path.group, this.realPath.group); this.size = 62; this.landX = 42; this.shadow = 90;
  }
  view(s, v) { return { yaw: v.small ? -1.05 : -0.85, pitch: v.small ? 0.42 : 0.34, sway: 0.02, fit: [[-7, 0, 6], [-5, 7, -5], [86, 0, -27], [86, 0, 27], [40, 16, 0]] }; }
  update(s, v, L) {
    const t = s.t == null ? 1e9 : s.t, r = Math.max(0.9, 5.5 / v.k), upto = (run) => { if (!has(run)) return null; const p = run.filter((q) => q.t <= t); p.push(at(run, t)); return p.map((q) => { const a = lay(q); return { x: a[0], y: a[1], z: a[2] }; }); };
    this.path.set(upto(s.run), 0.28); this.realPath.set(upto(s.real), 0.12);
    for (const [set, run, k] of [[this.mine, s.run, 1], [this.ours, s.real, 0.9]]) { set.begin(); if (has(run)) { const end = Math.min(t, run[run.length - 1].t); for (let q = 0; q < end - 0.1; q += 0.4) set.add(...lay(at(run, q)), r * k * 0.6, 0.2); set.add(...lay(at(run, end)), r * k); } set.end(); }
    for (const m of [20, 40, 60, 80]) L.text(`${m} m`, m * Math.cos(0.305), 0, m * Math.sin(0.305) + 1.5, { dy: 14, size: v.small ? 12 : 16, align: 'center' });
  }
}
