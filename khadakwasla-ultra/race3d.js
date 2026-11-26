/* Fifty-Five — the race as an ink-drawn 3D course.
 * Scroll = the race clock: km 0 → 48, 4:00 am → 11:00 am. The terrain is a
 * seeded heightfield around a meandering reservoir, drawn with contour lines
 * and screen-space hatching; the palette moves from cyanotype night to noon
 * paper. The map is a sketch of the course, not GPS. */
import * as THREE from 'three';

const R = window.KURunner;
const section = document.querySelector('[data-race]');
const canvas = document.querySelector('[data-race-canvas]');

function webglOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}
if (section && canvas && R && webglOK() && !new URLSearchParams(location.search).has('flat')) {
  // labels are drawn into canvases, so wait (briefly) for the fonts
  Promise.race([document.fonts?.ready ?? Promise.resolve(), new Promise((r) => setTimeout(r, 2500))]).then(init);
}

function init() {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch { return; }
  section.classList.add('is-3d');
  const stage = section.querySelector('.race__stage');
  const sticky = section.querySelector('.race__sticky');
  const beats = [...section.querySelectorAll('.beat')];
  const hud = { km: section.querySelector('[data-hud-km]'), clock: section.querySelector('[data-hud-clock]'), steps: section.querySelector('[data-hud-steps]'), kcal: section.querySelector('[data-hud-kcal]') };
  const KM_END = 48, KM_TOTAL = 55;

  /* ---------------- seeded noise ---------------- */
  let seed = 55195;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const perm = Array.from({ length: 512 }, () => rnd());
  const hash = (i, j) => perm[(((i * 57 + j * 131) % 512) + 512) % 512];
  const smooth = (t) => t * t * (3 - 2 * t);
  function vnoise(x, y) {
    const i = Math.floor(x), j = Math.floor(y), fx = smooth(x - i), fy = smooth(y - j);
    const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  const fbm = (x, y) => vnoise(x, y) * 0.55 + vnoise(x * 2.1, y * 2.1) * 0.28 + vnoise(x * 4.3, y * 4.3) * 0.17;
  const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  /* ---------------- the reservoir and the land ---------------- */
  const CL = [];
  for (let i = 0; i <= 140; i++) { const t = i / 140; CL.push([72 - 144 * t, 20 * Math.sin(t * Math.PI * 2.1 + 0.4) + 6 * Math.sin(t * Math.PI * 5.3)]); }
  const widthAt = (t) => 6.5 + 5 * Math.sin(t * Math.PI) + 2.5 * Math.sin(t * 11);
  function nearest(x, z) {
    let best = 1e9, bt = 0;
    for (let i = 0; i < CL.length - 1; i++) {
      const [ax, az] = CL[i], [bx, bz] = CL[i + 1], dx = bx - ax, dz = bz - az;
      const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      const px = ax + dx * u - x, pz = az + dz * u - z, d = px * px + pz * pz;
      if (d < best) { best = d; bt = (i + u) / (CL.length - 1); }
    }
    return { d: Math.sqrt(best), t: bt };
  }
  function height(x, z) {
    const { d, t } = nearest(x, z);
    const shore = d - widthAt(t);
    if (shore < 0) return Math.max(-4, shore * 0.6);
    const west = sstep(25, -70, x);
    const hills = fbm(x * 0.028 + 5, z * 0.028 + 9) * (7 + 26 * west) + fbm(x * 0.09, z * 0.09) * 2;
    const rise = sstep(0, 16, shore);
    return rise * (2.5 + hills) + shore * 0.04;
  }

  const SIZE = 210, SEG = 230;
  const tGeo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  tGeo.rotateX(-Math.PI / 2);
  const pos = tGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, height(pos.getX(i), pos.getZ(i)));
  tGeo.computeVertexNormals();

  /* ---------------- palette: hour → colours ---------------- */
  const KEYS = [
    { h: 3.5, sky: '#0a1e35', paper: '#0f2a47', paper2: '#13365b', ink: '#dfe9f1', rust: '#e0864f', water: '#0b2440', night: 1 },
    { h: 5.7, sky: '#1f3c62', paper: '#22446a', paper2: '#2a4f78', ink: '#e4ecf2', rust: '#e89a66', water: '#183659', night: 0.75 },
    { h: 6.5, sky: '#efc4a6', paper: '#ead9c3', paper2: '#dcc8ae', ink: '#2b2620', rust: '#c4642f', water: '#c9c8c4', night: 0.05 },
    { h: 8.0, sky: '#f3e6cc', paper: '#f3e9d4', paper2: '#e5d9bf', ink: '#2b2620', rust: '#c4642f', water: '#bcd0d3', night: 0 },
    { h: 9.5, sky: '#f4ecda', paper: '#f4ecda', paper2: '#e6dcc4', ink: '#2b2620', rust: '#c4642f', water: '#b6ced6', night: 0 },
    { h: 12.2, sky: '#fcf0d4', paper: '#f8e4bb', paper2: '#eed39f', ink: '#2b2620', rust: '#c4642f', water: '#bed7da', night: 0 },
  ];
  const tmpA = new THREE.Color(), tmpB = new THREE.Color();
  function palette(h) {
    let i = 0; while (i < KEYS.length - 2 && h > KEYS[i + 1].h) i++;
    const a = KEYS[i], b = KEYS[i + 1], t = Math.min(1, Math.max(0, (h - a.h) / (b.h - a.h)));
    const out = {};
    for (const k of ['sky', 'paper', 'paper2', 'ink', 'rust', 'water']) out[k] = tmpA.set(a[k]).clone().lerp(tmpB.set(b[k]), t);
    out.night = a.night + (b.night - a.night) * t;
    return out;
  }

  /* ---------------- materials ---------------- */
  const U = {
    uPaper: { value: new THREE.Color() }, uPaper2: { value: new THREE.Color() }, uInk: { value: new THREE.Color() },
    uRust: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uWater: { value: new THREE.Color() },
    uSun: { value: new THREE.Vector3(0.4, 0.8, 0.3) }, uNight: { value: 1 }, uDpr: { value: 1 }, uProg: { value: 0 },
    uFogNear: { value: 60 }, uFogFar: { value: 190 },
  };
  const terrainMat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: /* glsl */`
      varying float vH; varying vec3 vN; varying float vDepth; varying vec3 vW;
      void main() {
        vH = position.y; vN = normal; vW = position;
        vec4 mv = modelViewMatrix * vec4(position, 1.0); vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uPaper, uPaper2, uInk, uSky, uRust; uniform vec3 uSun; uniform float uNight, uDpr, uFogNear, uFogFar;
      varying float vH; varying vec3 vN; varying float vDepth; varying vec3 vW;
      float contour(float v, float w) { float f = abs(fract(v - 0.5) - 0.5) / max(fwidth(v), 1e-4); return 1.0 - smoothstep(w - 0.5, w + 0.5, f); }
      void main() {
        vec3 n = normalize(vN);
        float slope = 1.0 - n.y;
        float lit = dot(n, normalize(uSun));
        vec3 col = mix(uPaper, uPaper2, smoothstep(0.05, 0.45, slope));
        float minor = contour(vH / 1.6, 0.6) * 0.45;
        float major = contour(vH / 8.0, 1.1) * 0.8;
        float shore = 1.0 - smoothstep(0.0, 2.2 * fwidth(vH), abs(vH - 0.02));
        vec2 fc = gl_FragCoord.xy / uDpr;
        float shade = smoothstep(0.62, 0.1, lit);
        float h1 = step(fract((fc.x + fc.y) / 7.0), 0.2) * step(0.25, shade);
        float h2 = step(fract((fc.x - fc.y) / 7.0), 0.2) * step(0.62, shade);
        float ink = max(max(minor, major), max(shore, max(h1 * 0.55, h2 * 0.45)));
        col = mix(col, uInk, ink * 0.8);
        float fog = smoothstep(uFogNear, uFogFar, vDepth);
        gl_FragColor = vec4(mix(col, uSky, fog), 1.0);
      }`,
  });
  const terrain = new THREE.Mesh(tGeo, terrainMat);

  const waterMat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: /* glsl */`varying vec3 vW; varying float vDepth; void main(){ vW = position; vec4 mv = modelViewMatrix * vec4(position,1.0); vDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`
      uniform vec3 uWater, uInk, uSky; uniform float uFogNear, uFogFar, uNight;
      varying vec3 vW; varying float vDepth;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec2 cell = floor(vec2(vW.x / 3.0, vW.z / 1.1));
        float r = h(cell);
        float lx = fract(vW.x / 3.0), lz = fract(vW.z / 1.1);
        float dash = step(0.92, r + 0.0) * step(0.15, lx) * step(lx, 0.85) * (1.0 - smoothstep(0.0, 0.12, abs(lz - 0.5)));
        vec3 col = mix(uWater, uInk, dash * 0.55);
        float fog = smoothstep(uFogNear, uFogFar, vDepth);
        gl_FragColor = vec4(mix(col, uSky, fog), 1.0);
      }`,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2), waterMat);
  water.position.y = 0;

  /* ---------------- the route ---------------- */
  const normalAt = (i) => { const a = CL[Math.max(0, i - 1)], b = CL[Math.min(CL.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); return [-dz / L, dx / L]; };
  const raw = [];
  const offset = (i, side) => { const t = i / (CL.length - 1), n = normalAt(i), o = widthAt(t) + 4.5; return [CL[i][0] + n[0] * o * side, CL[i][1] + n[1] * o * side]; };
  raw.push([78, CL[0][1] + 2]); // the dam end
  for (let i = 3; i <= CL.length - 6; i += 2) raw.push(offset(i, 1));
  const tip = CL[CL.length - 1]; raw.push([tip[0] - 10, tip[1] + 6], [tip[0] - 13, tip[1]], [tip[0] - 10, tip[1] - 6]);
  for (let i = CL.length - 6; i >= 3; i -= 2) raw.push(offset(i, -1));
  const pts = raw.map(([x, z]) => new THREE.Vector3(x, 0, z));
  // smooth heights along the path
  const ys = pts.map((p) => Math.max(0.5, height(p.x, p.z)));
  pts.forEach((p, i) => { let s = 0, c = 0; for (let k = -2; k <= 2; k++) { const y = ys[(i + k + ys.length) % ys.length]; s += y; c++; } p.y = s / c + 0.45; });
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal', 0.5);
  const tubeMat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform vec3 uInk, uRust; uniform float uProg; varying vec2 vUv;
      void main(){
        bool done = vUv.x <= uProg;
        if (!done && fract(vUv.x * 260.0) < 0.45) discard;
        gl_FragColor = vec4(done ? uRust : uInk, 1.0);
      }`,
  });
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 1400, 0.24, 6, true), tubeMat);

  /* ---------------- trees, villages, lights ---------------- */
  const treeGeo = new THREE.ConeGeometry(0.75, 2.6, 5); treeGeo.translate(0, 1.2, 0);
  const treeMat = new THREE.MeshBasicMaterial({ color: 0x2b2620 });
  const TREES = 950, trees = new THREE.InstancedMesh(treeGeo, treeMat, TREES);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p3 = new THREE.Vector3();
  const routeSamples = curve.getSpacedPoints(400);
  const nearRoute = (x, z, r) => routeSamples.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < r * r);
  let placed = 0;
  for (let tries = 0; placed < TREES && tries < 20000; tries++) {
    const x = (rnd() - 0.5) * SIZE * 0.92, z = (rnd() - 0.5) * SIZE * 0.92, y = height(x, z);
    if (y < 1.2 || fbm(x * 0.05 + 40, z * 0.05) < 0.45 || nearRoute(x, z, 2.2)) continue;
    const s = 0.6 + rnd() * 0.7;
    m4.compose(p3.set(x, y - 0.2, z), q, sc.set(s, s * (0.8 + rnd() * 0.5), s));
    trees.setMatrixAt(placed++, m4);
  }
  trees.count = placed;

  const villages = [0.06, 0.19, 0.33, 0.62, 0.8, 0.93];
  const houseGeo = new THREE.BoxGeometry(1.4, 1.1, 1.4); houseGeo.translate(0, 0.55, 0);
  const houseMat = new THREE.MeshBasicMaterial({ color: 0xf4ecda });
  const houseEdgeMat = new THREE.LineBasicMaterial({ color: 0x2b2620 });
  const HOUSES = villages.length * 7, houses = new THREE.InstancedMesh(houseGeo, houseMat, HOUSES);
  const lightPos = [];
  let hi = 0;
  const houseEdges = new THREE.Group();
  const edgeGeo = new THREE.EdgesGeometry(houseGeo);
  for (const v of villages) {
    const c = curve.getPointAt(v), tan = curve.getTangentAt(v);
    for (let k = 0; k < 7; k++) {
      const side = k % 2 ? 1 : -1, x = c.x + tan.z * side * (2.4 + rnd() * 3) + (rnd() - 0.5) * 6, z = c.z - tan.x * side * (2.4 + rnd() * 3) + (rnd() - 0.5) * 6;
      const y = Math.max(0.3, height(x, z));
      m4.compose(p3.set(x, y, z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 3), sc.set(1, 0.8 + rnd() * 0.6, 1));
      houses.setMatrixAt(hi++, m4);
      const e = new THREE.LineSegments(edgeGeo, houseEdgeMat); e.applyMatrix4(m4); houseEdges.add(e);
      lightPos.push(x, y + 1.0, z);
    }
  }
  const lights = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lightPos, 3)),
    new THREE.PointsMaterial({ color: 0xffd27a, size: 0.9, sizeAttenuation: true, transparent: true, depthWrite: false }),
  );

  /* ---------------- labels (sprites) ---------------- */
  function label(text, sub, opts = {}) {
    const c = document.createElement('canvas'), x = c.getContext('2d'), F = 2;
    x.font = `${30 * F}px "Instrument Serif", Georgia, serif`;
    const w1 = x.measureText(text).width; x.font = `500 ${13 * F}px "IBM Plex Mono", monospace`;
    const w2 = sub ? x.measureText(sub).width : 0, W = Math.max(w1, w2) + 34 * F, H = (sub ? 72 : 52) * F;
    c.width = W; c.height = H + 18 * F;
    x.fillStyle = opts.bg || '#fbf6ea'; x.strokeStyle = '#2b2620'; x.lineWidth = 2.5 * F;
    x.beginPath(); x.roundRect(2 * F, 2 * F, W - 4 * F, H - 4 * F, 12 * F); x.fill(); x.stroke();
    x.beginPath(); x.moveTo(W / 2 - 9 * F, H - 3 * F); x.lineTo(W / 2, H + 14 * F); x.lineTo(W / 2 + 9 * F, H - 3 * F); x.fill(); x.stroke();
    x.fillStyle = opts.fg || '#2b2620'; x.textAlign = 'center';
    x.font = `${30 * F}px "Instrument Serif", Georgia, serif`; x.fillText(text, W / 2, 36 * F);
    if (sub) { x.fillStyle = opts.sub || '#c4642f'; x.font = `500 ${13 * F}px "IBM Plex Mono", monospace`; x.fillText(sub, W / 2, 60 * F); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
    const k = opts.size || 0.022; s.scale.set(c.width * k / F, c.height * k / F, 1); s.center.set(0.5, 0); s.renderOrder = 5;
    return s;
  }
  const marks = new THREE.Group();
  const markAt = (km, text, sub, o) => { const s = label(text, sub, o), p = curve.getPointAt((km / KM_TOTAL) % 1); s.position.set(p.x, p.y + 1.2, p.z); s.userData.km = km; marks.add(s); return s; };
  markAt(0, 'Start · Finish', '4:00 AM · 12:07 PM', { bg: '#c4642f', fg: '#fbf6ea', sub: '#fbf6ea' });
  markAt(21, '21 km', '2 H 45 M');
  markAt(28.5, 'Halfway', 'KM 28–29');
  markAt(33.4, '33.4 km', 'CAP + GOGGLES');
  markAt(48, '48 km', '11:00 AM · WALK');
  const region = (x, z, text, sub) => { const s = label(text, sub, { size: 0.03, bg: '#f4ecda' }); s.position.set(x, height(x, z) + 6, z); marks.add(s); };
  region(70, -12, 'Khadakwasla', 'THE DAM WATERS');
  region(-20, 34, 'toward Panshet', 'HILLS');
  region(-72, -24, 'toward Warasgaon', 'KM 24–33.4');

  /* ---------------- the runner sprite ---------------- */
  const rc = document.createElement('canvas'); rc.width = 256; rc.height = 320;
  const rctx = rc.getContext('2d');
  const rtex = new THREE.CanvasTexture(rc); rtex.colorSpace = THREE.SRGBColorSpace;
  const runner = new THREE.Sprite(new THREE.SpriteMaterial({ map: rtex, depthTest: false, transparent: true }));
  runner.center.set(0.5, 0.04); runner.scale.set(4.2, 5.25, 1); runner.renderOrder = 10;
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.15, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xc4642f, transparent: true, opacity: 0.85, depthTest: false }));
  halo.renderOrder = 9;
  function drawRunner(km, phase) {
    rctx.clearRect(0, 0, rc.width, rc.height);
    const wr = km > 33.4 && km < 47 ? ((km * 1.4) % 1) < 0.35 : false; // walk-run with Ritesh
    const walking = km >= 47 || wr;
    const pose = walking ? R.Poses.walk(phase, { sweat: km > 40 ? 3 : 1 }) : R.Poses.run(phase, { bottle: 'near', sweat: km > 30 ? 1 : 0 });
    const s = 1.35;
    R.draw(rctx, pose, { x: 118, y: 300 - R.footY(pose) * s, scale: s });
    rtex.needsUpdate = true;
  }

  /* ---------------- sun & moon ---------------- */
  const disc = (color) => new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, fog: false }));
  const sun = disc(0xe9a25a), moon = disc(0xf3ead2);
  const sunRim = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 41 }, (_, i) => new THREE.Vector3(Math.cos(i / 40 * Math.PI * 2), Math.sin(i / 40 * Math.PI * 2), 0.01))), new THREE.LineBasicMaterial({ color: 0x2b2620 }));
  sun.add(sunRim);

  /* ---------------- scene ---------------- */
  const scene = new THREE.Scene();
  scene.add(terrain, water, tube, trees, houses, houseEdges, lights, marks, runner, halo, sun, moon);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 600);

  /* ---------------- elevation profile (HUD) ---------------- */
  const prof = section.querySelector('[data-profile]');
  const PN = 220, prY = [];
  for (let i = 0; i <= PN; i++) prY.push(curve.getPointAt((i / PN) * 0.9999).y);
  const yMin = Math.min(...prY), yMax = Math.max(...prY);
  const px = (km) => (km / KM_TOTAL) * 300, py = (y) => 56 - ((y - yMin) / (yMax - yMin)) * 48;
  const pathD = prY.map((y, i) => `${i ? 'L' : 'M'}${px((i / PN) * KM_TOTAL).toFixed(1)} ${py(y).toFixed(1)}`).join('');
  if (prof) prof.innerHTML = `<rect x="${px(24)}" y="0" width="${px(33.4) - px(24)}" height="60" fill="currentColor" opacity="0.12"/>
    <path d="${pathD} L300 60 L0 60Z" fill="currentColor" opacity="0.08"/>
    <path d="${pathD}" fill="none" stroke="currentColor" stroke-width="1.6" vector-effect="non-scaling-stroke"/>
    <clipPath id="ku-walked"><rect x="0" y="0" width="0" height="60" data-prof-clip/></clipPath>
    <path d="${pathD}" fill="none" stroke="var(--r-rust)" stroke-width="3.2" vector-effect="non-scaling-stroke" clip-path="url(#ku-walked)"/>
    <line x1="${px(48)}" x2="${px(48)}" y1="0" y2="60" stroke="currentColor" stroke-dasharray="2 3" vector-effect="non-scaling-stroke"/>
    <circle r="4" fill="var(--r-rust)" stroke="currentColor" stroke-width="1.5" data-prof-dot vector-effect="non-scaling-stroke"/>`;
  const profClip = prof?.querySelector('[data-prof-clip]'), profDot = prof?.querySelector('[data-prof-dot]');

  /* ---------------- time ↔ km ---------------- */
  const SPLITS = [[0, 240], [21, 405], [33.4, 540], [47.5, 660], [55, 727.07]]; // minutes after midnight
  function minutesAt(km) {
    for (let i = 0; i < SPLITS.length - 1; i++) { const [k0, m0] = SPLITS[i], [k1, m1] = SPLITS[i + 1]; if (km <= k1) return m0 + (m1 - m0) * ((km - k0) / (k1 - k0)); }
    return SPLITS[SPLITS.length - 1][1];
  }
  const fmtClock = (min) => { const h = Math.floor(min / 60), m = Math.floor(min % 60); return `${h > 12 ? h - 12 : h}:${String(m).padStart(2, '0')}`; };

  /* ---------------- frame ---------------- */
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), wantPos = new THREE.Vector3(), wantLook = new THREE.Vector3();
  let progress = 0, lastKm = -1, phase = 0, first = true, inView = false, raf = 0;
  const root = document.documentElement;

  function readScroll() {
    const r = stage.getBoundingClientRect(), span = r.height - innerHeight;
    progress = Math.min(1, Math.max(0, -r.top / Math.max(1, span)));
  }
  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 1.75), w = sticky.clientWidth, h = sticky.clientHeight;
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.fov = w < h ? 58 : 42; camera.updateProjectionMatrix();
    U.uDpr.value = dpr;
  }

  function frame() {
    raf = 0;
    readScroll();
    const intro = 1 - sstep(0.0, 0.06, progress);
    const km = Math.min(KM_END, Math.max(0, (progress - 0.05) / 0.93) * KM_END);
    const u = (km / KM_TOTAL) % 1;
    const minutes = minutesAt(km), hour = minutes / 60;

    // palette
    const P = palette(hour);
    U.uPaper.value.copy(P.paper); U.uPaper2.value.copy(P.paper2); U.uInk.value.copy(P.ink); U.uRust.value.copy(P.rust);
    U.uSky.value.copy(P.sky); U.uWater.value.copy(P.water); U.uNight.value = P.night; U.uProg.value = u;
    scene.background = P.sky;
    treeMat.color.copy(P.ink).lerp(P.paper, 0.5);
    houseMat.color.copy(P.paper2); houseEdgeMat.color.copy(P.ink);
    lights.material.opacity = Math.min(1, P.night * 1.4);
    halo.material.color.copy(P.rust);
    section.style.setProperty('--r-paper', '#' + P.sky.getHexString());
    section.style.setProperty('--r-ink', '#' + P.ink.getHexString());
    section.style.setProperty('--r-rust', '#' + P.rust.getHexString());
    section.style.setProperty('--r-card', `rgba(${Math.round(P.paper.r * 255)},${Math.round(P.paper.g * 255)},${Math.round(P.paper.b * 255)},0.9)`);
    sticky.style.background = '#' + P.sky.getHexString();

    // runner on the route
    const p = curve.getPointAt(u), tan = curve.getTangentAt(u);
    if (Math.abs(km - lastKm) > 0.0005 || first) {
      phase = (phase + Math.abs(km - lastKm) * 3.2) % 1;
      drawRunner(km, phase);
    }
    lastKm = km;
    runner.position.copy(p).y += 0.05;
    halo.position.copy(p).y += 0.08;

    // camera: a 3/4 chase from the runner's right, with an overview at the very start
    const side = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    const close = innerWidth < 720 ? 1.25 : 1;
    wantPos.copy(p).addScaledVector(side, -24 * close).addScaledVector(tan, -15 * close); wantPos.y = p.y + 15 * close;
    wantLook.copy(p).addScaledVector(tan, 4); wantLook.y = p.y + 1.2;
    if (intro > 0) {
      const ov = new THREE.Vector3(30, 130, 120), ol = new THREE.Vector3(0, 0, 0);
      wantPos.lerp(ov, intro); wantLook.lerp(ol, intro);
    }
    if (first) { camPos.copy(wantPos); camLook.copy(wantLook); first = false; }
    camPos.lerp(wantPos, 0.14); camLook.lerp(wantLook, 0.14);
    camera.position.copy(camPos); camera.lookAt(camLook);

    // sun and moon on a sky arc behind the scene
    const sunA = ((hour - 6.4) / 12) * Math.PI;
    const skyR = 260, center = camLook.clone();
    sun.position.set(center.x + Math.cos(sunA) * skyR * 0.9, Math.sin(sunA) * skyR * 0.55 + 8, center.z - 140);
    sun.scale.setScalar(9); sun.lookAt(camera.position); sun.visible = hour > 6.1;
    sun.material.color.set(hour < 7.5 ? 0xe57f4a : hour > 10.5 ? 0xd9663a : 0xe9a25a);
    sunRim.material.color.copy(P.ink);
    moon.position.set(center.x - 120, 70 - (hour - 4) * 20, center.z - 150); moon.scale.setScalar(6); moon.lookAt(camera.position); moon.visible = hour < 6.6;
    moon.material.opacity = Math.min(1, P.night * 1.2 + 0.2);
    U.uSun.value.set(hour < 6.2 ? -0.4 : Math.cos(sunA) * 0.8, hour < 6.2 ? 0.6 : Math.max(0.25, Math.sin(sunA)), 0.35);

    // labels fade near the camera's km
    marks.children.forEach((m) => { if (m.userData.km !== undefined) m.material.opacity = intro > 0.5 ? 1 : (Math.abs(m.userData.km - km) < 9 || m.userData.km === 0 ? 1 : 0.35); });

    renderer.render(scene, camera);

    // HUD + beats
    hud.km.textContent = km.toFixed(1);
    hud.clock.textContent = fmtClock(minutes) + (hour < 12 ? ' am' : ' pm');
    hud.steps.textContent = Math.round((70000 * km) / KM_TOTAL).toLocaleString('en-IN');
    hud.kcal.textContent = Math.round((7207 * km) / KM_TOTAL).toLocaleString('en-IN');
    const prevOn = beats.findIndex((b) => b.classList.contains('is-on'));
    let onIdx = -1;
    beats.forEach((b, i) => { const on = intro < 0.6 && km >= +b.dataset.from && km < +b.dataset.to; b.classList.toggle('is-on', on); b.setAttribute('aria-hidden', String(!on)); if (on) onIdx = i; });
    if (onIdx !== prevOn) beats.forEach((b) => b.querySelectorAll('a').forEach((a) => (a.tabIndex = b.classList.contains('is-on') ? 0 : -1)));
    if (profClip) profClip.setAttribute('width', px(km));
    if (profDot) { const i = Math.round((km / KM_TOTAL) * PN); profDot.setAttribute('cx', px(km)); profDot.setAttribute('cy', py(prY[i])); }

    // keep animating while the camera settles
    if (inView && (camPos.distanceToSquared(wantPos) > 0.0004 || camLook.distanceToSquared(wantLook) > 0.0004)) raf = requestAnimationFrame(frame);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };

  resize();
  addEventListener('resize', () => { resize(); kick(); });
  addEventListener('scroll', () => { if (inView) kick(); }, { passive: true });
  new IntersectionObserver((es) => es.forEach((e) => { inView = e.isIntersecting; if (inView) kick(); }), { rootMargin: '100px' }).observe(stage);
  kick();
  window.__kuRace = { curve, height, get km() { return lastKm; } };
}
