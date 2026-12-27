/* Shared parts of the 3D worlds: colors, light, and a small kit of shapes. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export { THREE, mergeGeometries, RoundedBoxGeometry };
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const ease = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const has = (a) => Boolean(a && a.length);
/** Repeatable random numbers, so a universe looks the same on every visit. */
export const random = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

export function at(run, t) {
  if (t <= run[0].t) return run[0];
  for (let i = 1; i < run.length; i++) if (run[i].t >= t) {
    const a = run[i - 1], b = run[i], k = (t - a.t) / (b.t - a.t || 1);
    return { t, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: (a.z || 0) + ((b.z || 0) - (a.z || 0)) * k };
  }
  return run[run.length - 1];
}

/* ---------- ink ----------
   The worlds are printed, not rendered: every surface is one flat color with one darker tone on
   the side away from the sun, and the edge between them is speckled like a screen print.
   Places take their colors from the universe's sky and ground. While a new universe floods in,
   each pixel inside the growing circle uses the new pair and the rest the old. */
export const shared = {
  skyA: { value: new THREE.Color() }, skyB: { value: new THREE.Color() },
  groundA: { value: new THREE.Color() }, groundB: { value: new THREE.Color() },
  wave: { value: new THREE.Vector3(0, 0, -1) }, // circle on screen, in device pixels
  sun: { value: new THREE.Vector3(0, 1, 0) },   // direction to the sun, as the camera sees it
  dots: { value: 1 },                           // device pixels per CSS pixel
  frame: { value: new THREE.Vector2(1, 1) },    // window size in CSS pixels
};
export const PEN = new THREE.Color('#c9200a'), INK = new THREE.Color('#16264a'), PAPER = new THREE.Color('#ffffff');

export const UNIVERSE = `
uniform vec3 skyA, skyB, groundA, groundB, wave;
float inside() { return 1. - smoothstep(wave.z - 1.5, wave.z, distance(gl_FragCoord.xy, wave.xy)); }
vec3 universe(float toSky) {
  float k = inside();
  return mix(mix(groundA, groundB, k), mix(skyA, skyB, k), toSky);
}`;
const VERTEX = `
varying vec3 vN, vP; varying vec2 vUv; varying vec3 vC;
void main() {
  #include <beginnormal_vertex>
  #include <defaultnormal_vertex>
  vN = transformedNormal; vUv = uv; vP = position; vC = vec3(1.);
  #ifdef USE_INSTANCING_COLOR
    vC = instanceColor;
  #endif
  #include <begin_vertex>
  #include <project_vertex>
}`;
const FRAGMENT = `
varying vec3 vN, vP; varying vec2 vUv; varying vec3 vC;
uniform vec3 base, dark, sun; uniform float toSky, depth, edge, opacity, dots; uniform sampler2D map;
${UNIVERSE}
float speck(vec2 p) { return fract(sin(dot(floor(p), vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  #ifdef SCENERY
    if (inside() < .5) discard; // nothing grows outside the circle yet
  #endif
  vec3 light = base * vC, shade = dark * vC;
  #ifdef PLACE
    light = universe(toSky); shade = mix(light, vec3(.0080, .0194, .0685), depth);
  #endif
  #ifdef WHITE
    shade = mix(universe(1.), vec3(1.), .35);
  #endif
  #ifdef SNOW
    if (vP.y > .66 + .05 * abs(fract(atan(vP.z, vP.x) * 2.2) - .5) * 2.) { light = vec3(1.); shade = mix(universe(1.), vec3(1.), .25); }
  #endif
  #ifdef EARTH
    float land = smoothstep(.4, .6, texture2D(map, vUv).r);
    light = mix(vec3(.055, .12, .32), mix(universe(0.), vec3(1.), .25), land); shade = mix(vec3(.0080, .0194, .0685), universe(0.) * .55, land);
  #endif
  #ifdef FACETS
    vec3 n = normalize(cross(dFdx(vView), dFdy(vView)));
  #else
    vec3 n = normalize(vN);
  #endif
  float k = dot(n, sun) - edge + (speck(gl_FragCoord.xy / dots) - .5) * .13;
  gl_FragColor = vec4(mix(shade, light, smoothstep(-.012, .012, k)), opacity);
  #include <colorspace_fragment>
}`;
/** place: 0 the ground's color to 1 the sky's; or base and dark for a fixed ink. */
export function ink({ base = PAPER, dark = INK, place = null, depth = 0.24, edge = 0.12, opacity = 1, map = null, defines = {} }) {
  const d = { ...defines }; if (place !== null) d.PLACE = 1;
  return new THREE.ShaderMaterial({
    defines: d, transparent: opacity < 1, depthWrite: opacity === 1,
    uniforms: { ...shared, base: { value: new THREE.Color(base) }, dark: { value: new THREE.Color(dark) }, toSky: { value: place || 0 }, depth: { value: depth }, edge: { value: edge }, opacity: { value: opacity }, map: { value: map } },
    vertexShader: d.FACETS ? VERTEX.replace('varying vec3 vC;', 'varying vec3 vC; varying vec3 vView;').replace('#include <project_vertex>', '#include <project_vertex>\n  vView = mvPosition.xyz;') : VERTEX,
    fragmentShader: d.FACETS ? FRAGMENT.replace('varying vec3 vC;', 'varying vec3 vC; varying vec3 vView;') : FRAGMENT,
  });
}
/** Scenery in the universe's own colors. facets: cut-paper planes instead of round shading. */
export const place = (toSky, depth = 0.24, facets = false, snow = false) => ink({ place: toSky, depth, defines: { SCENERY: 1, ...(facets && { FACETS: 1 }), ...(snow && { SNOW: 1 }) } });

