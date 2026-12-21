/* ══════════════════════════════════════════════════════════════════════════
   RACE VISUALIZER ENGINE: concept sketch for ING Night Marathon Luxembourg 2027 (Ceven Labs, Nov 2026).
   Adapt FOCUS, TEXT, PAL, NOTE_VIEW, stopName/fmtKm and the landmark builders per event.

   data/city.json   OpenStreetMap buildings (+ parts, roof shapes, colours and a
                    satellite-sampled roof colour), streets, water, green, trees,
                    railways; local metres around Rådhusparken (x east, z south), ×0.5
   data/route.json  the course from the organiser's GPX (smoothed, 5 m steps),
                    street half-width, sights with km, resident notes, landmark models
   ══════════════════════════════════════════════════════════════════════════ */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MOBILE = matchMedia('(max-width: 860px)').matches;
let MARATHON = 42.195;        // the distance of the race on screen (42.195 or 21.0975); switched with the race toggle
let RACE = 'm';
const DISTS = { m: 42.195, h: 21.0975 };   // the distance of each race on the page
const KM_EVERY = 5;          // a km post every … km
const sliderKm = () => Math.min(MARATHON, +document.getElementById('kmSlider').value);
// highlights with a 3D model get a short pause: the course stops, the camera circles the place, everything around it dims
// highlights with a 3D model get a short pause: the course stops, the camera circles the place, everything around it dims
const FOCUS = {
  philharmonie: { g: 'philharmonie', r: 110, ty: 10, R: 430, Y: 170 },
  rotebreck: { g: 'rotebreck', r: 190, ty: -45, R: 560, Y: 95 },
  adolphe: { g: 'adolphe', r: 90, ty: -25, R: 380, Y: 75 },
  passerelle: { g: 'passerelle', r: 150, ty: -25, R: 460, Y: 85 },
  gellefra: { g: 'gellefra', also: ['kathedrale'], r: 110, ty: 12, R: 380, Y: 140 },
};   // highlight -> its model, and how far to circle (m)
const DWELL = 0.035;         // share of the Ruten chapter each pause takes
const DWELL_SECONDS = 5;  // how long autoplay lingers at 1×
let DW = [], DW_W = 0, DW_M = 1;
function setupDwells() {
  DW = routeData.lm.map((sg, j) => ({ sg, j })).filter((o) => FOCUS[o.sg.key]).map(({ sg, j }) => ({ j, key: sg.key, x: sg.x, z: sg.z, r: FOCUS[sg.key].r, g: FOCUS[sg.key].g, ty: FOCUS[sg.key].ty, fR: FOCUS[sg.key].R, fY: FOCUS[sg.key].Y, keep: [FOCUS[sg.key].g, ...(FOCUS[sg.key].also || [])].join('+'), d: R.kmToD(sg.km), mv: invSmooth(sg.km / MARATHON) })).sort((a, b) => a.d - b.d);
  DW_W = DWELL / (0.97 - HOLD); DW_M = 1 - DW.length * DW_W;
  for (const o of DW) {         // the pause starts exactly from the runners' camera and turns, one way only, towards where the route goes next
    follow(o.d); o.tIn = wantTgt.clone(); const pIn = wantPos.clone();
    o.aIn = Math.atan2(pIn.z - o.z, pIn.x - o.x); o.rIn = Math.hypot(pIn.x - o.x, pIn.z - o.z); o.yIn = pIn.y;
    follow(Math.min(R.len, o.d + LEAVE)); const aOut = Math.atan2(wantPos.z - o.z, wantPos.x - o.x);
    const turn = Math.atan2(Math.sin(aOut - o.aIn), Math.cos(aOut - o.aIn));
    o.A = Math.sign(turn || 1) * clamp(Math.abs(turn), 0.3, 0.7);
    o.R = o.fR ?? o.r * 2.0 + 220; o.Y = o.fY ?? o.r * 1.0 + 170 + o.ty * 0.6; { const ly = liftAt(o.x, o.z); o.Y += ly; o.T = new THREE.Vector3(o.x, o.ty + ly, o.z); }
  }
}
const LEAVE = 450;            // metres of route over which the camera hands back from the pause to the runners' view
function dwellPose(o, t, P, Tg) {   // t 0..1 through the pause: zoom in during the first half, arc steadily the whole time
  const e = smooth(clamp(t / 0.55, 0, 1)), ang = o.aIn + o.A * smooth(t), rr = lerp(o.rIn, o.R, e), yy = lerp(o.yIn, o.Y, e);
  P.set(o.x + Math.cos(ang) * rr, yy, o.z + Math.sin(ang) * rr); Tg.lerpVectors(o.tIn, o.T, e);
}
function courseAt(u) {      // u in 0..1 over the moving part of Ruten -> where the runners are, or which pause
  let acc = 0, mvPrev = 0;
  for (let i = 0; i < DW.length; i++) {
    const len = (DW[i].mv - mvPrev) * DW_M;
    if (u < acc + len) return { d: smooth(mvPrev + (u - acc) / DW_M) * R.len, dw: -1 };
    acc += len;
    if (u < acc + DW_W) return { d: DW[i].d, dw: i, t: (u - acc) / DW_W };
    acc += DW_W; mvPrev = DW[i].mv;
  }
  return { d: smooth(clamp(mvPrev + (u - acc) / DW_M, 0, 1)) * R.len, dw: -1 };
}
const uOfMove = (mv) => mv * DW_M + DW_W * DW.filter((o) => o.mv < mv).length;
const uOfDwell = (i, t) => DW[i].mv * DW_M + DW_W * i + DW_W * t;
const HOLD = 0.18;           // share of the course chapter spent on the start area before the ribbon sets off
function hash(i) { let x = (i + 1) * 374761393; x = (x ^ (x >>> 13)) * 1274126177; x ^= x >>> 16; return (x >>> 0) / 4294967296; }
const C = (hex) => new THREE.Color(hex);

/* ── language ─────────────────────────────────────────────────────────── */
let LANG = 'da';
try { LANG = localStorage.getItem('lux-lang') || 'da'; } catch { /* storage blocked */ }
try { const v = localStorage.getItem('lux-race'); if (v && DISTS[v]) RACE = v; } catch { /* storage blocked */ }
const fmtDec = (n, d = 1) => (LANG !== 'en' ? n.toFixed(d).replace('.', ',') : n.toFixed(d));
const distTxt = () => { const d = DISTS[RACE]; return fmtDec(d, d === 42.195 ? 3 : d % 1 ? 1 : 0); };   // 21,1 km and 10 km, as races write them
const fmtKm = (s) => (s.kind === 'finish' ? distTxt() : fmtDec(s.km));               // the finish shows the exact race distance
const stopName = (s) => sight(s);       // the stop list names the start venue; its map label keeps the street
const TEXT = {
  da: {
    'prof.h': 'Höhenprofil',
    loading: 'Luxemburg wird gebaut', kicker: '',
    nav: { hero: 'Start', course: 'Strecke', explore: 'Entdecken' },
    title: { m: 'ING Night Marathon', h: 'ING Night Marathon' }, race: { m: 'Marathon', h: 'Halbmarathon' },
    sub: 'Luxemburg bei Nacht: vom Kirchberg über die Rote Brücke,\ndurch die Altstadt und über die Täler der Stadt.', big: ['', ''],
    facts: ['Samstag, 8. Mai 2027, 19:00 Uhr', 'Start und Ziel an der LUXEXPO THE BOX'],
    'course.h': 'Die Strecke', play: 'Abspielen', pause: 'Pause', lap1: '', lap2: '',
    'course.m': 'Start an der LUXEXPO THE BOX auf dem Kirchberg. Über die Avenue Kennedy an der Philharmonie vorbei und über die Rote Brücke in die Stadt, durch Limpertsberg und die Altstadt am Knuedler. Dann Belair und Hollerich, über die Adolphe-Brücke, hinunter ins Petruss-Tal, durchs Bahnhofsviertel und über die Passerelle zur Gëlle Fra. Zurück über die Rote Brücke ins Ziel auf dem Kirchberg.',
    'course.h2': 'Start an der LUXEXPO THE BOX. Über die Avenue Kennedy und die Rote Brücke in die Stadt, durch Limpertsberg und die Altstadt am Knuedler, dann über die Rote Brücke zurück ins Ziel auf dem Kirchberg.',
    'ex.h': 'Entdecken', 'ex.p': 'Die ganze Strecke von oben, Norden oben. Ziehen Sie die Karte, um sie zu verschieben, und ziehen Sie mit der rechten Maustaste (oder mit gedrückter Umschalttaste), um sie zu drehen und zu neigen. Zoomen mit den Knöpfen oder mit zwei Fingern. Der Schieberegler zeichnet die Strecke bis zu jedem Punkt.', 'ex.km': 'Km',
    'ex.sights': 'Orte', 'ex.kms': 'Kilometer',
    start: 'Start und Ziel', finish: 'Ziel', music: 'Musik', sketch: 'Konzeptskizze',
    footer: 'Konzeptskizze von Ceven Labs. Kein offizielles Produkt des ING Night Marathon Luxembourg; ohne Vereinbarung nicht zu verwenden oder weiterzugeben. Die Strecke folgt den GPX-Dateien von 2026 und kann von der Strecke 2027 abweichen; siehe ing-night-marathon.lu. Höhen: Copernicus DEM. Kartendaten © OpenStreetMap-Mitwirkende.',
  },
  en: {
    'prof.h': 'Elevation',
    loading: 'Building Luxembourg', kicker: '',
    nav: { hero: 'Start', course: 'Course', explore: 'Explore' },
    title: { m: 'ING Night Marathon', h: 'ING Night Marathon' }, race: { m: 'Marathon', h: 'Half marathon' },
    sub: 'Luxembourg by night: from Kirchberg over the Red Bridge,\nthrough the old town and across the city\'s valleys.', big: ['', ''],
    facts: ['Saturday 8 May 2027, 19:00', 'Start and finish at LUXEXPO THE BOX'],
    'course.h': 'The course', play: 'Play', pause: 'Pause', lap1: '', lap2: '',
    'course.m': 'The start is at LUXEXPO THE BOX on Kirchberg. Along Avenue Kennedy past the Philharmonie and over the Red Bridge into the city, through Limpertsberg and the old town at the Knuedler. Then Belair and Hollerich, over Pont Adolphe, down into the Pétrusse valley, through the station quarter and over the Passerelle to the Gëlle Fra. Back over the Red Bridge to the finish on Kirchberg.',
    'course.h2': 'The start is at LUXEXPO THE BOX. Along Avenue Kennedy and over the Red Bridge into the city, through Limpertsberg and the old town at the Knuedler, then back over the Red Bridge to the finish on Kirchberg.',
    'ex.h': 'Explore', 'ex.p': 'The whole course from above, north up. Drag the map to move it, and drag with the right mouse button (or hold Shift) to rotate and tilt. Zoom with the buttons or pinch. The slider draws the course up to any point.', 'ex.km': 'Km',
    'ex.sights': 'Places', 'ex.kms': 'Km markers',
    start: 'Start and finish', finish: 'Finish', music: 'Music', sketch: 'Concept sketch',
    footer: 'Concept sketch by Ceven Labs. Not an official product of the ING Night Marathon Luxembourg; not to be used or shared without agreement. The course follows the 2026 GPX files and may differ from the 2027 course; see ing-night-marathon.lu. Elevation: Copernicus DEM. Map data © OpenStreetMap contributors.',
  },
};
const T = (k) => TEXT[LANG][k] ?? TEXT.da[k] ?? k;

/* ── palette ──────────────────────────────────────────────────────────── */
const PAL = {   // ING Night Marathon at night: the course in ING orange #FF6100 (it blooms), white km posts to read in the dark,
  // ink #333 for the arch panel. Luxembourg at night: sandstone and slate in the old town, the valleys dark and wooded,
  // the city glow on the horizon.
  blue: '#ff6a12', teal: '#333333', navy: '#f1eeea', orange: '#ff6100', sand: '#1b1d27', brown: '#2a2833', red: '#ff6100',
  skyTop: '#03050c', skyHorizon: '#1d1d33', fog: '#080a14',
  land: '#151824', green: '#101b17', water: '#050a16', pier: '#191b24', beach: '#1c1c22',
  road: ['#2b2727', '#272426', '#232124', '#1f1d21'],
  wall: '#a59c8e', roofFlat: '#6f6c6a', roofTile: '#5d4f4a', roofSlate: '#4c4b55',
  tree: ['#0f2219', '#0c1d15', '#12271c', '#0a1912'],
};

/* ── renderer ─────────────────────────────────────────────────────────── */
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, MOBILE ? 1.5 : 2));   // adapted to the frame rate later
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;      // redrawn only when the view moves (see loop)
$('#stage').appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(C(PAL.fog), 15000, 48000);
const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 20, 70000);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
const composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), MOBILE ? 0.28 : 0.34, 0.3, 0.9);   // strength, radius, threshold
composer.addPass(bloom); composer.addPass(new OutputPass());
// shared by the building shader and the loop: how far the course is drawn, the light of the course and of the street lamps
const NIGHT = { uReveal: { value: 1e9 }, uRouteCol: { value: new THREE.Color('#ff7a26') }, uLamp: { value: new THREE.Color('#ffb877') }, uWin: { value: 0.6 } };
const SUN_DIR = new THREE.Vector3(0.48, 0.78, 0.40).normalize();
scene.add(new THREE.HemisphereLight(C('#4a5c98'), C('#0c0d16'), 0.95));   // night: blue sky light, a dark ground bounce
const sun = new THREE.DirectionalLight(C('#a9b8ff'), 0.85);           // the moon
sun.castShadow = true;
sun.shadow.mapSize.set(MOBILE ? 1024 : 2048, MOBILE ? 1024 : 2048);
sun.shadow.bias = -0.0012; sun.shadow.normalBias = 2.4;
sun.shadow.camera.near = 10; sun.shadow.camera.far = 9000;
scene.add(sun, sun.target);
const OUTPUT = '\n#include <colorspace_fragment>\n';   // preprocessor line: must stand alone

/* ── terrain: a height grid under the whole map (data/terrain.bin, decimetres), exaggerated so a gentle city still reads ── */
let TER = null, DRAPED = 0;
const EXAG = (() => { try { const q = parseFloat(new URLSearchParams(location.search).get('exag')); if (q >= 0) return q; } catch { /* no query */ } return 1.15; })();
function terrainRaw(x, z) {      // metres above sea level, fading to 0 over the last 600 m of the map window
  if (!TER) return 0;
  const { x0, z0, step, nx, nz, h } = TER, fx = (x - x0) / step, fz = (z - z0) / step;
  if (fx < 0 || fz < 0 || fx > nx - 1.001 || fz > nz - 1.001) return 0;
  const i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j, k = j * nx + i;
  const v = ((h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + nx] * (1 - a) + h[k + nx + 1] * a) * b) * 0.1;
  const e = Math.min(x - WIN[0], WIN[1] - x, z - WIN[2], WIN[3] - z);
  return Math.max(0, v) * smooth(clamp(e / 600, 0, 1));
}
let PADS = []; const PAD_EDGE = 16;     // level pads under the hand-built landmarks (see setPads)
function padDist(p, ring) {        // 0 inside the ring, else the distance to its edge
  let ins = false, best = 1e18;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[j], [bx, bz] = ring[i];
    if ((bz > p[1]) !== (az > p[1]) && p[0] < (ax - bx) * (p[1] - bz) / (az - bz) + bx) ins = !ins;
    const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1e-9, t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - az) * dz) / L));
    best = Math.min(best, Math.hypot(p[0] - ax - t * dx, p[1] - az - t * dz));
  }
  return ins ? 0 : best;
}
let CORR = null, CORR_DECKS = []; const CORR_W = 12, CORR_E = 22, CORR_C = 25;
function setCorridor(c) {
  CORR = null; if (!c || !c.pts || !TER) return;
  const P = c.pts, n = P.length / 2, xs = new Float32Array(n), zs = new Float32Array(n), raw = new Float32Array(n), lo = new Float32Array(n), hs = new Float32Array(n), grid = new Map();
  const wet = new Uint8Array(n);
  const onDeck = (x, z) => CORR_DECKS.some((D) => { for (let k = 0; k + 3 < D.length; k += 2) { const ax = D[k], az = D[k + 1], dx = D[k + 2] - ax, dz = D[k + 3] - az, L2 = dx * dx + dz * dz || 1e-9, t = clamp(((x - ax) * dx + (z - az) * dz) / L2, 0, 1); if (Math.hypot(x - ax - t * dx, z - az - t * dz) < 30) return true; } return false; });
  for (let i = 0; i < n; i++) { xs[i] = P[2 * i] / 10; zs[i] = P[2 * i + 1] / 10; raw[i] = terrainRaw(xs[i], zs[i]); wet[i] = raw[i] < 0.3 || onDeck(xs[i], zs[i]) ? 1 : 0; }
  for (let i = 0; i < n; i++) { let m = 1e9; for (let k = Math.max(0, i - 3); k <= Math.min(n - 1, i + 3); k++) if (!wet[k]) m = Math.min(m, raw[k]); lo[i] = m < 1e8 ? m : raw[i]; }
  for (let i = 0; i < n; i++) { let a = 0, w = 0; for (let k = Math.max(0, i - 12); k <= Math.min(n - 1, i + 12); k++) { if (wet[k]) continue; const q = 1 - Math.abs(k - i) / 13; a += lo[k] * q; w += q; } hs[i] = w ? a / w : raw[i]; }
  for (let i = 0; i < n; i++) if (wet[i]) xs[i] = 1e9;          // course points over water are not part of the corridor
  for (let i = 0; i < n; i++) { const key = (Math.floor(xs[i] / CORR_C) + 4096) * 8192 + Math.floor(zs[i] / CORR_C) + 4096; if (!grid.has(key)) grid.set(key, []); grid.get(key).push(i); }
  CORR = { xs, zs, hs, grid };
}
function corrAt(x, z) {        // [smoothed course height, weight] near the course, else null
  const { xs, zs, hs, grid } = CORR, gx = Math.floor(x / CORR_C) + 4096, gz = Math.floor(z / CORR_C) + 4096; let best = CORR_E * CORR_E, bi = -1;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L = grid.get((gx + a) * 8192 + gz + b); if (!L) continue;
    for (const i of L) { const d = (xs[i] - x) ** 2 + (zs[i] - z) ** 2; if (d < best) { best = d; bi = i; } } }
  if (bi < 0) return null; const d = Math.sqrt(best);
  return [hs[bi], d <= CORR_W ? 1 : smooth(1 - (d - CORR_W) / (CORR_E - CORR_W))];
}
function terrainPadded(x, z) {
  let v = terrainRaw(x, z);
  if (CORR && v > 0.3) { const c = corrAt(x, z); if (c) v += (c[0] - v) * c[1]; }
  for (const pd of PADS) {
    if (x < pd.b[0] || x > pd.b[1] || z < pd.b[2] || z > pd.b[3]) continue;
    const d = padDist([x, z], pd.ring); if (d >= PAD_EDGE) continue;
    const w = smooth(1 - d / PAD_EDGE); v = v + (pd.h - v) * w;
  }
  return v;
}
function setPads(models) {         // one pad per hand-built landmark footprint
  PADS = [];
  for (const flat of (models && models.replace) || []) {
    const ring = ringOf(flat); if (ring.length < 3) continue;
    const c = centroid(ring), hs = [...ring, c].map(([x, z]) => terrainRaw(x, z)), h = hs.reduce((a, b) => a + b, 0) / hs.length;
    const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
    PADS.push({ ring, h, b: [Math.min(...xs) - PAD_EDGE, Math.max(...xs) + PAD_EDGE, Math.min(...zs) - PAD_EDGE, Math.max(...zs) + PAD_EDGE] });
  }
}
const terrainH = (x, z) => terrainPadded(x, z) * EXAG;
function terrainN(x, z, o) {      // slope shading, softened (half way to flat) so exaggerated hills read without dark smudges
  const e = 5, gx = (terrainH(x + e, z) - terrainH(x - e, z)) / (2 * e), gz = (terrainH(x, z + e) - terrainH(x, z - e)) / (2 * e); return o.set(-gx * 0.55, 1, -gz * 0.55).normalize();
}
async function loadTerrain(meta) {
  try {        // data/terrain.png: lossless, height in decimetres + 32768 = red * 256 + green, read without colour management
    const r = await fetch(new URL('./data/terrain.png?v=490bd96a', import.meta.url)); if (!r.ok) return;
    const bmp = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    const cv = document.createElement('canvas'); cv.width = bmp.width; cv.height = bmp.height;
    const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0); const px = g.getImageData(0, 0, bmp.width, bmp.height).data;
    const h = new Int16Array(bmp.width * bmp.height); for (let i = 0; i < h.length; i++) h[i] = px[i * 4] * 256 + px[i * 4 + 1] - 32768;
    TER = { ...meta, h };
  } catch { TER = null; }
}
function drape(pos, uv, MAXE = 28) {      // split flat triangles until no edge is longer than MAXE metres, then lay them on the ground
  const P = [], U = [], M2 = MAXE * MAXE;
  const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[2] - b[2]) ** 2;
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], mu = (a, b) => (a && b ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] : null);
  const out = (v, t) => { P.push(v[0], v[1] + terrainH(v[0], v[2]), v[2]); if (t) U.push(t[0], t[1]); };
  const H = (v) => terrainH(v[0], v[2]);
  const outside = (a, b, c) => Math.max(a[0], b[0], c[0]) < WIN[0] || Math.min(a[0], b[0], c[0]) > WIN[1] || Math.max(a[2], b[2], c[2]) < WIN[2] || Math.min(a[2], b[2], c[2]) > WIN[3];
  const flatEnough = (a, b, c) => {      // the ground is a plane here to within 15 cm: no need to split further
    const ha = H(a), hb = H(b), hc = H(c), e = (p, q, hp, hq) => Math.abs(H(mid(p, q)) - (hp + hq) / 2);
    return e(a, b, ha, hb) < 0.15 && e(b, c, hb, hc) < 0.15 && e(c, a, hc, ha) < 0.15 && Math.abs(H([(a[0] + b[0] + c[0]) / 3, 0, (a[2] + b[2] + c[2]) / 3]) - (ha + hb + hc) / 3) < 0.15;
  };
  const tri = (a, b, c, ta, tb, tc, dep) => {
    const ab = d2(a, b), bc = d2(b, c), ca = d2(c, a), m = Math.max(ab, bc, ca);
    if (m <= M2 || dep > 24 || outside(a, b, c) || (m <= 64 * M2 && flatEnough(a, b, c))) { out(a, ta); out(b, tb); out(c, tc); return; }
    if (m === ab) { const p = mid(a, b), t = mu(ta, tb); tri(a, p, c, ta, t, tc, dep + 1); tri(p, b, c, t, tb, tc, dep + 1); }
    else if (m === bc) { const p = mid(b, c), t = mu(tb, tc); tri(a, b, p, ta, tb, t, dep + 1); tri(a, p, c, ta, t, tc, dep + 1); }
    else { const p = mid(c, a), t = mu(tc, ta); tri(a, b, p, ta, tb, t, dep + 1); tri(p, b, c, t, tb, tc, dep + 1); }
  };
  for (let i = 0; i < pos.length; i += 9) {
    const t = uv ? (k) => [uv[(i / 3 + k) * 2], uv[(i / 3 + k) * 2 + 1]] : () => null;
    tri([pos[i], pos[i + 1], pos[i + 2]], [pos[i + 3], pos[i + 4], pos[i + 5]], [pos[i + 6], pos[i + 7], pos[i + 8]], t(0), t(1), t(2), 0);
  }
  DRAPED += P.length / 9;
  return { pos: P, uv: uv ? U : null };
}
function terrainGround() {      // the land itself: one regular mesh over the terrain grid; sea cells sink under the water plane, so the shore is where they meet
  const { x0, z0, step, nx, nz, h } = TER, k = MOBILE ? 2 : 1, cx = Math.floor((nx - 1) / k) + 1, cz = Math.floor((nz - 1) / k) + 1;
  const pos = new Float32Array(cx * cz * 3), nor = new Float32Array(cx * cz * 3), v = new THREE.Vector3(), idx = [];
  for (let j = 0; j < cz; j++) for (let i = 0; i < cx; i++) {
    const x = x0 + i * k * step, z = z0 + j * k * step, q = (j * cx + i) * 3, sea = h[j * k * nx + i * k] < 0;
    pos[q] = x; pos[q + 1] = sea ? -3 : terrainH(x, z); pos[q + 2] = z;
    terrainN(x, z, v); nor[q] = v.x; nor[q + 1] = v.y; nor[q + 2] = v.z;
  }
  if (TER.shore) for (let n = 0; n < TER.shore.length; n += 2) {   // corners near the coast: height from the distance to the real shore
    const vi = TER.shore[n], i = vi % nx, j = (vi - i) / nx; if (i % k || j % k) continue;
    const q = ((j / k) * cx + i / k) * 3, sd = TER.shore[n + 1] / 10;
    pos[q + 1] = sd < 0 ? Math.max(-3, sd * 0.3) : lerp(sd * 0.3, terrainH(pos[q], pos[q + 2]), smooth(clamp(sd / 15, 0, 1)));
  }
  for (let j = 0; j < cz - 1; j++) for (let i = 0; i < cx - 1; i++) {
    const a = j * cx + i, b = a + 1, c = a + cx, d = c + 1;
    if (pos[a * 3 + 1] < -0.3 && pos[b * 3 + 1] < -0.3 && pos[c * 3 + 1] < -0.3 && pos[d * 3 + 1] < -0.3) continue;   // open water
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(idx);
  DRAPED += idx.length / 3; return g;
}
function dropOn(geo) {        // hand-built models: each vertex follows the ground under it (bridge decks ramp up onto the banks)
  const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + terrainH(p.getX(i), p.getZ(i))); p.needsUpdate = true; geo.computeBoundingSphere();
}

