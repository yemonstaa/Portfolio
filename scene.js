// Hero server rack. Each project link in .picks gets a console drawer that slides out and flips up a screen.
// vendor/three.min.js is three.js 0.188 bundled with esbuild, limited to the names imported here.
import {
  Scene, PerspectiveCamera, WebGLRenderer, Group, Mesh, InstancedMesh, Object3D, BoxGeometry, PlaneGeometry,
  CylinderGeometry, TubeGeometry, ExtrudeGeometry, Shape, CatmullRomCurve3, Vector2, Vector3, Raycaster,
  MeshStandardMaterial, MeshBasicMaterial, ShadowMaterial, CanvasTexture, TextureLoader, HemisphereLight,
  DirectionalLight, SRGBColorSpace, PCFSoftShadowMap, NoToneMapping,
} from './vendor/three.min.js';

const stage = document.querySelector('.rack');
const links = [...document.querySelectorAll('.picks a')];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

// Without WebGL this throws and the page keeps the still picture and the plain project links.
const renderer = new WebGLRenderer({ antialias: true, alpha: true });
renderer.outputColorSpace = SRGBColorSpace;
renderer.toneMapping = NoToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFSoftShadowMap;

const scene = new Scene();
const camera = new PerspectiveCamera(20, 1, 1, 60);
const DIST = 24, VIEW_W = 8.3, VIEW_H = 7.6, MIDDLE = -0.75;
camera.position.set(MIDDLE, 2.95 + DIST * Math.sin(0.25), DIST * Math.cos(0.25));
camera.lookAt(MIDDLE, 2.95, 0);

scene.add(new HemisphereLight('#e6ebff', '#2438b8', 1.7));
const key = new DirectionalLight('#ffffff', 2.5);
key.position.set(-4, 13, 11);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -7, right: 7, top: 8, bottom: -5, near: 2, far: 32 });
key.shadow.bias = -0.0006;
key.shadow.normalBias = 0.02;
key.shadow.radius = 5;
key.shadow.intensity = 0.72;
const rim = new DirectionalLight('#9d8bff', 1.6);
rim.position.set(9, 5, -3);
scene.add(key, rim);