/** One pen: an ink line of the same width around everything that matters, at any distance. */
export const penWidth = { value: 3 };
const lineMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, uniforms: { frame: shared.frame, w: penWidth, color: { value: INK } },
  vertexShader: `uniform vec2 frame; uniform float w;
  void main() {
    #include <beginnormal_vertex>
    #include <defaultnormal_vertex>
    #include <begin_vertex>
    #include <project_vertex>
    vec2 d = (projectionMatrix * vec4(-transformedNormal, 0.)).xy * frame; // back faces arrive flipped
    gl_Position.xy += normalize(d + 1e-6) * w * 2. / frame * gl_Position.w;
  }`,
  fragmentShader: 'uniform vec3 color; void main() { gl_FragColor = vec4(color, 1.);\n#include <colorspace_fragment>\n}',
});

export const mat = {
  ink: ink({ base: '#33476f', dark: INK, edge: 0.7 }),
  pen: ink({ base: PEN, dark: '#8f1204', edge: 0.02 }),
  line: ink({ base: PEN, dark: '#a81707', edge: -0.2 }),
  paper: ink({ base: PAPER, defines: { WHITE: 1 } }),
  cloud: ink({ base: PAPER, defines: { WHITE: 1, SCENERY: 1 } }),
  faint: ink({ base: PEN, dark: PEN, opacity: 0.3 }),
  flatInk: new THREE.MeshBasicMaterial({ color: INK }), white: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
  outline: lineMat,
};