async function getJSON(p) {
  const r = await fetch(new URL(p, import.meta.url));
  if (!r.ok) throw new Error(p + ' ' + r.status);
  return r.json();
}

/* soft edge: the city dissolves into the ground colour towards the edge of the data */
const FADE = { uFadeC: { value: new THREE.Vector2() }, uFadeR: { value: new THREE.Vector2(1, 1) }, uFadeCol: { value: new THREE.Color('#05070e') },
  uFocA: { value: 0 } };
function withFade(mat) {
  const keep = { value: 0 }; mat.userData.keep = keep;       // 1 while this material belongs to the highlight in focus
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, FADE); sh.uniforms.uKeep = keep;
    sh.vertexShader = 'varying vec2 vFadeXZ;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 fadeW = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        fadeW = instanceMatrix * fadeW;
      #endif
      vFadeXZ = (modelMatrix * fadeW).xz;`);
    sh.fragmentShader = 'uniform vec2 uFadeC; uniform vec2 uFadeR; uniform vec3 uFadeCol; uniform float uFocA; uniform float uKeep; varying vec2 vFadeXZ;\n' + sh.fragmentShader.replace('#include <fog_fragment>', `vec2 fadeU = pow(abs((vFadeXZ - uFadeC) / uFadeR), vec2(6.0));
      float fadeE = pow(fadeU.x + fadeU.y, 1.0 / 6.0);
      float focD = uFocA * (1.0 - uKeep);      // a highlight in focus: everything but its model steps back
      gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(vec3(dot(gl_FragColor.rgb, vec3(0.3, 0.59, 0.11))), uFadeCol, 0.6), focD * 0.8);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, uFadeCol, smoothstep(0.8, 1.0, fadeE));
      #include <fog_fragment>`);
  };
  return mat;
}

/* ── sky and ground ───────────────────────────────────────────────────── */
function buildSky() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTop: { value: C(PAL.skyTop) }, uHor: { value: C(PAL.skyHorizon) } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uTop, uHor; varying vec3 vDir;
      float hs(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      void main(){ float h = clamp(vDir.y, 0.0, 1.0); vec3 c = mix(uHor, uTop, pow(smoothstep(0.0, 0.5, h), 0.7));
        c += vec3(0.16, 0.12, 0.26) * exp(-h * 18.0);                          // the city's glow on the haze
        vec3 q = floor(vDir * 520.0); float st = step(0.9975, hs(q)) * smoothstep(0.08, 0.45, h);
        c += vec3(0.85, 0.9, 1.0) * st * (0.4 + 0.6 * hs(q + 3.1));
        gl_FragColor = vec4(c, 1.0); ${OUTPUT} }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(60000, 32, 16), m);
  sky.renderOrder = -10; scene.add(sky);
}
function lambert(hex, off = 0, fade = true) {
  const m = new THREE.MeshLambertMaterial({ color: C(hex), polygonOffset: off !== 0, polygonOffsetFactor: off * 0.3, polygonOffsetUnits: off * 6 });
  return fade ? withFade(m) : m;
}
function upTri(pos, ax, az, bx, bz, cx, cz, y) {
  if ((bz - az) * (cx - ax) - (bx - ax) * (cz - az) >= 0) pos.push(ax, y, az, bx, y, bz, cx, y, cz);
  else pos.push(ax, y, az, cx, y, cz, bx, y, bz);
}
function flatGeo(pos, uv = null) {
  if (TER) ({ pos, uv } = drape(pos, uv));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (TER) { const n = new Float32Array(pos.length), v = new THREE.Vector3(); for (let i = 0; i < pos.length; i += 3) { terrainN(pos[i], pos[i + 2], v); n[i] = v.x; n[i + 1] = v.y; n[i + 2] = v.z; } g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); }
  else g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
function polyGeometry(list, unit, y) {
  const pos = [];
  for (const f of list || []) {
    const pts = [];
    for (let i = 0; i < f.length; i += 2) pts.push(new THREE.Vector2(f[i] * unit, f[i + 1] * unit));
    if (pts.length < 3) continue;
    let tris; try { tris = THREE.ShapeUtils.triangulateShape(pts, []); } catch { continue; }
    for (const t of tris) upTri(pos, pts[t[0]].x, pts[t[0]].y, pts[t[1]].x, pts[t[1]].y, pts[t[2]].x, pts[t[2]].y, y);
  }
  return flatGeo(pos);
}
function ribbonGeometry(lines, unit, width, y) {
  const pos = [];
  for (const f of lines || []) {
    for (let i = 0; i + 3 < f.length; i += 2) {
      const ax = f[i] * unit, az = f[i + 1] * unit, bx = f[i + 2] * unit, bz = f[i + 3] * unit;
      const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1;
      const nx = -dz / L * width / 2, nz = dx / L * width / 2, ex = dx / L * width * 0.35, ez = dz / L * width * 0.35;
      const a0x = ax - ex, a0z = az - ez, b0x = bx + ex, b0z = bz + ez;
      upTri(pos, a0x + nx, a0z + nz, b0x - nx, b0z - nz, b0x + nx, b0z + nz, y);
      upTri(pos, a0x + nx, a0z + nz, a0x - nx, a0z - nz, b0x - nx, b0z - nz, y);
    }
  }
  return flatGeo(pos);
}
function canvasTex(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}
function trackGeometry(lines, unit, width, y) {
  const pos = [], uv = [];
  for (const f of lines || []) {
    let run = 0;
    for (let i = 0; i + 3 < f.length; i += 2) {
      const ax = f[i] * unit, az = f[i + 1] * unit, bx = f[i + 2] * unit, bz = f[i + 3] * unit;
      const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1;
      const nx = -dz / L * width / 2, nz = dx / L * width / 2, v0 = run / 2.4, v1 = (run + L) / 2.4; run += L;
      const A = [ax + nx, az + nz, 0, v0], B = [ax - nx, az - nz, 1, v0], Cc = [bx + nx, bz + nz, 0, v1], D = [bx - nx, bz - nz, 1, v1];
      for (const [p, q2, r] of [[A, D, Cc], [A, B, D]]) {
        const up = (q2[1] - p[1]) * (r[0] - p[0]) - (q2[0] - p[0]) * (r[1] - p[1]) >= 0;
        for (const v of up ? [p, q2, r] : [p, r, q2]) { pos.push(v[0], y, v[1]); uv.push(v[2], v[3]); }
      }
    }
  }
  return flatGeo(pos, uv);
}
function buildGround(city) {
  const u = city.unit;
  const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; scene.add(m); return m; };
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(160000, 160000).rotateX(-Math.PI / 2), lambert(PAL.water, 0, true));   // sea under everything: land polygons from the coastline sit on top
  sea.position.y = -0.4; scene.add(sea);
  add(TER ? terrainGround() : polyGeometry(city.land, u, 0), lambert(PAL.land, -1, true));
  add(polyGeometry(city.beach, u, 0.15), lambert(PAL.beach, -2));
  add(polyGeometry(city.green, u, 0.25), lambert(PAL.green, -2));
  add(polyGeometry(city.railArea, u, 0.35), lambert('#d3cbbd', -2));
  add(polyGeometry(city.water, u, 0.45), lambert(PAL.water, -3));
  add(ribbonGeometry(city.rivers, u, 7, 0.45), lambert(PAL.water, -3));
  add(polyGeometry(city.pier, u, 0.55), lambert(PAL.pier, -3));
  const widths = [13, 9, 6.5, 2.6];
  for (let k = 2; k >= 0; k--) add(ribbonGeometry(city.roads[k], u, widths[k] + 1.1, 0.45 + (3 - k) * 0.05), lambert('#d6ccbb', -4 - (3 - k)));
  for (let k = 3; k >= 0; k--) add(ribbonGeometry(city.roads[k], u, widths[k], 0.95 + (3 - k) * 0.15), lambert(PAL.road[k], -4 - (3 - k)));
  const track = canvasTex(64, 128, (g, w, h) => {
    g.fillStyle = '#9a9086'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { g.fillStyle = i % 2 ? 'rgba(60,50,40,.18)' : 'rgba(255,255,255,.14)'; g.fillRect(hash(i) * w, hash(i + 999) * h, 2, 2); }
    for (let k = 0; k < 4; k++) { g.fillStyle = '#6e5a48'; g.fillRect(w * 0.12, k * h / 4 + 6, w * 0.76, h / 4 * 0.42); }
    const gauge = 1.435 / 3.4 * w / 2;
    for (const sx of [w / 2 - gauge, w / 2 + gauge]) { g.fillStyle = '#5a5d62'; g.fillRect(sx - 2.5, 0, 5, h); g.fillStyle = '#e4e6e8'; g.fillRect(sx - 1.2, 0, 2.4, h); }
  });
  track.wrapS = THREE.ClampToEdgeWrapping;
  const tmat = () => withFade(new THREE.MeshLambertMaterial({ map: track, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -9 }));
  add(trackGeometry(city.rail, u, 3.4, 1.5), tmat());
  add(trackGeometry(city.lrail, u, 3.4, 0.43), tmat());
}

const REGION_SRC = './data/region.png?v=490bd96a';
function buildRegion([x0, x1, z0, z1]) {
  const tex = new THREE.TextureLoader().load(new URL(REGION_SRC, import.meta.url).href); tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.anisotropy = renderer.capabilities.getMaxAnisotropy();   // land and sea run on past the picture
  const m = new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false, color: C('#1c2236') });   // night tint
  const RC = new THREE.Vector2((x0 + x1) / 2, (z0 + z1) / 2), RR = new THREE.Vector2((x1 - x0) / 2, (z1 - z0) / 2);
  m.onBeforeCompile = (sh) => {            // invisible over the detailed map, fully there just before the map's edge fades, gone at its own edge
    Object.assign(sh.uniforms, { uFadeC: FADE.uFadeC, uFadeR: FADE.uFadeR, uRC: { value: RC }, uRR: { value: RR } });
    sh.vertexShader = 'varying vec2 vRXZ;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vRXZ = (modelMatrix * vec4(transformed, 1.0)).xz;');
    sh.fragmentShader = 'uniform vec2 uFadeC, uFadeR, uRC, uRR; varying vec2 vRXZ;\nfloat seR(vec2 p){ vec2 u = pow(abs(p), vec2(6.0)); return pow(u.x + u.y, 1.0 / 6.0); }\n' +
      sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a *= smoothstep(0.72, 0.84, seR((vRXZ - uFadeC) / uFadeR));');
  };
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, g = new THREE.PlaneGeometry((x1 - x0) * 3, (z1 - z0) * 3).rotateX(-Math.PI / 2);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + cx - x0) / (x1 - x0), 1 - (p.getZ(i) + cz - z0) / (z1 - z0));   // picture row 0 = north
  m.polygonOffset = true; m.polygonOffsetFactor = -14; m.polygonOffsetUnits = -60; const mesh = new THREE.Mesh(g, m); mesh.position.set(cx, 0.45, cz); mesh.renderOrder = 1; scene.add(mesh);
}

