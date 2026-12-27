/* The place around each world, printed in the universe's two colors: a gently curved ground, a skyline,
   trees, clouds and running water. Built at table size (2.2 m across) and scaled to fit the others.
   The skyline takes after the law: things that drop straight down get columns, a push that runs out
   gets flat-topped cliffs, a push that builds gets leaning fins, and ours gets mountains. */
import { THREE, TAU, UNIVERSE, shared, clamp, ease, random, place, mat, ink, mesh, merge, INK } from './kit.js';

export function sunlight(scene) {
  const sun = new THREE.DirectionalLight('#ffffff', 1); // only casts the shadows; ink() does its own shading
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 1.4;
  scene.add(sun, sun.target);
  const d = new THREE.Vector3();
  return (camera, x, y, z, size, dir) => {
    d.set(...dir).normalize();
    shared.sun.value.copy(d).transformDirection(camera.matrixWorldInverse);
    sun.target.position.set(x, y, z); sun.position.set(x, y, z).addScaledVector(d, size * 2.2); sun.target.updateMatrixWorld();
    const c = sun.shadow.camera, h = size * 0.85;
    if (c.right !== h) { c.left = -h; c.right = h; c.top = h; c.bottom = -h; c.near = size * 0.4; c.far = size * 5; c.updateProjectionMatrix(); sun.shadow.normalBias = size * 0.003; sun.shadow.bias = -0.0005; }
  };
}

/** The sky: exactly the page's sky color, with paler flat bands resting on the horizon. */
export function skyMesh() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { ...shared, horizon: { value: new THREE.Vector2(0, 1) }, bands: { value: 0 } },
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader: UNIVERSE + `uniform vec2 horizon; uniform float bands;
      void main() {
        float h = (gl_FragCoord.y - horizon.x) / horizon.y, x = gl_FragCoord.x / horizon.y;
        float a = h - .012 * sin(x * 3.1 + 1.) - .006 * sin(x * 9.), b = h - .014 * sin(x * 2.3 + 4.);
        float pale = bands * inside() * (.26 * (1. - step(.34, a)) + .3 * (1. - step(.19, b)));
        gl_FragColor = vec4(mix(universe(1.), vec3(1.), pale), 1.);
        #include <colorspace_fragment>
      }`,
  }));
  m.frustumCulled = false; m.renderOrder = -10;
  return m;
}