/* ---------- shapes ---------- */
export function mesh(geo, material, shadow = true) {
  const m = new THREE.Mesh(geo, material);
  m.castShadow = shadow;
  return m;
}
/** A shape with the pen line around it. */
export function drawn(geo, material, shadow = true) {
  const g = new THREE.Group(); g.add(mesh(geo, material, shadow), mesh(geo, mat.outline, false));
  return g;
}
const UP = new THREE.Vector3(0, 1, 0), V = () => new THREE.Vector3();
/** A round-ended rod from a to b. */
export function rod(a, b, r) {
  const p = V().fromArray(a), q = V().fromArray(b), d = q.clone().sub(p), g = new THREE.CapsuleGeometry(r, d.length(), 5, 14);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
  return g.translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2);
}
export const box = (w, h, d, r, x = 0, y = 0, z = 0) => new RoundedBoxGeometry(w, h, d, 3, r).translate(x, y, z);
export const ball = (r, x = 0, y = 0, z = 0, n = 24) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7)).translate(x, y, z);
export const merge = (list) => mergeGeometries(list.map((g) => { const h = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(h.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') h.deleteAttribute(k); return h; }));

/** The park-sign figure as a small sculpture. limbs: [radius, point, point, ...], points [x, y, z]. */
export function figure(limbs, head) {
  const parts = [ball(0.135, ...head)];
  for (const [r, ...pts] of limbs) for (let i = 1; i < pts.length; i++) parts.push(rod(pts[i - 1], pts[i], r));
  return merge(parts);
}

/** A line that can be redrawn every frame: a round tube through points at one depth. */
export class Tube {
  constructor(material, max = 240, sides = 8) {
    this.max = max; this.sides = sides;
    const g = this.geo = new THREE.BufferGeometry(), idx = [];
    this.pos = new Float32Array(max * sides * 3); this.nor = new Float32Array(max * sides * 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3));
    for (let i = 0; i < max - 1; i++) for (let j = 0; j < sides; j++) {
      const a = i * sides + j, b = i * sides + (j + 1) % sides;
      idx.push(a, a + sides, b, b, a + sides, b + sides);
    }
    g.setIndex(idx);
    this.mesh = mesh(g, material); this.mesh.frustumCulled = false;
    const cap = new THREE.SphereGeometry(1, 12, 8);
    this.a = mesh(cap, material); this.b = mesh(cap, material);
    this.group = new THREE.Group(); this.group.add(this.mesh, this.a, this.b); this.group.visible = false;
  }
  set(points, r, z = 0) {
    this.group.visible = has(points) && points.length > 1;
    if (!this.group.visible) { this.last = null; return; }
    const key = `${points.length} ${points[0].x} ${points[points.length - 1].x} ${points[points.length - 1].y} ${points[points.length >> 1].x} ${r} ${z}`;
    if (key === this.last) return;
    this.last = key;
    let p = points;
    if (p.length > this.max) p = Array.from({ length: this.max }, (_, i) => points[Math.round(i * (points.length - 1) / (this.max - 1))]);
    const n = p.length, S = this.sides;
    let tx = 1, ty = 0;
    for (let i = 0, o = 0; i < n; i++) {
      const a = p[Math.max(0, i - 2)], b = p[Math.min(n - 1, i + 2)], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy);
      if (l > 1e-6) { tx = dx / l; ty = dy / l; }
      for (let j = 0; j < S; j++, o += 3) {
        const c = Math.cos(j / S * TAU), s = Math.sin(j / S * TAU), nx = -ty * c, ny = tx * c;
        this.nor[o] = nx; this.nor[o + 1] = ny; this.nor[o + 2] = s;
        this.pos[o] = p[i].x + nx * r; this.pos[o + 1] = p[i].y + ny * r; this.pos[o + 2] = z + (p[i].z || 0) + s * r;
      }
    }
    this.geo.setDrawRange(0, (n - 1) * S * 6);
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true;
    for (const [m, q] of [[this.a, p[0]], [this.b, p[n - 1]]]) { m.position.set(q.x, q.y, z + (q.z || 0)); m.scale.setScalar(r); }
  }
}

/** Many balls of one kind. real: hollow white, for what our universe does. */
export class Balls {
  constructor(max, real) {
    this.max = max; this.group = new THREE.Group();
    const g = new THREE.SphereGeometry(1, 28, 18);
    this.sets = [new THREE.InstancedMesh(g, real ? mat.paper : mat.pen, max), new THREE.InstancedMesh(g, mat.outline, max)];
    this.sets[0].castShadow = true;
    for (const m of this.sets) { m.frustumCulled = false; m.count = 0; this.group.add(m); }
    this.m = new THREE.Matrix4(); this.floor = -Infinity;
  }
  begin() { this.n = 0; }
  add(x, y, z, r) {
    if (this.n >= this.max) return;
    this.m.makeScale(r, r, r).setPosition(x, Math.max(y, this.floor + r), z); // rests on the floor, never sinks in
    for (const m of this.sets) m.setMatrixAt(this.n, this.m);
    this.n++;
  }
  end() { for (const m of this.sets) { m.count = this.n; m.instanceMatrix.needsUpdate = true; m.visible = this.n > 0; } }
}

/** A strobe photograph of a run up to time t: one ball per equal slice of time, the newest full size. */
export function strobe(balls, run, t, gap, r, where = (q) => [q.x, q.y, 0]) {
  if (!has(run)) return null;
  const end = Math.min(t, run[run.length - 1].t);
  for (let q = run[0].t; q < end - gap * 0.3; q += gap) balls.add(...where(at(run, q)), r * 0.72);
  const now = at(run, end);
  balls.add(...where(now), r);
  return now;
}