/* ── buildings ────────────────────────────────────────────────────────── */
const ringOf = (flat) => { const r = []; for (let i = 0; i < flat.length; i += 2) r.push([flat[i], flat[i + 1]]); return r; };
const centroid = (r) => r.reduce((a, p) => [a[0] + p[0] / r.length, a[1] + p[1] / r.length], [0, 0]);
const scaleRing = (r, s, c = centroid(r)) => r.map((p) => [c[0] + (p[0] - c[0]) * s, c[1] + (p[1] - c[1]) * s]);
function pip(x, z, r) {
  let ins = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, zi] = r[i], [xj, zj] = r[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) ins = !ins;
  }
  return ins;
}
const _hsl = {};
function satRoof(hex, fallback) {      // a roof colour from satellite imagery, tamed to the page's palette
  if (hex == null || hex < 0) return null;
  const c = new THREE.Color().setHex(hex); c.getHSL(_hsl);
  if (_hsl.h > 0.16 && _hsl.h < 0.47 && _hsl.s > 0.1) return null;      // tree canopy, not a roof
  c.setHSL(_hsl.h, Math.min(_hsl.s * 1.1, 0.42), clamp(_hsl.l * 1.2 + 0.07, 0.24, 0.86));
  return fallback.clone().lerp(c, 0.72);
}
function buildBuildings(city, models) {
  const u = city.unit, cols = (city.cols || []).map((h) => C(h));
  const wallBase = C(PAL.wall), flatBase = C(PAL.roofFlat), tile = C(PAL.roofTile), slate = C(PAL.roofSlate);
  const replaced = [];
  for (const d of Object.values(models.detail || {})) replaced.push(ringOf(d.out));
  if (models.stadium) replaced.push(scaleRing(ringOf(models.stadium.out), 1.08));      // the hand-built athletics stadium and its stand
  for (const r of models.replace || []) replaced.push(scaleRing(ringOf(r), 1.06));
  for (const r of models.hide || []) replaced.push(ringOf(r));   // hand-built landmarks          // Kengo Kuma's pavilions are built by hand
  const radhus = null, stadNear = null, tivPark = null, TIV = [];
  const marble = C('#d9d6cd'), copper = C('#8fb3a1'), leadGrey = C('#9a9c9e');
  const cells = new Map(); let pos, col, uvs, ab, ar;
  // the course, for the light it casts: a grid of course points (every ~25 m) with their distance along the course
  const RG = new Map(); let rstep = 5;
  if (typeof NIGHT_ROUTE !== 'undefined' && NIGHT_ROUTE) {
    const P = NIGHT_ROUTE.pts; rstep = NIGHT_ROUTE.step;
    for (let i = 0; i < P.length / 2; i += 5) { const x = P[2 * i] / 10, z = P[2 * i + 1] / 10, k = Math.floor(x / 120) + ',' + Math.floor(z / 120); if (!RG.has(k)) RG.set(k, []); RG.get(k).push([x, z, i * rstep]); }
  }
  const nearCourse = (x, z) => { let best = [1e9, 1e9]; const gx = Math.floor(x / 120), gz = Math.floor(z / 120);
    for (let a = -1; a <= 1; a++) for (let b2 = -1; b2 <= 1; b2++) for (const [px, pz, d] of RG.get((gx + a) + ',' + (gz + b2)) || []) { const dd = Math.hypot(px - x, pz - z); if (dd < best[1]) best = [d, dd]; }
    return best; };
  let curB = [0, 0, 0, 0], curR = [1e9, 1e9];     // one mesh per ~700 m tile: off-screen tiles are skipped when drawing and in the shadow pass
  let GY = 0;          // the ground under the building (its lowest corner)
  const push = (x, y, z, c, u = -1, v = -1) => { pos.push(x, y + GY, z); col.push(c.r, c.g, c.b); uvs.push(u, v); ab.push(...curB); ar.push(...curR); };   // u < 0: a roof
  const tri = (a, b, c, k) => { push(a[0], a[1], a[2], k); push(b[0], b[1], b[2], k); push(c[0], c[1], c[2], k); };
  for (let bi = 0; bi < city.b.length; bi++) {
    const b = city.b[bi];
    const h = b[0] * u + hash(bi * 29 + 7) * 0.15, mh = b[1] * u, rc = b[2], rh = b[3] * u, wc = b[4], rcol = b[5];
    const pts = []; for (let i = 6; i < b.length; i += 2) pts.push([b[i] * u, b[i + 1] * u]);
    const n = pts.length; if (n < 3) continue;
    const ctr = centroid(pts);
    { const k = 1 - 0.002 - hash(bi * 17 + 3) * 0.004; for (const q2 of pts) { q2[0] = ctr[0] + (q2[0] - ctr[0]) * k; q2[1] = ctr[1] + (q2[1] - ctr[1]) * k; } }
    GY = TER ? Math.min(...pts.map((q2) => terrainH(q2[0], q2[1]))) : 0;
    if (replaced.some((r) => pip(ctr[0], ctr[1], r) || pts.filter((q2) => pip(q2[0], q2[1], r)).length * 2 >= n)) continue;   // inside a hand-built model, or mostly
    const ck = tivPark && pip(ctr[0], ctr[1], tivPark) ? 'tivoli' : Math.floor(ctr[0] / 700) + ',' + Math.floor(ctr[1] / 700);
    if (!cells.has(ck)) cells.set(ck, { pos: [], col: [], uvs: [], ab: [], ar: [] });
    ({ pos, col, uvs, ab, ar } = cells.get(ck));
    // this building's windows: a seed, the share of lit windows (a few buildings dark), how many warm vs cool, the style
    // (0-1 old town, 2 modern block, 3 office), and its distance to the course
    { const r1 = hash(bi * 19 + 2), dark = hash(bi * 41 + 9) < 0.1, tall = b[0] * u > 21;
      curB = [hash(bi * 13 + 1), dark ? 0.03 : 0.14 + 0.5 * r1, hash(bi * 23 + 5) * (tall ? 1.6 : 0.8), tall ? (hash(bi * 7 + 3) < 0.5 ? 2 : 3) : Math.floor(hash(bi * 31 + 7) * 2)];
      curR = nearCourse(ctr[0], ctr[1]); }
    const inRadhus = radhus && pip(ctr[0], ctr[1], radhus);
    const jitter = (hash(bi) - 0.5) * 0.06;
    let roof;
    if (inRadhus) roof = (h >= 54 ? copper : leadGrey).clone();
    else if (rcol >= 0) roof = flatBase.clone().lerp(cols[rcol], 0.7);
    else if (rc === 1 || rc === 2) roof = (hash(bi * 3 + 1) < 0.62 ? tile : slate).clone();
    else roof = flatBase.clone();
    const sat = !inRadhus && city.sat ? satRoof(city.sat[bi], roof) : null;
    if (sat) roof = sat;
    roof.offsetHSL(0, 0, jitter);
    let wall = (wc >= 0 ? wallBase.clone().lerp(cols[wc], 0.55) : wallBase.clone()).offsetHSL(0, 0, jitter);
    if (sat && wc < 0) wall.lerp(sat, 0.14);
    if (inRadhus) wall = marble.clone();
    if (tivPark && pip(ctr[0], ctr[1], tivPark)) { wall = C(TIV[bi % TIV.length]); roof = C(TIV[(bi * 3 + 2) % TIV.length]).lerp(C('#ffffff'), 0.15); }   // Tivoli Friheden: lively colours
    if (stadNear && h > 6 && pip(ctr[0], ctr[1], stadNear)) { wall = C('#a5503a'); roof = C('#8d9094'); }   // the old brick stand halls beside the stadium
    roof.multiplyScalar(0.5);   // night: dark roofs
    const wallLo = mh < 0.5 ? wall.clone().multiplyScalar(0.8) : wall;
    const gable = rc === 1 && n === 4 && rh > 0.3;
    const eave = rc === 0 || rh <= 0.3 ? h : (rc === 1 && !gable ? h - rh * 0.6 : h - rh);
    let run = hash(bi * 5 + 1) * 57.6;   // each building starts somewhere else in its window grid
    for (let i = 0; i < n; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % n];
      const L = Math.hypot(bx - ax, bz - az), u0 = run / 3.6, u1 = (run + L) / 3.6, v0 = mh / 3.1, v1 = eave / 3.1; run += L;
      push(ax, mh, az, wallLo, u0, v0); push(bx, mh, bz, wallLo, u1, v0); push(bx, eave, bz, wall, u1, v1);
      push(ax, mh, az, wallLo, u0, v0); push(bx, eave, bz, wall, u1, v1); push(ax, eave, az, wall, u0, v1);
    }
    if (gable) {
      const L = (i) => Math.hypot(pts[(i + 1) % 4][0] - pts[i][0], pts[(i + 1) % 4][1] - pts[i][1]);
      const o = L(0) + L(2) >= L(1) + L(3) ? 0 : 1, p = [0, 1, 2, 3].map((k) => pts[(k + o) % 4]);
      const mid = (a, c) => [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], r0 = mid(p[3], p[0]), r1 = mid(p[1], p[2]);
      const P = (q2, y) => [q2[0], y, q2[1]];
      tri(P(p[0], eave), P(p[1], eave), P(r1, h), roof); tri(P(p[0], eave), P(r1, h), P(r0, h), roof);
      tri(P(p[2], eave), P(p[3], eave), P(r0, h), roof); tri(P(p[2], eave), P(r0, h), P(r1, h), roof);
      tri(P(p[1], eave), P(p[2], eave), P(r1, h), wall); tri(P(p[3], eave), P(p[0], eave), P(r0, h), wall);
    } else if ((rc === 2 || rc === 3) && rh > 0.3) {
      const [cx, cz] = ctr;
      if (rc === 2) for (let i = 0; i < n; i++) { const a = pts[i], c = pts[(i + 1) % n]; tri([a[0], eave, a[1]], [c[0], eave, c[1]], [cx, h, cz], roof); }
      else {
        let prev = pts.map((q2) => [q2[0], eave, q2[1]]);
        for (let k = 1; k <= 5; k++) {
          const ang = k / 5 * Math.PI / 2, s = Math.cos(ang), y = eave + rh * Math.sin(ang);
          const ring = pts.map((q2) => [cx + (q2[0] - cx) * s, y, cz + (q2[1] - cz) * s]);
          for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(prev[i], prev[j], ring[j], roof); tri(prev[i], ring[j], ring[i], roof); }
          prev = ring;
        }
      }
    } else {
      let tris; try { tris = THREE.ShapeUtils.triangulateShape(pts.map((q2) => new THREE.Vector2(q2[0], q2[1])), []); } catch { tris = []; }
      for (const t of tris) tri([pts[t[0]][0], eave, pts[t[0]][1]], [pts[t[1]][0], eave, pts[t[1]][1]], [pts[t[2]][0], eave, pts[t[2]][1]], roof);
    }
  }
  const mat = withFade(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  { const fadeCompile = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh) => {
      fadeCompile(sh); Object.assign(sh.uniforms, NIGHT);
      sh.vertexShader = 'attribute vec2 aUv; attribute vec4 aB; attribute vec2 aR; varying vec2 vWin; varying vec4 vB; varying vec2 vR;\n' +
        sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWin = aUv; vB = aB; vR = aR;');
      sh.fragmentShader = 'uniform float uReveal; uniform vec3 uRouteCol; uniform vec3 uLamp; uniform float uWin; varying vec2 vWin; varying vec4 vB; varying vec2 vR;\n' +
        'float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n' +
        sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float hgt = 40.0;
        if (vWin.x > -0.5) {
          hgt = vWin.y * 3.1;
          float cols = vB.w > 2.5 ? 1.7 : (vB.w > 1.5 ? 1.25 : 0.9);              // window columns per 3.6 m bay
          vec2 g = vec2(vWin.x * cols, vWin.y), cell = floor(g), fr = fract(g);
          float ww = vB.w > 2.5 ? 0.12 : (vB.w > 1.5 ? 0.2 : 0.3), hh = vB.w > 2.5 ? 0.16 : 0.24;
          float inWin = step(ww, fr.x) * step(fr.x, 1.0 - ww) * step(hh, fr.y) * step(fr.y, 1.0 - hh * 0.7);
          float r = h21(cell + vB.x * 91.7), lit = step(r, vB.y);
          float shop = 1.0 - step(0.999, cell.y);                                  // the ground floor
          float pick = h21(cell * 1.7 + vB.x * 13.1);
          vec3 wc = mix(vec3(1.0, 0.66, 0.36), vec3(1.0, 0.86, 0.66), pick);    // tungsten to warm white
          wc = mix(wc, vec3(0.72, 0.82, 1.0), step(pick, vB.z * 0.45));            // some cool screens and LED
          float inten = 0.5 + 1.5 * h21(cell * 3.1 + vB.x);
          totalEmissiveRadiance += wc * inWin * lit * inten * (1.0 + shop * 1.2) * uWin * 1.4;
          float shopLit = step(h21(cell + vB.x * 7.0), min(1.0, vB.y * 1.6)) * shop;
          totalEmissiveRadiance += vec3(1.0, 0.84, 0.62) * shopLit * smoothstep(0.08, 0.3, fr.y) * smoothstep(0.92, 0.62, fr.y) * 0.9 * uWin;
          totalEmissiveRadiance += uLamp * 0.09 * exp(-hgt / 3.2);                 // the street lamps light the lower walls
        }
        // the course lights the city as it is drawn: a wave just behind the head of the line, a glow that stays
        float passed = step(vR.x, uReveal), near = smoothstep(130.0, 8.0, vR.y), wave = exp(-max(uReveal - vR.x, 0.0) / 160.0);
        totalEmissiveRadiance += uRouteCol * passed * near * (0.02 + 0.1 * wave) * exp(-hgt / 6.0);`);
    }; }
  const tivMat = withFade(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); (GROUPS.tivoli ||= []).push(tivMat);
  for (const [key, cell] of cells) {
    if (!cell.pos.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(cell.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cell.col, 3));
    g.setAttribute('aUv', new THREE.Float32BufferAttribute(cell.uvs, 2)); g.setAttribute('aB', new THREE.Float32BufferAttribute(cell.ab, 4)); g.setAttribute('aR', new THREE.Float32BufferAttribute(cell.ar, 2));
    g.computeVertexNormals(); g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, key === 'tivoli' ? tivMat : mat); mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh);
  }
}
function buildTrees(city, models = {}) {
  const u = city.unit, greens = PAL.tree.map((h) => C(h));
  { // trees inside or within 10 m of a hand-built landmark (a crown is up to ~13 m across) and trees in the water are left out
    const rr = [], gap = [];
    for (const r of models.replace || []) { rr.push(ringOf(r)); gap.push(10); }
    for (const w of city.water || []) { const r = []; for (let i = 0; i < w.length; i += 2) r.push([w[i] * u, w[i + 1] * u]); if (r.length > 2) { rr.push(r); gap.push(0); } }
    const bb = rr.map((r, k) => { const xs = r.map((p) => p[0]), zs = r.map((p) => p[1]); return [Math.min(...xs) - gap[k], Math.max(...xs) + gap[k], Math.min(...zs) - gap[k], Math.max(...zs) + gap[k]]; });
    if (rr.length) for (const key of ['trees', 'stTrees']) { const a = city[key]; if (!a) continue; const keep = [];
      for (let i = 0; i < a.length; i += 2) { const x = a[i] * u, z = a[i + 1] * u;
        if (!rr.some((r, k) => x >= bb[k][0] && x <= bb[k][1] && z >= bb[k][2] && z <= bb[k][3] && (gap[k] ? padDist([x, z], r) < gap[k] : pip(x, z, r)))) keep.push(a[i], a[i + 1]); }
      city[key] = keep; } }
  const nk = ((models.nordre && models.nordre.out) || []).map(ringOf);
  if (nk.length && city.trees) {         // thin out the generic park trees inside Nordre Kirkegård (its avenues are planted separately)
    const keep = []; for (let i = 0; i < city.trees.length; i += 2) { const x = city.trees[i] * u, z = city.trees[i + 1] * u; if (!nk.some((r) => pip(x, z, r)) || hash(i) < 0.4) keep.push(city.trees[i], city.trees[i + 1]); }
    city = { ...city, trees: keep };
  }
  const glades = ((models.deer && models.deer.glades) || []).map((gl) => ringOf(gl.poly));
  if (glades.length && city.trees) {     // open glades in Marselisborg Dyrehave for the deer
    const keep = []; for (let i = 0; i < city.trees.length; i += 2) { const x = city.trees[i] * u, z = city.trees[i + 1] * u; if (!glades.some((gr) => pip(x, z, gr))) keep.push(city.trees[i], city.trees[i + 1]); }
    city = { ...city, trees: keep };
  }
  const M = new THREE.Matrix4(), q2 = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const treeGeo = new THREE.IcosahedronGeometry(1, 1), treeMat = withFade(new THREE.MeshLambertMaterial({ flatShading: true })); (GROUPS.trees ||= []).push(treeMat);
  for (const [list, r0, rr, ky] of [[city.trees, 3.2, 3.2, 1.25], [city.stTrees, 2.2, 1.8, 1.45]]) {
    const n = (list || []).length / 2; if (!n) continue;
    const cells = new Map();          // one instanced mesh per ~700 m tile, so off-screen trees are skipped
    for (let i = 0; i < n; i++) { const k = Math.floor(list[i * 2] * u / 700) + ',' + Math.floor(list[i * 2 + 1] * u / 700); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i); }
    for (const idx of cells.values()) {
      const inst = new THREE.InstancedMesh(treeGeo, treeMat, idx.length);
      idx.forEach((i, j) => {
        const r = r0 + hash(i * 7 + r0 * 13) * rr;
        p.set(list[i * 2] * u, r * ky + terrainH(list[i * 2] * u, list[i * 2 + 1] * u), list[i * 2 + 1] * u); s.set(r, r * 1.2, r);
        q2.setFromAxisAngle(up, hash(i * 11) * 6.28); M.compose(p, q2, s); inst.setMatrixAt(j, M);
        inst.setColorAt(j, greens[Math.floor(hash(i * 5 + r0) * greens.length)]);
      });
      inst.computeBoundingSphere(); inst.castShadow = true; inst.receiveShadow = true; scene.add(inst);
    }
  }
}

/* ── landmarks: hand-built models ─────────────────────────────────────── */
function wallGeo(ring, y0, top, bay, floor, keep = null) {
  const pos = [], uv = [], n = ring.length, topAt = typeof top === 'function' ? top : () => top;
  let run = 0;
  for (let i = 0; i < n; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % n], L = Math.hypot(bx - ax, bz - az), ta = topAt(i), tb = topAt((i + 1) % n);
    if (keep && !keep(i)) { run += L; continue; }
    pos.push(ax, y0, az, bx, y0, bz, bx, tb, bz, ax, y0, az, bx, tb, bz, ax, ta, az);
    const u0 = run / bay, u1 = (run + L) / bay;
    uv.push(u0, y0 / floor, u1, y0 / floor, u1, tb / floor, u0, y0 / floor, u1, tb / floor, u0, ta / floor);
    run += L;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals(); return g;
}
function capGeo(ring, top) {
  const pos = [], topAt = typeof top === 'function' ? top : () => top;
  let tris; try { tris = THREE.ShapeUtils.triangulateShape(ring.map((p) => new THREE.Vector2(p[0], p[1])), []); } catch { tris = []; }
  for (const t of tris) for (const k of t) pos.push(ring[k][0], topAt(k), ring[k][1]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
function slabGeo(ring, y0, y1) {
  const parts = [wallGeo(ring, y0, y1, 10, 10), capGeo(ring, y1), capGeo(ring, y0)];
  const pos = parts.flatMap((g) => [...g.attributes.position.array]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
function lm(geo, mat) { if (TER) dropOn(geo); const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; scene.add(m); return m; }
let LM_GROUP = null; const GROUPS = {};     // the materials of each hand-built model, so one can stay lit while the rest dims
const LM_MAT = (o) => { const m = withFade(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, ...o })); if (LM_GROUP) (GROUPS[LM_GROUP] ||= []).push(m); return m; };
let keptGroup = null;
function keepGroup(g) { if (g === keptGroup) return; keptGroup = g; const keep = g.split('+'); for (const [k, list] of Object.entries(GROUPS)) for (const m of list) m.userData.keep.value = keep.includes(k) ? 1 : 0; }   // 'deer+trees' keeps both
const FACADE = {
  lighthouse: () => canvasTex(128, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#a9c0cf'); gr.addColorStop(1, '#8aa5b8'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(w * 0.48, 0, 3, h); g.fillStyle = '#f7f6f2'; g.fillRect(0, 0, w, h * 0.3); }),
  dokk1: () => canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#dedad2'; g.fillRect(0, 0, w, h); g.fillStyle = '#4a5560'; g.fillRect(0, h * 0.36, w, h * 0.34); g.fillStyle = 'rgba(255,255,255,.25)'; for (let x = 0; x < w; x += 32) g.fillRect(x, h * 0.36, 2, h * 0.34); }),
  glass: () => canvasTex(128, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#9db8c2'); gr.addColorStop(1, '#7f9ea9'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#eef0ee'; g.fillRect(0, 0, w, 10); g.fillStyle = 'rgba(238,240,238,.8)'; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 3, h); }),
};
/* ING Night Marathon Luxembourg sketch (Dec 2026): the hand-built landmarks, floodlit at night. Composed into event_config.py
   by compose.py. Sizes from the published dimensions; footprints, positions and the course over the bridges from OSM and
   the organiser's GPX. */
function buildLandmarks(m) {
  LM_GROUP = 'lamps'; if (m.lamps) buildLamps(m.lamps);
  LM_GROUP = 'philharmonie'; if (m.philharmonie) buildPhilharmonie(m.philharmonie);
  LM_GROUP = 'rotebreck'; if (m.rotebreck) buildRote(m.rotebreck);
  LM_GROUP = 'adolphe'; if (m.adolphe) buildAdolphe(m.adolphe);
  LM_GROUP = 'passerelle'; if (m.passerelle) buildPasserelle(m.passerelle);
  LM_GROUP = 'gellefra'; if (m.gellefra) buildGelle(m.gellefra);
  LM_GROUP = 'kathedrale'; if (m.kathedrale) buildKathedrale(m.kathedrale);
  LM_GROUP = 'other';
}
function poiTick() {}                     // no organiser map icons on this sketch
const EXF = () => (typeof EXAG !== 'undefined' && EXAG ? EXAG : 1);
const fbox = (w, h, d, x, y, z, ry = 0) => new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y + h / 2, z).toNonIndexed();
function rod(a, b, r, n = 6) {        // a round bar from a to b ([x, y, z])
  const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b), d = Bv.clone().sub(A), L = d.length();
  const g = new THREE.CylinderGeometry(r, r, L, n, 1).toNonIndexed();
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  const c = A.clone().add(Bv).multiplyScalar(0.5); g.translate(c.x, c.y, c.z); return g;
}

// floodlit at night (from the Midnattsloppet sketch): stone and steel glow warmly from below, strongest at the foot
let FL = { y: 0, H: 30, c: [0, 0] };          // the floodlights of the model being built: ground height, model height, centre
const lit = (o, col = '#ffdcae') => {
  const m = LM_MAT({ ...o }), fb = m.onBeforeCompile, U = { uFl: { value: new THREE.Vector4(FL.c[0], FL.y, FL.c[1], FL.H) }, uFlCol: { value: C(col) } };
  m.onBeforeCompile = (sh) => {
    if (fb) fb(sh); Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vFlP; varying vec3 vFlN;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vFlP = (modelMatrix * vec4(transformed, 1.0)).xyz; vFlN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = 'uniform vec4 uFl; uniform vec3 uFlCol; varying vec3 vFlP; varying vec3 vFlN;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float fu = clamp((vFlP.y - uFl.y) / uFl.w, 0.0, 1.0);
      vec3 od = vec3(vFlP.x - uFl.x, 0.0, vFlP.z - uFl.z); float ol = length(od); od = ol > 0.01 ? od / ol : vec3(0.0);
      vec3 nn = normalize(vFlN); float face = max(dot(nn, od), 0.0), upF = max(nn.y, 0.0);
      totalEmissiveRadiance += diffuseColor.rgb * uFlCol * (mix(0.95, 0.28, fu) * (0.3 + 0.7 * face) * (1.0 - upF) + 0.16 * upF);`);
  };
  m.customProgramCacheKey = () => 'flood' + col;
  return m;
};
function gableGeo(L, W, RH) {
  const s = new THREE.Shape([new THREE.Vector2(-W / 2, 0), new THREE.Vector2(W / 2, 0), new THREE.Vector2(0, RH)]);
  const g = new THREE.ExtrudeGeometry(s, { depth: L, bevelEnabled: false }); g.translate(0, 0, -L / 2); g.rotateY(Math.PI / 2); return g;
}
const glowMat = (c, k = 1) => LM_MAT({ color: C(c), emissive: C(c), emissiveIntensity: k });

/* the street lamps every ~34 m along the streets near the course (Midnattsloppet): a pool of light on the street under each
   and the lamp itself as a small glowing point. Mostly warm white, some old sodium orange, some cool LED. */
function buildLamps(flat) {
  const n = flat.length / 2, pos = [], cols = [], colAt = (k) => { const r = hash(k * 7 + 3); return C(r < 0.22 ? '#ffa45a' : r < 0.82 ? '#ffd29e' : '#d6e2ff'); };
  const pool = canvasTex(128, 128, (g, w, h) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (let k = 0; k <= 10; k++) { const t = k / 10; r.addColorStop(t, `rgba(255,255,255,${(Math.exp(-t * t * 4.2) * (1 - t)).toFixed(3)})`); }
    g.fillStyle = r; g.fillRect(0, 0, w, h); });
  const G = 6, pp = [], pu = [], pc = [], pi = [];
  for (let k = 0; k < n; k++) {
    const x = flat[2 * k], z = flat[2 * k + 1], sz = 34 + hash(k * 3) * 12, c = colAt(k).multiplyScalar(0.34), b = pp.length / 3;
    for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) { const px = x + (i / G - 0.5) * sz, pz = z + (j / G - 0.5) * sz; pp.push(px, gnd(px, pz) + 3.2, pz); pu.push(i / G, j / G); pc.push(c.r, c.g, c.b); }
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const a = b + j * (G + 1) + i; pi.push(a, a + G + 1, a + 1, a + 1, a + G + 1, a + G + 2); }
    const cc = colAt(k); pos.push(x, gnd(x, z) + 7, z); cols.push(cc.r * 0.7, cc.g * 0.7, cc.b * 0.7);
  }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); pg.setAttribute('uv', new THREE.Float32BufferAttribute(pu, 2)); pg.setAttribute('color', new THREE.Float32BufferAttribute(pc, 3)); pg.setIndex(pi);
  const pools = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ map: pool, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  pools.renderOrder = 4; pools.frustumCulled = false; scene.add(pools);
  const glow = canvasTex(64, 64, (g, w, h) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.2, 'rgba(255,255,255,.7)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: glow, size: 5, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true }));
  pts.renderOrder = 5; scene.add(pts);
}

/* Bridge decks the course rides on (from the Riga sketch): the course's own line over each bridge, a straight deck between
   the two banks. vbLift (asked by the shared post script) returns the highest deck under a point, else -1e9; with the
   course heading it only lifts where the course runs along the deck, not where it passes under it (the Pétrusse valley
   under Pont Adolphe and the Passerelle). */
const BRIDGES = [];
function bridgeOf(flat) {
  const raw = []; for (let i = 0; i < flat.length; i += 2) raw.push([flat[i], flat[i + 1]]);
  const P = raw.map((p, i) => { let sx = 0, sz = 0, n = 0; for (let k = -2; k <= 2; k++) { const q = raw[clamp(i + k, 0, raw.length - 1)]; sx += q[0]; sz += q[1]; n++; } return [sx / n, sz / n]; });
  P[0] = raw[0]; P[P.length - 1] = raw[raw.length - 1];
  const cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const B = { P, cum, L: cum[cum.length - 1], hA: gnd(...P[0]), hB: gnd(...P[P.length - 1]) };
  B.at = (s) => { let i = 0; while (i < cum.length - 2 && cum[i + 1] < s) i++; const t = (s - cum[i]) / Math.max(1e-6, cum[i + 1] - cum[i]); return [lerp(P[i][0], P[i + 1][0], t), lerp(P[i][1], P[i + 1][1], t), Math.atan2(P[i + 1][1] - P[i][1], P[i + 1][0] - P[i][0])]; };
  B.y = (s) => lerp(B.hA, B.hB, clamp(s / B.L, 0, 1)) + 0.3;
  BRIDGES.push(B); return B;
}
function vbLift(x, z, hx, hz) {
  let out = -1e9;
  for (const B of BRIDGES) {
    const { P, cum } = B; let best = 1e9, bs = 0;
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[i], b = P[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1e-9, t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / L2, 0, 1);
      const d = Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz); if (d < best) { best = d; bs = cum[i] + t * Math.sqrt(L2); }
    }
    if (best < 18 && bs > 0 && bs < B.L) {
      if (hx !== undefined) { const [, , ang] = B.at(bs); if (Math.abs(Math.cos(ang) * hx + Math.sin(ang) * hz) < 0.85) continue; }
      out = Math.max(out, B.y(bs));
    }
  }
  return out;
}
const geoOf = (p) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; };
function deckGeo(B, HW, depth, step = 4) {      // the deck top, its two side faces (the girder), the underside and the railings
  const deck = [], side = [], rail = [], N = Math.ceil(B.L / step);
  for (let i = 0; i < N; i++) {
    const s0 = i / N * B.L, s1 = (i + 1) / N * B.L, [x0, z0, a0] = B.at(s0), [x1, z1, a1] = B.at(s1), y0 = B.y(s0), y1 = B.y(s1);
    const n0 = [-Math.sin(a0), Math.cos(a0)], n1 = [-Math.sin(a1), Math.cos(a1)], p = (x, z, n, l, y) => [x + n[0] * l, y, z + n[1] * l];
    const a = p(x0, z0, n0, -HW, y0), b = p(x1, z1, n1, -HW, y1), c = p(x1, z1, n1, HW, y1), d = p(x0, z0, n0, HW, y0);
    deck.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (const [q0, q1] of [[a, b], [d, c]]) side.push(...q0, ...q1, q1[0], q1[1] - depth, q1[2], ...q0, q1[0], q1[1] - depth, q1[2], q0[0], q0[1] - depth, q0[2]);
    side.push(a[0], a[1] - depth, a[2], c[0], c[1] - depth, c[2], b[0], b[1] - depth, b[2], a[0], a[1] - depth, a[2], d[0], d[1] - depth, d[2], c[0], c[1] - depth, c[2]);
    for (const l of [-HW + 0.3, HW - 0.3]) { const r0 = p(x0, z0, n0, l, y0 + 1.1), r1 = p(x1, z1, n1, l, y1 + 1.1); rail.push(...r0, ...r1, r1[0], r1[1] + 0.12, r1[2], ...r0, r1[0], r1[1] + 0.12, r1[2], r0[0], r0[1] + 0.12, r0[2]); }
  }
  return { deck: geoOf(deck), side: geoOf(side), rail: geoOf(rail) };
}
function valleyOf(B, depth) {      // [s0, s1, s at the lowest ground]: where the ground is more than `depth` m under the deck
  let s0 = -1, s1 = -1, sl = B.L / 2, lo = 1e9;
  for (let s = 0; s <= B.L; s += 2) { const [x, z] = B.at(s), g = gnd(x, z); if (B.y(s) - g > depth) { if (s0 < 0) s0 = s; s1 = s; } if (g < lo) { lo = g; sl = s; } }
  return s0 < 0 ? [B.L * 0.3, B.L * 0.7, sl] : [s0, s1, sl];
}
function bridgeLamps(B, HW, every, h = 7) {   // the lamp posts along both railings, glowing at night
  const posts = [], heads = [];
  for (let s = every / 2; s < B.L; s += every) {
    const [x, z, a] = B.at(s), y = B.y(s), nx = -Math.sin(a), nz = Math.cos(a);
    for (const l of [-HW + 0.5, HW - 0.5]) { posts.push(rod([x + nx * l, y, z + nz * l], [x + nx * l, y + h, z + nz * l], 0.14, 5)); heads.push(new THREE.SphereGeometry(0.55, 8, 6).translate(x + nx * l, y + h + 0.3, z + nz * l).toNonIndexed()); }
  }
  lmAt(mergeGeo(posts), LM_MAT({ color: C('#3d4046') }), 0); lmAt(mergeGeo(heads), glowMat('#ffd8a0', 2.2), 0);
}
/* a stone viaduct as one extruded elevation: the wall between the deck and the ground along the bridge's chord, with the arch
   openings cut out of it (spans: [[u0, u1, springing height above the lowest ground, round|segment]]) */
