/* Newton's worlds in 3D. scene.js owns the canvas and hands over when this is ready.
   Built with: node design/world3d/build.js */
import { THREE, shared, clamp, ease, has, penWidth } from './kit.js';
import { sunlight, skyMesh, Land, Water, drop } from './place.js';
import { Table, Universes, Court, Road, Space } from './places.js';
import { Rider, Weights, StringBoard, Jump, Feather, Field } from './more.js';

const FOV = 24 * Math.PI / 180, HALF = Math.tan(FOV / 2);

function create(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !window.WL3D_ANY });
  // No graphics card: the flat version is smoother, so scene.js keeps it.
  const gl = renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info');
  if (!window.WL3D_ANY && info && /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))) { renderer.dispose(); throw new Error('no graphics card'); }
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 0.1, 100), light = sunlight(scene), sky = skyMesh();
  const land = new Land(), water = new Water(), universes = new Universes();
  scene.add(sky, land.group, water.group, universes.group);

  const MAKE = { table: Table, basketball: Court, car: Road, moon: Space, runner: Rider, weights: Weights, string: StringBoard, jump: Jump, feather: Feather, hammer: Field }, made = {};
  const place = (name) => { if (!made[name]) { made[name] = new MAKE[name](); scene.add(made[name].group); } return made[name]; };

  // Build the other worlds while nothing else is happening, so opening one never stutters.
  const later = window.requestIdleCallback || ((f) => setTimeout(f, 200));
  const ahead = Object.keys(MAKE).slice(1), prepare = () => { const name = ahead.shift(); if (!name) return; place(name).group.visible = made[name] === shown; later(prepare); };
  setTimeout(() => later(prepare), 1500);

  let W = 0, H = 0, dpr = 1, before = 0, cam = null, shown = null;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hit = new THREE.Vector3(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), tmp = new THREE.Vector3();

  function resize(w, h, d) { W = w; H = h; dpr = d; renderer.setPixelRatio(d); renderer.setSize(w, h, false); }

  /** Aim the camera: distance, tilt, and which point of the window it looks through. */
  function apply(c) {
    const cp = Math.cos(c.pitch), dx = Math.sin(c.yaw) * cp, dy = Math.sin(c.pitch), dz = Math.cos(c.yaw) * cp;
    camera.position.set(c.x + dx * c.d, c.y + dy * c.d, c.z + dz * c.d); camera.lookAt(c.x, c.y, c.z);
    camera.near = c.d * 0.05; camera.far = c.d * 30; camera.fov = 24; camera.aspect = W / H;
    camera.setViewOffset(W, H, W / 2 - c.px, H / 2 - c.py, W, H); camera.updateMatrixWorld();
  }
  function project(x, y, z = 0) { tmp.set(x, y, z).project(camera); return { x: (tmp.x + 1) / 2 * W, y: (1 - tmp.y) / 2 * H }; }
  function onPlane(px, py, z = 0) {
    ndc.set(px / W * 2 - 1, 1 - py / H * 2); ray.setFromCamera(ndc, camera); plane.constant = -z;
    return ray.ray.intersectPlane(plane, hit.clone()) || hit.set(0, 0, z);
  }

  function wanted(w, s, v) {
    const o = w.view(s, v), sway = s.calm ? 0 : (o.sway || 0) * Math.sin((s.clock || 0) * 0.35), cx = v.L + v.aw / 2, lift = w.group.position.y;
    const c = { yaw: (o.yaw || 0) + sway, pitch: o.pitch || 0, px: cx, py: v.T + v.ah / 2 };
    if (!o.fit) { // side on, matching the flat drawing point for point at the middle
      c.d = H / (2 * v.k * HALF); c.x = (cx - v.ox) / v.k; c.y = (v.oy - c.py) / v.k + lift; c.z = 0;
      return c;
    }
    const mid = [0, 1, 2].map((i) => (Math.min(...o.fit.map((p) => p[i])) + Math.max(...o.fit.map((p) => p[i]))) / 2), pad = o.pad == null ? (v.small ? 10 : 24) : o.pad;
    [c.x, c.y, c.z] = mid; c.d = w.size * 3;
    let b;
    for (let n = 0; n < 6; n++) {
      apply(c); b = [1e9, -1e9, 1e9, -1e9];
      for (const p of o.fit) { const q = project(...p); b = [Math.min(b[0], q.x), Math.max(b[1], q.x), Math.min(b[2], q.y), Math.max(b[3], q.y)]; }
      c.d *= Math.max((b[1] - b[0]) / (v.aw - pad * 2), (b[3] - b[2]) / ((o.centered ? v.ah : v.floor - v.T) - pad));
    }
    c.px += cx - (b[0] + b[1]) / 2;
    c.py += o.centered ? v.T + v.ah / 2 - (b[2] + b[3]) / 2 : v.floor - b[3] - Math.max(0, (v.floor - v.T - pad - (b[3] - b[2])) * 0.12);
    return c;
  }

  const colors = {};
  const colorOf = (id) => colors[id] || (colors[id] = new THREE.Color(paletteOf(id).ground));
  let paletteOf = null, wasExact = false;

  /** One frame. now, then: palettes inside and outside the flood circle; f: how far it has grown. */
  function render(s, v, now, then, f, getPalette) {
    paletteOf = getPalette;
    const dt = clamp((s.clock || 0) - before, 0, 0.1), w = place(s.world), fresh = shown !== w; before = s.clock || 0;
    shown = w;
    const side = w.space || w.plate;
    for (const k in made) made[k].group.visible = made[k] === w;
    shared.skyB.value.set(now.sky); shared.groundB.value.set(now.ground); shared.skyA.value.set(then.sky); shared.groundA.value.set(then.ground);

    const want = wanted(w, s, v);
    const exact = w.view(s, v).exact, cut = exact && !wasExact; wasExact = exact; // back to the drawing table: hold still at once, so a line can start right away
    if (fresh || !cam || s.calm || cut) { cam = { ...want }; if (!s.calm && w.view(s, v).fit) { cam.yaw -= 0.16; cam.d *= 1.06; } }
    else if (exact && (s.inking || has(s.beads) || s.hover)) for (const k in want) cam[k] += (want[k] - cam[k]) * Math.min(1, dt * 14);
    else for (const k in want) cam[k] += (want[k] - cam[k]) * (1 - Math.exp(-dt * 3.2));
    apply(cam);

    if (s.world === 'table') universes.update(s, v, dt, onPlane, colorOf, f); else universes.group.visible = false;
    const scale = w.size / 2.2;
    let radius = 1e6, cx = 0, cy = 0;
    if (f < 1) {
      const q = s.floodFrom || { x: 0, y: 0 }, u = s.world === 'table' && universes.last, c = u ? project(u.x, u.y, u.z) : project(q.x, q.y + w.group.position.y);
      radius = Math.hypot(Math.max(c.x, W - c.x), Math.max(c.y, H - c.y)) * ease(f); cx = c.x; cy = c.y;
    }
    shared.wave.value.set(cx * dpr, (H - cy) * dpr, radius * dpr);
    const alive = Boolean(s.lawId), reached = (p) => { if (f >= 1) return true; const q = project(p.x, p.y, p.z); return Math.hypot(q.x - cx, q.y - cy) < radius; };

    land.group.visible = !side; land.group.scale.setScalar(scale); land.group.position.set(w.landX || 0, 0, 0);
    if (!side) land.update(s, fresh && alive ? 9 : dt, alive, reached, w.bare);
    if (s.world === 'table') { water.group.position.set(v.small ? 1.3 : 1.5, drop(1.5, -2.1), -2.1); water.update(s, dt, alive && s.phase !== 'pair'); } else water.group.visible = false;

    const labels = [], rings = [];
    const lift = w.group.position.y, L = {
      text: (str, x, y, z, o) => labels.push({ str, ...project(x, y + lift, z), ...o }),
      ring: (x, y, z, r) => rings.push({ ...project(x, y + lift, z), r }),
      corner: (str, size) => labels.push({ str, x: v.R - 14, y: v.B - (v.small ? 12 : 26), size, align: 'right', weight: 500 }),
    };
    w.update(s, v, L, dt);
    light(camera, ...(w.space ? [0, 0, 0] : [cam.x, 0, cam.z]), w.shadow || w.size, w.space ? [-1, 0.75, 0.75] : w.plate ? [-0.5, 0.7, 1.1] : [-0.5, 1.15, 0.75]);
    penWidth.value = v.pen * 0.62; shared.dots.value = dpr; shared.frame.value.set(W, H);
    const h = project(cam.x, 0, -w.size); sky.material.uniforms.horizon.value.set((H - h.y) * dpr, H * dpr); sky.material.uniforms.bands.value = w.space || w.plate || w.bare || !alive ? 0 : 1;
    renderer.render(scene, camera);
    return { labels, rings, at: (q) => project(q.x, q.y + lift, 0), flood: f < 1 ? { x: cx, y: cy, r: radius } : null };
  }

  return { renderer, resize, render, project, toWorld: (px, py) => { const lift = shown ? shown.group.position.y : 0, p = onPlane(px, py); return { x: p.x, y: p.y - lift }; } };
}
window.WL3D = { create };
