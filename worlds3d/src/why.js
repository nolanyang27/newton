/* Two things that explain a fall. Shadows: one light above and one at the side split the motion in two,
   so the floor shows only how far sideways and the wall only how far down. Fan: thin lines for every
   universe that still fits the drawing. */
import { THREE, TAU, mat, mesh, box, has, at, Balls, Tube, INK, PEN } from './kit.js';

const TICK = 0.1, HALF = 0.28;
const disc = () => new THREE.CylinderGeometry(1, 1, 0.12, 28);

/** Flat round marks lying on the floor (or, turned, on the wall). */
class Dots {
  constructor(material, max = 24) {
    const g = disc(); this.max = max; this.group = new THREE.Group(); this.m = new THREE.Matrix4(); this.p = new THREE.Vector3(); this.s = new THREE.Vector3(); this.q = new THREE.Quaternion();
    this.flat = new THREE.Quaternion(); this.up = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
    this.sets = [new THREE.InstancedMesh(g, material, max), new THREE.InstancedMesh(new THREE.CylinderGeometry(1.32, 1.32, 0.06, 28), mat.flatInk, max)];
    for (const m of this.sets) { m.frustumCulled = false; m.count = 0; this.group.add(m); }
  }
  begin() { this.n = 0; }
  add(x, y, z, r, wall) {
    if (this.n >= this.max) return;
    this.m.compose(this.p.set(x, y, z), wall ? this.up : this.flat, this.s.setScalar(r));
    for (const m of this.sets) m.setMatrixAt(this.n, this.m); this.n++;
  }
  end() { for (const m of this.sets) { m.count = this.n; m.instanceMatrix.needsUpdate = true; m.visible = this.n > 0; } }
}

export class Shadows {
  constructor() {
    this.floor = mesh(box(1, 0.008, HALF * 2, 0.003), mat.paper); this.wall = mesh(box(0.012, 1, HALF * 2, 0.003), mat.paper);
    this.floorEdge = mesh(box(1, 0.004, HALF * 2, 0.002), mat.flatInk, false); this.wallEdge = mesh(box(0.006, 1, HALF * 2, 0.002), mat.flatInk, false);
    this.mine = new Dots(new THREE.MeshBasicMaterial({ color: PEN })); this.ours = new Dots(new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    this.now = new THREE.Group(); this.shade = new THREE.MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.5, depthWrite: false });
    this.nowFloor = new THREE.Mesh(disc(), this.shade); this.nowWall = new THREE.Mesh(disc(), this.shade); this.nowWall.rotation.z = Math.PI / 2;
    this.rays = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.55 }), 80); this.rays.frustumCulled = false;
    this.group = new THREE.Group(); this.group.add(this.floor, this.wall, this.floorEdge, this.wallEdge, this.mine.group, this.ours.group, this.nowFloor, this.nowWall, this.rays); this.group.visible = false;
    this.m = new THREE.Matrix4();
  }
  /** base: how far below the ball's resting center the floor is. */
  update(s, v, L, base) {
    this.group.visible = Boolean(s.shadows && has(s.run));
    if (!this.group.visible) return;
    const t = s.t == null ? 1e9 : s.t, wall = v.wall, tall = v.H * 1.14 + base, y0 = -base + 0.006, px = 1 / v.k, r = Math.max(0.026, 5 * px), both = has(s.real), ink = v.pen * 0.5 * px;
    const put = (o, x, y, z, sx, sy, sz) => { o.position.set(x, y, z); o.scale.set(sx, sy, sz); };
    put(this.floor, wall / 2 - 0.03, y0, 0, wall + 0.06, 1, 1); put(this.floorEdge, wall / 2 - 0.03, y0 - 0.001, 0, wall + 0.06 + ink * 2, 1, 1 + ink * 5);
    put(this.wall, wall, tall / 2 - base, 0, 1, tall, 1); put(this.wallEdge, wall + 0.004, tall / 2 - base, 0, 1, tall + ink * 2, 1 + ink * 5);
    this.mine.begin(); this.ours.begin();
    const row = (set, run, z) => {
      const end = Math.min(t, run[run.length - 1].t);
      for (let i = 0; i * TICK < end + 0.001; i++) { const q = at(run, i * TICK); set.add(q.x, y0 + 0.006, z, r); set.add(wall - 0.009, q.y, z, r, true); }
      if (end >= run[run.length - 1].t - 1e-6) { const q = run[run.length - 1]; set.add(q.x, y0 + 0.006, z, r); set.add(wall - 0.009, q.y, z, r, true); }
      return at(run, end);
    };
    const z = 0; if (both) row(this.ours, s.real, -0.16); // ours runs along the back
    const q = row(this.mine, s.run, z);
    this.mine.end(); this.ours.end();
    this.nowFloor.position.set(q.x, y0 + 0.012, z); this.nowWall.position.set(wall - 0.013, q.y, z); this.nowFloor.scale.setScalar(r * 1.7); this.nowWall.scale.setScalar(r * 1.7);
    let n = 0; const w = v.pen * 0.35 * px, dash = 7 * px, gap = 13 * px;
    for (let y = q.y - 0.05; y > y0 + dash && n < 38; y -= gap) this.rays.setMatrixAt(n++, this.m.makeScale(w, dash, w).setPosition(q.x, y - dash / 2, 0));
    for (let x = q.x + 0.05; x < wall - dash && n < 80; x += gap) this.rays.setMatrixAt(n++, this.m.makeScale(dash, w, w).setPosition(x + dash / 2, q.y, 0));
    this.rays.count = n; this.rays.instanceMatrix.needsUpdate = true;
    const size = v.small ? 14 : 18;
    L.text('Sideways only', wall * 0.5, -base, HALF, { dy: size * 1.25, size, align: 'center', weight: 700 });
    L.text('Falling only', wall, tall - base, 0, { dy: -size * 0.95, size, align: 'center', weight: 700 });
  }
}

/** Up to 40 runs as one flat ribbon mesh. */
export class Fan {
  constructor(runs = 40, points = 36) {
    this.points = points; const n = runs * points, g = this.geo = new THREE.BufferGeometry(), idx = [];
    this.pos = new Float32Array(n * 6); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.runs = runs;
    for (let i = 0; i < runs; i++) for (let j = 0; j < points - 1; j++) { const a = (i * points + j) * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: PEN, transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.group = new THREE.Group(); this.group.add(this.mesh);
  }
  set(fan, width, z = -0.01) {
    this.mesh.visible = has(fan); if (!this.mesh.visible) { this.key = null; return; }
    if (this.key === fan && Math.abs(this.width - width) < width * 0.02) return;
    this.key = fan; this.width = width;
    const N = this.points, count = Math.min(fan.length, this.runs); let o = 0;
    for (let i = 0; i < count; i++) {
      const run = fan[i], P = (j) => run[Math.min(run.length - 1, Math.max(0, Math.round(j * (run.length - 1) / (N - 1))))]; let tx = 1, ty = 0;
      for (let j = 0; j < N; j++) {
        const a = P(j - 1), b = P(j + 1), q = P(j), l = Math.hypot(b.x - a.x, b.y - a.y); if (l > 1e-6) { tx = (b.x - a.x) / l; ty = (b.y - a.y) / l; }
        for (const k of [-1, 1]) { this.pos[o++] = q.x - ty * k * width / 2; this.pos[o++] = q.y + tx * k * width / 2; this.pos[o++] = z; }
      }
    }
    this.geo.setDrawRange(0, count * (N - 1) * 6); this.geo.attributes.position.needsUpdate = true;
  }
}