function viaduct(B, HW, spans, mat, depth) {
  const [x0, z0] = B.P[0], [x1, z1] = B.P[B.P.length - 1], L = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(z1 - z0, x1 - x0);
  const ux = (x1 - x0) / L, uz = (z1 - z0) / L, gAt = (u) => gnd(x0 + ux * u, z0 + uz * u), yTop = (u) => lerp(B.hA, B.hB, u / L) + 0.3 - depth;
  let lo = 1e9; for (let u = 0; u <= L; u += 3) lo = Math.min(lo, gAt(u));
  const outline = [new THREE.Vector2(0, yTop(0)), new THREE.Vector2(L, yTop(L))];
  for (let u = L; u >= 0; u -= 4) outline.push(new THREE.Vector2(u, Math.min(gAt(u), yTop(u) - 1) - 3));
  const sh = new THREE.Shape(outline);
  for (const [a, b, spring, kind] of spans) {
    const w = b - a, c = (a + b) / 2, r = w / 2, sy = lo + spring, rise = Math.min(kind === 'segment' ? w * 0.32 : r, yTop(c) - 2.5 - sy);   // a flatter arch where the valley is shallow
    let floor = -1e9; for (let u = a; u <= b; u += 2) floor = Math.max(floor, gAt(u)); floor = Math.min(floor + 0.6, sy - 0.5);
    if (rise < 3) continue;
    const h = new THREE.Path(); h.moveTo(a, floor); h.lineTo(b, floor); h.lineTo(b, sy);
    for (let k = 1; k < 24; k++) { const t = k / 24, ang2 = Math.PI * t; h.lineTo(c + r * Math.cos(ang2), sy + rise * Math.sin(ang2)); }
    h.lineTo(a, sy); h.lineTo(a, floor); sh.holes.push(h);
  }
  const g = new THREE.ExtrudeGeometry(sh, { depth: HW * 2, bevelEnabled: false, curveSegments: 2 });
  g.translate(0, 0, -HW); g.rotateY(-ang); g.translate(x0, 0, z0);
  lmAt(g, mat, 0);
  return { L, lo, ux, uz, ang, gAt };
}

/* Pont Grande-Duchesse Charlotte, the Red Bridge (1966): 355 m of red steel box girder, 74 m above the Alzette, from Kirchberg
   to the city. A strutted frame: two pairs of slanted steel legs stand on the valley sides and lean in to carry the deck,
   the main span 234 m. The runners cross it at 5.5 km and again near the finish. */
function buildRote(v) {
  const B = bridgeOf(v.P), HW = 12.5, red = lit({ color: C('#c22a24'), flatShading: true, emissive: C('#8a1410'), emissiveIntensity: 0.55 }, '#ffc9a8');
  const [cx, cz] = B.at(B.L / 2); FL = { y: Math.min(gnd(cx, cz), B.hA, B.hB) - 40, H: 110, c: [cx, cz] };
  const g = deckGeo(B, HW, 5.5); lmAt(g.deck, LM_MAT({ color: C('#3a3838') }), 0); lmAt(g.side, red, 0); lmAt(g.rail, LM_MAT({ color: C('#c22a24') }), 0);
  // the legs: their tops under the deck at ~0.27 and ~0.73 of the length, their feet on the valley sides further out
  const legs = [];
  const [v0, v1] = valleyOf(B, 6), vw = v1 - v0;
  for (const [st, sf] of [[v0 + vw * 0.26, v0 + vw * 0.08], [v1 - vw * 0.26, v1 - vw * 0.08]]) {
    const [tx, tz, a] = B.at(st), [fx, fz] = B.at(sf), nx = -Math.sin(a), nz = Math.cos(a), ty = B.y(st) - 5.5;
    for (const l of [-HW * 0.62, HW * 0.62]) {
      const fy = gnd(fx + nx * l, fz + nz * l) - 2;
      if (ty - fy < 8) continue;
      legs.push(rod([fx + nx * l, fy, fz + nz * l], [tx + nx * l, ty, tz + nz * l], 2.1, 8));
    }
    legs.push(new THREE.BoxGeometry(3.5, 3.5, HW * 1.4).rotateY(-a).translate(tx, ty - 1.5, tz).toNonIndexed());   // the cross girder at the knee
  }
  if (legs.length) lmAt(mergeGeo(legs), red, 0);
  bridgeLamps(B, HW, 30, 8);
}

/* Pont Adolphe (1903): the stone arch over the Pétrusse valley, 153 m long and 42 m high, its 85 m main arch the largest stone
   arch in the world when it was built; two small arches on each side. Since 2018 a cycle and foot bridge hangs under the deck
   between its two arch rings. Course km 28. */
function buildAdolphe(v) {
  const B = bridgeOf(v.P), HW = 8.6, stone = lit({ color: C('#cbbf9f') }, '#ffd7a6');
  const [cx, cz] = B.at(B.L / 2); FL = { y: gnd(cx, cz) - 5, H: 55, c: [cx, cz] };
  const g = deckGeo(B, HW, 2.0); lmAt(g.deck, LM_MAT({ color: C('#3a3836') }), 0); lmAt(g.side, stone, 0); lmAt(g.rail, stone, 0);
  const L = B.L, [v0, v1, vl] = valleyOf(B, 5), main = Math.min(85, (v1 - v0) * 0.8), c = clamp(vl, v0 + main / 2, v1 - main / 2);
  const spans = [[c - main / 2, c + main / 2, 2, 'segment']];
  for (const sg of [-1, 1]) for (const k of [0, 1]) { const a = sg < 0 ? c - main / 2 - 4 - (k + 1) * 17 : c + main / 2 + 4 + k * 17; spans.push([a, a + 14, 12, 'round']); }
  // two arch rings side by side (the gap between them holds the cycle bridge), each a viaduct wall
  for (const off of [-HW * 0.55, HW * 0.55]) {
    const Bo = { ...B, P: B.P.map(([x, z], i) => { const [, , a] = B.at(B.cum[i]); return [x - Math.sin(a) * off, z + Math.cos(a) * off]; }) };
    viaduct(Bo, HW * 0.42, spans, stone, 2.0);
  }
  // the hanging cycle bridge: a light deck 8 m under the road, held between the two rings
  const cyc = []; for (let s = 6; s < L - 6; s += 4) { const [x, z, a] = B.at(s); cyc.push(new THREE.BoxGeometry(4.2, 0.6, 4.4).rotateY(-a).translate(x, B.y(s) - 9, z).toNonIndexed()); }
  lmAt(mergeGeo(cyc), LM_MAT({ color: C('#d9dde0') }), 0);
  bridgeLamps(B, HW, 22, 6);
}

/* The Passerelle (1861), the old viaduct: 290 m and 24 arches across the Pétrusse valley, 45 m high, from the station quarter
   to the old town. Course km 35. */
function buildPasserelle(v) {
  const B = bridgeOf(v.P), HW = 7.5, stone = lit({ color: C('#c8bc9c') }, '#ffd7a6');
  const [cx, cz] = B.at(B.L / 2); FL = { y: gnd(cx, cz) - 5, H: 55, c: [cx, cz] };
  const g = deckGeo(B, HW, 1.6); lmAt(g.deck, LM_MAT({ color: C('#3a3836') }), 0); lmAt(g.side, stone, 0); lmAt(g.rail, stone, 0);
  const [x0, z0] = B.P[0], [x1, z1] = B.P[B.P.length - 1], L = Math.hypot(x1 - x0, z1 - z0), bay = 15, n = Math.max(3, Math.round((L - 6) / bay)), w = (L - 6) / n;
  const spans = []; for (let k = 0; k < n; k++) spans.push([3 + k * w + 1.6, 3 + (k + 1) * w - 1.6, 0, 'round']);
  // the springing follows the ground: arches start ~60 % of the way up from the valley floor to the deck
  const ux = (x1 - x0) / L, uz = (z1 - z0) / L; let lo = 1e9; for (let u = 0; u <= L; u += 3) lo = Math.min(lo, gnd(x0 + ux * u, z0 + uz * u));
  for (const sp of spans) { const c = (sp[0] + sp[1]) / 2, gy = gnd(x0 + ux * c, z0 + uz * c), top = lerp(B.hA, B.hB, c / L); sp[2] = Math.max(gy - lo, 0) + Math.max(0, (top - gy) * 0.58 - (sp[1] - sp[0]) / 2); }
  viaduct(B, HW, spans, stone, 1.6);
  bridgeLamps(B, HW, 20, 6);
}

/* Philharmonie Luxembourg (Christian de Portzamparc, 2005): an eye-shaped hall on Place de l'Europe, wrapped in a screen of
   823 slender white steel columns under a flat white roof; at night the foyer glows gold behind them. Course km 4. */
function buildPhilharmonie(flat) {
  const ring = ringOf(flat), [y] = span(ring), o = obbOf(ring); FL = { y, H: 24, c: o.c };
  const white = lit({ color: C('#f2f1ec') }, '#fff2dc'), foyer = LM_MAT({ color: C('#ffcf8a'), emissive: C('#ffb860'), emissiveIntensity: 0.95 });
  const inner = scaleRing(ring, 0.86), core = scaleRing(ring, 0.6);
  lmAt(wallGeo(inner, 0, 19, 6, 19), foyer, y); lmAt(capGeo(inner, 19), white, y);       // the glass foyer, lit
  lmAt(wallGeo(core, 0, 28, 6, 28), white, y); lmAt(capGeo(core, 28), LM_MAT({ color: C('#d9d7d0') }), y);   // the concert hall
  lmAt(capGeo(ring, 21.2), white, y); lmAt(capGeo(ring.slice().reverse(), 20.6), white, y);                   // the roof plate over the columns
  // the column screen: one column every ~1.5 m round the outline
  const cols = [], per = ring.reduce((a, p, i) => a + Math.hypot(p[0] - ring[(i + 1) % ring.length][0], p[1] - ring[(i + 1) % ring.length][1]), 0), N = Math.round(per / 1.5);
  const pts = resample(ring, per / N, 0);
  for (const [x, z] of pts) cols.push(new THREE.CylinderGeometry(0.32, 0.32, 21, 5, 1).translate(x, 10.5, z).toNonIndexed());
  lmAt(mergeGeo(cols), white, y);
}

/* Monument du Souvenir, the Gëlle Fra (1923): a 21 m granite obelisk on Place de la Constitution, over the Pétrusse valley,
   with a gilded woman holding out a laurel wreath on top. Course km 35.5. */
function buildGelle(p) {
  const [x, z] = p, y = gnd(x, z); FL = { y, H: 26, c: [x, z + 6] };
  const granite = lit({ color: C('#bdb7aa') }, '#ffe2b8'), gold = LM_MAT({ color: C('#e7bb4d'), emissive: C('#d99b2a'), emissiveIntensity: 0.55 });
  lmAt(fbox(9, 1.2, 9, x, 0, z), granite, y); lmAt(fbox(6.5, 3.4, 6.5, x, 1.2, z), granite, y);
  lmAt(new THREE.CylinderGeometry(1.05, 1.75, 17, 4, 1).rotateY(Math.PI / 4).translate(x, 4.6 + 8.5, z), granite, y);   // the obelisk
  lmAt(new THREE.ConeGeometry(1.1, 1.4, 4).rotateY(Math.PI / 4).translate(x, 22.3, z), granite, y);
  // the figure: a slim gilded body leaning forward, arms raised holding the wreath
  const fig = [];
  fig.push(new THREE.CylinderGeometry(0.35, 0.75, 3.2, 8).translate(0, 1.6, 0));
  fig.push(new THREE.SphereGeometry(0.32, 10, 8).translate(0, 3.5, 0.1));
  fig.push(rod([0, 2.9, 0], [0, 4.6, 0.9], 0.13)); fig.push(new THREE.TorusGeometry(0.55, 0.11, 6, 14).rotateX(-0.6).translate(0, 4.9, 1.05));
  const f = mergeGeo(fig.map((g) => g.toNonIndexed())); f.rotateX(0.12); f.translate(x, 23, z);
  lmAt(f, gold, y);
}

/* Cathédrale Notre-Dame (1613-1621, extended 1935-38): late Gothic, with three slender pointed spires, the tallest over the
   east end. Course km 35.9. */
function buildKathedrale(flat) {
  const ring = ringOf(flat), o = obbOf(ring), [y] = span(ring); FL = { y, H: 60, c: o.c };
  const stone = lit({ color: C('#cfc4a8') }, '#ffd9a6'), slate = LM_MAT({ color: C('#3c3d44') }), green = LM_MAT({ color: C('#4f6f66') });
  const L = o.L * 0.92, W = Math.min(o.W * 0.78, 30), H = 19;
  const body = fbox(L, H, W, 0, 0, 0); body.rotateY(o.ry); body.translate(o.c[0], 0, o.c[1]); lmAt(body, stone, y);
  const roof = gableGeo(L, W, 11); roof.rotateY(o.ry); roof.translate(o.c[0], H, o.c[1]); lmAt(roof, slate, y);
  const spire = (u, v, side, tower, needle) => {
    const [x, z] = toW(o, u, v), g = [];
    g.push(new THREE.BoxGeometry(side, tower, side).translate(x, tower / 2, z).toNonIndexed());
    g.push(new THREE.CylinderGeometry(side * 0.42, side * 0.5, 5, 8).translate(x, tower + 2.5, z).toNonIndexed());
    lmAt(mergeGeo(g), stone, y);
    lmAt(new THREE.ConeGeometry(side * 0.42, needle, 8).translate(x, tower + 5 + needle / 2, z), green, y);
  };
  spire(o.u1 - 7, (o.v0 + o.v1) / 2, 9, 34, 32);             // the east tower, the tallest
  spire(o.u0 + 6, o.v0 + 5, 7, 26, 22); spire(o.u0 + 6, o.v1 - 5, 7, 26, 22);     // the two west towers
}

const gnd = (x, z) => ((typeof terrainH === 'function' && typeof TER !== 'undefined' && TER) ? terrainH(x, z) : 0);
const span = (ring) => { const hs = ring.map(([x, z]) => gnd(x, z)); return [Math.min(...hs), Math.max(...hs) - Math.min(...hs)]; };
function lmAt(geo, mat, y) { geo.translate(0, y, 0); const ms = new THREE.Mesh(geo, mat); ms.castShadow = ms.receiveShadow = true; scene.add(ms); return ms; }
function obbOf(ring) {
  const c = centroid(ring), [ux, uz] = obbAxis(ring); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
  for (const [x, z] of ring) { const u = (x - c[0]) * ux + (z - c[1]) * uz, v = -(x - c[0]) * uz + (z - c[1]) * ux; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  return { ux, uz, u0, u1, v0, v1, L: u1 - u0, W: v1 - v0, c, ry: -Math.atan2(uz, ux) };
}
const toW = (o, u, v) => [o.c[0] + o.ux * u - o.uz * v, o.c[1] + o.uz * u + o.ux * v];
function nearestOn(ring, p) {
  let best = 1e18, q = ring[0];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz || 1e-9;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L)), x = a[0] + t * dx, z = a[1] + t * dz, d = (x - p[0]) ** 2 + (z - p[1]) ** 2;
    if (d < best) { best = d; q = [x, z]; }
  }
  return q;
}
function ringRoof(ring, other, y0, y1) {   // one slope of a courtyard roof: each eave edge of `ring` up to the ridge halfway to `other`
  const n = ring.length, R = ring.map((p) => { const q = nearestOn(other, p); return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; }), pos = [];
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n], ra = R[i], rb = R[(i + 1) % n];
    pos.push(a[0], y0, a[1], b[0], y0, b[1], rb[0], y1, rb[1], a[0], y0, a[1], rb[0], y1, rb[1], ra[0], y1, ra[1]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return { g, R };
}
function slope(outer, inner, yo, yi) {      // a band from one ring to its nearest points on another (stands, roofs)
  const n = outer.length, R = outer.map((p) => nearestOn(inner, p)), pos = [];
  for (let i = 0; i < n; i++) {
    const a = outer[i], b = outer[(i + 1) % n], ra = R[i], rb = R[(i + 1) % n];
    pos.push(a[0], yo, a[1], b[0], yo, b[1], rb[0], yi, rb[1], a[0], yo, a[1], rb[0], yi, rb[1], ra[0], yi, ra[1]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
function holeCap(out, inn, y) {      // a flat roof with a courtyard
  const sh = new THREE.Shape(out.map(([x, z]) => new THREE.Vector2(x, -z)));
  for (const r of inn) sh.holes.push(new THREE.Path(r.map(([x, z]) => new THREE.Vector2(x, -z))));
  const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); return g;
}
const winTex = (base, frame, rows, arch, glass = '#3b434b') => canvasTex(64, 128, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.05)'; for (let k = 0; k < h; k += 6) g.fillRect(0, k, w, 1);
  for (let r = 0; r < rows; r++) {
    const y0 = h * (0.14 + r * 0.78 / rows), y1 = y0 + h * 0.78 / rows * 0.6;
    g.fillStyle = frame; g.fillRect(w * 0.3, y0 - 2, w * 0.4, y1 - y0 + 4); g.fillStyle = glass; g.fillRect(w * 0.35, y0, w * 0.3, y1 - y0);
    if (arch) { g.fillStyle = frame; g.beginPath(); g.arc(w * 0.5, y0, w * 0.2, Math.PI, 0); g.fill(); g.fillStyle = glass; g.beginPath(); g.arc(w * 0.5, y0, w * 0.15, Math.PI, 0); g.fill(); }
  }
});
const brickTex = (base, rows, arch) => canvasTex(64, 128, (g, w, h) => {      // red brick with darker courses
  g.fillStyle = base; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.08)'; for (let k = 0; k < h; k += 4) g.fillRect(0, k, w, 1);
  for (let r = 0; r < rows; r++) {
    const y0 = h * (0.16 + r * 0.76 / rows), y1 = y0 + h * 0.76 / rows * 0.62;
    g.fillStyle = '#3a3330'; g.fillRect(w * 0.34, y0, w * 0.32, y1 - y0);
    if (arch) { g.beginPath(); g.arc(w * 0.5, y0, w * 0.16, Math.PI, 0); g.fill(); }
  }
});

function stadiumShape(c, ux, uz, a, r, N) {     // a running-track shape: straights of 2a, bends of radius r, as [x, z, nx, nz]
  const vx = -uz, vz = ux, pts = [], arc = Math.PI * r, Ltot = 4 * a + 2 * arc;
  for (let i = 0; i < N; i++) {
    let s = i / N * Ltot, u, v, nu, nv;
    if (s < 2 * a) { u = -a + s; v = -r; nu = 0; nv = -1; }
    else if ((s -= 2 * a) < arc) { const t = -Math.PI / 2 + s / r; u = a + Math.cos(t) * r; v = Math.sin(t) * r; nu = Math.cos(t); nv = Math.sin(t); }
    else if ((s -= arc) < 2 * a) { u = a - s; v = r; nu = 0; nv = 1; }
    else { s -= 2 * a; const t = Math.PI / 2 + s / r; u = -a + Math.cos(t) * r; v = Math.sin(t) * r; nu = Math.cos(t); nv = Math.sin(t); }
    pts.push([c[0] + ux * u + vx * v, c[1] + uz * u + vz * v, ux * nu + vx * nv, uz * nu + vz * nv]);
  }
  return pts;
}
function rayRing(p, n, ring) {    // distance from p along n to the ring (first hit), or null
  let best = null;
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length], ex = bx - ax, ez = bz - az, den = n[0] * ez - n[1] * ex;
    if (Math.abs(den) < 1e-9) continue;
    const t = ((ax - p[0]) * ez - (az - p[1]) * ex) / den, u = ((ax - p[0]) * n[1] - (az - p[1]) * n[0]) / den;
    if (t > 0 && u >= 0 && u <= 1 && (best === null || t < best)) best = t;
  }
  return best;
}
function stripGeo(A, B, closed = true) {     // quads between two point lists [x, y, z]
  const pos = [], n = A.length, m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) { const j = (i + 1) % n; pos.push(...A[i], ...A[j], ...B[j], ...A[i], ...B[j], ...B[i]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
function wallVar(ring, yb, yt, mat, y, su = 6, sv = 6) {   // a wall round a ring whose bottom and top heights vary along it: yb(x, z), yt(x, z)
  const pos = [], uv = []; let s = 0;
  for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 3));
    for (let k = 0; k < n; k++) { const p = [lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)], q = [lerp(a[0], b[0], (k + 1) / n), lerp(a[1], b[1], (k + 1) / n)];
      const pb = yb(...p), pt = yt(...p), qb = yb(...q), qt = yt(...q), s0 = s / su, s1 = (s + L / n) / su; s += L / n;
      pos.push(p[0], pb, p[1], q[0], qb, q[1], q[0], qt, q[1], p[0], pb, p[1], q[0], qt, q[1], p[0], pt, p[1]);
      uv.push(s0, pb / sv, s1, qb / sv, s1, qt / sv, s0, pb / sv, s1, qt / sv, s0, pt / sv); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  return lmAt(g, mat, y);
}
function capVar(ring, yf, mat, y) {        // a roof over a ring whose height varies: yf(x, z)
  const g = capGeo(ring, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, yf(p.getX(i), p.getZ(i)));
  g.computeVertexNormals(); return lmAt(g, mat, y);
}
function resample(raw, step = 2, sm = 2) {   // an outline every `step` m, lightly smoothed
  const pts = []; for (let i = 0; i < raw.length; i++) { const a = raw[i], b = raw[(i + 1) % raw.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / step));
    for (let k = 0; k < n; k++) pts.push([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]); }
  return pts.map((_, i) => { let sx = 0, sz = 0; for (let k = -sm; k <= sm; k++) { const q = pts[(i + k + pts.length) % pts.length]; sx += q[0]; sz += q[1]; } return [sx / (2 * sm + 1), sz / (2 * sm + 1)]; });
}
const facing = (o, f) => (f ? Math.sign(((f[0] - o.c[0]) * -o.uz + (f[1] - o.c[1]) * o.ux)) || 1 : 1);   // which long side (+v / -v) faces the course