// ---------- materials and small helpers ----------
const mat = (color, roughness = 0.55, metalness = 0.1) => new MeshStandardMaterial({ color, roughness, metalness });
const M = {
  frame: mat('#3a55ea'), face: mat('#5b78ff'), pale: mat('#a9b8ff'), white: mat('#e9edff', 0.45), deep: mat('#2033ad'),
  hole: mat('#0b1350', 0.9, 0), indigo: mat('#6a4fe6'),
};
/** Box with rounded front corners and a soft bevel, centred on its own middle. */
function rbox(w, h, d, r = 0.05, b = 0.02) {
  const s = new Shape(), x = w / 2 - b, y = h / 2 - b;
  r = Math.min(r, x, y);
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r);
  s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r);
  s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  const g = new ExtrudeGeometry(s, { depth: d - 2 * b, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 5 });
  return g.translate(0, 0, -(d - 2 * b) / 2);
}
function put(parent, geometry, material, x, y, z, shadow = true) {
  const m = new Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = shadow;
  parent.add(m);
  return m;
}
/** Many copies of one shape in a single draw call. */
function many(parent, geometry, material, points) {
  const m = new InstancedMesh(geometry, material, points.length), o = new Object3D();
  points.forEach((p, i) => { o.position.set(...p); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
const grid = (cols, rows, dx, dy, x, y, z) =>
  Array.from({ length: cols * rows }, (_, i) => [x + ((i % cols) - (cols - 1) / 2) * dx, y + (Math.floor(i / cols) - (rows - 1) / 2) * dy, z]);

// ---------- cabinet ----------
const rack = new Group();
scene.add(rack);
const FRONT = 1.75, HEIGHT = 6.03, W = 4.4;
const lamps = { ok: [], busy: [] };

put(rack, rbox(5.05, 0.18, 3.7, 0.05), M.frame, 0, 0.33, 0);
put(rack, rbox(5.05, 0.18, 3.7, 0.05), M.frame, 0, HEIGHT, 0);
for (const x of [-2.36, 2.36]) for (const z of [-1.66, 1.66]) put(rack, rbox(0.3, HEIGHT - 0.4, 0.3, 0.05), M.frame, x, HEIGHT / 2 + 0.17, z);
for (const x of [-2.42, 2.42]) put(rack, new BoxGeometry(0.06, HEIGHT - 0.4, 3.1), M.face, x, HEIGHT / 2 + 0.17, 0);
put(rack, new BoxGeometry(4.6, HEIGHT - 0.4, 0.06), M.deep, 0, HEIGHT / 2 + 0.17, -1.7);
put(rack, new BoxGeometry(4.6, HEIGHT - 0.45, 2.9), M.hole, 0, HEIGHT / 2 + 0.17, -0.1, false);
many(rack, new BoxGeometry(0.02, 0.07, 1.1), M.deep, [-0.68, 0.68].flatMap(z => Array.from({ length: 22 }, (_, i) => [2.45, 0.85 + i * 0.22, z])));
const fan = new BoxGeometry(0.52, 0.02, 0.2).rotateX(0.35).translate(0.48, 0, 0);
for (const x of [-1.15, 1.15]) {
  put(rack, new CylinderGeometry(0.85, 0.85, 0.03, 48), M.deep, x, HEIGHT + 0.1, 0);
  put(rack, new CylinderGeometry(0.2, 0.2, 0.06, 32), M.face, x, HEIGHT + 0.11, 0);
  for (let i = 0; i < 7; i++) put(rack, fan, M.frame, x, HEIGHT + 0.115, 0, false).rotation.y = (i * Math.PI * 2) / 7;
}
const wheel = new CylinderGeometry(0.14, 0.14, 0.14, 24).rotateZ(Math.PI / 2);
for (const x of [-2.1, 2.1]) for (const z of [-1.4, 1.4]) put(rack, wheel, M.deep, x, 0.14, z);

let y = 0.42;
/** Reserves height in the rack and returns the middle of the new slot. */
const slot = h => ((y += h), y - h / 2);
const plate = (h, m) => { const at = slot(h); put(rack, rbox(W, h - 0.04, 0.2, 0.04), m, 0, at, FRONT); return at; };

// Switch, patch panel, and the cables between them
{
  const low = plate(0.4, M.deep), high = plate(0.4, M.frame), z = FRONT + 0.11;
  const ports = [...grid(12, 1, 0.3, 0, -0.2, low, z), ...grid(12, 1, 0.3, 0, -0.2, high, z)];
  many(rack, new BoxGeometry(0.2, 0.17, 0.03), M.hole, ports);
  ports.slice(0, 12).forEach(([a, b, c], k) => (k % 4 ? lamps.ok : lamps.busy).push([a, b + 0.13, c + 0.01]));
  const run = [M.white, M.pale, M.indigo];
  [[0, 2], [1, 0], [3, 4], [4, 7], [6, 5], [7, 9], [9, 8], [10, 11]].forEach(([a, b], k) => {
    const from = new Vector3(...ports[12 + a]), to = new Vector3(...ports[b]), bow = 0.34 + (k % 3) * 0.12;
    const path = new CatmullRomCurve3([from, from.clone().add(new Vector3(0, -0.03, bow)), to.clone().add(new Vector3(0, -0.16, bow)), to]);
    put(rack, new TubeGeometry(path, 32, 0.028, 10), run[k % 3], 0, 0, 0);
  });
}
// Project drawers, first project on top
const loader = new TextureLoader();
const keyGeometry = rbox(0.2, 0.17, 0.05, 0.03, 0.01).rotateX(-Math.PI / 2);
const DRAWER = 0.5, SW = 3.9, SH = SW * 0.625;
const firstDrawer = y;
y += DRAWER * links.length;
const drawers = links.map((link, i) => {
  const at = firstDrawer + DRAWER * (links.length - 1 - i) + DRAWER / 2;
  const slide = new Group();
  slide.position.set(0, at, FRONT);
  rack.add(slide);
  const faceMaterial = M.face.clone();
  put(slide, rbox(W, DRAWER - 0.05, 0.2, 0.05), faceMaterial, 0, 0, 0);
  put(slide, rbox(0.95, 0.1, 0.1, 0.05), M.white, 1.45, 0, 0.16);
  put(slide, new BoxGeometry(4.1, 0.06, 3.3), M.frame, 0, -0.17, -1.7);
  many(slide, keyGeometry, M.pale, Array.from({ length: 60 }, (_, k) => [((k % 15) - 7) * 0.235, -0.11, -1.95 + Math.floor(k / 15) * 0.23]));
  put(slide, rbox(1.1, 0.6, 0.03, 0.05, 0.01).rotateX(-Math.PI / 2), M.pale, 0, -0.13, -0.6);

  const hinge = new Group();
  hinge.position.set(0, -0.05, -2.75);
  slide.add(hinge);
  const back = put(hinge, rbox(SW + 0.2, SH + 0.2, 0.12, 0.1), M.deep, 0, SH / 2 + 0.1, 0);
  const screenMaterial = new MeshBasicMaterial({ color: '#000000' });
  const screen = put(hinge, new PlaneGeometry(SW, SH), screenMaterial, 0, SH / 2 + 0.1, 0.0625, false);

  const drawer = { i, link, slide, hinge, faceMaterial, screenMaterial, t: 0, open: false, hits: [slide.children[0], slide.children[2], back, screen] };
  drawer.hits.forEach(m => { m.userData.drawer = drawer; });
  lamps.ok.push([-2.0, at, FRONT + 0.11, slide]);
  return drawer;
});

// Two servers with drive bays
for (const seed of [3, 5]) {
  const at = plate(0.74, M.frame), z = FRONT + 0.11;
  const bays = grid(4, 2, 0.98, 0.3, -0.1, at, z);
  many(rack, rbox(0.92, 0.25, 0.08, 0.03), M.pale, bays);
  many(rack, new BoxGeometry(0.34, 0.12, 0.02), M.deep, bays.map(([a, b, c]) => [a - 0.18, b, c + 0.04]));
  bays.forEach(([a, b, c], k) => (k % seed === 1 ? lamps.busy : lamps.ok).push([a + 0.36, b, c + 0.05]));
}

// Power unit on top
{
  const at = plate(0.72, M.deep), z = FRONT + 0.11;
  put(rack, rbox(0.9, 0.36, 0.05), M.hole, -1.5, at, z);
  many(rack, new BoxGeometry(0.05, 0.4, 0.03), M.hole, grid(16, 1, 0.13, 0, 0.75, at, z));
  many(rack, new BoxGeometry(0.09, 0.05, 0.02), new MeshBasicMaterial({ color: '#8fffd0' }), grid(5, 1, 0.14, 0, -1.5, at, z + 0.035));
}


const lampGeometry = new BoxGeometry(0.06, 0.06, 0.02);
for (const [name, color] of [['ok', '#8fffd0'], ['busy', '#ffd27a']]) {
  const material = new MeshBasicMaterial({ color });
  many(rack, lampGeometry, material, lamps[name].filter(p => !p[3]));
  lamps[name].filter(p => p[3]).forEach(([x, , , parent]) => put(parent, lampGeometry, material, x, 0, 0.11, false));
}

const floor = put(scene, new PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new ShadowMaterial({ color: '#0a1260', opacity: 0.42 }), 0, 0, 0);
floor.castShadow = false;

// ---------- motion ----------
const REST = -0.42;
const view = { yaw: REST, target: REST, drag: 0, lean: 0 };
let hovered = null, last = 0, running = false;

function pose(d) {
  const out = ease(clamp(d.t / 0.6)), flip = ease(clamp((d.t - 0.42) / 0.48));
  d.slide.position.z = FRONT + out * 3.2 + (d === hovered && !d.open ? 0.12 : 0);
  d.hinge.rotation.x = Math.PI / 2 - flip * (Math.PI / 2 + 0.06);
  d.hinge.visible = d.t > 0;
  d.screenMaterial.color.setScalar(clamp((d.t - 0.86) / 0.14));
  d.faceMaterial.emissive.set(d === hovered || d.open ? '#1b2fa8' : '#000000');
}
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  let moving = false;
  const busy = drawers.some(d => !d.open && d.t > 0.3);
  for (const d of drawers) {
    const goal = d.open && !busy ? 1 : d.open ? d.t : 0;
    if (calm.matches) d.t = d.open ? 1 : 0;
    else if (d.t < goal) d.t = Math.min(goal, d.t + dt / 1.5);
    else if (d.t > goal) d.t = Math.max(goal, d.t - dt / 0.85);
    if (d.t !== (d.open ? 1 : 0)) moving = true;
    pose(d);
  }
  view.target = clamp(REST + view.drag + view.lean, -0.54, 0.08);
  view.yaw = calm.matches ? view.target : view.yaw + (view.target - view.yaw) * (1 - Math.exp(-dt * 7));
  if (Math.abs(view.yaw - view.target) > 0.0005) moving = true;
  rack.rotation.y = view.yaw;
  renderer.render(scene, camera);
  running = moving;
  if (moving) requestAnimationFrame(frame);
}
/** Draws only while something moves, so an idle page costs nothing. */
function wake() {
  if (running) return;
  running = true;
  last = performance.now();
  requestAnimationFrame(frame);
}
function open(drawer) {
  if (drawer.open) return;
  drawers.forEach(d => { d.open = d === drawer; d.link.classList.toggle('is-open', d.open); });
  if (!drawer.screenMaterial.map) {
    loader.load(drawer.link.dataset.shot, texture => {
      texture.colorSpace = SRGBColorSpace;
      texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
      drawer.screenMaterial.map = texture;
      drawer.screenMaterial.needsUpdate = true;
      wake();
    });
  }
  wake();
}

// ---------- input ----------
const ray = new Raycaster(), point = new Vector2(), hits = drawers.flatMap(d => d.hits);
function drawerAt(event) {
  const r = renderer.domElement.getBoundingClientRect();
  point.set(((event.clientX - r.left) / r.width) * 2 - 1, 1 - ((event.clientY - r.top) / r.height) * 2);
  ray.setFromCamera(point, camera);
  return ray.intersectObjects(hits, false)[0]?.object.userData.drawer || null;
}
let grab = null;
stage.addEventListener('pointerdown', e => { grab = { x: e.clientX, from: view.drag, moved: false }; });
stage.addEventListener('pointermove', e => {
  if (grab) {
    const dx = e.clientX - grab.x;
    if (Math.abs(dx) > 6 && !grab.moved) { grab.moved = true; stage.setPointerCapture(e.pointerId); }
    if (grab.moved) view.drag = clamp(grab.from + dx * 0.006, -0.12, 0.5);
  } else if (e.pointerType === 'mouse') {
    const r = stage.getBoundingClientRect();
    view.lean = ((e.clientX - r.left) / r.width - 0.5) * 0.16;
    hovered = drawerAt(e);
    stage.style.cursor = hovered ? 'pointer' : 'grab';
  }
  wake();
});
stage.addEventListener('pointerup', e => {
  const drawer = grab && !grab.moved && drawerAt(e);
  grab = null;
  if (!drawer) return;
  if (drawer.open) drawer.link.click(); else open(drawer);
});
stage.addEventListener('pointercancel', () => { grab = null; });
stage.addEventListener('pointerleave', () => { hovered = null; view.lean = 0; wake(); });
drawers.forEach(d => ['pointerenter', 'focus'].forEach(type => d.link.addEventListener(type, () => open(d))));

function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = (Math.atan(Math.max(VIEW_H, VIEW_W / camera.aspect) / 2 / DIST) * 360) / Math.PI;
  camera.updateProjectionMatrix();
  wake();
}

// ---------- start ----------
/** Project names printed on the drawer fronts, in the page's own font. */
function printLabels() {
  for (const d of drawers) {
    const c = document.createElement('canvas');
    c.width = 1280; c.height = 140;
    const g = c.getContext('2d');
    g.font = '700 88px "Mona Sans", sans-serif';
    g.fillStyle = '#fff';
    g.textBaseline = 'middle';
    g.fillText(d.link.dataset.label, 4, 74, 1270);
    const texture = new CanvasTexture(c);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 8;
    put(d.slide, new PlaneGeometry(2.56, 0.28), new MeshBasicMaterial({ map: texture, transparent: true }), -0.5, 0, 0.102, false);
  }
}
await document.fonts.load('700 88px "Mona Sans"').catch(() => {});
printLabels();
stage.append(renderer.domElement);
new ResizeObserver(resize).observe(stage);
resize();
stage.classList.add('is-live');
open(drawers[0]);