/** How far the ground has curved away: flat in the middle, falling off on every side like a small planet. */
export const drop = (x, z) => { const r = Math.max(0, Math.hypot(x * 0.62, z) - 0.95); return -0.15 * r * r; };
function groundShape() {
  const rings = 44, spokes = 96, pos = [0, 0, 0], idx = [];
  for (let i = 1; i <= rings; i++) for (let j = 0; j < spokes; j++) { const r = 9 * (i / rings) ** 1.4, a = j / spokes * TAU, x = Math.cos(a) * r / 0.62, z = Math.sin(a) * r; pos.push(x, drop(x, z), z); }
  for (let j = 0; j < spokes; j++) idx.push(0, 1 + (j + 1) % spokes, 1 + j);
  for (let i = 1; i < rings; i++) for (let j = 0; j < spokes; j++) { const a = 1 + (i - 1) * spokes + j, b = 1 + (i - 1) * spokes + (j + 1) % spokes; idx.push(a, b, a + spokes, b, b + spokes, a + spokes); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setIndex(idx); o.computeVertexNormals();
  return o;
}

/* ---------- skylines, each about 1 tall and 1 to each side ---------- */
const jag = (g, seed, amt) => { // move corners, keeping shared corners together
  const p = g.attributes.position, seen = new Map(), r = random(seed);
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(3)} ${p.getY(i).toFixed(3)} ${p.getZ(i).toFixed(3)}`;
    if (!seen.has(k)) seen.set(k, [(r() - 0.5) * amt, (r() - 0.5) * amt * 0.8, (r() - 0.5) * amt]);
    const o = seen.get(k), low = p.getY(i) < 0.02 ? 0.2 : 1;
    p.setXYZ(i, p.getX(i) + o[0], p.getY(i) + o[1] * low, p.getZ(i) + o[2]);
  }
  for (let i = 0; i < p.count; i++) if (p.getY(i) < 0.06) p.setY(i, p.getY(i) - 0.9); // rooted well below the horizon
  g.computeVertexNormals(); return g;
};
const cone = (r0, r1, h, n, rows, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(r1, r0, h, n, rows).translate(x, y + h / 2, z);
const SKYLINE = {
  keep: (s) => merge([jag(cone(0.95, 0, 1, 7, 3), s, 0.17), jag(cone(0.62, 0, 0.64, 6, 2, 0.62, 0, 0.12), s + 5, 0.14), jag(cone(0.55, 0, 0.5, 6, 2, -0.66, 0, 0.2), s + 9, 0.12)]),
  fade: (s) => merge([jag(cone(0.86, 0.66, 0.3, 9, 1), s, 0.07), jag(cone(0.56, 0.5, 0.34, 9, 1, -0.06, 0.29), s + 3, 0.05), jag(cone(0.34, 0.31, 0.16, 8, 1, -0.16, 0.62), s + 4, 0.03), jag(cone(0.3, 0.22, 0.42, 7, 1, 0.82, 0, 0.1), s + 7, 0.04)]),
  quit: (s) => { const r = random(s + 3), a = []; for (let i = 0; i < 15; i++) { const x = -0.9 + i * 0.128, h = 0.3 + 0.7 * Math.exp(-(((i - 6) / 3.6) ** 2)) * (0.75 + 0.4 * r()); a.push(cone(0.082, 0.076, h + 0.9, 6, 1, x, -0.9, (r() - 0.5) * 0.3)); } return merge(a); },
  grow: (s) => merge([[-0.5, 0.62, 0.5], [0, 1, 0.62], [0.6, 0.55, 0.42]].map(([x, h, w], i) => { const g = jag(cone(w, 0.02, h, 5, 2, 0, 0, i * 0.06), s + i, 0.06), p = g.attributes.position; for (let k = 0; k < p.count; k++) p.setX(k, p.getX(k) + x + 0.85 * Math.max(0, p.getY(k)) ** 1.5); g.computeVertexNormals(); return g; })),
};
const TREE = {
  keep: () => merge([cone(0.25, 0, 0.42, 9, 1, 0, 0.14), cone(0.2, 0, 0.36, 9, 1, 0, 0.37), cone(0.14, 0, 0.32, 9, 1, 0, 0.58)]),
  fade: () => merge([cone(0.07, 0.34, 0.12, 9, 1, 0, 0.56), cone(0.34, 0.2, 0.07, 9, 1, 0, 0.68), cone(0.03, 0.03, 0.56, 6, 1, 0, 0)]),
  quit: () => merge([cone(0.075, 0.1, 0.4, 8, 1, 0, 0.1), cone(0.1, 0.0, 0.55, 8, 1, 0, 0.5)]),
  grow: () => { const g = TREE.keep(), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + 0.55 * Math.max(0, p.getY(i)) ** 1.6); g.computeVertexNormals(); return g; },
};
function cloudShape(seed) {
  const r = random(seed), parts = [];
  for (let i = 0; i < 5; i++) { const u = i / 4 * 2 - 1, s = 0.34 * (1 - 0.5 * u * u) * (0.85 + 0.35 * r()); parts.push(new THREE.SphereGeometry(s, 24, 16).translate(u * 0.55, s * 0.6, 0).scale(1, 1, 0.5)); }
  const g = merge(parts), p = g.attributes.position; // flat undersides, as on a sign
  for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, 0);
  return g;
}

const SPREAD = [[-2.9, -4.6, 1.5, 1.5, 0.3], [3.0, -5.0, 1.7, 1.75, 0.34], [0.5, -7.2, 2.9, 2.35, 0.62], [-5.8, -6.2, 2.2, 2.5, 0.5], [6.6, -6.6, 2.4, 2.8, 0.56]];
export class Land {
  constructor() {
    this.group = new THREE.Group();
    const shape = groundShape();
    this.shade = new THREE.Mesh(shape, new THREE.ShadowMaterial({ color: INK, opacity: 0.3, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    this.shade.receiveShadow = true;
    this.group.add(new THREE.Mesh(shape, ink({ place: 0, depth: 0 })), this.shade);

    const r = random(77), spots = [];
    for (const [cx, cz, n, wide] of [[-1.75, -2.5, 4, 0.6], [2.7, -2.8, 5, 0.7], [-3.4, -3.6, 5, 0.9], [4.6, -3.8, 5, 1], [0.6, -4.0, 3, 0.7]])
      for (let i = 0; i < n; i++) spots.push({ x: cx + (r() - 0.5) * 2 * wide, z: cz + (r() - 0.5) * wide, s: 0.6 + r() * 0.5, turn: (r() - 0.5) * 0.5 });
    this.spots = spots.sort((a, b) => a.z - b.z); this.grown = spots.map(() => 0); this.hillGrown = SPREAD.map(() => 0);
    this.sets = {};
    this.clouds = new THREE.Group();
    [[0.75, 1.42, -3.6, 0.55, 3], [2.4, 1.1, -4.6, 0.46, 9], [-0.9, 1.6, -5, 0.46, 21], [4.2, 1.7, -5.4, 0.66, 31]].forEach(([x, y, z, s, seed]) => {
      const c = new THREE.Mesh(cloudShape(seed), mat.cloud); c.position.set(x, y, z); c.scale.setScalar(s); c.userData.x = x; this.clouds.add(c);
    });
    this.group.add(this.clouds);
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.p = new THREE.Vector3(); this.v = new THREE.Vector3();
  }
  scenery(kind) {
    if (this.sets[kind]) return this.sets[kind];
    const hills = SPREAD.map(([x, z, , , k], i) => { const m = new THREE.Mesh(SKYLINE[kind](11 + i * 7), place(k, 0.2, true, kind === 'keep')); m.position.set(x, 0.1 + 0.19 * z, z); m.rotation.y = i * 0.7 * (kind === 'keep' ? 1 : 0); return m; });
    const trees = new THREE.InstancedMesh(TREE[kind](), place(0.04, 0.34, kind !== 'quit'), this.spots.length); trees.castShadow = true; trees.frustumCulled = false;
    const g = new THREE.Group(); g.add(...hills, trees); this.group.add(g);
    return (this.sets[kind] = { hills, trees, group: g });
  }

  /** reached(point): has the new universe's circle got this far? Trees come up as it passes. */
  update(s, dt, alive, reached, bare) {
    const calm = s.calm, step = (now, want, rate) => calm ? want : now + clamp(want - now, -dt * 4, dt * rate), kind = alive ? s.lawId.split('-')[0] : this.kind;
    if (alive && kind !== this.kind) { this.kind = kind; if (!calm && dt < 1) { this.grown.fill(0); this.hillGrown.fill(0); } }
    for (const k in this.sets) this.sets[k].group.visible = k === kind && !bare;
    this.clouds.visible = alive && s.lawId === 'keep-accel' && !bare;
    if (this.clouds.visible) for (const c of this.clouds.children) c.position.x = c.userData.x + (calm ? 0 : Math.sin((s.clock || 0) / 9 + c.userData.x) * 0.12);
    if (!kind || bare) return;
    const { hills, trees } = this.scenery(kind);
    this.spots.forEach((t, i) => {
      this.p.set(t.x, drop(t.x, t.z), t.z);
      const k = this.grown[i] = step(this.grown[i], alive && (this.grown[i] > 0 || reached(this.group.localToWorld(this.v.copy(this.p)))) ? 1 : 0, 1.7), e = Math.max(ease(k) * t.s, 1e-4);
      this.m.compose(this.p, this.q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, t.turn), this.v.set(e * (0.6 + 0.4 * k), e, e * (0.6 + 0.4 * k)));
      trees.setMatrixAt(i, this.m);
    });
    trees.instanceMatrix.needsUpdate = true; trees.visible = this.grown.some((g) => g > 0);
    hills.forEach((h, i) => { const k = this.hillGrown[i] = step(this.hillGrown[i], alive ? 1 : 0, 1.3), [, , w, high] = SPREAD[i]; h.visible = k > 0; h.scale.set(w, high * ease(k) + 1e-4, w * 0.6); });
  }
}

/** A stream over a stone lip. It falls by the visitor's law, so it bends the way their line does. */
export class Water {
  constructor() {
    this.group = new THREE.Group(); this.N = 46;
    const g = this.geo = new THREE.PlaneGeometry(1, 1, 6, this.N - 1);
    this.time = { value: 0 }; this.show = { value: 0 };
    this.at = new Float32Array(g.attributes.position.count); g.setAttribute('at', new THREE.BufferAttribute(this.at, 1));
    this.sheet = new THREE.Mesh(g, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { ...shared, time: this.time, show: this.show },
      vertexShader: 'attribute float at; varying vec2 u; void main() { u = vec2(uv.x, at); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: UNIVERSE + `varying vec2 u; uniform float time, show;
        float hash(float n) { return fract(sin(n * 91.7) * 43758.5); }
        void main() {
          if (u.y > show || inside() < .5) discard;
          float lane = floor(u.x * 8.), h = hash(lane), s = fract((u.y - time) * (4. + 2. * h) + h * 7.);
          gl_FragColor = vec4(step(.42, s) > .5 ? vec3(1.) : mix(universe(1.), vec3(1.), .3), 1.);
          #include <colorspace_fragment>
        }`,
    }));
    this.sheet.frustumCulled = false;
    const block = (w, h, d, x, y, z, seed) => jag(new THREE.BoxGeometry(w, h, d, 2, 2, 2).translate(x, y + h / 2, z), seed, 0.05);
    this.group.add(mesh(merge([block(0.66, 0.9, 0.7, -0.4, 0, -0.02, 3), block(0.46, 0.5, 0.7, -0.8, 0, 0.1, 8), block(0.3, 0.22, 0.36, -0.36, 0, 0.5, 15), block(0.5, 0.12, 0.44, -0.32, 0.84, 0, 21)]), place(0.16, 0.3, true)), this.sheet);
    this.group.rotation.y = -0.6; this.lip = { x: -0.1, y: 0.95, w: 0.36 }; this.on = 0;
  }
  update(s, dt, alive) {
    this.on = s.calm ? (alive ? 1 : 0) : clamp(this.on + (alive ? dt * 0.9 : -dt * 4), 0, 1);
    this.group.visible = this.on > 0 && Boolean(s.move);
    if (!this.group.visible) return;
    this.sheet.visible = !/-wait$/.test(s.lawId || ''); // water that hangs before it falls reads as a doorway
    this.group.scale.setScalar(ease(Math.min(1, this.on * 1.6)) + 1e-3);
    this.time.value = s.calm ? 0.13 : (s.clock || 0) * 0.42;
    this.show.value = s.calm ? 9 : Math.max(0, this.on - 0.4) * 1.6;
    if (this.key === s.lawId && s.lawId !== undefined) return;
    this.key = s.lawId;
    const p = this.geo.attributes.position, cols = 7, { x, y, w } = this.lip;
    let end = 0.9; // follow the water down to the ground, or out of sight
    for (let t = 0; t < 0.9; t += 0.01) { const q = s.move(t, 1.15, 0); if (y + q.y < 0 || q.x > 3) { end = t; break; } }
    for (let i = 0; i < this.N; i++) {
      const t = end * i / (this.N - 1), q = s.move(t, 1.15, 0);
      for (let j = 0; j < cols; j++) { p.setXYZ(i * cols + j, x + q.x, Math.max(y + q.y, 0.004), (j / (cols - 1) - 0.5) * w * (1 - 0.25 * t / end)); this.at[i * cols + j] = t; }
    }
    p.needsUpdate = this.geo.attributes.at.needsUpdate = true;
  }
}