const mergeGeo = (list) => {      // one BufferGeometry from several (positions + uvs)
  const pos = [], uv = [];
  for (const g of list) { const p = g.attributes.position.array, u = g.attributes.uv ? g.attributes.uv.array : null; for (let i = 0; i < p.length; i++) pos.push(p[i]); for (let i = 0; i < p.length / 3; i++) uv.push(u ? u[i * 2] : 0, u ? u[i * 2 + 1] : 0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
};
function boxAt(list, x, y, z, sx, sy, sz, ry = 0) { const g = new THREE.BoxGeometry(sx, sy, sz); g.rotateY(ry); g.translate(x, y, z); list.push(g.toNonIndexed()); }

/* Odense Atletikstadion: a 400 m track (8 lanes) round a grass infield, the covered home stand on the west side,
   floodlights in the corners. The finish of both races is at the end of the home straight. */
let FINISH_LINE = null;
function buildAthletics(st) {
  const c = [-2355, -335];                                         // track centre (between the two javelin fans in OSM)
  const u = [-0.7071, -0.7071], n = [0.7071, -0.7071];            // u: along the straights (as the long-jump runway), n: across
  const W = (a, b) => [c[0] + u[0] * a + n[0] * b, c[1] + u[1] * a + n[1] * b];
  const S = 42.2, R0 = 36.5, LW = 1.22, R1 = R0 + 8 * LW;
  const track = (r, k = 48) => {                                    // the racetrack outline at radius r, counter-clockwise from the home straight
    const pts = [];
    for (let i = 0; i <= k; i++) { const a = -Math.PI / 2 + i / k * Math.PI; pts.push([S + Math.cos(a) * r, Math.sin(a) * r]); }
    for (let i = 0; i <= k; i++) { const a = Math.PI / 2 + i / k * Math.PI; pts.push([-S + Math.cos(a) * r, Math.sin(a) * r]); }
    return pts;
  };
  // the tartan: terracotta with white lane lines, as one band between the inner and outer kerb
  const lanes = canvasTex(8, 256, (g, w, h) => { g.fillStyle = '#c4573f'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.05)'; g.fillRect(0, 0, w / 2, h); g.fillStyle = '#f6f1ea'; for (let k = 0; k <= 8; k++) g.fillRect(0, Math.min(h - 3, k / 8 * (h - 3)), w, 3); });
  const ti = track(R0), to = track(R1), pos = [], uv = []; let run = 0;
  for (let i = 0; i < ti.length; i++) {
    const j = (i + 1) % ti.length, L = Math.hypot(ti[j][0] - ti[i][0], ti[j][1] - ti[i][1]);
    const A = W(...ti[i]), B = W(...ti[j]), Cc = W(...to[j]), D = W(...to[i]), y = 0.42;
    pos.push(A[0], y, A[1], D[0], y, D[1], Cc[0], y, Cc[1], A[0], y, A[1], Cc[0], y, Cc[1], B[0], y, B[1]);
    uv.push(run / 4, 0, run / 4, 1, (run + L) / 4, 1, run / 4, 0, (run + L) / 4, 1, (run + L) / 4, 0); run += L;
  }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); tg.computeVertexNormals();
  lm(tg, LM_MAT({ map: lanes, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 }));
  // grass infield with mowing stripes across the straights, a red apron outside the track
  const grass = canvasTex(256, 128, (g, w, h) => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#6aa84f' : '#5f9c46'; g.fillRect(i * w / 16, 0, w / 16 + 1, h); } g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2; g.strokeRect(w * 0.2, h * 0.2, w * 0.6, h * 0.6); g.beginPath(); g.moveTo(w / 2, h * 0.2); g.lineTo(w / 2, h * 0.8); g.stroke(); g.beginPath(); g.arc(w / 2, h / 2, h * 0.12, 0, Math.PI * 2); g.stroke(); });
  grass.wrapS = grass.wrapT = THREE.ClampToEdgeWrapping;
  const ring = ti.map((p) => W(...p)), inf = capGeo(ring, 0.44), ip = inf.attributes.position, iu = [];
  for (let i = 0; i < ip.count; i++) { const dx = ip.getX(i) - c[0], dz = ip.getZ(i) - c[1]; iu.push((dx * u[0] + dz * u[1] + S + R0) / (2 * (S + R0)), (dx * n[0] + dz * n[1] + R0) / (2 * R0)); }
  inf.setAttribute('uv', new THREE.Float32BufferAttribute(iu, 2)); lm(inf, LM_MAT({ map: grass, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 }));
  const apron = to.map((p) => { const l = Math.hypot(p[0] - Math.sign(p[0]) * Math.min(Math.abs(p[0]), S), p[1]) || 1; return p; });
  lm(capGeo(track(R1 + 4).map((p) => W(...p)), 0.38), LM_MAT({ color: C('#b9563f'), polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7 }));
  void apron;
  // finish line (white, with a chequered band) at the end of the home straight, on the stand side (-n)
  const fin = [];
  for (let k = 0; k < 8; k++) for (let j = 0; j < 2; j++) if ((k + j) % 2 === 0) { const [x, z] = W(S - 0.6 - j * 1.2, -(R0 + (k + 0.5) * LW)); boxAt(fin, x, 0.5, z, 1.2, 0.08, LW, Math.atan2(-u[1], u[0])); }
  lm(mergeGeo(fin), LM_MAT({ color: C('#1d1f2b') }));
  { const [x, z] = W(S + 0.3, -(R0 + 4 * LW)); const g = new THREE.BoxGeometry(0.5, 0.08, 8 * LW + 0.4); g.rotateY(Math.atan2(-u[1], u[0])); g.translate(x, 0.52, z); lm(g, LM_MAT({ color: C('#ffffff') })); }
  FINISH_LINE = { p: W(S, -(R0 + 4 * LW)), ry: Math.atan2(u[0], u[1]) };
  // the home stand: concrete tiers with navy seats under a white cantilever roof
  const st2 = [], seats = [], roofG = [], posts = [];
  const len = 96, ang = Math.atan2(-u[1], u[0]);
  for (let k = 0; k < 12; k++) { const [x, z] = W(0, -(R1 + 6 + k * 1.0)); boxAt(st2, x, 0.6 + k * 0.55, z, len, 1.2 + k * 1.1, 1.0, ang); const [sx, sz] = W(0, -(R1 + 6.3 + k * 1.0)); boxAt(seats, sx, 1.25 + k * 1.1, sz, len - 4, 0.35, 0.45, ang); }
  { const [x, z] = W(0, -(R1 + 18.5)); boxAt(st2, x, 7.5, z, len, 15, 1.2, ang); }
  { const [x, z] = W(0, -(R1 + 11.5)); boxAt(roofG, x, 15.6, z, len + 4, 0.7, 17, ang); }
  for (let a = -len / 2 + 4; a <= len / 2 - 4; a += 11) { const [x, z] = W(a, -(R1 + 18.2)); boxAt(posts, x, 7.8, z, 0.6, 15.6, 0.6, ang); }
  lm(mergeGeo(st2), LM_MAT({ color: C('#cfcac0') }));
  lm(mergeGeo(seats), LM_MAT({ color: C(PAL.navy) }));
  lm(mergeGeo(roofG), LM_MAT({ color: C('#f4f3ef') }));
  lm(mergeGeo(posts), LM_MAT({ color: C('#e9e8e4') }));
  // floodlights in the four corners
  const mast = [], lamps = [];
  for (const [a, b] of [[S + 30, R1 + 12], [S + 30, -(R1 + 24)], [-S - 30, R1 + 12], [-S - 30, -(R1 + 24)]]) {
    const [x, z] = W(a, b); boxAt(mast, x, 15, z, 1, 30, 1); boxAt(lamps, x, 30.5, z, 6, 3.2, 0.8, Math.atan2(x - c[0], z - c[1]) + Math.PI / 2);
  }
  lm(mergeGeo(mast), LM_MAT({ color: C('#bfc3c7') })); lm(mergeGeo(lamps), LM_MAT({ color: C('#f1f2ef') }));
  // long-jump pit beside the home straight
  { const [x, z] = W(-10, R1 + 7); const g = new THREE.BoxGeometry(9, 0.1, 3); g.rotateY(ang); g.translate(x, 0.46, z); lm(g, LM_MAT({ color: C('#e5cf9c') })); }
}

/* H.C. Andersens Hus (Kengo Kuma & Associates, 2021): low round pavilions in curved timber lamellas with green roofs,
   floating in a garden of hedges that wind like a maze; most of the museum is under the garden */
function buildHCAHus(hm) {
  const b = ringOf(hm.b), park = ringOf(hm.park), cb = centroid(b);
  const lam = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#3c4246'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 8) { g.fillStyle = '#c99a63'; g.fillRect(x, 0, 4, h); g.fillStyle = '#ab7c4a'; g.fillRect(x + 4, 0, 1, h); } g.fillStyle = 'rgba(255,230,190,.15)'; g.fillRect(0, h * 0.55, w, h * 0.3); });
  lm(wallGeo(b, 0, 6.6, 2.6, 6.6), LM_MAT({ map: lam }));
  lm(slabGeo(scaleRing(b, 1.05, cb), 6.3, 7.3), LM_MAT({ color: C('#d3b07c') }));          // the timber eave
  lm(capGeo(scaleRing(b, 1.035, cb), 7.36), LM_MAT({ color: C('#6f9a4c') }));               // planted roof
  // the garden: a lawn, then hedges in loose rings round the pavilions, broken into short curved runs
  lm(capGeo(park, 0.36), LM_MAT({ color: C('#d4e2b4'), polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 }));
  const hedge = [];
  for (const [s, ph] of [[1.25, 0], [1.5, 2], [1.8, 1], [2.15, 3], [2.55, 0]]) {
    const r = scaleRing(b, s, cb);
    for (let i = 0; i < r.length; i++) {
      if ((i + ph) % 7 === 0) continue;                                // openings in the maze
      const a = r[i], q = r[(i + 1) % r.length], mx = (a[0] + q[0]) / 2, mz = (a[1] + q[1]) / 2, L = Math.hypot(q[0] - a[0], q[1] - a[1]);
      if (L < 0.5 || !pip(mx, mz, park) || pip(mx, mz, scaleRing(b, 1.08, cb))) continue;
      boxAt(hedge, mx, 1.1, mz, L + 0.4, 2.2, 1.6, -Math.atan2(q[1] - a[1], q[0] - a[0]));
    }
  }
  lm(mergeGeo(hedge), LM_MAT({ color: C('#4f7a3a') }));
}

/* Odins Bro (2014): a double swing bridge over Odense Kanal, Northern Europe's longest swing span. Two long steel halves
   that turn on round piers by the quays; a low, slender deck with the road, a wide cycle path and lamp masts.
   The deck is raised a few metres so the course (2nd lap) rides over it. */
let ODINS = null;
function liftD(d) {      // the lift at course distance d, knowing which way the course runs there
  const p = R.at(d, {}), [hx, hz] = R.heading(d, 20);
  return ODINS ? liftAt(p.x, p.z) : Math.max(terrainH(p.x, p.z), vbLift(p.x, p.z, hx, hz));
}
function liftAt(x, z) {
  if (!ODINS) return Math.max(terrainH(x, z), vbLift(x, z));
  const { A, ux, uz, L, t0, t1, H, ramp } = ODINS, dx = x - A[0], dz = z - A[1], s = dx * ux + dz * uz, lat = Math.abs(-dx * uz + dz * ux);
  if (lat > 24) return 0;
  const a = t0 * L, b = t1 * L;
  if (s >= a && s <= b) return H;
  const d = s < a ? a - s : s - b; return d > ramp ? 0 : H * smooth(1 - d / ramp);
}
function buildOdins(od) {
  const mv = od.mov.map(ringOf), a0 = mv[0], a1 = mv[1];
  const A = [(a0[a0.length - 1][0] + a1[0][0]) / 2, (a0[a0.length - 1][1] + a1[0][1]) / 2], B = [(a0[0][0] + a1[a1.length - 1][0]) / 2, (a0[0][1] + a1[a1.length - 1][1]) / 2];
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L, nx = -uz, nz = ux;
  const t0 = 0.47, t1 = 0.88, H = 5.2, ramp = 70, HW = 14;   // the canal runs under 0.60..0.75 of this axis (OSM water)
  ODINS = { A, ux, uz, L, t0, t1, H, ramp };
  const P = (s, l, y) => [A[0] + ux * s + nx * l, y, A[1] + uz * s + nz * l];
  const piv = [0.568, 0.782].map((t) => t * L);                      // the two pivot piers, one on each quay, 120 m apart
  const depth = (s) => { const d = Math.min(...piv.map((p) => Math.abs(s - p))); return 1.5 + 2.2 * Math.exp(-d * d / 1800); };   // deeper over the piers
  const N = 120, s0 = t0 * L - ramp, s1 = t1 * L + ramp, top = [], side = [], under = [];
  const yTop = (s) => (s < t0 * L ? H * smooth(1 - (t0 * L - s) / ramp) : s > t1 * L ? H * smooth(1 - (s - t1 * L) / ramp) : H);
  for (let i = 0; i < N; i++) {
    const sa = lerp(s0, s1, i / N), sb = lerp(s0, s1, (i + 1) / N), ya = yTop(sa) + 0.05, yb = yTop(sb) + 0.05;
    const da = Math.min(depth(sa), ya + 0.5), db = Math.min(depth(sb), yb + 0.5);
    top.push(...P(sa, -HW, ya), ...P(sb, -HW, yb), ...P(sb, HW, yb), ...P(sa, -HW, ya), ...P(sb, HW, yb), ...P(sa, HW, ya));
    for (const l of [-HW, HW]) side.push(...P(sa, l, ya), ...P(sb, l, yb), ...P(sb, l, yb - db), ...P(sa, l, ya), ...P(sb, l, yb - db), ...P(sa, l, ya - da));
    under.push(...P(sa, -HW * 0.8, ya - da), ...P(sb, -HW * 0.8, yb - db), ...P(sb, HW * 0.8, yb - db), ...P(sa, -HW * 0.8, ya - da), ...P(sb, HW * 0.8, yb - db), ...P(sa, HW * 0.8, ya - da));
  }
  const G = (p) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; };
  const asphalt = new THREE.Mesh(G(top), LM_MAT({ color: C('#7b7e82') })); asphalt.receiveShadow = true; scene.add(asphalt);
  lm(G(side), LM_MAT({ color: C('#eef0f1') })); lm(G(under), LM_MAT({ color: C('#c9ced2') }));
  // lane markings and the cycle path (light red asphalt on the south side)
  const marks = [], cyc = [];
  for (let s = s0 + 4; s < s1 - 4; s += 9) { const y = yTop(s) + 0.1; for (const l of [-2.5, 2.5]) boxAt(marks, ...[P(s, l, y)[0], y, P(s, l, y)[2]], 4.5, 0.05, 0.25, -Math.atan2(uz, ux)); }
  for (let i = 0; i < 40; i++) { const s = lerp(s0 + 3, s1 - 3, (i + 0.5) / 40), y = yTop(s) + 0.08, p = P(s, -10.5, y); boxAt(cyc, p[0], y, p[2], (s1 - s0) / 40 + 0.3, 0.05, 5.5, -Math.atan2(uz, ux)); }
  { const mid = (piv[0] + piv[1]) / 2, y = H + 0.12, p = P(mid, 0, y); boxAt(marks, p[0], y, p[2], 0.4, 0.05, HW * 2, -Math.atan2(uz, ux)); }
  lm(mergeGeo(marks), LM_MAT({ color: C('#f5f5f2') })); lm(mergeGeo(cyc), LM_MAT({ color: C('#b98a7d') }));
  // parapets: white steel posts with a top rail, lamp masts every 24 m
  const rail = [], lamp = [];
  for (const l of [-HW + 0.3, HW - 0.3]) {
    for (let s = s0 + 1; s < s1; s += 2.4) { const y = yTop(s), p = P(s, l, y); boxAt(rail, p[0], y + 0.6, p[2], 0.12, 1.2, 0.12); }
    for (let i = 0; i < 60; i++) { const s = lerp(s0, s1, (i + 0.5) / 60), y = yTop(s), p = P(s, l, y); boxAt(rail, p[0], y + 1.2, p[2], (s1 - s0) / 60 + 0.1, 0.14, 0.18, -Math.atan2(uz, ux)); }
    for (let s = t0 * L; s <= t1 * L; s += 24) { const p = P(s, l, H); boxAt(lamp, p[0], H + 4.5, p[2], 0.35, 9, 0.35); const q = P(s, l - Math.sign(l) * 1.6, H); boxAt(lamp, q[0], H + 9, q[2], 0.4, 0.3, 3.4, -Math.atan2(uz, ux) + Math.PI / 2); }
  }
  lm(mergeGeo(rail), LM_MAT({ color: C('#f2f3f3') })); lm(mergeGeo(lamp), LM_MAT({ color: C('#9aa1a7') }));
  // the two round pivot piers with their machinery houses, and the gap where the halves meet
  for (const s of piv) {
    const p = P(s, 0, 0), dr = new THREE.Mesh(new THREE.CylinderGeometry(11, 12, H - 1.2, 40), LM_MAT({ color: C('#cfcac0') })); dr.position.set(p[0], (H - 1.2) / 2 - 0.4, p[2]); dr.castShadow = dr.receiveShadow = true; scene.add(dr);
  }
}

const DETAIL_TEX = {};
function detailTex(kind) {
  if (DETAIL_TEX[kind]) return DETAIL_TEX[kind];
  let t;
  if (kind === 'brick') t = canvasTex(128, 256, (g, w, h) => {       // red brick with a pointed lancet window per bay (one tier every 24 m)
    g.fillStyle = '#a65b43'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) { g.fillStyle = (y / 4) % 2 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.03)'; g.fillRect(0, y, w, 2); }
    const x0 = w * 0.34, x1 = w * 0.66, yb = h * 0.86, yt = h * 0.3, r = (x1 - x0) / 2;
    g.fillStyle = '#e6ddd0'; g.beginPath(); g.moveTo(x0 - 4, yb + 4); g.lineTo(x0 - 4, yt); g.quadraticCurveTo(x0 - 4, yt - r * 1.5, w / 2, yt - r * 1.9); g.quadraticCurveTo(x1 + 4, yt - r * 1.5, x1 + 4, yt); g.lineTo(x1 + 4, yb + 4); g.fill();
    g.fillStyle = '#3e4048'; g.beginPath(); g.moveTo(x0, yb); g.lineTo(x0, yt); g.quadraticCurveTo(x0, yt - r * 1.4, w / 2, yt - r * 1.75); g.quadraticCurveTo(x1, yt - r * 1.4, x1, yt); g.lineTo(x1, yb); g.fill();
    g.fillStyle = 'rgba(230,221,208,.7)'; g.fillRect(w / 2 - 1, yt - r, 2, yb - yt + r);
  });
  else if (kind === 'rbrick') t = canvasTex(64, 128, (g, w, h) => {      // Odense Rådhus: dark red brick, a round-arched window per bay on each floor, pale string courses
    g.fillStyle = '#9b4a3a'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 3) { g.fillStyle = (y / 3) % 2 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.03)'; g.fillRect(0, y, w, 1); }
    for (const y0 of [0.12, 0.6]) { g.fillStyle = '#e6dccb'; g.fillRect(0, h * (y0 + 0.36), w, 3); g.fillStyle = '#3b3f48'; g.beginPath(); g.moveTo(w * 0.3, h * (y0 + 0.32)); g.lineTo(w * 0.3, h * (y0 + 0.1)); g.arc(w / 2, h * (y0 + 0.1), w * 0.2, Math.PI, 0); g.lineTo(w * 0.7, h * (y0 + 0.32)); g.fill(); }
  });
  else if (kind === 'marble') t = canvasTex(64, 64, (g, w, h) => {    // Rådhuset: grey-white Norwegian marble in a strict window grid
    g.fillStyle = '#ecebe6'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,.05)'; g.fillRect(0, h - 2, w, 2); g.fillRect(w - 2, 0, 2, h);
    g.fillStyle = '#56636b'; g.fillRect(w * 0.22, h * 0.2, w * 0.56, h * 0.58);
    g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(w * 0.49, h * 0.2, 2, h * 0.58);
  });
  else if (kind === 'ybrick' || kind === 'ytower') t = canvasTex(64, 64, (g, w, h) => {     // Det Kgl. Bibliotek's yellow brick
    g.fillStyle = '#d6b169'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) { g.fillStyle = (y / 2) % 2 ? 'rgba(0,0,0,.045)' : 'rgba(255,255,255,.035)'; g.fillRect(0, y, w, 1); }
    g.fillStyle = '#4c473f';
    if (kind === 'ytower') g.fillRect(w * 0.47, h * 0.2, w * 0.06, h * 0.6);           // the book tower: a narrow slit per bay and storey
    else { g.fillRect(w * 0.3, h * 0.3, w * 0.4, h * 0.42); g.fillStyle = '#e8e2d2'; g.fillRect(w * 0.49, h * 0.3, w * 0.02, h * 0.42); }
  });
  else if (kind === 'render') t = canvasTex(64, 128, (g, w, h) => {    // church walls: white render, a tall round-arched window per bay
    g.fillStyle = '#efece4'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#5c6670'; g.beginPath(); g.moveTo(w * 0.38, h * 0.82); g.lineTo(w * 0.38, h * 0.36); g.arc(w / 2, h * 0.36, w * 0.12, Math.PI, 0); g.lineTo(w * 0.62, h * 0.82); g.fill();
  });
  else if (kind === 'stone') t = canvasTex(64, 256, (g, w, h) => {     // the bell tower: grey stone, open arches at the top, a small window lower down
    g.fillStyle = '#b4b3ad'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 6) { g.fillStyle = (y / 6) % 2 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.05)'; g.fillRect(0, y, w, 3); }
    g.fillStyle = '#3d4247'; g.beginPath(); g.moveTo(w * 0.3, h * 0.24); g.lineTo(w * 0.3, h * 0.09); g.arc(w / 2, h * 0.09, w * 0.2, Math.PI, 0); g.lineTo(w * 0.7, h * 0.24); g.fill();
    g.fillRect(w * 0.45, h * 0.5, w * 0.1, h * 0.08);
  });
  else if (kind === 'palace') t = canvasTex(64, 64, (g, w, h) => {     // Marselisborg Slot: white walls, tall windows in rows
    g.fillStyle = '#f2f0ea'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#4d5a63'; g.fillRect(w * 0.3, h * 0.18, w * 0.4, h * 0.56); g.fillStyle = '#ffffff'; g.fillRect(w * 0.49, h * 0.18, w * 0.03, h * 0.56); g.fillRect(w * 0.3, h * 0.44, w * 0.4, h * 0.03);
  });
  else if (kind === 'glass') t = FACADE.glass();
  DETAIL_TEX[kind] = t; return t;
}
function obbAxis(ring) {        // the long axis of a footprint (minimum-area bounding box over its edge directions)
  let best = null;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.5) continue;
    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const p of ring) { const u = p[0] * ux + p[1] * uz, v = -p[0] * uz + p[1] * ux; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const A = (u1 - u0) * (v1 - v0);
    if (!best || A < best.A) best = (u1 - u0) >= (v1 - v0) ? { A, ax: [ux, uz] } : { A, ax: [-uz, ux] };
  }
  return best ? best.ax : [1, 0];
}
function clipHalf(ring, f, sign) {    // keep the side of a polygon where sign*f(p) >= 0
  const out = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[(i + ring.length - 1) % ring.length], b = ring[i], fa = sign * f(a), fb = sign * f(b);
    if (fb >= -1e-6) { if (fa < -1e-6) { const t = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } out.push(b); }
    else if (fa >= -1e-6) { const t = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}
function buildDetail(parts, key = '') {
  const buckets = new Map();
  const put = (mkey, mat, geo) => {
    if (!buckets.has(mkey)) buckets.set(mkey, { mat, pos: [], uv: [] });
    const b = buckets.get(mkey), p = geo.attributes.position.array, u = geo.attributes.uv ? geo.attributes.uv.array : null;
    for (let i = 0; i < p.length; i++) b.pos.push(p[i]);
    for (let i = 0; i < p.length / 3; i++) b.uv.push(u ? u[i * 2] : 0, u ? u[i * 2 + 1] : 0);
  };
  const mats = {};
  const matFor = (k, make) => (mats[k] ||= make());
  for (const pt of parts) {
    const ring = ringOf(pt.r), n = ring.length; if (n < 3) continue;
    if (key && !pt.rh && ['gabled', 'round'].includes(pt.rs)) pt.rh = Math.min(11, (pt.h - pt.mh) * (key === 'domkirke' ? 0.42 : 0.3));
    const mh = pt.mh, h = pt.h, rh = Math.min(pt.rh || 0, (h - mh) * 0.95);
    let per = 0; for (let i = 0; i < n; i++) per += Math.hypot(ring[(i + 1) % n][0] - ring[i][0], ring[(i + 1) % n][1] - ring[i][1]);
    if (key === 'radhus' && pt.mat === 'brick') pt.mat = 'rbrick';                                  // Rådhuset: red brick, arched windows in two rows, a crenellated top
    if (key === 'domkirke') { pt.rf = pt.h > 45 ? '#6f9f8a' : pt.rf === 'gold' ? '#6f9f8a' : '#84978c'; if (pt.mat === 'copper') pt.mat = 'brick'; }   // copper roofs and spire, green with patina
    if (key === 'radhus') pt.rf = '#5d636c';
    const kind = pt.mat === 'rbrick' ? 'rbrick' : pt.mat === 'brick' ? 'brick' : pt.mat === 'ybrick' ? (h - mh > 30 ? 'ytower' : 'ybrick') : ['render', 'stone', 'palace'].includes(pt.mat) ? pt.mat : pt.mat === 'glass' ? 'glass' : (pt.mat === 'marble' && per > 14 && h - mh > 3) ? 'marble' : null;
    const wk = kind ? 'wall-' + kind : 'wall' + pt.w, wm = matFor(wk, () => LM_MAT(kind ? { map: detailTex(kind) } : { color: C(pt.w) }));
    const BF = { rbrick: [4.4, 9.2], brick: [6.5, 24], ybrick: [3.6, 3.2], ytower: [2.6, 2.9], render: [5, 12], stone: [h - mh, h - mh], palace: [3.4, 4.2] }, [bay, floor] = BF[kind] || [3.2, 3.6];
    const rk = 'roof' + pt.rf, rm = matFor(rk, () => LM_MAT({ color: C(pt.rf) }));
    const gabled = ['gabled', 'half-hipped', 'round', 'gambrel', 'mansard', 'saltbox'].includes(pt.rs) && rh > 0.4;
    if (gabled) {
      let ax = obbAxis(ring); if (pt.ori === 'across') ax = [-ax[1], ax[0]];
      const nx = -ax[1], nz = ax[0];
      let s0 = Infinity, s1 = -Infinity; for (const p of ring) { const sv = p[0] * nx + p[1] * nz; s0 = Math.min(s0, sv); s1 = Math.max(s1, sv); }
      const mid = (s0 + s1) / 2, half = (s1 - s0) / 2 || 1, f = (p) => p[0] * nx + p[1] * nz - mid;
      const yAt = (p) => h - rh * Math.min(1, Math.abs(f(p)) / half);
      const r2 = [];                    // insert the points where the outline crosses the ridge line
      for (let i = 0; i < n; i++) {
        const a = ring[i], b = ring[(i + 1) % n], fa = f(a), fb = f(b); r2.push(a);
        if (fa * fb < 0) { const t = fa / (fa - fb); r2.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
      }
      put(wk, wm, wallGeo(r2, mh, (i) => yAt(r2[i]), bay, floor));
      for (const sg of [1, -1]) { const hr = clipHalf(r2, f, sg); if (hr.length >= 3) put(rk, rm, capGeo(hr, (i) => yAt(hr[i]))); }
    } else if ((pt.rs === 'pyramidal' || pt.rs === 'hipped' || pt.rs === 'cone') && rh > 0.4) {
      const eave = h - rh, c = centroid(ring);
      put(wk, wm, wallGeo(ring, mh, eave, bay, floor));
      const pos = []; for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n]; pos.push(a[0], eave, a[1], b[0], eave, b[1], c[0], h, c[1]); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); put(rk, rm, g);
      if (h > 80) { const ball = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 8), LM_MAT({ color: C('#c9a646') })); ball.position.set(c[0], h + 0.6, c[1]); scene.add(ball); }
    } else {
      put(wk, wm, wallGeo(ring, mh, h, bay, floor));
      put(rk, rm, capGeo(ring, h));
      if (mh > 0.5) put(rk, rm, capGeo(ring, mh));
    }
  }
  for (const b of buckets.values()) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
    g.computeVertexNormals(); lm(g, b.mat);
  }
}

/* ── the course ───────────────────────────────────────────────────────── */
let R = null, CITY = null;
function makeRoute(route, DIST) {
  const step = route.step, P = route.pts, n = P.length / 2;
  const x = new Float32Array(n), z = new Float32Array(n);
  for (let i = 0; i < n; i++) { x[i] = P[2 * i] / 10; z[i] = P[2 * i + 1] / 10; }
  const len = (n - 1) * step;
  function at(d, o = {}) {
    const f = clamp(d / step, 0, n - 1.0001), i = Math.floor(f), t = f - i;
    o.x = x[i] + (x[i + 1] - x[i]) * t; o.z = z[i] + (z[i + 1] - z[i]) * t; return o;
  }
  function heading(d, span = 160) { const a = at(d - span), b = at(d + span); const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1; return [dx / L, dz / L]; }
  return { n, x, z, step, len, at, heading, kmToD: (km) => km / DIST * len, dToKm: (d) => d / len * DIST };
}
let UNDER_STAND = null;
function buildRibbon(tunnel, lap2) {      // one band, constant width, edges turned over ~50 m so it never twists; teal on lap 1, navy on lap 2
  const n = R.n, W = 5.2, S = 6;
  const pos = new Float32Array(n * 6), dist = new Float32Array(n * 2), side = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - S), b = Math.min(n - 1, i + S);
    let dx = R.x[b] - R.x[a], dz = R.z[b] - R.z[a]; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    const y = 1.6 + Math.max(terrainH(R.x[i], R.z[i]), vbLift(R.x[i], R.z[i], dx, dz));          // up over the bridges the course runs along, not the ones it passes under
    for (let s = 0; s < 2; s++) {
      const sg = s ? 1 : -1, k = i * 2 + s;
      pos[k * 3] = R.x[i] - dz * W * sg; pos[k * 3 + 1] = y; pos[k * 3 + 2] = R.z[i] + dx * W * sg;
      dist[k] = i * R.step; side[k] = sg;
    }
  }
  // lap 2 is drawn first so lap 1 stays on top where they overlap: navy only shows where the marathon's second lap goes its own way (as on the route card)
  const mk = (keep) => { const i1 = [], i2 = []; for (let i = 0; i < n - 1; i++) if (keep(i * R.step)) { const a = i * 2; (i * R.step > lap2 ? i2 : i1).push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } return i2.concat(i1); };
  const inTun = (d) => tunnel.some(([a, b]) => d >= a && d <= b);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aDist', new THREE.BufferAttribute(dist, 1)); g.setAttribute('aSide', new THREE.BufferAttribute(side, 1));
  const hid = (d) => { const i = Math.round(d / R.step); return !!UNDER_STAND && UNDER_STAND(R.x[i], R.z[i]); };
  g.setIndex(mk((d) => !inTun(d) && !hid(d)));
  const uni = { uReveal: { value: 1e9 }, uBlue: { value: C(PAL.blue) }, uNavy: { value: C(PAL.navy) }, uLap: { value: lap2 }, uGrey: { value: C('#2c3150') }, uGlow: { value: 1.18 } };
  const mat = (tun, dash = tun ? 2 : 0) => new THREE.ShaderMaterial({   // dash 0: the coloured band only, 1: the grey dashes only, 2: both
    side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -12, polygonOffsetUnits: -12, depthWrite: false, depthTest: !tun, transparent: tun,
    uniforms: uni,
    vertexShader: `attribute float aDist; attribute float aSide; varying float vD; varying float vS;
      void main(){ vD = aDist; vS = aSide; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform float uReveal; uniform vec3 uBlue; uniform vec3 uNavy; uniform float uLap; uniform vec3 uGrey; uniform float uGlow; varying float vD; varying float vS;
      void main(){
        vec3 col = vD > uLap ? uNavy : uBlue;
        if (vD > uReveal) { ${dash === 0 ? 'discard;' : ''} if (abs(vS) > 0.55 || fract(vD / 36.0) > 0.5) discard; gl_FragColor = vec4(uGrey, ${tun ? '0.55' : '1.0'}); }
        else { ${dash === 1 ? 'discard;' : ''} float edge = smoothstep(1.0, 0.9, abs(vS)); ${tun ? 'if (fract(vD / 14.0) > 0.6) discard;' : ''} float head = exp(-max(uReveal - vD, 0.0) / 60.0); gl_FragColor = vec4(col * (0.75 + 0.25 * edge) * uGlow * (1.0 + head * 0.9), ${tun ? '0.8' : '1.0'}); }
        ${OUTPUT} }`,
  });
  const mesh = new THREE.Mesh(g, mat(false)); mesh.renderOrder = 20; scene.add(mesh);
  const dashes = new THREE.Mesh(g, mat(false, 1)); dashes.renderOrder = 19; mesh.add(dashes);
  if (tunnel.length) {          // under the buildings (the car park below Thomas B. Thriges Gade and Albani Torv): dashed, drawn through the roofs
    const g2 = g.clone(); g2.setIndex(mk(inTun));
    const t = new THREE.Mesh(g2, mat(true)); t.renderOrder = 27; mesh.add(t);
  }
  return mesh;
}
let kmMarks = [];
function buildStartArch() {     // the inflatable start arch on Stadionvej (deliberately oversized so it reads from the route camera), a few metres up the course
  const s = R.at(0, {}), [hx, hz] = R.heading(0, 40), w = Math.max(9, (routeData.hw[0] || 60) / 10 + 3);
  scene.add(buildArch(s.x + hx * 30, s.z + hz * 30, Math.atan2(hx, hz), Math.max(24, w * 2.2)));
  if (FINISH_LINE) { const [fx, fz] = FINISH_LINE.p; scene.add(buildArch(fx, fz, FINISH_LINE.ry, 7.5, 0.55)); }   // a smaller finish arch over the track
}
function buildKmPosts() {      // a marker every KM_EVERY km: a blue post with a white cap and a "5 km" tag, plus the start arch
  const grp = new THREE.Group();
  const poleG = new THREE.CylinderGeometry(1.2, 1.2, 1, 8).translate(0, 0.5, 0), capG = new THREE.SphereGeometry(3, 14, 10);
  const poleM = new THREE.MeshLambertMaterial({ color: C(PAL.navy) }), capM = new THREE.MeshLambertMaterial({ color: C(PAL.orange) });
  const o = {};
  const marks = [];
  for (let k = KM_EVERY; k < MARATHON - 0.2; k += KM_EVERY) {
    R.at(R.kmToD(k), o);
    const lf = liftAt(o.x, o.z);
    const pole = new THREE.Mesh(poleG, poleM); pole.scale.set(1, 30, 1); pole.position.set(o.x, lf, o.z); pole.castShadow = true;
    const cap = new THREE.Mesh(capG, capM); cap.position.set(o.x, 32 + lf, o.z);
    grp.add(pole, cap);
    const L = addLabel(o.x, 36 + lf, o.z, 'km'); setLabel(L, `${k} km`); marks.push({ k, L });
  }
  scene.add(grp); return { grp, marks };
}
function buildArch(x, z, ry, w, sc = 1) {
  const H = 22 * sc, cut = 7 * sc, R0 = 3.2 * sc, grp = new THREE.Group(), blue = withFade(new THREE.MeshLambertMaterial({ color: C(PAL.navy) })), navy = withFade(new THREE.MeshLambertMaterial({ color: C(PAL.teal) }));
  (GROUPS.stadium ||= []).push(blue, navy);
  const P = [[-w, 0], [-w, H - cut], [-w + cut, H], [w - cut, H], [w, H - cut], [w, 0]].map(([px, py]) => new THREE.Vector3(px, py, 0));
  for (let i = 0; i < P.length - 1; i++) {     // fat inflated tubes between the corners, a ball at each joint so it reads as one inflatable
    const a2 = P[i], b2 = P[i + 1], L = a2.distanceTo(b2), m = new THREE.Mesh(new THREE.CylinderGeometry(R0, R0, L, 14), blue);
    m.position.copy(a2).add(b2).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b2.clone().sub(a2).normalize()); m.castShadow = true; grp.add(m);
    if (i) { const j = new THREE.Mesh(new THREE.SphereGeometry(R0, 14, 10), blue); j.position.copy(a2); grp.add(j); }
  }
  for (const sx of [-w, w]) { const foot = new THREE.Mesh(new THREE.BoxGeometry(R0 * 2.6, 0.5, R0 * 2.6), navy); foot.position.set(sx, 0.25, 0); grp.add(foot); }
  const bw = (w - cut) * 2 * 0.86, bh = 4.6 * sc;
  const panel = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, R0 * 2 + 0.12), navy); panel.position.set(0, H, 0); grp.add(panel);

  grp.position.set(x, terrainH(x, z), z); grp.rotation.y = ry; return grp;
}
function flatDisc(grp, geo, hex, op = 1) {
  const m = new THREE.Mesh(geo.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: C(hex), transparent: true, opacity: op, depthTest: false, depthWrite: false }));
  m.renderOrder = 26; grp.add(m); return m;
}
function buildStartRing() {    // the circle where the ribbon begins (start and finish), as on the half marathon page
  const grp = new THREE.Group(), s = R.at(0, {});
  flatDisc(grp, new THREE.CircleGeometry(1.25, 48), PAL.navy); flatDisc(grp, new THREE.CircleGeometry(0.9, 48), '#ffffff'); flatDisc(grp, new THREE.CircleGeometry(0.45, 32), PAL.teal);
  grp.position.set(s.x, 2.2 + liftAt(s.x, s.z), s.z); scene.add(grp); return grp;
}
function buildLead() {         // the puck at the head of the ribbon while the course is drawn
  const grp = new THREE.Group();
  flatDisc(grp, new THREE.CircleGeometry(1.25, 48), PAL.navy); flatDisc(grp, new THREE.CircleGeometry(0.9, 48), '#ffffff');
  grp.userData.pulse = flatDisc(grp, new THREE.RingGeometry(1.25, 1.5, 48), '#ffffff', 0);
  grp.position.y = 2.4; grp.visible = false; scene.add(grp); return grp;
}
// a beacon for each sight: a column of light and a ring on the ground that wake up when the course reaches it
let beacons = [];
function buildBeacons(list) {
  const out = [];
  const colG = new THREE.CylinderGeometry(3, 3, 1, 20, 1, true).translate(0, 0.5, 0);
  const ringG = new THREE.RingGeometry(16, 22, 48).rotateX(-Math.PI / 2);
  for (const s of list) {
    const col = new THREE.Mesh(colG, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uOn: { value: 0 }, uC: { value: C(s.kind === 'note' ? PAL.red : PAL.teal) } },
      vertexShader: `varying float vY; void main(){ vY = position.y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `uniform float uOn; uniform vec3 uC; varying float vY; void main(){ float a = (1.0 - vY) * uOn * 0.75; gl_FragColor = vec4(mix(uC, vec3(1.0), 0.25), a); ${OUTPUT} }`,
    }));
    col.scale.set(1, 160, 1); col.position.set(s.x, liftAt(s.x, s.z), s.z); col.renderOrder = 25;
    const ring = new THREE.Mesh(ringG, new THREE.MeshBasicMaterial({ color: C(s.kind === 'note' ? PAL.red : PAL.teal), transparent: true, opacity: 0, depthWrite: false }));
    ring.position.set(s.x, 2 + liftAt(s.x, s.z), s.z); ring.renderOrder = 24;
    col.visible = ring.visible = false; scene.add(col, ring);
    out.push({ s, col, ring, on: 0, want: 0 });
  }
  return out;
}
/* depots: pop-up tents by the course, orange for the full aid stations, teal for the drinks stations (drawn large so they read from the route camera) */
function buildDepots(list) {
  const tents = { 1: [], 0: [] }, legs = [], tables = [];
  for (const dp of list) {
    const k = R.kmToD(dp.km0), [hx, hz] = R.heading(k, 30), side = 13, x = dp.x + hz * side, z = dp.z - hx * side, ry = Math.atan2(hx, hz), lf = liftAt(x, z);
    const w = dp.big ? 14 : 9, h = dp.big ? 7 : 5.5;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) boxAt(legs, x + (a * Math.cos(ry) + b * Math.sin(ry)) * w / 2, lf + h / 2, z + (-a * Math.sin(ry) + b * Math.cos(ry)) * w / 2, 0.45, h, 0.45);
    const roof = new THREE.ConeGeometry(w * 0.72, 3.2, 4, 1); roof.rotateY(Math.PI / 4 + ry); roof.translate(x, lf + h + 1.5, z); tents[dp.big].push(roof.toNonIndexed());
    const valance = new THREE.BoxGeometry(w, 0.9, w); valance.rotateY(ry); valance.translate(x, lf + h - 0.2, z); tents[dp.big].push(valance.toNonIndexed());
    boxAt(tables, x - hz * 0, lf + 0.9, z, w * 0.9, 0.25, 2.2, ry);
  }
  const grp = new THREE.Group();
  const add = (g, hex) => { const m = new THREE.Mesh(mergeGeo(g), withFade(new THREE.MeshLambertMaterial({ color: C(hex) }))); m.castShadow = true; grp.add(m); };
  if (tents[1].length) add(tents[1], PAL.orange); if (tents[0].length) add(tents[0], PAL.teal);
  if (legs.length) add(legs, '#e9e9e6'); if (tables.length) add(tables, '#f7f5f0');
  scene.add(grp); return grp;
}

/* ── labels ───────────────────────────────────────────────────────────── */
const labels = [];
function addLabel(x, y, z, cls = '') {
  const el = document.createElement('div'); el.className = 'lbl ' + cls; el.innerHTML = '<span class="t"></span>';
  $('#labels').appendChild(el);
  const L = { el, t: el.firstChild, p: new THREE.Vector3(x, y, z), on: false }; labels.push(L); return L;
}
const _v = new THREE.Vector3();
function setLabel(L, html) { if (L.html !== html) { L.t.innerHTML = html; L.html = html; L.w = 0; } }
function updateLabels() {
  const w = innerWidth, h = innerHeight, placed = [];
  for (const L of labels) if (L.on && !L.w) { L.w = L.el.offsetWidth || 120; L.h = L.el.offsetHeight || 34; L.th = L.t.offsetHeight || 24; }
  const isKm = (L) => L.el.classList.contains('km');      // the place being passed first, then other places, km tags last
  const order = labels.filter((L) => L.lit).concat(labels.filter((L) => !L.lit && !isKm(L)), labels.filter((L) => !L.lit && isKm(L)));
  for (const L of order) {
    if (!L.on) { if (L.el.classList.contains('on')) L.el.classList.remove('on'); continue; }
    _v.copy(L.p).project(camera);
    let vis = _v.z < 1 && Math.abs(_v.x) < 1.05 && Math.abs(_v.y) < 1.05, lift = 0;
    const sx = (_v.x * 0.5 + 0.5) * w, sy = (-_v.y * 0.5 + 0.5) * h;
    if (vis) {
      const bw = L.w, bh = L.th + 4; vis = false;
      const stack = navActive === 'course' ? 5 : 1;      // during the route, lift overlapping labels; elsewhere hide them to keep the overview clean
      for (let k = 0; k < stack && !vis; k++) {
        const lf = k * (bh + 4), box = [sx - bw / 2, sy - L.h - lf, sx + bw / 2, sy - L.h - lf + bh];
        if (!placed.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) { placed.push(box); vis = true; lift = lf; }
      }
    }
    L.el.classList.toggle('on', vis);
    if (vis) { if (L.lift !== lift) { L.lift = lift; L.el.style.setProperty('--lift', lift + 'px'); } L.el.style.transform = `translate(${sx}px, ${sy}px) translate(-50%, -100%)`; }
  }
}

/* ── chapters, camera ─────────────────────────────────────────────────── */
const sections = $$('[data-ch]');
const courseSec = sections.find((x) => x.dataset.ch === 'course');
const footerEl = $('footer'), wmEl = $('.wm'); let wmLift = -1, wmShown = null;
function activeChapter() {
  const mid = innerHeight * 0.5;
  for (const s of sections) { const r = s.getBoundingClientRect(); if (r.top <= mid && r.bottom > mid) return { id: s.dataset.ch, p: clamp((mid - r.top) / r.height, 0, 1), el: s }; }
  return sections[0].getBoundingClientRect().top > mid ? { id: 'hero', p: 0 } : { id: 'explore', p: 1 };
}
const camPos = new THREE.Vector3(), camTgt = new THREE.Vector3(), wantPos = new THREE.Vector3(), wantTgt = new THREE.Vector3();
let userYaw = 0, userPitch = 0, userZoom = 1, yawGoal = 0, pitchGoal = 0, zoomGoal = 1, CENTER = [0, 0], SPAN = 6000;
function heroView(angle = 0, dist = 1) {
  const a = routeData.lm.find((s) => s.key === 'gellefra') || routeData.lm.find((s) => s.key === 'knuedler') || { x: CENTER[0], z: CENTER[1] }, k = routeData.lm.find((s) => s.key === 'rotebreck') || a;
  const tw = { x: a.x * 0.6 + k.x * 0.4, z: a.z * 0.6 + k.z * 0.4 }, ly = liftAt(tw.x, tw.z);
  const az = 0.62 + angle, D = 3300 * dist, narrow = innerWidth < 760;
  const rx = Math.cos(az), rz = Math.sin(az), bx = -Math.sin(az), bz = Math.cos(az);
  const side = narrow ? 0 : -D * 0.22, back = narrow ? -D * 0.3 : -D * 0.1;
  const tx = tw.x + rx * side + bx * back, tz = tw.z + rz * side + bz * back;
  wantTgt.set(tx, ly * 0.8 + 40, tz);
  wantPos.set(tx - Math.sin(az) * D, ly + D * 0.5, tz + Math.cos(az) * D);
}
function overview(angle = 0, dist = 1) {
  const az = 0.55 + angle, D = SPAN * 0.62 * dist;
  wantTgt.set(CENTER[0], 0, CENTER[1]);
  wantPos.set(CENTER[0] - Math.sin(az) * D, D * 0.72, CENTER[1] + Math.cos(az) * D);
}
let CAMH = null;            // the camera's heading along the course, unwrapped and smoothed over ~±400 m
function buildCamHeading() {
  const STEP = 10, n = Math.ceil(R.len / STEP) + 1, a = new Float32Array(n);
  for (let i = 0; i < n; i++) { const [hx, hz] = R.heading(i * STEP, 140); a[i] = Math.atan2(hz, hx); if (i) { while (a[i] - a[i - 1] > Math.PI) a[i] -= 2 * Math.PI; while (a[i] - a[i - 1] < -Math.PI) a[i] += 2 * Math.PI; } }
  let b = a; for (let pass = 0; pass < 4; pass++) { const c = new Float32Array(n); for (let i = 0; i < n; i++) { let sum = 0, cnt = 0; for (let k = -20; k <= 20; k++) { const j = Math.min(n - 1, Math.max(0, i + k)); sum += b[j]; cnt++; } c[i] = sum / cnt; } b = c; }
  CAMH = { STEP, a: b };
}
function camHeading(d) {
  if (!CAMH) return R.heading(d, 260);
  const f = clamp(d / CAMH.STEP, 0, CAMH.a.length - 1.001), i = Math.floor(f), ang = lerp(CAMH.a[i], CAMH.a[i + 1], f - i);
  return [Math.cos(ang), Math.sin(ang)];
}
function startPose(P, Tg) {    // the opening shot of Ruten: from behind the start, past the start venue (STADC), the arch and the first metres of course in view
  const s0 = R.at(0, {}), [hx, hz] = camHeading(0), tx = lerp(STADC[0], s0.x, 0.55), tz = lerp(STADC[1], s0.z, 0.55);
  const ly = liftAt(tx, tz); Tg.set(tx, 6 + ly, tz); P.set(tx - hx * 560 - hz * 300, 400 + ly, tz - hz * 560 + hx * 300);
}
function follow(d, back = 520, up = 360, side = 160) {
  const p = R.at(d, {}), [hx, hz] = camHeading(d);
  const ly = liftD(d);
  wantTgt.set(p.x + hx * 120, ly, p.z + hz * 120);
  wantPos.set(p.x - hx * back - hz * side, up + ly, p.z - hz * back + hx * side);
}
const PAN = { x: 0, z: 0 }, LAYERS = { sights: true, km: true, depots: true, music: false, notes: false };
let RBOX = [0, 0, 0, 0], STADC = [0, 0], WIN = [-1e4, 1e4, -1e4, 1e4];
const RECT = {};
function readRects(ch) {      // every layout read of the frame, done before anything is written
  RECT.explore = $('[data-ch="explore"] .card').getBoundingClientRect();
  RECT.kicker = $('.hero .kicker').getBoundingClientRect();
  const c = ch.el && ch.el.querySelector('.card'); RECT.card = c ? c.getBoundingClientRect() : null;
  RECT.course = courseSec.getBoundingClientRect();
  RECT.footer = footerEl.getBoundingClientRect().top;
}
function fitDist() {      // camera distance that fits the whole course beside the card
  const W = innerWidth, H = innerHeight, card = RECT.explore || { left: W * 0.6 };
  const free = W > 860 ? Math.max(320, card.left) : W, freeH = W > 860 ? H : H * 0.85;
  const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), w = RBOX[1] - RBOX[0], h = RBOX[3] - RBOX[2];
  return 1.4 * Math.max(h / 2 / t / (freeH / H), w / 2 / (t * free / H));
}
function birdsEye() {      // the whole course from above (tilted ~7 degrees), north at the top, fitted to the space beside the card
  const W = innerWidth, H = innerHeight, card = RECT.explore;
  const free = W > 860 ? Math.max(320, card.left) : W, freeH = W > 860 ? H : H * 0.85;
  const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), w = RBOX[1] - RBOX[0], h = RBOX[3] - RBOX[2];
  const D = 1.4 * Math.max(h / 2 / t / (freeH / H), w / 2 / (t * free / H));
  wantTgt.set((RBOX[0] + RBOX[1]) / 2 + PAN.x, 0, (RBOX[2] + RBOX[3]) / 2 + PAN.z);
  wantPos.set(wantTgt.x, D * Math.cos(0.12), wantTgt.z + D * Math.sin(0.12));
}
// which way the camera looks at each resident note (set per note so the affected area fills the frame)
// (orbitAround puts the camera at angle `ang` from the spot: π = to the west, so it looks east; -π/2 = to the north, so it looks south)
const NOTE_VIEW = { exampleNoteKey: Math.PI };   // EXAMPLE: note key -> orbit angle; fill in per event
const _fp = new THREE.Vector3(), _ft = new THREE.Vector3();
function orbitAround(x, z, ang, dist, up) { const ly = liftAt(x, z); wantTgt.set(x, ly, z); wantPos.set(x + Math.cos(ang) * dist, up + ly, z + Math.sin(ang) * dist); }

let routeData, ribbon, kmPosts, startRing, leadPuck, pinLabel, sightLabels = [], noteLabels = [], depotLabels = [], musicLabels = [], stopEls = [], noteEls = [], depotEls = [];
let DEPOTS = [], LATER = [];
const sight = (s) => (LANG === 'da' ? s.name : s.nameEn);
const NOTE_VIEW_DEF = Math.PI * 0.75;
function chapterState(ch, now) {
  const p = ch.p; let reveal = 1e9;
  const sights = routeData.lm, notes = routeData.notes;
  let startView = false, litKm = 99, focusSight = -1, focusNote = -1, focusDepot = -1, showPin = false, lead = -1, focus = null, focusW = 0, leaving = false;
  switch (ch.id) {
    case 'hero': heroView(Math.sin(now * 0.00004) * 0.1 + p * 0.2, 1.0 - p * 0.1); litKm = -1; break;
    case 'course': {
      const q = clamp((p - HOLD) / (0.97 - HOLD), 0, 1), cs = courseAt(q), d = cs.d;
      reveal = d + 2; litKm = R.dToKm(d) + 0.15; if (q < 1) lead = d;
      const prev = cs.dw < 0 ? DW.find((o) => d > o.d && d - o.d < LEAVE) : null;
      if (cs.dw >= 0) {          // a pause at a highlight: from the runners' view, zoom in and arc a little way round the model
        const o = DW[cs.dw]; dwellPose(o, cs.t, wantPos, wantTgt);
        focus = o; focusW = smooth(clamp(cs.t / 0.25, 0, 1));
      } else if (prev) {         // just after a pause: hand back from where the arc ended to the runners' view
        const nx = prev.chained ? DW[DW.indexOf(prev) + 1] : null;
        dwellPose(prev, 1, _fp, _ft); follow(d);
        if (nx) {          // between two close pauses: half way back towards the runners' view, eyes on the pointer; the next pause starts there
          const t = clamp((d - prev.d) / Math.max(1, nx.d - prev.d), 0, 1);
          wantPos.lerpVectors(_fp, wantPos, 0.5 * smooth(t)); wantTgt.lerpVectors(_ft, wantTgt, smooth(clamp(t * 2.5, 0, 1)));
        } else {           // after a pause: turn to the runners within ~130 m, pull back over the whole hand-back
          wantPos.lerpVectors(_fp, wantPos, smooth((d - prev.d) / LEAVE)); wantTgt.lerpVectors(_ft, wantTgt, smooth(clamp((d - prev.d) / (LEAVE * 0.3), 0, 1)));
        }
        focus = prev; focusW = 1 - smooth(clamp((d - prev.d) / (LEAVE * 0.6), 0, 1)); leaving = true;
      } else if (q >= 1) overview(0.25, 0.95);
      else if (p < HOLD) {     // the start: the stadium and the arch on Stadionvej, the stadium highlighted, then easing down into the runners' view
        startView = true; const t = clamp(p / HOLD, 0, 1), b = smooth(clamp((t - 0.55) / 0.45, 0, 1));
        follow(0); _fp.copy(wantPos); _ft.copy(wantTgt); startPose(wantPos, wantTgt);
        wantPos.lerp(_fp, b); wantTgt.lerp(_ft, b);
        const sf = DW.find((o) => o.key === 'finish');
        if (sf) { focus = sf; focusW = 1 - smooth(clamp((t - 0.5) / 0.35, 0, 1)); leaving = focusW < 0.5; }
      } else follow(d);
      break;
    }
    case 'depots': {
      const nD = DEPOTS.length, k = Math.min(nD - 1, Math.floor(p * nD * 0.999)), dp = DEPOTS[k], lp = (p * nD) % 1;
      const [hx, hz] = R.heading(R.kmToD(dp.km0), 200);
      orbitAround(dp.x, dp.z, Math.atan2(-hz, -hx) + 0.9 + (lp - 0.5) * 0.35, 520, 390); focusDepot = k; litKm = 99; break;
    }
    case 'notes': {
      const k = Math.min(notes.length - 1, Math.floor(p * notes.length * 0.999)), nn = notes[k], lp = (p * notes.length) % 1;
      orbitAround(nn.x, nn.z, (NOTE_VIEW[nn.key] ?? NOTE_VIEW_DEF) + (lp - 0.5) * 0.3, 1080, 840); focusNote = k; break;
    }
    case 'explore': {
      const km = sliderKm(), d = R.kmToD(km), o = R.at(d, {});
      birdsEye(); reveal = d + 2; litKm = km + 0.01; lead = d;
      showPin = km < MARATHON - 0.01; pinLabel.p.set(o.x, 40 + liftD(d), o.z);
      setLabel(pinLabel, `km ${fmtDec(km)}<small>${nearestSightName(km)}</small>`);
      break;
    }
  }
  const ex = ch.id === 'explore', showS = (!ex || LAYERS.sights) && ch.id !== 'depots', showN = ex && LAYERS.notes;
  for (const b of beacons) b.want = b.s.kind === 'note' ? ((ch.id === 'notes' && b.s.i === focusNote) || showN ? 1 : 0) : (showS && ch.id !== 'notes' && b.s.km <= litKm && !(LATER[b.s.j] && sights[LATER[b.s.j]].km <= litKm) && !(focus && sights[focus.j] === b.s) ? 1 : 0);   // in a pause the model itself is the marker
  // a place passed twice (marathon) shows one label: the first pass, then the second once the runners are back
  const later = (j) => LATER[j] && sights[LATER[j]].km <= litKm;
  sightLabels.forEach((L, j) => { L.on = ch.id !== 'notes' && showS && (sights[j].km <= litKm || (focus && focus.j === j)) && !later(j) && (!focus || leaving || focus.j === j || sights[j].kind === 'start'); L.lit = ch.id === 'course' && (focus && !leaving ? focus.j === j : Math.abs(sights[j].km - litKm) < 1.2); L.el.classList.toggle('lit', L.lit); });
  noteLabels.forEach((L, j) => { L.on = (ch.id === 'notes' && j === focusNote) || showN; });
  depotLabels.forEach((L, j) => { L.on = ch.id === 'depots' || (ex && LAYERS.depots && DEPOTS[j].km0 <= litKm); L.el.classList.toggle('lit', j === focusDepot); });
  musicLabels.forEach((L, j) => { L.on = (ch.id === 'depots' || (ex && LAYERS.music)) && routeData.music[j].km <= litKm; });
  let onEl = null;
  // the current stop moves strictly down the list in route order: the start view is the first row, a pause is its own row,
  // otherwise it is the last stop the runners have passed; every row up to it is coloured as passed
  let cur = -1;
  if (ch.id === 'course') {
    if (startView) cur = 0;
    else if (focus && !leaving) cur = focus.j;
    else for (let j = 0; j < sights.length; j++) if (sights[j].km <= litKm) cur = j;
  }
  stopEls.forEach((el, j) => { const on = j === cur; el.classList.toggle('lit', ch.id === 'course' ? j <= cur : sights[j].km <= litKm); el.classList.toggle('on', on); if (on) onEl = el; });
  if (onEl && onEl !== stopOnEl) { stopOnEl = onEl; keepStopInView(onEl); }
  noteEls.forEach((el, j) => { el.classList.toggle('on', j === focusNote); if (j === focusNote && el !== noteOnEl) { noteOnEl = el; keepStopInView(el); } });
  depotEls.forEach((el, j) => { el.classList.toggle('on', j === focusDepot); if (j === focusDepot && el !== depOnEl) { depOnEl = el; keepStopInView(el); } });
  pinLabel.on = showPin;
  for (const m of kmMarks) m.L.on = (!focus || leaving) && ch.id !== 'hero' && ch.id !== 'depots' && (!ex || LAYERS.km) && m.k <= litKm;
  const lap = R.lap2 < R.len && litKm > R.dToKm(R.lap2) && ch.id === 'course' ? 2 : 1;
  if (lapEl && lap !== lapShown) { lapShown = lap; lapEl.textContent = T(lap === 2 ? 'lap2' : 'lap1'); lapEl.classList.toggle('l2', lap === 2); }
  PROF_KM = ch.id === 'hero' ? -1 : litKm;
  return { reveal, lead, km: (!ex || LAYERS.km) && ch.id !== 'depots', focus, focusW, depots: ch.id !== 'hero' && (!ex || LAYERS.depots) };
}
let depOnEl = null, noteOnEl = null, lapShown = 0; const lapEl = document.getElementById('lap');
function nearestSightName(km) {
  let best = '', bd = 1.2;
  for (const s of routeData.lm) { const d = Math.abs(s.km - km); if (d < bd) { bd = d; best = sight(s); } }
  return best;
}
const navBtns = [];
function buildNav() {
  for (const s of sections) {
    const b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<span></span><i></i>';
    b.addEventListener('click', () => s.dataset.ch === 'course' ? scrollTo({ top: s.getBoundingClientRect().top + scrollY, behavior: REDUCED ? 'auto' : 'smooth' }) : scrollToChapter(s, s.dataset.ch === 'hero' ? 0 : 0.04));   // Ruten opens on the start view
    $('#chnav').appendChild(b); navBtns.push([s.dataset.ch, b]);
  }
}
function scrollToChapter(s, p) {
  const top = s.getBoundingClientRect().top + scrollY;
  scrollTo({ top: s.dataset.ch === 'hero' ? 0 : Math.max(0, top + p * s.offsetHeight - innerHeight * 0.5 + (p < 0.05 ? innerHeight * 0.75 : 0)), behavior: REDUCED ? 'auto' : 'smooth' });
}
let stopOnEl = null;
function keepStopInView(el) {    // only matters when the list is taller than the card (short screens): keep the current stop visible, without moving the page
  const ul = el.parentElement; if (ul.scrollHeight <= ul.clientHeight + 1) return;
  const t = el.offsetTop - ul.offsetTop, b = t + el.offsetHeight;
  if (t < ul.scrollTop || b > ul.scrollTop + ul.clientHeight) ul.scrollTo({ top: Math.max(0, t - ul.clientHeight * 0.35), behavior: 'smooth' });
}
let navActive = '';
function updateNav(id) {
  if (id === navActive) return; navActive = id; yawGoal = 0; pitchGoal = 0; zoomGoal = 1; PAN.x = PAN.z = 0;
  for (const [cid, b] of navBtns) b.classList.toggle('on', cid === id);
}

/* ── autoplay: the runners move at an even pace through Ruten ─────────── */
const PLAY_SECONDS = 160;      // the whole course at 1×
let playing = false, playSpeed = 1, playY = 0;
function setPlay(on) {
  playing = on; if (on) playY = scrollY;
  const b = $('#playBtn'); b.setAttribute('aria-pressed', String(on));
  b.querySelector('i').className = on ? 'pz' : 'pl'; b.querySelector('span').textContent = T(on ? 'pause' : 'play');
}
function advancePlay(dt) {
  const top = courseSec.getBoundingClientRect().top + scrollY, H = courseSec.offsetHeight, mid = innerHeight * 0.5;
  const p = clamp((playY + mid - top) / H, 0, 1);
  let np;
  if (p < HOLD) np = Math.min(HOLD + 1e-4, p + dt * HOLD / 5 * Math.sqrt(playSpeed));                 // a few seconds over the start area
  else {
    const cs = courseAt(clamp((p - HOLD) / (0.97 - HOLD), 0, 1));
    let u;
    if (cs.dw >= 0) {          // lingering at a highlight
      const t = cs.t + dt * Math.sqrt(playSpeed) / DWELL_SECONDS;
      u = t >= 1 ? uOfMove(DW[cs.dw].mv + 1e-6) : uOfDwell(cs.dw, t);
    } else {                   // even pace along the course, stopping at the next highlight
      const f = cs.d / R.len + dt * playSpeed / (MARATHON > 30 ? PLAY_SECONDS : 110), mv0 = invSmooth(cs.d / R.len), mv = invSmooth(Math.min(1, f));
      const ni = DW.findIndex((o) => o.mv > mv0 + 1e-7);
      if (f >= 1) { u = 1; setPlay(false); } else if (ni >= 0 && mv >= DW[ni].mv) u = uOfDwell(ni, 1e-4); else u = uOfMove(mv);
    }
    np = HOLD + u * (0.97 - HOLD);
  }
  playY = top + np * H - mid; scrollTo(0, playY);
}
$('#playBtn').addEventListener('click', () => {
  if (playing) return setPlay(false);
  const ch = activeChapter();
  if (ch.id !== 'course' || ch.p >= 0.96) scrollTo(0, courseSec.getBoundingClientRect().top + scrollY - innerHeight * 0.5 + 1);
  setPlay(true);
});
$$('.speeds button').forEach((b) => b.addEventListener('click', () => {
  playSpeed = +b.dataset.speed; $$('.speeds button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
}));
const stopPlay = () => { if (playing) setPlay(false); };
addEventListener('wheel', stopPlay, { passive: true }); addEventListener('touchstart', stopPlay, { passive: true });
addEventListener('keydown', (e) => { if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'].includes(e.key)) stopPlay(); });
$('#chnav').addEventListener('click', stopPlay);

/* ── text ─────────────────────────────────────────────────────────────── */
function applyLang() {
  document.documentElement.lang = ({ da: 'de', en: 'en' })[LANG] || 'de';
  $$('.lang button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === LANG)));
  $$('.race button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.race === RACE)));
  $$('[data-t]').forEach((el) => { el.textContent = T(el.dataset.t); });
  $('#h1').textContent = TEXT[LANG].title[RACE];
  $('#dist').textContent = `${distTxt()} km`;
  $$('.race button').forEach((b) => { b.textContent = TEXT[LANG].race[b.dataset.race]; });
  $('#courseP').textContent = T(RACE === 'm' ? 'course.m' : 'course.h2');
  const bw = TEXT[LANG].big; $('#big').innerHTML = `${bw[0]}<br><span>${bw[1]}</span>`;
  $('#facts').innerHTML = TEXT[LANG].facts.map((f) => `<li>${f}</li>`).join('');
  for (const [id, b] of navBtns) b.firstChild.textContent = TEXT[LANG].nav[id];
  if (!routeData) return;
  const sights = routeData.lm;
  $('#stops').innerHTML = sights.map((s, j) => `<li data-j="${j}" class="${s.same ? 'again' : ''}${s.key === 'halv' ? ' half' : ''}"><span>${fmtKm(s)} km</span><b>${stopName(s)}</b></li>`).join('');
  stopEls = $$('#stops li');
  stopEls.forEach((el) => el.addEventListener('click', () => { stopPlay(); const s = sections.find((x) => x.dataset.ch === 'course'); const j = +el.dataset.j, di = DW.findIndex((o) => o.j === j), u = di >= 0 ? uOfDwell(di, 0.35) : uOfMove(invSmooth(sights[j].km / MARATHON)); scrollToChapter(s, HOLD + u * (0.97 - HOLD)); }));
  sightLabels.forEach((L, j) => setLabel(L, sights[j].kind === 'start' ? `${sight(sights[j])}` : `${sight(sights[j])}<small>${fmtKm(sights[j])} km</small>`));
  const notes = routeData.notes, pl = (nn) => (LANG === 'da' ? nn.place : nn.placeEn);
  $('#notes').innerHTML = notes.map((nn, j) => `<li data-j="${j}"><span>${fmtDec(nn.km)} km</span><span style="min-width:0;font-weight:400"><b>${pl(nn)}</b><em>${LANG === 'da' ? nn.da : nn.en}</em></span></li>`).join('');
  noteEls = $$('#notes li');
  noteEls.forEach((el) => el.addEventListener('click', () => { const s = sections.find((x) => x.dataset.ch === 'notes'); scrollToChapter(s, (+el.dataset.j + 0.5) / notes.length); }));
  noteLabels.forEach((L, j) => setLabel(L, `${pl(notes[j])}<small>km ${fmtDec(notes[j].km)}</small>`));
  const kmList = (dp) => dp.kms.map((k) => fmtDec(k, k % 1 ? 1 : 0)).join(' / ');
  $('#depots').innerHTML = DEPOTS.map((dp, j) => `<li data-j="${j}" class="${dp.big ? 'big' : 'small'}"><span>${kmList(dp)} km</span><b><i></i>${T(dp.big ? 'dep.big' : 'dep.small')}</b></li>`).join('');
  depotEls = $$('#depots li');
  depotEls.forEach((el) => el.addEventListener('click', () => { const s = sections.find((x) => x.dataset.ch === 'depots'); scrollToChapter(s, (+el.dataset.j + 0.5) / DEPOTS.length); }));
  depotLabels.forEach((L, j) => setLabel(L, `<i></i>${T(DEPOTS[j].big ? 'dep.big' : 'dep.small')}<small>km ${kmList(DEPOTS[j])}</small>`));
  musicLabels.forEach((L) => setLabel(L, '♪'));
  $('#kmSlider').max = String(MARATHON);
  $('#kmOut').textContent = `${fmtDec(sliderKm())} km`;
  lapShown = 0;
  setPlay(playing);
}
function invSmooth(y) { let lo = 0, hi = 1; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (smooth(m) < y) lo = m; else hi = m; } return lo; }



/* ── elevation profile in the course card, in the race's colours: the marker follows the course or the km slider,
   hovering shows km and height. Heights are the real ones (not exaggerated), smoothed over ~150 m. ── */
let PROF = [], PROF_KM = -1, ELEV = null;
function elevProfile() {
  const step = 0.05, n = Math.floor(MARATHON / step) + 1, raw = new Float32Array(n), o = {};
  for (let i = 0; i < n; i++) { R.at(R.kmToD(i * step), o); raw[i] = Math.max(terrainRaw(o.x, o.z), vbLift(o.x, o.z) / (typeof EXAG !== 'undefined' && EXAG ? EXAG : 1)); }
  const h = new Float32Array(n), W = 3;
  for (let i = 0; i < n; i++) { let a = 0, c = 0; for (let k = -W; k <= W; k++) { const j = i + k; if (j >= 0 && j < n) { a += raw[j]; c++; } } h[i] = a / c; }
  let up = 0; for (let i = 1; i < n; i++) up += Math.max(0, h[i] - h[i - 1]);
  return { step, h, max: Math.max(...h), up };
}
const elevAt = (km) => { const e = ELEV, i = clamp(km / e.step, 0, e.h.length - 1.001), a = Math.floor(i); return lerp(e.h[a], e.h[a + 1], i - a); };
function buildProfiles() {
  if (!TER) return;
  for (const [id, sel] of [['profC', '#courseP']]) {          // the elevation profile belongs to the course card only, not Explore
    const ref = $(sel); if (!ref) continue;
    const box = document.createElement('div'); box.className = 'prof'; box.id = id;
    box.innerHTML = '<div class="ph"><span data-t="prof.h"></span><b class="pv"></b></div><svg viewBox="0 0 300 70" preserveAspectRatio="none" aria-hidden="true"></svg>';
    ref.parentNode.insertBefore(box, ref.nextSibling);
    const p = { box, svg: box.querySelector('svg'), pv: box.querySelector('.pv'), km: -2, hover: -1 };
    p.svg.addEventListener('pointermove', (e) => { const r = p.svg.getBoundingClientRect(); p.hover = clamp((e.clientX - r.left) / r.width, 0, 1) * MARATHON; p.km = -2; });
    p.svg.addEventListener('pointerleave', () => { p.hover = -1; p.km = -2; });
    PROF.push(p);
  }
}
function drawProfiles() {
  if (!PROF.length || !R) return;
  ELEV = elevProfile();
  const top = Math.max(20, Math.ceil((ELEV.max + 4) / 10) * 10), X = (km) => km / MARATHON * 300, Y = (e) => 62 - e / top * 54, h = ELEV.h;
  let d = 'M0 62'; for (let i = 0; i < h.length; i++) d += ` L${X(i * ELEV.step).toFixed(1)} ${Y(h[i]).toFixed(1)}`; d += ' L300 62 Z';
  const lines = [top / 2, top].map((e) => `<line x1="0" x2="300" y1="${Y(e)}" y2="${Y(e)}" stroke="${PAL.navy}" stroke-opacity=".12" stroke-width=".6"/><text x="2" y="${Y(e) - 1.5}" font-size="6.5" fill="${PAL.navy}" fill-opacity=".55">${e} m</text>`).join('');
  for (const p of PROF) {
    p.svg.innerHTML = `${lines}<path d="${d}" fill="${PAL.blue}" fill-opacity=".16" stroke="${PAL.blue}" stroke-width="1.2" vector-effect="non-scaling-stroke"/><path class="done" d="${d}" fill="${PAL.blue}" fill-opacity=".38" stroke="none"/><line x1="0" x2="300" y1="62" y2="62" stroke="${PAL.navy}" stroke-opacity=".35" stroke-width=".8" vector-effect="non-scaling-stroke"/><line class="cur" y1="4" y2="62" stroke="${PAL.orange}" stroke-width="1.4" vector-effect="non-scaling-stroke"/><circle class="dot" r="2.6" fill="${PAL.orange}" stroke="#fff" stroke-width=".8"/>`;
    p.top = top; p.km = -2;
  }
}
function updateProfiles() {
  if (!ELEV) return;
  for (const p of PROF) {
    const km = clamp(p.hover >= 0 ? p.hover : PROF_KM, 0, MARATHON);
    if (Math.abs(km - p.km) < 0.02) continue; p.km = km;
    const x = km / MARATHON * 300, e = elevAt(km), y = 62 - e / p.top * 54, cur = p.svg.querySelector('.cur'), dot = p.svg.querySelector('.dot'), done = p.svg.querySelector('.done');
    if (!cur) continue;
    cur.setAttribute('x1', x); cur.setAttribute('x2', x); dot.setAttribute('cx', x); dot.setAttribute('cy', y); done.style.clipPath = `inset(0 ${(100 - x / 3).toFixed(2)}% 0 0)`;
    const show = p.hover >= 0 || (PROF_KM >= 0 && PROF_KM < 90);
    p.pv.textContent = show ? `${fmtDec(km)} km, ${Math.round(e)} m` : `${LANG === 'da' ? 'Stigning' : 'Ascent'} ~${Math.round(ELEV.up)} m`;
  }
}

/* ── main ─────────────────────────────────────────────────────────────── */
const COURSES = {};
function prepRace(k, data) {        // everything that depends on the course: route, ribbon, km posts, beacons, labels, pauses
  const dist = data.dist, c = { k, data, dist };
  MARATHON = dist; routeData = data; R = c.R = makeRoute(data, dist);
  R.lap2 = 1e9;   // one lap
  c.ribbon = buildRibbon(data.tunnel || [], R.lap2); buildHalo();
  const kp = buildKmPosts(); c.kmPosts = kp.grp; c.kmMarks = kp.marks;
  data.lm.forEach((s, j) => { s.j = j; if (s.key === 'odinsbro' && ODINS) { const sm = 0.675 * ODINS.L; s.x = ODINS.A[0] + ODINS.ux * sm; s.z = ODINS.A[1] + ODINS.uz * sm; } }); data.notes.forEach((nn, j) => { nn.i = j; nn.kind = 'note'; });
  c.beacons = buildBeacons([...data.lm, ...data.notes]);
  c.later = data.lm.map((s) => { const j = data.lm.findIndex((t) => t.same === s.key); return j >= 0 ? j : 0; });
  c.sightLabels = data.lm.map((s) => addLabel(s.x, 70 + liftAt(s.x, s.z), s.z));
  c.noteLabels = data.notes.map((nn) => addLabel(nn.x, 60 + liftAt(nn.x, nn.z), nn.z, 'note'));
  // depots: one marker per place (the marathon passes each one twice)
  const groups = [];
  for (const dp of data.depots) { const g = groups.find((q) => Math.hypot(q.x - dp.x, q.z - dp.z) < 60 && q.big === dp.big); if (g) g.kms.push(dp.km); else groups.push({ ...dp, kms: [dp.km], km0: Math.min(dp.km, dist) }); }
  groups.forEach((g) => { g.km0 = R.dToKm(nearestD(g.x, g.z)); });
  c.depots = groups.sort((a, b) => a.km0 - b.km0);
  c.depotGrp = buildDepots(c.depots);
  c.depotLabels = c.depots.map((g) => { const [hx, hz] = R.heading(R.kmToD(g.km0), 30); return addLabel(g.x + hz * 13, 26 + liftAt(g.x, g.z), g.z - hx * 13, 'dep' + (g.big ? ' big' : '')); });
  c.musicLabels = data.music.map((mu) => addLabel(mu.x, 18 + liftAt(mu.x, mu.z), mu.z, 'mus'));
  buildCamHeading(); c.CAMH = CAMH;
  let rx0 = Infinity, rx1 = -Infinity, rz0 = Infinity, rz1 = -Infinity;
  for (let i = 0; i < R.n; i++) { rx0 = Math.min(rx0, R.x[i]); rx1 = Math.max(rx1, R.x[i]); rz0 = Math.min(rz0, R.z[i]); rz1 = Math.max(rz1, R.z[i]); }
  c.CENTER = [(rx0 + rx1) / 2, (rz0 + rz1) / 2]; c.SPAN = Math.max(rx1 - rx0, rz1 - rz0); c.RBOX = [rx0, rx1, rz0, rz1];
  CENTER = c.CENTER; SPAN = c.SPAN; RBOX = c.RBOX;
  setupDwells(); c.DW = DW; c.DW_W = DW_W; c.DW_M = DW_M;
  COURSES[k] = c;
}
function nearestD(x, z) { let best = 1e18, bi = 0; for (let i = 0; i < R.n; i++) { const d = (R.x[i] - x) ** 2 + (R.z[i] - z) ** 2; if (d < best) { best = d; bi = i; } } return bi * R.step; }
function useRace(k) {
  RACE = k; const c = COURSES[k];
  for (const o of Object.values(COURSES)) {
    const on = o === c;
    o.ribbon.visible = on; o.kmPosts.visible = on; o.depotGrp.visible = on;
    if (!on) { for (const b of o.beacons) { b.want = b.on = 0; b.col.visible = b.ring.visible = false; } for (const L of [...o.sightLabels, ...o.noteLabels, ...o.kmMarks.map((m) => m.L), ...o.depotLabels, ...o.musicLabels]) L.on = false; }
  }
  MARATHON = c.dist; routeData = c.data; R = c.R; CAMH = c.CAMH; DW = c.DW; DW_W = c.DW_W; DW_M = c.DW_M;
  CENTER = c.CENTER; SPAN = c.SPAN; RBOX = c.RBOX; kmMarks = c.kmMarks; kmPosts = c.kmPosts; ribbon = c.ribbon; beacons = c.beacons;
  sightLabels = c.sightLabels; noteLabels = c.noteLabels; depotLabels = c.depotLabels; musicLabels = c.musicLabels; DEPOTS = c.depots; LATER = c.later;
  const sl = $('#kmSlider'); sl.max = String(MARATHON); sl.value = String(MARATHON);
  try { localStorage.setItem('lux-race', k); } catch { /* storage blocked */ }
  if (playing) setPlay(false);
  stopOnEl = null; depOnEl = null; applyLang(); drawProfiles();
}
let NIGHT_ROUTE = null, HALO = null;
function buildHalo() {
  // draped across its width (nine points following the ground), so the glow lies on the street instead of cutting through it
  const n = R.n, W = 24, S = 6, NS = 9, pos = new Float32Array(n * NS * 3), dist = new Float32Array(n * NS), side = new Float32Array(n * NS);
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - S), b = Math.min(n - 1, i + S);
    let dx = R.x[b] - R.x[a], dz = R.z[b] - R.z[a]; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    const ci = vbLift(R.x[i], R.z[i], dx, dz);
    for (let s = 0; s < NS; s++) {
      const sg = s / (NS - 1) * 2 - 1, k = i * NS + s, x = R.x[i] - dz * W * sg, z = R.z[i] + dx * W * sg;
      pos[k * 3] = x; pos[k * 3 + 1] = (ci > -1e8 ? ci + 0.6 : terrainH(x, z)) + 2.8; pos[k * 3 + 2] = z; dist[k] = i * R.step; side[k] = sg;
    }
  }
  const idx = []; for (let i = 0; i < n - 1; i++) for (let s = 0; s < NS - 1; s++) { const a = i * NS + s, c = a + NS; idx.push(a, c, a + 1, a + 1, c, c + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aD', new THREE.BufferAttribute(dist, 1)); g.setAttribute('aS', new THREE.BufferAttribute(side, 1)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({ uniforms: { uReveal: NIGHT.uReveal, uCol: NIGHT.uRouteCol, uK: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    vertexShader: 'attribute float aD; attribute float aS; varying float vD; varying float vS; void main(){ vD = aD; vS = aS; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uReveal; uniform vec3 uCol; uniform float uK; varying float vD; varying float vS; void main(){ float passed = step(vD, uReveal); float wave = exp(-max(uReveal - vD, 0.0) / 220.0); float f = pow(1.0 - abs(vS), 2.4 / uK); gl_FragColor = vec4(uCol * f * passed * (0.34 + 0.9 * wave) * uK, 1.0); }' });
  if (HALO) scene.remove(HALO); HALO = new THREE.Mesh(g, m); HALO.renderOrder = 7; HALO.frustumCulled = false; scene.add(HALO);
}
async function main() {
  const [city, route] = await Promise.all([getJSON('./data/city.json?v=490bd96a'), getJSON('./data/route.json?v=490bd96a')]);
  const [X0, X1, Z0, Z1] = city.win; WIN = city.win;
  FADE.uFadeC.value.set((X0 + X1) / 2, (Z0 + Z1) / 2); FADE.uFadeR.value.set((X1 - X0) / 2, (Z1 - Z0) / 2);
  const models = route.models || {};
  if (route.terrain) { await loadTerrain(route.terrain); setPads(route.models); CORR_DECKS = (route.models && route.models.decks) || []; setCorridor(route.courses[Object.keys(route.courses)[0]]); }
  NIGHT_ROUTE = route.courses[Object.keys(route.courses)[0]];
  CITY = city; buildSky(); const t0 = performance.now(); buildGround(city); if (TER) console.info(`terrain: ${DRAPED | 0} ground triangles in ${Math.round(performance.now() - t0)} ms, exaggeration ${EXAG}`); buildBuildings(city, models); buildTrees(city, models); buildLandmarks(models);
  const ath = models.stadium ? centroid(ringOf(models.stadium.out)) : null;
  for (const k of Object.keys(route.courses)) prepRace(k, route.courses[k]);
  if (route.region) buildRegion(route.region);
  STADC = [2480, -1900];
  buildStartArch(); startRing = buildStartRing(); leadPuck = buildLead();
  pinLabel = addLabel(0, 40, 0, 'pin');
  buildNav(); buildProfiles(); useRace(RACE); onResize();
  overview(0, 1); camPos.copy(wantPos); camTgt.copy(wantTgt);
  requestAnimationFrame(loop);
  $('#loading').classList.add('done');
}

let shiftX = 0, shiftY = 0, appliedX = 1e9, appliedY = 1e9;
function frameShift(ch) {      // centre the focus in the free space beside the overlay (right-hand cards; bottom cards on phones)
  const W = innerWidth, H = innerHeight;
  if (ch.id === 'hero') { const k = RECT.kicker; return [0, Math.min(0, (64 + k.top) / 2 - H / 2) * (1 - ch.p)]; }
  const r = RECT.card; if (!r) return [0, 0];
  if (r.bottom < 0 || r.top > H) return [0, 0];
  if (W > 860) return [Math.min(0, r.left / 2 - W / 2), 0];
  return [0, r.top > 80 ? Math.min(0, (r.top + 60) / 2 - H / 2) : 0];
}
let compassSet = 1e9; const needle = $('#compass svg');
let last = performance.now(); const _off = new THREE.Vector3(), _sph = new THREE.Spherical(); let shadowSize = 0, heroFadeSet = '';
const shadowAt = new THREE.Vector3(1e9, 0, 0), shadowFrom = new THREE.Vector3(1e9, 0, 0);
// resolution follows the frame rate: drop the pixel ratio a step when the GPU struggles, raise it again when there is room
const PR_MAX = Math.min(devicePixelRatio, MOBILE ? 1.5 : 2); let pr = PR_MAX, qFrames = 0, qTime = 0;
function adaptQuality(dt) {
  qFrames++; qTime += dt; if (qTime < 2) return;
  const fps = qFrames / qTime; qFrames = 0; qTime = 0;
  const np = fps < 42 ? Math.max(1, pr - 0.25) : fps > 57 ? Math.min(PR_MAX, pr + 0.25) : pr;
  if (np !== pr) { pr = np; renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight); composer.setPixelRatio(pr); composer.setSize(innerWidth, innerHeight); }
}
function loop(now) {
  updateProfiles();
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (playing) advancePlay(dt);
  const ch = activeChapter(); readRects(ch);
  if (playing && ch.id === 'course') ch.p = clamp((playY + innerHeight * 0.5 - (RECT.course.top + scrollY)) / courseSec.offsetHeight, 0, 1);
  const [fx, fy] = frameShift(ch);
  updateNav(ch.id);
  const st = chapterState(ch, now);
  for (const o of Object.values(COURSES)) if (o.k === RACE) o.depotGrp.visible = st.depots;
  const hf = ch.id === 'hero' ? (1 - smooth(clamp((ch.p - 0.25) / 0.3, 0, 1))).toFixed(3) : '0';
  const lift = MOBILE ? 0 : Math.max(0, Math.round(innerHeight - 14 - RECT.footer));          // keep the logo above the footer
  if (lift !== wmLift) { wmLift = lift; wmEl.style.transform = lift ? `translateY(${-lift}px)` : ''; }
  const wmOn = ch.id !== 'hero';
  if (wmOn !== wmShown) { wmShown = wmOn; wmEl.classList.toggle('on', wmOn); }
  if (hf !== heroFadeSet) { heroFadeSet = hf; document.documentElement.style.setProperty('--heroFade', hf); }
  adaptQuality(dt);
  const ku = 1 - Math.exp(-dt * 4);
  if (dragging) { userYaw = yawGoal; userPitch = pitchGoal; } else { userYaw += (yawGoal - userYaw) * ku; userPitch += (pitchGoal - userPitch) * ku; }
  userZoom *= Math.pow(zoomGoal / userZoom, 1 - Math.exp(-dt * 8));
  _off.subVectors(wantPos, wantTgt); _sph.setFromVector3(_off);
  _sph.theta += userYaw; _sph.phi = clamp(_sph.phi + userPitch, 0.1, 1.42); const baseR = _sph.radius; _sph.radius = clamp(_sph.radius * userZoom, 80, Math.max(baseR, fitDist()) * 1.15);
  _off.setFromSpherical(_sph).add(wantTgt);
  const k = 1 - Math.exp(-dt * (ch.id === 'course' || dragging ? 6 : 2.4));
  camPos.lerp(_off, k); camTgt.lerp(wantTgt, k);
  camera.position.copy(camPos); camera.lookAt(camTgt);
  const kf = 1 - Math.exp(-dt * 5);
  shiftX += (fx - shiftX) * kf; shiftY += (fy - shiftY) * kf;
  if (Math.abs(shiftX - appliedX) > 0.3 || Math.abs(shiftY - appliedY) > 0.3) { appliedX = shiftX; appliedY = shiftY; camera.setViewOffset(innerWidth, innerHeight, -shiftX, -shiftY, innerWidth, innerHeight); }
  const dist = camPos.distanceTo(camTgt), size = clamp(Math.round(dist * 0.5 / 100) * 100, 400, 4200);
  const near = clamp(dist * 0.03, 4, 1500);
  if (Math.abs(near - camera.near) / camera.near > 0.12) { camera.near = near; camera.far = Math.max(70000, dist * 4); camera.updateProjectionMatrix(); }
  if (camTgt.distanceTo(shadowAt) > dist * 0.003 + 0.05 || camPos.distanceTo(shadowFrom) > dist * 0.003 + 0.05) { renderer.shadowMap.needsUpdate = true; shadowAt.copy(camTgt); shadowFrom.copy(camPos); }
  sun.target.position.copy(camTgt); sun.position.copy(camTgt).addScaledVector(SUN_DIR, 5000);
  if (size !== shadowSize) { shadowSize = size; const c = sun.shadow.camera; c.left = -size; c.right = size; c.top = size; c.bottom = -size; c.updateProjectionMatrix(); renderer.shadowMap.needsUpdate = true; }
  scene.fog.near = Math.max(15000, dist * 1.15); scene.fog.far = scene.fog.near + 33000;
  if (st.focus) keepGroup(st.focus.keep);
  FADE.uFocA.value += ((st.focus ? st.focusW : 0) - FADE.uFocA.value) * (1 - Math.exp(-dt * 8));
  ribbon.material.uniforms.uReveal.value = st.reveal; NIGHT.uReveal.value = st.reveal; if (HALO) HALO.material.uniforms.uK.value = Math.min(2.6, Math.max(1, (camera.position.y - 300) / 500 + 1));
  kmPosts.visible = ch.id !== 'hero' && st.km;
  const ps = clamp(dist * 0.014, 6, 120);
  startRing.scale.setScalar(ps);
  leadPuck.visible = st.lead >= 0;
  if (leadPuck.visible) {
    const o = R.at(st.lead, {}); leadPuck.position.set(o.x, 2.4 + liftD(st.lead), o.z); leadPuck.scale.setScalar(ps);
    const k2 = (now * 0.0012) % 1; leadPuck.userData.pulse.scale.setScalar(1 + k2 * 1.4); leadPuck.userData.pulse.material.opacity = REDUCED ? 0 : 0.8 * (1 - k2);
  }
  const pulse = 0.5 + 0.5 * Math.sin(now * 0.004);
  for (const b of beacons) {
    b.on += (b.want - b.on) * (1 - Math.exp(-dt * 5));
    b.col.material.uniforms.uOn.value = b.on; b.col.visible = b.on > 0.01;
    const s = 1 + (REDUCED ? 0 : pulse * 0.35) * b.on; b.ring.scale.set(s, 1, s); b.ring.material.opacity = b.on * (0.55 - (REDUCED ? 0 : pulse * 0.25)); b.ring.visible = b.on > 0.01;
  }
  const heading = Math.atan2(camPos.x - camTgt.x, camPos.z - camTgt.z);
  if (Math.abs(heading - compassSet) > 0.01) { compassSet = heading; needle.style.transform = `rotate(${heading}rad)`; }
  if (typeof poiTick === 'function') poiTick(st.reveal);
  poiTick(st.reveal);
  updateLabels();
  composer.render();
}

/* ── interactions ─────────────────────────────────────────────────────── */
function onResize() { camera.aspect = innerWidth / innerHeight; appliedX = appliedY = 1e9; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); bloom.resolution.set(innerWidth, innerHeight); }
addEventListener('resize', onResize);
let dragging = false, dragX = 0, dragY = 0, dragId = null, dragMouse = false;
const cv = renderer.domElement;
let panning = false;
cv.addEventListener('contextmenu', (e) => e.preventDefault());
cv.addEventListener('pointerdown', (e) => {
  dragging = true; dragX = e.clientX; dragY = e.clientY; dragId = e.pointerId; dragMouse = e.pointerType === 'mouse'; cv.classList.add('drag');
  panning = navActive === 'explore' && dragMouse && e.button === 0 && !e.shiftKey;
});
addEventListener('pointermove', (e) => {
  if (!dragging || e.pointerId !== dragId) return;
  if (panning) {          // move the map with the cursor: screen pixels to metres on the ground at the target's distance
    const k = camPos.distanceTo(camTgt) * 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / innerHeight;
    let fx = camTgt.x - camPos.x, fz = camTgt.z - camPos.z, fl = Math.hypot(fx, fz);
    if (fl < 1e-3) { fx = Math.sin(-userYaw); fz = -Math.cos(userYaw); fl = 1; }
    const ux = fx / fl, uz = fz / fl, dx = (e.clientX - dragX) * k, dy = (e.clientY - dragY) * k;
    const cx = (RBOX[0] + RBOX[1]) / 2, cz = (RBOX[2] + RBOX[3]) / 2;          // keep the target inside the map window
    PAN.x = clamp(PAN.x + dx * uz + dy * ux, WIN[0] + 400 - cx, WIN[1] - 400 - cx); PAN.z = clamp(PAN.z - dx * ux + dy * uz, WIN[2] + 400 - cz, WIN[3] - 400 - cz);
    dragX = e.clientX; dragY = e.clientY; return;
  }
  yawGoal -= (e.clientX - dragX) * 0.006;
  if (dragMouse) pitchGoal = clamp(pitchGoal + (e.clientY - dragY) * 0.004, -1.1, 0.9);
  dragX = e.clientX; dragY = e.clientY;
});
const endDrag = () => { dragging = false; dragId = null; cv.classList.remove('drag'); };
addEventListener('pointerup', endDrag); addEventListener('pointercancel', endDrag);
const zoomBy = (f) => { zoomGoal = clamp(zoomGoal * f, navActive === 'explore' ? 0.03 : 0.18, 2.4); };
$('#zoomIn').addEventListener('click', () => zoomBy(1 / 1.45));
$('#compass').addEventListener('click', () => {      // turn the view so north is up again
  const hd = Math.atan2(camPos.x - camTgt.x, camPos.z - camTgt.z), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  yawGoal -= wrap(hd);
});
$('#zoomOut').addEventListener('click', () => zoomBy(1.45));
cv.addEventListener('wheel', (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoomBy(Math.exp(e.deltaY * 0.01)); }, { passive: false });
const touches = new Map(); let pinch0 = 0;
cv.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') touches.set(e.pointerId, [e.clientX, e.clientY]); });
addEventListener('pointermove', (e) => {
  if (!touches.has(e.pointerId)) return; touches.set(e.pointerId, [e.clientX, e.clientY]);
  if (touches.size === 2) { const [a, b] = [...touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch0) zoomBy(pinch0 / d); pinch0 = d; dragging = false; }
});
const endTouch = (e) => { touches.delete(e.pointerId); if (touches.size < 2) pinch0 = 0; };
addEventListener('pointerup', endTouch); addEventListener('pointercancel', endTouch);
$$('.lang button').forEach((b) => b.addEventListener('click', () => { LANG = b.dataset.lang; try { localStorage.setItem('lux-lang', LANG); } catch { /* storage blocked */ } applyLang(); }));
$$('.race button').forEach((b) => b.addEventListener('click', () => { if (COURSES[b.dataset.race] && b.dataset.race !== RACE) useRace(b.dataset.race); }));
$('#kmSlider').addEventListener('input', () => { $('#kmOut').textContent = `${fmtDec(sliderKm())} km`; });
$$('.chips button').forEach((b) => b.addEventListener('click', () => { const k = b.dataset.layer; LAYERS[k] = !LAYERS[k]; b.setAttribute('aria-pressed', String(LAYERS[k])); }));

applyLang();
main().catch((e) => { console.error(e); $('#loading span').textContent = LANG === 'da' ? 'Kunne ikke hente kortet' : 'Could not load the map'; });

window.__dbg = { scene, camera, THREE, get DW() { return DW; }, uOfDwell, HOLD, courseSec: () => courseSec };
