/* ══════════════════════════════════════════════════════════════════════════
   RACE VISUALIZER ENGINE: concept sketch for Birkebeinerrittet 2027 (Ceven Labs, Nov 2026).
   Adapt FOCUS, TEXT, PAL, NOTE_VIEW, stopName/fmtKm and the landmark builders per event.

   data/city.json   OpenStreetMap buildings (+ parts, roof shapes, colours and a
                    satellite-sampled roof colour), streets, water, green, trees,
                    railways; local metres around Rådhusparken (x east, z south), ×0.5
   data/route.json  the course from the organiser's GPX (smoothed, 5 m steps),
                    street half-width, sights with km, resident notes, landmark models
   ══════════════════════════════════════════════════════════════════════════ */
import * as THREE from 'three';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MOBILE = matchMedia('(max-width: 860px)').matches;
let MARATHON = 42.195;        // the distance of the race on screen (42.195 or 21.0975); switched with the race toggle
let RACE = 'm';
const DISTS = { m: 84 };   // the distance of each race on the page
const KM_EVERY = 10;          // a km post every … km
const sliderKm = () => Math.min(MARATHON, +document.getElementById('kmSlider').value);
// highlights with a 3D model get a short pause: the course stops, the camera circles the place, everything around it dims
// highlights with a 3D model get a short pause: the course stops, the camera circles the place, everything around it dims
const FOCUS = {
  bringbu: { g: 'bringbu', r: 90, ty: 5, R: 118, Y: 58, x: 7632, z: 5700 },
  top: { g: 'top', r: 90, ty: 7, R: 92, Y: 40, x: -11572, z: -870 },
  hakons: { g: 'jumps', r: 300, ty: 30, R: 400, Y: 150, x: -23385, z: 3378, az: 2.62 },
  finish: { g: 'hakons', also: ['finish'], r: 120, ty: 10, R: 172, Y: 62, x: -24122, z: 3628, az: 2.3 },
};   // highlight -> its model, and how far to circle (m)
const DWELL = 0.035;         // share of the Ruten chapter each pause takes
const DWELL_SECONDS = 5;  // how long autoplay lingers at 1×
let DW = [], DW_W = 0, DW_M = 1;
function setupDwells() {
  DW = routeData.lm.map((sg, j) => ({ sg, j })).filter((o) => FOCUS[o.sg.key]).map(({ sg, j }) => ({ j, key: sg.key, x: FOCUS[sg.key].x ?? sg.cx ?? sg.x, z: FOCUS[sg.key].z ?? sg.cz ?? sg.z, r: FOCUS[sg.key].r, g: FOCUS[sg.key].g, ty: FOCUS[sg.key].ty, fR: FOCUS[sg.key].R, fY: FOCUS[sg.key].Y, keep: [FOCUS[sg.key].g, ...(FOCUS[sg.key].also || [])].join('+'), d: R.kmToD(sg.km), mv: invSmooth(sg.km / MARATHON) })).sort((a, b) => a.d - b.d);
  DW_W = DWELL / (0.97 - HOLD); DW_M = 1 - DW.length * DW_W;
  for (const o of DW) {         // the pause starts exactly from the runners' camera and turns, one way only, towards where the route goes next
    follow(o.d); o.tIn = wantTgt.clone(); const pIn = wantPos.clone();
    o.aIn = Math.atan2(pIn.z - o.z, pIn.x - o.x); o.rIn = Math.hypot(pIn.x - o.x, pIn.z - o.z); o.yIn = pIn.y;
    follow(Math.min(R.len, o.d + LEAVE)); const aOut = Math.atan2(wantPos.z - o.z, wantPos.x - o.x);
    const turn = Math.atan2(Math.sin(aOut - o.aIn), Math.cos(aOut - o.aIn));
    o.A = Math.sign(turn || 1) * clamp(Math.abs(turn), 0.3, 0.7); { const az = FOCUS[o.key].az; if (az != null) { o.A = Math.atan2(Math.sin(az - o.aIn), Math.cos(az - o.aIn)); o.fix = true; } }   // some places have one best side to be seen from
    o.R = o.fR ?? o.r * 2.0 + 220; o.Y = o.fY ?? o.r * 1.0 + 170 + o.ty * 0.6; { const ly = liftAt(o.x, o.z); o.Y += ly; o.T = new THREE.Vector3(o.x, o.ty + ly, o.z); }
  }
}
const LEAVE = 450;            // metres of route over which the camera hands back from the pause to the runners' view
function dwellPose(o, t, P, Tg) {   // t 0..1 through the pause: zoom in during the first half, arc steadily the whole time
  const e = smooth(clamp(t / 0.55, 0, 1)), ang = o.fix ? o.aIn + o.A * e + 0.12 * Math.sign(o.A) * t : o.aIn + o.A * smooth(t), rr = lerp(o.rIn, o.R, e), yy = lerp(o.yIn, o.Y, e);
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
try { LANG = localStorage.getItem('bkb-lang') || 'da'; } catch { /* storage blocked */ }
try { const v = localStorage.getItem('bkb-race'); if (v && DISTS[v]) RACE = v; } catch { /* storage blocked */ }
const fmtDec = (n, d = 1) => (LANG === 'da' ? n.toFixed(d).replace('.', ',') : n.toFixed(d));
const distTxt = () => { const d = DISTS[RACE]; return fmtDec(d, d === 42.195 ? 3 : d % 1 ? 1 : 0); };   // 21,1 km and 10 km, as races write them
const fmtKm = (s) => (s.kind === 'finish' ? distTxt() : fmtDec(s.km));               // the finish shows the exact race distance
const stopName = (s) => sight(s);       // the stop list names the start venue; its map label keeps the street
const TEXT = {
  da: {
    'prof.h': 'Høydeprofil',
    loading: 'Bygger fjellet', kicker: 'Konseptskisse, løypa 2027',
    nav: { hero: 'Start', course: 'Løypa', explore: 'Utforsk' },
    title: { m: 'Birkebeinerrittet' }, race: { m: 'Birkebeinerrittet' },
    sub: 'Norges største terrengsykkelritt: 84 kilometer fra Rena over fjellet til Lillehammer, i birkebeinernes spor.', big: ['', ''],
    facts: ['Lørdag 28. august 2027', 'Start på Rena, mål ved Håkons Hall i Lillehammer'],
    'course.h': 'Løypa', play: 'Spill av', pause: 'Pause', lap1: 'Runde 1', lap2: 'Runde 2',
    'course.m': 'De første ti kilometerne går på asfalt gjennom Rena og Åsbygda. Så går rittet på grusvei ned Åstadalen og opp gangpartiet ved Djuposet til matstasjonen på Bringbusætra, videre over Bjønnåsen og Nysetra til Øyungen og Kvarstad. Rosinbakkene leder opp på fjellet, og ved Storåsen er dere på 955 moh., løypas høyeste punkt. Derfra går det utfor forbi Nybu og Birkebeineren skistadion, ned Ballettbakken og i mål ved Håkons Hall.',
    'course.h2': '',
    'ex.h': 'Utforsk', 'ex.p': 'Hele løypa ovenfra med nord opp. Dra i kartet for å flytte det, og dra med høyre museknapp (eller hold Shift) for å dreie og vippe. Zoom med knappene eller knip. Glidebryteren tegner løypa fram til et bestemt sted.', 'ex.km': 'Km',
    'ex.sights': 'Steder', 'ex.kms': 'Km-skilt',
    start: 'Start', finish: 'Mål', music: 'Musikk', sketch: 'Konseptskisse',
    footer: 'Konseptskisse fra Ceven Labs. Ikke et offisielt produkt fra Birkebeinerrittet eller Birkebeinerrennet, og den kan ikke brukes eller deles uten avtale. Løypa følger arrangørens publiserte GPX-fil og kan avvike fra 2027-løypa. Kartdata © OpenStreetMap-bidragsytere. Terreng: Copernicus DEM GLO-30 © DLR e.V. 2010-2014 og © Airbus Defence and Space GmbH 2014-2018, levert under COPERNICUS av EU og ESA.',
  },
  en: {
    'prof.h': 'Elevation',
    loading: 'Building the mountain', kicker: 'Concept sketch, the 2027 course',
    nav: { hero: 'Start', course: 'Course', explore: 'Explore' },
    title: { m: 'Birkebeinerrittet' }, race: { m: 'Birkebeinerrittet' },
    sub: 'Norway\'s biggest mountain-bike race: 84 kilometres from Rena over the mountain to Lillehammer, in the tracks of the Birkebeiners.', big: ['', ''],
    facts: ['Saturday 28 August 2027', 'Start in Rena, finish at Håkons Hall in Lillehammer'],
    'course.h': 'The course', play: 'Play', pause: 'Pause', lap1: 'Lap 1', lap2: 'Lap 2',
    'course.m': 'The first ten kilometres are tarmac through Rena and Åsbygda. Then gravel roads take the race down the Åsta valley and up the walking section at Djuposet to the food station at Bringbusætra, on over Bjønnåsen and Nysetra to Øyungen and Kvarstad. The Rosinbakkene climbs lead up onto the mountain, and at Storåsen you are at 955 m, the highest point of the course. From there it is downhill past Nybu and the Birkebeineren ski stadium, down Ballettbakken to the finish at Håkons Hall.',
    'course.h2': '',
    'ex.h': 'Explore', 'ex.p': 'The whole course from above, north up. Drag the map to move it, and drag with the right mouse button (or hold Shift) to rotate and tilt. Zoom with the buttons or pinch. The slider draws the course up to any point.', 'ex.km': 'Km',
    'ex.sights': 'Places', 'ex.kms': 'Km markers',
    start: 'Start', finish: 'Finish', music: 'Music', sketch: 'Concept sketch',
    footer: 'Concept sketch by Ceven Labs. Not an official product of Birkebeinerrittet or Birkebeinerrennet; not to be used or shared without agreement. The course follows the organiser\'s published GPX file and may differ from the 2027 course. Map data © OpenStreetMap contributors. Terrain: Copernicus DEM GLO-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the EU and ESA.',
  },
};
const T = (k) => TEXT[LANG][k] ?? TEXT.da[k] ?? k;

/* ── palette ──────────────────────────────────────────────────────────── */
const PAL = {   // Birkebeinerrittet: their blue #64CEF6 deepened to #1E9BD7 for the course (it must read on dark forest),
  // sky blue #80DDFF (buttons) for the arch panel and start ring, navy #0B2546 (button text) for km poles and ink.
  // blue = ribbon, teal = arch panel / start ring centre, navy = km poles, orange = accent (labels, km caps, compass).
  blue: '#1e9bd7', teal: '#80ddff', navy: '#0b2546', orange: '#1e9bd7', sand: '#9aa37e', brown: '#5b4636', red: '#c8372d',
  skyTop: '#5f9fd6', skyHorizon: '#e6eef2', fog: '#dce5e9',
  land: '#7f8d5c', green: '#6f8a4e', water: '#3c6c8a', pier: '#b9b4aa', beach: '#d8cfb6',
  road: ['#b8aa92', '#c1b49d', '#cabea8', '#d2c7b3'],
  wall: '#eeebe4', roofFlat: '#5c6166', roofTile: '#8f3b2f', roofSlate: '#3f4447',
  tree: ['#2c4a2c', '#365634', '#476539', '#243f27'],
};

/* ── renderer ─────────────────────────────────────────────────────────── */
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));   // adapted to the frame rate later
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = false;   // a 36 km landscape: model shadows are too small to see, and the terrain showed shadow acne
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;      // redrawn only when the view moves (see loop)
$('#stage').appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(C(PAL.fog), 15000, 48000);
const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 20, 260000);
const SUN_DIR = new THREE.Vector3(-0.50, 0.62, 0.60).normalize();   // a late-August afternoon sun from the south-west
scene.add(new THREE.HemisphereLight(C('#d2e4f4'), C('#6c7656'), 1.25));   // sky light, green bounce from the ground
const sun = new THREE.DirectionalLight(C('#fff0dc'), 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(MOBILE ? 1024 : 2048, MOBILE ? 1024 : 2048);
sun.shadow.bias = -0.0012; sun.shadow.normalBias = 2.4;
sun.shadow.camera.near = 10; sun.shadow.camera.far = 9000;
scene.add(sun, sun.target);
const OUTPUT = '\n#include <colorspace_fragment>\n';   // preprocessor line: must stand alone

/* ── terrain: a height grid under the whole map (data/terrain.bin, decimetres), exaggerated so a gentle city still reads ── */
let TER = null, DRAPED = 0;
const EXAG = (() => { try { const q = parseFloat(new URLSearchParams(location.search).get('exag')); if (q >= 0) return q; } catch { /* no query */ } return 1.4; })();
function terrainRaw(x, z) {      // metres above sea level, fading to 0 over the last 600 m of the map window
  if (!TER) return 0;
  const { x0, z0, step, nx, nz, h } = TER, fx = (x - x0) / step, fz = (z - z0) / step;
  if (fx < 0 || fz < 0 || fx > nx - 1.001 || fz > nz - 1.001) return 0;
  const i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j, k = j * nx + i;
  const v = ((h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + nx] * (1 - a) + h[k + nx + 1] * a) * b) * 0.1;
  const e = Math.min(x - WIN[0], WIN[1] - x, z - WIN[2], WIN[3] - z);
  return Math.max(0, v);   // no ramp to sea level: the far terrain carries the heights on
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
let CORR = null; const CORR_W = 12, CORR_E = 22, CORR_C = 25;
function setCorridor(c) {
  CORR = null; if (!c || !c.pts || !TER) return;
  const P = c.pts, n = P.length / 2, xs = new Float32Array(n), zs = new Float32Array(n), raw = new Float32Array(n), lo = new Float32Array(n), hs = new Float32Array(n), grid = new Map();
  const wet = new Uint8Array(n);
  for (let i = 0; i < n; i++) { xs[i] = P[2 * i] / 10; zs[i] = P[2 * i + 1] / 10; raw[i] = terrainRaw(xs[i], zs[i]); wet[i] = raw[i] < 0.3 ? 1 : 0; }
  for (let i = 0; i < n; i++) { let m = 1e9; for (let k = Math.max(0, i - 3); k <= Math.min(n - 1, i + 3); k++) if (!wet[k]) m = Math.min(m, raw[k]); lo[i] = m < 1e8 ? m : raw[i]; }
  for (let i = 0; i < n; i++) { let a = 0, w = 0; for (let k = Math.max(0, i - 12); k <= Math.min(n - 1, i + 12); k++) { if (wet[k]) continue; const q = 1 - Math.abs(k - i) / 13; a += lo[k] * q; w += q; } hs[i] = w ? a / w : raw[i]; }
  for (let i = 0; i < n; i++) if (wet[i]) xs[i] = 1e9;          // course points over water (bridges) are not part of the corridor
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
  const e = 5, gx = (terrainH(x + e, z) - terrainH(x - e, z)) / (2 * e), gz = (terrainH(x, z + e) - terrainH(x, z - e)) / (2 * e); return o.set(-gx * 0.85, 1, -gz * 0.85).normalize();
}
async function loadTerrain(meta) {
  try {        // data/terrain.png: lossless, height in decimetres + 32768 = red * 256 + green, read without colour management
    const r = await fetch(new URL('./data/terrain.png', import.meta.url)); if (!r.ok) return;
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
  for (let j = 0; j < cz - 1; j++) for (let i = 0; i < cx - 1; i++) {
    const a = j * cx + i, b = a + 1, c = a + cx, d = c + 1;
    if (h[j * k * nx + i * k] < 0 && h[j * k * nx + (i + 1) * k] < 0 && h[(j + 1) * k * nx + i * k] < 0 && h[(j + 1) * k * nx + (i + 1) * k] < 0) continue;   // open water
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
const FADE = { uFadeC: { value: new THREE.Vector2() }, uFadeR: { value: new THREE.Vector2(1, 1) }, uFadeCol: { value: new THREE.Color('#dfe7ea') },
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


/* ── the polar ground: snow, rock, tundra and ice in one shader over the terrain (Polar Circle Marathon, Dec 2026) ── */
let ICE_META = null, FARMASK = null;
const POLAR_GLSL = `
uniform sampler2D uIce; uniform vec2 uIceO; uniform vec2 uIceN; uniform float uIceStep; uniform float uExag; uniform float uFar; uniform vec3 uLake;
varying vec3 vPolW; varying vec3 vPolN;
vec3 s2l(vec3 c) { return pow(c, vec3(2.2)); }
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int k = 0; k < 4; k++) { s += a * vn(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
vec3 polarCol() {
  vec2 xz = vPolW.xz; float h = vPolW.y / max(uExag, 0.01); vec3 n = normalize(vPolN); float sl = 1.0 - n.y;
  float big = fbm(xz / 420.0), mid = fbm(xz / 95.0), fine = vn(xz / 14.0);
  vec2 iu = vec2(((xz.x - uIceO.x) / uIceStep + 0.5) / uIceN.x, ((xz.y - uIceO.y) / uIceStep + 0.5) / uIceN.y);
  vec4 mk = texture2D(uIce, iu);
  float far = step(0.5, uFar);
  float guess = (1.0 - smoothstep(720.0, 840.0, h + (big - 0.5) * 140.0)) * smoothstep(0.28, 0.42, big * 0.6 + mid * 0.5);   // forest below the tree line
  // the far terrain has no OSM cover: flat ground on the plateau is bog, as it is inside the map
  float farBog = far * (1.0 - smoothstep(0.03, 0.08, sl)) * smoothstep(520.0, 640.0, h) * (1.0 - smoothstep(900.0, 980.0, h)) * smoothstep(0.42, 0.58, big + (mid - 0.5) * 0.4);
  guess *= 1.0 - farBog;
  float forest = mix(max(mk.r, guess * 0.9 * (1.0 - 0.55 * smoothstep(0.2, 0.5, mk.g) - smoothstep(0.2, 0.5, mk.b))), guess, far);   // OSM forest, and the guess where OSM has gaps (no bog or field there)
  float bog = mk.g * (1.0 - far), field = mk.b * (1.0 - far), lake = mk.g * far;
  // open ground below the tree line: grass, young birch and juniper
  vec3 col = mix(s2l(vec3(0.44, 0.52, 0.30)), s2l(vec3(0.55, 0.58, 0.36)), mid);
  // the fjell above ~850 m: lichen, heather and dwarf birch in patches
  float fj = smoothstep(820.0, 930.0, h + (big - 0.5) * 90.0);
  vec3 fjell = mix(s2l(vec3(0.53, 0.54, 0.38)), s2l(vec3(0.47, 0.40, 0.34)), smoothstep(0.4, 0.7, mid));
  fjell = mix(fjell, s2l(vec3(0.78, 0.77, 0.64)), smoothstep(0.62, 0.82, fine * 0.5 + mid * 0.6) * 0.6);
  col = mix(col, fjell, fj);
  // fields and meadows in the valleys: green, some already harvested gold
  vec3 fieldC = mix(s2l(vec3(0.58, 0.67, 0.36)), s2l(vec3(0.80, 0.73, 0.45)), step(0.58, vn(xz / 240.0)));
  col = mix(col, fieldC, smoothstep(0.3, 0.7, field));
  // bogs: olive and ochre with darker pools
  col = mix(col, mix(s2l(vec3(0.63, 0.59, 0.39)), s2l(vec3(0.44, 0.44, 0.31)), fine), smoothstep(0.3, 0.7, max(bog, farBog)));
  // forest: dark spruce, lighter birch towards the tree line, a canopy texture
  float canopy = smoothstep(0.25, 0.75, vn(xz / 16.0) * 0.55 + vn(xz / 5.0) * 0.45);      // clumps of trees and gaps
  vec3 spruce = mix(s2l(vec3(0.09, 0.16, 0.11)), s2l(vec3(0.25, 0.34, 0.20)), canopy);
  vec3 birch = mix(s2l(vec3(0.32, 0.42, 0.21)), s2l(vec3(0.43, 0.51, 0.27)), canopy);
  col = mix(col, mix(spruce, birch, smoothstep(600.0, 820.0, h + (mid - 0.5) * 100.0)), smoothstep(0.3, 0.7, forest) * (1.0 - fj * 0.7));
  // bare rock on steep ground
  float rock = smoothstep(0.12, 0.30, sl + (mid - 0.5) * 0.06) * 0.7;
  col = mix(col, mix(s2l(vec3(0.40, 0.41, 0.40)), s2l(vec3(0.53, 0.53, 0.51)), mid), rock);
  col = mix(col, uLake, smoothstep(0.3, 0.7, lake));
  float ice = 0.0;
  // faint contour lines every 50 m, gone when they would crowd
  float c = abs(fract(h / 50.0 + 0.5) - 0.5) * 50.0, w = max(fwidth(h), 0.001);
  float line = (1.0 - smoothstep(w * 0.6, w * 1.6, c)) * (1.0 - smoothstep(3.0, 9.0, w));
  col = mix(col, col * vec3(0.80, 0.84, 0.88), line * 0.42 * (1.0 - smoothstep(0.4, 0.7, ice) * 0.6));
  return col;
}
`;
function polarGround(file = './data/ice.png', meta = ICE_META, far = false) {
  const m = far ? new THREE.MeshLambertMaterial({ color: C(PAL.land) }) : lambert(PAL.land, -1, true), prev = m.onBeforeCompile || (() => {});
  const ICE_M = meta;
  const tex = new THREE.TextureLoader().load(new URL(file, import.meta.url).href);
  tex.colorSpace = THREE.NoColorSpace; tex.flipY = false; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  const U = { uIce: { value: tex }, uIceO: { value: new THREE.Vector2(ICE_M.x0, ICE_M.z0) }, uIceN: { value: new THREE.Vector2(ICE_M.nx, ICE_M.nz) },
    uIceStep: { value: ICE_M.step }, uExag: { value: EXAG }, uFar: { value: far ? 1 : 0 }, uLake: { value: C(PAL.water) } };
  m.onBeforeCompile = (sh) => {
    prev(sh); Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vPolW; varying vec3 vPolN;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vPolW = (modelMatrix * vec4(transformed, 1.0)).xyz; vPolN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = POLAR_GLSL + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb = polarCol();');
  };
  m.customProgramCacheKey = () => 'polarGround' + (far ? 'Far' : '');
  return m;
}
function polarWater(off) {      // lakes and rivers: deep blue with a soft sun glint
  const m = new THREE.MeshPhongMaterial({ color: C(PAL.water), specular: C('#d8e8f0'), shininess: 55, polygonOffset: true, polygonOffsetFactor: off, polygonOffsetUnits: off });
  return withFade(m);
}

/* the far terrain: real heights out to ~20 km round the map (data/far.png, 250 m grid), coloured by the region picture, so the
   ice sheet and the mountains run on to the horizon; it stops under the detailed map */
async function buildFar(meta, rx) {
  try {
    const r = await fetch(new URL('./data/far.png', import.meta.url)); if (!r.ok) return;
    const bmp = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    const cv = document.createElement('canvas'); cv.width = bmp.width; cv.height = bmp.height;
    const g2 = cv.getContext('2d', { willReadFrequently: true }); g2.drawImage(bmp, 0, 0); const px = g2.getImageData(0, 0, bmp.width, bmp.height).data;
    const { x0, z0, step, nx, nz } = meta, Hh = (i, j) => ((px[(j * nx + i) * 4] * 256 + px[(j * nx + i) * 4 + 1]) - 32768) * 0.1 * EXAG;
    const pos = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2), idx = [];
    const inner = (x, z) => x > WIN[0] + 150 && x < WIN[1] - 150 && z > WIN[2] + 150 && z < WIN[3] - 150;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = x0 + i * step, z = z0 + j * step, k = j * nx + i;
      pos[k * 3] = x; pos[k * 3 + 1] = Hh(i, j) - 3; pos[k * 3 + 2] = z;
      uv[k * 2] = (x - rx[0]) / (rx[1] - rx[0]); uv[k * 2 + 1] = 1 - (z - rx[2]) / (rx[3] - rx[2]);
    }
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
      if ([a, b, c, d].every((q) => inner(pos[q * 3], pos[q * 3 + 2]))) continue;
      idx.push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, FARMASK ? polarGround('./data/farmask.png', FARMASK, true) : new THREE.MeshLambertMaterial({ color: C(PAL.land) })); mesh.receiveShadow = true; scene.add(mesh);
  } catch (e) { console.warn('far terrain', e); }
}

/* ── sky and ground ───────────────────────────────────────────────────── */
let SKY = null;
function buildSky() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTop: { value: C(PAL.skyTop) }, uHor: { value: C(PAL.skyHorizon) }, uFog: { value: C(PAL.fog) }, uMid: { value: C('#bcd6ea') } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position.z = gl_Position.w*.99999; }`,
    fragmentShader: `uniform vec3 uTop, uHor, uFog, uMid; varying vec3 vDir;
      void main(){ float h = clamp(vDir.y, 0.0, 1.0);
        vec3 c = mix(uFog, uHor, smoothstep(0.0, 0.035, h)); c = mix(c, uMid, smoothstep(0.04, 0.16, h)); c = mix(c, uTop, pow(smoothstep(0.12, 0.75, h), 0.9));
        gl_FragColor = vec4(c, 1.0); ${OUTPUT} }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(200000, 32, 16), m);
  sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky); SKY = sky;
}
function lambert(hex, off = 0, fade = true) {
  const m = new THREE.MeshLambertMaterial({ color: C(hex), polygonOffset: off !== 0, polygonOffsetFactor: off * 1.5, polygonOffsetUnits: off * 6 });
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
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(160000, 160000).rotateX(-Math.PI / 2), lambert(PAL.land, 0, true));   // inland: land under everything
  sea.position.y = -0.4; scene.add(sea);
  add(TER ? terrainGround() : polyGeometry(city.land, u, 0), TER && ICE_META ? polarGround() : lambert(PAL.land, -1, true));
  add(polyGeometry(city.beach, u, 0.08), lambert(PAL.beach, -2));
  add(polyGeometry(city.green, u, 0.1), lambert(PAL.green, -2));
  add(polyGeometry(city.railArea, u, 0.12), lambert('#d3cbbd', -2));
  add(polyGeometry(city.water, u, 0.45), polarWater(-3));
  add(ribbonGeometry(city.rivers, u, 9, 0.45), polarWater(-3));
  add(polyGeometry(city.pier, u, 0.25), lambert(PAL.pier, -3));
  const widths = [13, 9, 6.5, 2.6];
  for (let k = 2; k >= 0; k--) add(ribbonGeometry(city.roads[k], u, widths[k] + 1.6, 0.45 + (3 - k) * 0.05), lambert('#857d70', -4 - (3 - k)));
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
  add(trackGeometry(city.rail, u, 3.4, 0.42), tmat());
  add(trackGeometry(city.lrail, u, 3.4, 0.43), tmat());
}

const REGION_SRC = './data/region.png';
function buildRegion([x0, x1, z0, z1]) {
  const tex = new THREE.TextureLoader().load(new URL(REGION_SRC, import.meta.url).href); tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.anisotropy = renderer.capabilities.getMaxAnisotropy();   // land and sea run on past the picture
  const m = new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false });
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
  for (const r of models.hide || []) replaced.push(ringOf(r));
  for (const r of models.replace || []) replaced.push(scaleRing(ringOf(r), 1.12));   // hand-built landmarks          // Kengo Kuma's pavilions are built by hand
  const radhus = null, stadNear = null, tivPark = null, TIV = [];
  const marble = C('#d9d6cd'), copper = C('#8fb3a1'), leadGrey = C('#9a9c9e');
  const cells = new Map(); let pos, col;     // one mesh per ~700 m tile: off-screen tiles are skipped when drawing and in the shadow pass
  let GY = 0;          // the ground under the building (its lowest corner)
  const push = (x, y, z, c) => { pos.push(x, y + GY, z); col.push(c.r, c.g, c.b); };
  const tri = (a, b, c, k) => { push(a[0], a[1], a[2], k); push(b[0], b[1], b[2], k); push(c[0], c[1], c[2], k); };
  for (let bi = 0; bi < city.b.length; bi++) {
    const b = city.b[bi];
    let h = b[0] * u + hash(bi * 29 + 7) * 0.15, rc = b[2], rh = b[3] * u; const mh = b[1] * u, wc = b[4], rcol = b[5];
    const pts = []; for (let i = 6; i < b.length; i += 2) pts.push([b[i] * u, b[i + 1] * u]);
    const n = pts.length; if (n < 3) continue;
    const ctr = centroid(pts), hut = TER && terrainRaw(ctr[0], ctr[1]) > 480;
    if (hut && rh < 0.3) { h = Math.min(h, 3.1 + hash(bi) * 0.8); if (n !== 4) { rc = 2; rh = 1.5; h += 0.9; } }   // mountain cabins are low
    if (n === 4 && rc === 0 && rh < 0.3 && h < 11) { const e = (i) => Math.hypot(pts[(i + 1) % 4][0] - pts[i][0], pts[(i + 1) % 4][1] - pts[i][1]), w = Math.min(e(0), e(1)); if (w < 14) { rc = 1; rh = Math.max(1.4, w * 0.3); h = Math.min(h, 2.6 + w * 0.28) + rh; } }   // houses and cabins: a pitched roof
    { const k = 1 - 0.002 - hash(bi * 17 + 3) * 0.004; for (const q2 of pts) { q2[0] = ctr[0] + (q2[0] - ctr[0]) * k; q2[1] = ctr[1] + (q2[1] - ctr[1]) * k; } }
    GY = TER ? Math.min(...pts.map((q2) => terrainH(q2[0], q2[1]))) : 0;
    if (replaced.some((r) => pip(ctr[0], ctr[1], r) || pts.filter((q2) => pip(q2[0], q2[1], r)).length * 2 >= n)) continue;   // inside a hand-built model, or mostly
    const ck = tivPark && pip(ctr[0], ctr[1], tivPark) ? 'tivoli' : Math.floor(ctr[0] / 700) + ',' + Math.floor(ctr[1] / 700);
    if (!cells.has(ck)) cells.set(ck, { pos: [], col: [] });
    ({ pos, col } = cells.get(ck));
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
    { const GL = ['#9b3a2e', '#9b3a2e', '#f1efe9', '#f1efe9', '#5b4636', '#d8c48a', '#6f8a8f']; wall = C(hut ? ['#4a382b', '#5b4636', '#3d3029', '#6a4b36', '#7a3b2c'][Math.floor(hash(bi * 7 + 3) * 5)] : GL[Math.floor(hash(bi * 7 + 3) * GL.length)]).offsetHSL(0, 0, jitter); }   // Norwegian red, white, dark wood
    if (tivPark && pip(ctr[0], ctr[1], tivPark)) { wall = C(TIV[bi % TIV.length]); roof = C(TIV[(bi * 3 + 2) % TIV.length]).lerp(C('#ffffff'), 0.15); }   // Tivoli Friheden: lively colours
    if (stadNear && h > 6 && pip(ctr[0], ctr[1], stadNear)) { wall = C('#a5503a'); roof = C('#8d9094'); }   // the old brick stand halls beside the stadium
    const wallLo = mh < 0.5 ? wall.clone().multiplyScalar(0.8) : wall;
    const gable = rc === 1 && n === 4 && rh > 0.3;
    const eave = rc === 0 || rh <= 0.3 ? h : (rc === 1 && !gable ? h - rh * 0.6 : h - rh);
    for (let i = 0; i < n; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % n];
      push(ax, mh, az, wallLo); push(bx, mh, bz, wallLo); push(bx, eave, bz, wall);
      push(ax, mh, az, wallLo); push(bx, eave, bz, wall); push(ax, eave, az, wall);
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
  const tivMat = withFade(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); (GROUPS.tivoli ||= []).push(tivMat);
  for (const [key, cell] of cells) {
    if (!cell.pos.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(cell.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cell.col, 3));
    g.computeVertexNormals(); g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, key === 'tivoli' ? tivMat : mat); mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh);
  }
}
function buildTrees(city, models = {}) {
  const u = city.unit, greens = PAL.tree.map((h) => C(h));
  { // trees inside or within 10 m of a hand-built landmark (a crown is up to ~13 m across) and trees in the water are left out
    const rr = [], gap = [];
    for (const r of models.replace || []) { rr.push(ringOf(r)); gap.push(10); }
    for (const r of models.clear || []) { rr.push(ringOf(r)); gap.push(1); }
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
function buildLandmarks(m) {
  LM_GROUP = 'start'; buildStartRena(m);
  LM_GROUP = 'bringbu'; if (m.bringbu) buildSeter(m.bringbu);
  LM_GROUP = 'top'; if (m.top) buildSummit(m.top);
  LM_GROUP = 'hakons'; if (m.hakons) buildHakons(m.hakons);
  LM_GROUP = 'finish'; buildFinish();
  LM_GROUP = 'jumps'; if (m.jumps) buildJumps();
  LM_GROUP = 'other';
}
/* ── the hand-built places (27 Dec 2026), drawn after photos and OpenStreetMap outlines ── */
const gnd = (x, z) => (TER ? terrainH(x, z) : 0);
const _gm = new Map();
function groundTop(x, z) {      // the height of the drawn ground: the 30 m terrain mesh or the finer ground under the course, whichever is higher
  if (!TER) return 0;
  const k = MOBILE ? 2 : 1, st = TER.step * k, fx = (x - TER.x0) / st, fz = (z - TER.z0) / st, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  const H = (a, b) => { const key = a * 8192 + b; let h = _gm.get(key); if (h === undefined) { h = terrainH(TER.x0 + a * st, TER.z0 + b * st); _gm.set(key, h); } return h; };
  const b = H(i + 1, j), c = H(i, j + 1);
  const y = u + v <= 1 ? H(i, j) + (b - H(i, j)) * u + (c - H(i, j)) * v : H(i + 1, j + 1) + (c - H(i + 1, j + 1)) * (1 - u) + (b - H(i + 1, j + 1)) * (1 - v);
  return Math.max(y, gnd(x, z));
}
function kit() {      // one mesh from many small painted parts; local axes: a along the heading, b to its right, y up
  const P = [], K = [], cc = {}; let lift = 0, o = { x: 0, z: 0, c: 1, s: 0, k: 1, y: 0 };
  const col = (h) => (typeof h === 'string' ? (cc[h] ||= C(h)) : h);
  const W = (a, y, b) => [o.x + (a * o.c - b * o.s) * o.k, o.y + y * o.k, o.z + (a * o.s + b * o.c) * o.k];
  const T = {
    at(x, z, ang = 0, k = 1, y = null) { o = { x, z, c: Math.cos(ang), s: Math.sin(ang), k, y: y ?? groundTop(x, z) + lift }; return T; }, up(v) { lift = v; return T; }, W, get y() { return o.y; },
    tri(p, q, r, h) { const c = col(h); for (const v of [p, q, r]) { P.push(v[0], v[1], v[2]); K.push(c.r, c.g, c.b); } return T; },
    quad(p, q, r, s, h) { T.tri(p, q, r, h); return T.tri(p, r, s, h); },
    q(p, q, r, s, h) { return T.quad(W(...p), W(...q), W(...r), W(...s), h); }, t(p, q, r, h) { return T.tri(W(...p), W(...q), W(...r), h); },
    box(a0, a1, y0, y1, b0, b1, h, top = h) {
      T.q([a0, y1, b0], [a1, y1, b0], [a1, y1, b1], [a0, y1, b1], top); T.q([a0, y0, b0], [a1, y0, b0], [a1, y1, b0], [a0, y1, b0], h); T.q([a0, y0, b1], [a1, y0, b1], [a1, y1, b1], [a0, y1, b1], h);
      T.q([a0, y0, b0], [a0, y0, b1], [a0, y1, b1], [a0, y1, b0], h); return T.q([a1, y0, b0], [a1, y0, b1], [a1, y1, b1], [a1, y1, b0], h);
    },
    gable(a0, a1, b0, b1, y0, y1, yr, wall, roof, ov = 0.5) {      // a house with its ridge along a
      const bm = (b0 + b1) / 2, dy = (yr - y1) / ((b1 - b0) / 2) * ov, th = 0.28; T.box(a0, a1, y0, y1, b0, b1, wall);
      T.t([a0, y1, b0], [a0, y1, b1], [a0, yr, bm], wall); T.t([a1, y1, b0], [a1, y1, b1], [a1, yr, bm], wall);
      for (const [b, d] of [[b0, -1], [b1, 1]]) { T.q([a0 - ov, y1 - dy + th, b + d * ov], [a1 + ov, y1 - dy + th, b + d * ov], [a1 + ov, yr + th, bm], [a0 - ov, yr + th, bm], roof); T.q([a0 - ov, y1 - dy, b + d * ov], [a1 + ov, y1 - dy, b + d * ov], [a1 + ov, y1 - dy + th, b + d * ov], [a0 - ov, y1 - dy + th, b + d * ov], roof); }
      return T;
    },
    cone(a, b, y0, y1, r0, r1, n, h, rot = 0) { for (let i = 0; i < n; i++) { const p = rot + i / n * 6.2832, q = rot + (i + 1) / n * 6.2832, f = (r, t, y) => [a + Math.cos(t) * r, y, b + Math.sin(t) * r]; if (r1 > 0.001) T.q(f(r0, p, y0), f(r0, q, y0), f(r1, q, y1), f(r1, p, y1), h); else T.t(f(r0, p, y0), f(r0, q, y0), [a, y1, b], h); } return T; },
    disc(a, b, y, r, n, h) { for (let i = 0; i < n; i++) { const p = i / n * 6.2832, q = (i + 1) / n * 6.2832; T.t([a, y, b], [a + Math.cos(p) * r, y, b + Math.sin(p) * r], [a + Math.cos(q) * r, y, b + Math.sin(q) * r], h); } return T; },
    beam(p, q, r, h) { return T.bar(W(...p), W(...q), r * o.k, h); },
    bar(p, q, r, h) {      // a square bar between two points in the world
      const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d) || 1, f = d.map((v) => v / L), up = Math.abs(f[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
      const x = [f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]], xl = Math.hypot(...x), e = x.map((v) => v / xl * r), g = [f[1] * e[2] - f[2] * e[1], f[2] * e[0] - f[0] * e[2], f[0] * e[1] - f[1] * e[0]];
      const c = (w, i, j) => [w[0] + e[0] * i + g[0] * j, w[1] + e[1] * i + g[1] * j, w[2] + e[2] * i + g[2] * j], k = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      for (let i = 0; i < 4; i++) { const u = k[i], v = k[(i + 1) % 4]; T.quad(c(p, ...u), c(p, ...v), c(q, ...v), c(q, ...u), h); } return T;
    },
    ring(r, y0, y1, wall, roof) {      // an upright block over a footprint in the world
      for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; T.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], wall); }
      if (roof) for (const t of THREE.ShapeUtils.triangulateShape(r.map((p) => new THREE.Vector2(p[0], p[1])), [])) T.tri(...t.map((i) => [r[i][0], y1, r[i][1]]), roof); return T;
    },
    lay(r, h, dy = 0.6, max = 9) {      // a patch of ground: a footprint draped over the drawn terrain
      const f = (p) => [p[0], groundTop(p[0], p[1]) + dy, p[1]], d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), md = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const go = (a, b, c, n) => { const x = d(a, b), y = d(b, c), z = d(c, a), M = Math.max(x, y, z); if (M <= max || n > 14) return T.tri(f(a), f(b), f(c), h); if (M === x) { const p = md(a, b); go(a, p, c, n + 1); go(p, b, c, n + 1); } else if (M === y) { const p = md(b, c); go(a, b, p, n + 1); go(a, p, c, n + 1); } else { const p = md(c, a); go(a, b, p, n + 1); go(p, b, c, n + 1); } };
      for (const t of THREE.ShapeUtils.triangulateShape(r.map((p) => new THREE.Vector2(p[0], p[1])), [])) go(...t.map((i) => r[i]), 0); return T;
    },
    band(L, w, h, dy) { for (let i = 0; i < L.length - 1; i++) { const [a, b] = [L[i], L[i + 1]], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, x = -dz / l * w, z = dx / l * w; T.lay([[a[0] + x, a[1] + z], [b[0] + x, b[1] + z], [b[0] - x, b[1] - z], [a[0] - x, a[1] - z]], h, dy); } return T; },
    end(ord = 0) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.computeVertexNormals(); g.computeBoundingSphere(); const ms = new THREE.Mesh(g, LM_MAT({ vertexColors: true })); ms.renderOrder = ord; scene.add(ms); return ms; },
  };
  return T;
}
const JERSEY = ['#80ddff', '#0b2546', '#d8412f', '#f4c531', '#f5f5f2', '#1e9bd7', '#ef7d22', '#3f8f4a', '#7a3f8f', '#e9e4da'];
function rider(T, x, z, ang, i, k = 1.25) {      // a rider on a mountain bike, with the backpack every Birkebeiner rider has to carry
  const j = JERSEY[i % JERSEY.length], leg = i % 3 ? '#23262b' : '#0b2546', bike = JERSEY[(i * 7 + 3) % JERSEY.length]; T.at(x, z, ang, k);
  for (const a of [-0.56, 0.56]) for (let q = 0; q < 10; q++) { const p = q / 10 * 6.2832, r = (q + 1) / 10 * 6.2832, f = (t, R) => [a + Math.cos(t) * R, 0.37 + Math.sin(t) * R, 0]; T.q(f(p, 0.37), f(r, 0.37), f(r, 0.29), f(p, 0.29), '#1b1c1e'); }
  T.beam([-0.56, 0.37, 0], [-0.1, 0.34, 0], 0.03, bike).beam([-0.1, 0.34, 0], [-0.24, 0.92, 0], 0.03, bike).beam([-0.1, 0.34, 0], [0.42, 0.88, 0], 0.035, bike).beam([-0.2, 0.82, 0], [0.4, 0.9, 0], 0.03, bike).beam([0.56, 0.37, 0], [0.4, 1.02, 0], 0.03, '#2a2c30').beam([0.42, 1.03, -0.33], [0.42, 1.03, 0.33], 0.025, '#2a2c30');
  T.beam([-0.22, 1.0, -0.1], [0.12, 0.72, -0.13], 0.075, leg).beam([0.12, 0.72, -0.13], [-0.08, 0.3, -0.12], 0.055, '#d9a987').beam([-0.22, 1.0, 0.1], [0.08, 0.62, 0.13], 0.075, leg).beam([0.08, 0.62, 0.13], [-0.1, 0.2, 0.12], 0.055, '#d9a987');
  T.beam([-0.24, 1.0, 0], [0.13, 1.42, 0], 0.17, j).beam([0.1, 1.38, -0.18], [0.4, 1.05, -0.28], 0.045, j).beam([0.1, 1.38, 0.18], [0.4, 1.05, 0.28], 0.045, j).beam([-0.2, 1.24, 0], [-0.02, 1.46, 0], 0.13, i % 2 ? '#3a4149' : '#7a2f27');
  return T.box(0.13, 0.33, 1.47, 1.62, -0.1, 0.1, '#e3b594').box(0.08, 0.38, 1.61, 1.75, -0.12, 0.12, i % 4 ? '#f3f3f0' : '#d8412f');
}
function person(T, x, z, ang, i, k = 1.2) { T.at(x, z, ang, k); const j = JERSEY[(i * 3 + 1) % JERSEY.length]; return T.box(-0.12, 0.12, 0, 0.85, -0.17, 0.17, i % 2 ? '#2c3440' : '#51483e').box(-0.14, 0.14, 0.85, 1.48, -0.23, 0.23, j).box(-0.1, 0.1, 1.5, 1.74, -0.1, 0.1, i % 5 ? '#6b4a30' : '#e8d6b0'); }
function fence(T, x0, z0, x1, z1, colr = '#80ddff') {      // crowd barriers with banners
  const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 2.6)), an = Math.atan2(z1 - z0, x1 - x0);
  for (let i = 0; i < n; i++) { const f = (i + 0.5) / n; T.at(x0 + (x1 - x0) * f, z0 + (z1 - z0) * f, an); T.box(-L / n / 2 + 0.05, L / n / 2 - 0.05, 0.25, 1.25, -0.04, 0.04, i % 4 === 3 ? '#0b2546' : i % 4 === 1 ? '#f4f6f7' : colr); T.box(-L / n / 2, -L / n / 2 + 0.07, 0, 1.35, -0.25, 0.25, '#8f979d'); } return T;
}
function feather(T, x, z, ang, h = 6, c = '#80ddff') { T.at(x, z, ang); T.beam([0, 0, 0], [0, h, 0], 0.05, '#e9ecee'); const y = [0.9, 0.55, 0.3, 0.12, 0]; for (let i = 0; i < 4; i++) { const a = 1.3 + (h - 1.3) * i / 4, b = 1.3 + (h - 1.3) * (i + 1) / 4, w = [1.15, 1.25, 1.2, 0.95, 0.2]; T.q([0.05, a, 0], [w[i], a, 0], [w[i + 1], b, 0], [0.05, b, 0], i === 1 ? '#0b2546' : c); } return T; }
function flagNo(T, x, z, h, ang = 0.4, k = 1) {      // the Norwegian flag, one tile per colour field
  T.at(x, z, ang, k); T.cone(0, 0, 0, h, 0.09, 0.06, 6, '#f2f3f3'); T.box(-0.12, 0.12, h, h + 0.2, -0.12, 0.12, '#d9b44a');
  const X = [0, 6, 7, 9, 10, 22], Y = [0, 6, 7, 9, 10, 16], u = 0.17; for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const c = i === 2 || j === 2 ? '#00205b' : (i === 1 || i === 3 || j === 1 || j === 3) ? '#ffffff' : '#ba0c2f', w = (a) => Math.sin(a * 0.35) * 0.18; T.q([0.1 + X[i] * u, h - 3 + Y[j] * u, w(X[i])], [0.1 + X[i + 1] * u, h - 3 + Y[j] * u, w(X[i + 1])], [0.1 + X[i + 1] * u, h - 3 + Y[j + 1] * u, w(X[i + 1])], [0.1 + X[i] * u, h - 3 + Y[j + 1] * u, w(X[i])], c); } return T;
}
function tent(T, x, z, ang, s = 3, c = '#f6f8f9', side = '#80ddff') { T.at(x, z, ang); for (const a of [-s / 2, s / 2]) for (const b of [-s / 2, s / 2]) T.beam([a, 0, b], [a, 2.3, b], 0.05, '#c9ced2'); const e = s / 2 + 0.1; T.cone(0, 0, 2.6, 4.1, e * 1.414, 0.15, 4, c, Math.PI / 4); T.cone(0, 0, 2.2, 2.6, e * 1.414, e * 1.414, 4, side, Math.PI / 4); return T.q([-e, 0.1, -e], [e, 0.1, -e], [e, 2.3, -e], [-e, 2.3, -e], c).box(-e * 0.8, e * 0.8, 0, 0.95, e * 0.5, e * 0.8, '#eceff0'); }
function spruce(T, x, z, h, i) { T.at(x, z, hash(i) * 6); T.cone(0, 0, 0, h * 0.2, h * 0.025, h * 0.02, 5, '#5a4433'); const g = ['#24402a', '#2d4d30', '#37583a'][i % 3]; for (let k = 0; k < 4; k++) { const y = h * (0.12 + k * 0.2); T.cone(0, 0, y, y + h * (k === 3 ? 0.28 : 0.3), h * (0.2 - k * 0.042), 0, 7, g, k); } return T; }
function birch(T, x, z, h, i) { T.at(x, z, hash(i) * 6); T.cone(0, 0, 0, h * 0.55, h * 0.022, h * 0.012, 5, '#e8e6df'); const g = ['#6f8f3f', '#7f9c49', '#62823a'][i % 3], r = h * 0.24; T.cone(0, 0, h * 0.28, h * 0.45, r * 0.45, r, 7, g).cone(0, 0, h * 0.45, h * 0.72, r, r * 0.92, 7, g).cone(0, 0, h * 0.72, h, r * 0.92, r * 0.15, 7, g); return T; }
function arch(T, x, z, ang, w, h, k = 1) {      // the inflatable arch across the course
  T.at(x, z, ang, k); const R0 = 0.95, sky = '#80ddff', nv = '#0b2546', cut = 2.2, V = [[-w, 0], [-w, h - cut], [-w + cut, h], [w - cut, h], [w, h - cut], [w, 0]];
  const tube = (p, q, c) => { const d = [q[0] - p[0], q[1] - p[1]], L = Math.hypot(...d), nx = -d[1] / L, ny = d[0] / L, n = 12; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, f = (e, t) => [Math.sin(t) * R0, e[1] + ny * Math.cos(t) * R0, e[0] + nx * Math.cos(t) * R0]; T.q(f(p, a), f(q, a), f(q, b), f(p, b), c); } };
  for (let i = 0; i < 5; i++) tube(V[i], V[i + 1], i === 2 ? sky : nv);
  for (const s of [-1, 1]) { T.box(-1.3, 1.3, 0, 0.35, s * w - 1.3, s * w + 1.3, '#1d2c32'); T.box(-1.02, 1.02, 1.6, 3.6, s * w - 1.02, s * w + 1.02, sky); T.bar(T.W(-3.6, 0, s * w), T.W(0, h - cut, s * w), 0.03, '#d7dcdf').bar(T.W(3.6, 0, s * w), T.W(0, h - cut, s * w), 0.03, '#d7dcdf'); }
  return T.box(-1.02, 1.02, h - 0.62, h + 0.62, -w + cut + 0.6, w - cut - 0.6, '#ffffff').box(-1.06, 1.06, h - 0.2, h + 0.2, -w + cut + 0.6, w - cut - 0.6, sky);
}
function townHouse(T, r, i, lv) {      // a town house on its real outline: painted timber or render, rows of windows, a shop front
  const ys = r.map((p) => groundTop(p[0], p[1])), y0 = Math.min(...ys) - 1.5, yb = Math.max(...ys), h = lv * 3.1 + 0.7, wall = ['#f3efe6', '#e9d9a8', '#a9452f', '#cfd8d6', '#f1ece2', '#c7b299', '#8c4a35', '#dfe4e1'][i % 8], roof = ['#3f4447', '#54463f', '#4a4f53'][i % 3];
  let A = 0; for (let k = 0; k < r.length; k++) { const a = r[k], b = r[(k + 1) % r.length]; A += a[0] * b[1] - b[0] * a[1]; } const sg = Math.sign(A) || 1;
  T.ring(r, y0, yb + h, wall, roof); const c = centroid(r); T.ring(r.map((p) => [c[0] + (p[0] - c[0]) * 1.025, c[1] + (p[1] - c[1]) * 1.025]), yb + h - 0.35, yb + h + 0.25, '#f5f3ee', roof);
  for (let k = 0; k < r.length; k++) {
    const a = r[k], b = r[(k + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 3.2) continue; const n = Math.max(1, Math.floor(L / 2.9)), an = Math.atan2(b[1] - a[1], b[0] - a[0]); T.at(a[0], a[1], an, 1, yb);
    for (let f = 0; f < lv; f++) for (let q = 0; q < n; q++) { const m0 = (q + 0.5) * L / n, shop = f === 0 && lv > 1, w = shop ? L / n * 0.42 : 0.62, yy = 0.9 + f * 3.1, hh = shop ? 1.75 : 1.45, d = -sg; T.box(m0 - w - 0.12, m0 + w + 0.12, yy - 0.12, yy + hh + 0.12, 0, d * 0.1, '#fbfaf6'); T.box(m0 - w, m0 + w, yy, yy + hh, 0, d * 0.16, shop ? '#4f6a78' : '#3a4a56'); }
    if (lv > 1) T.box(0.2, L - 0.2, 3.0, 3.35, 0, -sg * 0.5, i % 2 ? '#0b2546' : '#8f979d');
  }
  return T;
}
/* The start on Tollef Kildes gate in Rena: the arch, the start pens full of riders, the crowd, and Åmot church (Henrik Bull, 1902):
   a dark log church with a slate roof and a tall spire */
function buildStartRena(m) {
  const RT = kit(), T = kit(), S = [24107.5, 2551.3], road = [[24109.5, 2300], [24111, 2391], [24109.5, 2450], [24108, 2511], [24107.5, 2551], [24106.5, 2572], [24101, 2604], [24093, 2640], [24084, 2684]];
  for (const h of m.houses || []) if (h.pave) T.lay(ringOf(h.r), '#bdb6aa', 0.6, 8);
  T.lay([[24012, 2512], [24222, 2516], [24218, 2690], [24012, 2690]], '#93a067', 0.35, 10); T.lay([[24010, 2434], [24099, 2432], [24099, 2520], [24010, 2520]], '#a7a58f', 0.4, 10);
  T.lay([[24121, 2392], [24221, 2394], [24224, 2510], [24124, 2506]], '#7f9a52', 0.45, 14); T.lay([[24010, 2362], [24092, 2362], [24099, 2380], [24099, 2432], [24010, 2434]], '#86a058', 0.45, 14);
  T.band(road, 9.6, '#b3aea4', 1.5); T.band(road, 5.5, '#66696d', 1.66); T.up(1.6); T.band([[24099, 2440], [24140, 2443]], 1.6, '#c9bda6', 0.7);
  let i = 0; for (const h of m.houses || []) if (!h.pave) townHouse(T, ringOf(h.r), i++, h.l);
  RT.up(1.62);
  // the arch and the start line
  arch(T, 24107.6, 2546, -Math.PI / 2, 7.6, 8.4); T.at(24107.5, 2551, -Math.PI / 2); for (let q = 0; q < 12; q++) for (let v = 0; v < 2; v++) T.q([v * 0.7, 0.14, -5.4 + q * 0.9], [v * 0.7 + 0.7, 0.14, -5.4 + q * 0.9], [v * 0.7 + 0.7, 0.14, -4.5 + q * 0.9], [v * 0.7, 0.14, -4.5 + q * 0.9], (q + v) % 2 ? '#15181b' : '#ffffff');
  // pens behind the line, along the bend of the street; the first riders are off
  const PEN = road.slice(4), seg = PEN.slice(0, -1).map((p, k) => { const q = PEN[k + 1]; return { p, L: Math.hypot(q[0] - p[0], q[1] - p[1]), d: Math.atan2(q[1] - p[1], q[0] - p[0]) }; });
  const on = (s) => { for (const g of seg) { if (s <= g.L) return [g.p[0] + Math.cos(g.d) * s, g.p[1] + Math.sin(g.d) * s, g.d]; s -= g.L; } const g = seg[seg.length - 1]; return [g.p[0] + Math.cos(g.d) * (g.L + s), g.p[1] + Math.sin(g.d) * (g.L + s), g.d]; };
  let n = 0; for (let row = 0; row < 40; row++) { const s = 3 + row * 2.9 + Math.floor(row / 10) * 5, [x, z, d] = on(s); for (let c = 0; c < 6; c++) { const b = (c - 2.5) * 1.55 + (hash(n) - 0.5) * 0.4, a = (hash(n + 99) - 0.5) * 0.9; rider(RT, x - Math.sin(d) * b + Math.cos(d) * a, z + Math.cos(d) * b + Math.sin(d) * a, d + Math.PI, n++); } }
  for (let row = 0; row < 9; row++) for (let c = 0; c < 4; c++) { const z = 2536 - row * 5.5 - hash(n) * 3, x = 24108 + (c - 1.5) * 2 + (hash(n + 5) - 0.5); if (z < 2540) rider(RT, x, z, -Math.PI / 2, n++); }
  for (const sd of [-1, 1]) for (let s = 0; s < 128; s += 14) { const [a, b, d] = on(s), [e, f] = on(s + 13.4); fence(T, a - Math.sin(d) * 5.9 * sd, b + Math.cos(d) * 5.9 * sd, e - Math.sin(d) * 5.9 * sd, f + Math.cos(d) * 5.9 * sd); }
  for (let k = 0; k < 4; k++) { const [x, z, d] = on(34 * k + 0.6); if (k) { T.at(x, z, d + Math.PI / 2); T.box(-5.6, 5.6, 1.0, 1.25, -0.04, 0.04, '#0b2546'); } for (const sd of [-1, 1]) feather(T, x - Math.sin(d) * 6.6 * sd, z + Math.cos(d) * 6.6 * sd, d + (sd > 0 ? 1.6 : -1.6), 6.5, k % 2 ? '#0b2546' : '#80ddff'); }
  fence(T, 24101.6, 2543, 24103, 2470); fence(T, 24113.8, 2543, 24114.6, 2470);
  for (let k = 0; k < 120; k++) { const sd = k % 2 ? 1 : -1, s = hash(k * 3) * 124 - 4, [x, z, d] = on(Math.max(0, s)), b = sd * (6.6 + hash(k * 7) * 1.6); if (s > 0) person(T, x - Math.sin(d) * b, z + Math.cos(d) * b, d - sd * Math.PI / 2, k); }
  for (let k = 0; k < 70; k++) { const sd = k % 2 ? 1 : -1; person(T, 24108.2 + sd * (6.7 + hash(k * 5) * 1.5), 2541 - hash(k * 11) * 70, sd > 0 ? Math.PI : 0, k + 40); }
  T.up(0.6); for (let k = 0; k < 7; k++) { tent(T, 24141 + (k % 4) * 6.4 - Math.floor(k / 4) * 1.5, 2606 + Math.floor(k / 4) * 16, 0.24, 4.4, '#f6f8f9', k % 2 ? '#0b2546' : '#80ddff'); person(T, 24141 + (k % 4) * 6.4, 2611 + Math.floor(k / 4) * 16, 1.5, k); person(T, 24143 + (k % 4) * 6.4, 2612 + Math.floor(k / 4) * 16, 1.2, k + 3); }
  flagNo(T, 24119, 2470, 12, 0.5); flagNo(T, 24097, 2470, 12, 0.5); flagNo(T, 24131, 2462, 10, 0.5);
  T.up(0); // Åmot church
  const lg = '#4b3426', l2 = '#3f2b20', sl = '#6d7478', s2 = '#7d8488', ye = '#c98a2b', cx = 24160, cz = 2444.5, K = 1.12; T.at(cx, cz, 0, K, groundTop(cx, cz) + 0.3);
  T.box(-18, 19, -2, 0.9, -8.6, 8.6, '#9b9890'); T.gable(-10, 12, -7.4, 7.4, 0.9, 8.2, 15.4, lg, sl, 0.9);             // nave
  for (const [a0, a1] of [[-7.6, 0.2], [4.6, 11.4]]) { for (const s of [-1, 1]) { const b = s * 7.4; T.box(a0, a1, 0.9, 7.6, b, s * 10.2, l2); const am = (a0 + a1) / 2; T.t([a0, 7.6, s * 10.2], [a1, 7.6, s * 10.2], [am, 12.2, s * 10.2], lg); T.q([a0 - 0.7, 7.1, s * 10.9], [am, 12.5, s * 10.9], [am, 12.5, 0], [a0 - 0.7, 7.1, s * 4], sl); T.q([a1 + 0.7, 7.1, s * 10.9], [am, 12.5, s * 10.9], [am, 12.5, 0], [a1 + 0.7, 7.1, s * 4], s2); T.beam([a0 - 0.7, 7.1, s * 10.95], [am, 12.5, s * 10.95], 0.17, ye).beam([a1 + 0.7, 7.1, s * 10.95], [am, 12.5, s * 10.95], 0.17, ye); for (let q = 0; q < 3; q++) for (const yy of [2.2, 5]) T.box(am - 2.6 + q * 1.9, am - 1.3 + q * 1.9, yy, yy + 1.7, s * 10.2, s * 10.32, '#f0f2f0'); } }
  T.cone(12.2, 0, 0.9, 8, 6.4, 6.4, 8, l2, Math.PI / 8).cone(12.2, 0, 8, 13.6, 7.2, 0.2, 8, s2, Math.PI / 8);                                                     // choir
  for (let q = 0; q < 5; q++) for (const s of [-1, 1]) T.box(-9 + q * 0.9, -8.5 + q * 0.9, 3, 5.4, s * 7.4, s * 7.52, '#f0f2f0');
  for (let y = 1.6; y < 8; y += 0.75) for (const s of [-1, 1]) T.box(-10.1, 12.1, y, y + 0.16, s * 7.4, s * 7.46, l2);
  T.box(-17.2, -9.8, 0, 19.5, -3.7, 3.7, lg); for (let y = 1; y < 19; y += 0.8) T.box(-17.27, -9.73, y, y + 0.17, -3.77, 3.77, l2);                                     // tower
  T.box(-17.8, -9.2, 19.5, 22.6, -4.3, 4.3, '#7b5a35'); for (const s of [-1, 1]) for (let q = 0; q < 4; q++) T.box(-16.6 + q * 1.8, -15.3 + q * 1.8, 20.2, 21.9, s * 4.3, s * 4.4, '#2b1e16'); for (let q = 0; q < 4; q++) T.box(-17.9, -17.8, 20.2, 21.9, -3.3 + q * 1.8, -2 + q * 1.8, '#2b1e16');
  T.cone(-13.5, 0, 22.6, 27.2, 6.9, 2.4, 4, sl, Math.PI / 4).cone(-13.5, 0, 27.2, 29.6, 1.5, 1.5, 8, ye).cone(-13.5, 0, 29.6, 31, 2.3, 1.3, 8, s2).cone(-13.5, 0, 31, 45, 1.15, 0.12, 8, '#5b6266'); T.beam([-13.5, 45, 0], [-13.5, 47.6, 0], 0.09, ye).beam([-13.5, 46.6, -0.6], [-13.5, 46.6, 0.6], 0.08, ye);
  for (const s of [-1, 1]) T.box(-14.2, -12.8, 12, 14.6, s * 3.7, s * 3.82, '#f0f2f0'); T.box(-17.35, -17.2, 12, 14.6, -0.7, 0.7, '#f0f2f0');
  T.gable(-22, -17.2, -2.6, 2.6, 0, 3.6, 6.4, l2, sl, 0.5); T.box(-22.12, -22, 0.2, 3, -1, 1, '#e9e4d6'); T.beam([-22.5, 3.1, -3.1], [-22.5, 6.6, 0], 0.14, ye).beam([-22.5, 3.1, 3.1], [-22.5, 6.6, 0], 0.14, ye);
  for (let k = 0; k < 90; k++) { const x = 24126 + hash(k * 13) * 92, z = 2398 + hash(k * 17) * 104; if (x > 24130 && x < 24186 && z > 2426 && z < 2464 || Math.abs(z - 2443) < 3) continue; T.at(x, z, 0.02); T.box(-0.14, 0.14, 0.4, 1.35 + hash(k) * 0.5, -0.35, 0.35, k % 3 ? '#8d8f92' : '#4a4d51'); }
  for (let k = 0; k < 34; k++) { const e = k / 34 * 2; const [x, z] = k < 12 ? [24121 + (k % 2) * 2, 2398 + k * 9] : k < 24 ? [24128 + (k - 12) * 8, 2397 + (k % 2) * 2] : [24214, 2404 + (k - 24) * 10]; if (z > 2435 && z < 2452 && x < 24130) continue; (k % 3 ? birch : spruce)(T, x, z, 9 + hash(k * 9) * 5, k); }
  for (let k = 0; k < 18; k++) birch(T, 24022 + hash(k * 21) * 66, 2368 + hash(k * 23) * 58, 9 + hash(k) * 5, k);
  T.end(); RT.end(21);
}
/* Bringbusætra: a mountain summer farm beside the road: log houses with turf roofs, a store house on posts, a pole fence, cows,
   and the race's food station along the course */
function buildSeter() {
  const RT = kit(), T = kit(), lg = '#6a4a33', l2 = '#543a28', tf = '#7f9a4a', cx = 7622, cz = 5688, K = 1.7;
  T.lay([[7588, 5662], [7650, 5650], [7668, 5678], [7652, 5700], [7628, 5712], [7592, 5716], [7580, 5690]], '#93a85c', 0.5, 9);
  const log = (x, z, an, L, Wd, h, r) => { T.at(x, z, an, K); T.box(-L / 2, L / 2, -1.5, 0.45, -Wd / 2, Wd / 2, '#8f8c84'); T.gable(-L / 2, L / 2, -Wd / 2, Wd / 2, 0.45, h, h + r, lg, tf, 0.7); for (let y = 0.75; y < h; y += 0.42) { T.box(-L / 2 - 0.35, L / 2 + 0.35, y, y + 0.12, -Wd / 2 - 0.05, Wd / 2 + 0.05, l2); }
    for (const s of [-1, 1]) for (let q = 0; q < Math.floor(L / 3.2); q++) { const a = -L / 2 + 1.7 + q * 3; T.box(a - 0.62, a + 0.62, 1.35, 2.6, s * (Wd / 2 + 0.06), s * (Wd / 2 + 0.12), '#f7f4ec'); T.box(a - 0.45, a + 0.45, 1.5, 2.45, s * (Wd / 2 + 0.1), s * (Wd / 2 + 0.16), '#3d4c57'); } T.box(L / 2 + 0.05, L / 2 + 0.14, 0.5, 2.5, -0.55, 0.55, '#a33a2a'); T.box(-L * 0.2 - 0.45, -L * 0.2 + 0.45, h + r - 0.6, h + r + 1.2, -0.45, 0.45, '#8a857b', '#4c4a46');
    for (let q = 0; q < 26; q++) { const s = q % 2 ? 1 : -1, t = hash(q * 7 + L), a = (hash(q + L) - 0.5) * L; T.at(x, z, an, K); T.cone(a, s * Wd / 2 * (1 - t), h + r * t + 0.2, h + r * t + 0.75, 0.16, 0, 3, q % 4 ? '#93ad58' : '#e8dfa0'); } };
  log(7610, 5690, 0.25, 12, 6, 3.2, 2.1); log(7634, 5672, -0.9, 9, 5.2, 2.9, 1.9); log(7598, 5672, 1.35, 8, 5, 2.7, 1.8);
  T.at(7640, 5693, 0.5, K); for (const a of [-1.7, 1.7]) for (const b of [-1.5, 1.5]) T.cone(a, b, -0.5, 1.2, 0.3, 0.2, 5, l2); T.box(-2.2, 2.2, 1.2, 1.5, -2, 2, l2); T.gable(-2, 2, -1.8, 1.8, 1.5, 3.6, 4.9, '#5d3f2b', tf, 0.6); T.box(-2.5, 2.5, 3.0, 3.25, -2.3, 2.3, lg); T.box(2, 2.1, 1.6, 3.1, -0.4, 0.4, '#a33a2a');
  const pf = [[7584, 5662], [7612, 5652], [7650, 5650], [7664, 5672], [7656, 5690]]; for (let k = 0; k < pf.length - 1; k++) { const [a, b] = [pf[k], pf[k + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / 3.2), an = Math.atan2(b[1] - a[1], b[0] - a[0]); for (let q = 0; q < n; q++) { const f = (q + 0.5) / n; T.at(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, an, 1.5); T.beam([-0.9, 0, 0], [-0.75, 1.5, 0], 0.05, '#8b7a66'); for (let r = 0; r < 4; r++) T.beam([-1.5, 0.05 + r * 0.3, 0.05], [1.4, 0.75 + r * 0.3, 0.05], 0.045, r % 2 ? '#a3927c' : '#907f6b'); } }
  for (let k = 0; k < 6; k++) { const x = 7600 + k * 9 + hash(k) * 5, z = 5659 + hash(k * 3) * 6; T.at(x, z, hash(k * 5) * 6, 1.9); const c = k % 2 ? '#8a4a2c' : '#efe9df', d = k % 2 ? '#f2ede4' : '#2c2a29'; T.box(-0.85, 0.75, 0.62, 1.35, -0.3, 0.3, c); T.box(-0.3, 0.2, 0.75, 1.37, -0.32, 0.32, d); T.box(0.75, 1.2, 0.85, 1.35, -0.16, 0.16, c); for (const a of [-0.7, 0.6]) for (const b of [-0.22, 0.22]) T.box(a - 0.07, a + 0.07, 0, 0.65, b - 0.07, b + 0.07, c); }
  // the food station on the inside of the bend, clear of the course
  for (let k = 0; k < 4; k++) { const f = k / 3, x = 7655 - 34 * f, z = 5702 + 15 * f; tent(T, x, z, 2.7, 5.6, '#f6f8f9', k % 2 ? '#0b2546' : '#80ddff'); for (let q = 0; q < 3; q++) person(T, x - 2.5 + q * 2 + 1.5, z + 2.4, 1.2, k * 3 + q, 1.6); }
  feather(T, 7664, 5700, 0.5, 9, '#80ddff'); feather(T, 7614, 5722, 0.5, 9, '#0b2546'); flagNo(T, 7624, 5700, 13, 0.7, 1.5);
  RT.up(1.62); const C1 = [[7701, 5693], [7674, 5706], [7648, 5720], [7624, 5739], [7599, 5753]]; let n = 0; for (let k = 0; k < C1.length - 1; k++) { const [a, b] = [C1[k], C1[k + 1]], an = Math.atan2(b[1] - a[1], b[0] - a[0]); for (let q = 0; q < 6; q++) { const f = (q + hash(k * 7 + q)) / 6, s = (hash(k * 3 + q * 5) - 0.5) * 7; rider(RT, a[0] + (b[0] - a[0]) * f - Math.sin(an) * s, a[1] + (b[1] - a[1]) * f + Math.cos(an) * s, an, n++, 1.7); } }
  T.up(0); for (let k = 0; k < 26; k++) { const x = 7572 + hash(k * 31) * 104, z = 5628 + hash(k * 37) * 20; (k % 3 ? spruce : birch)(T, x, z, 13 + hash(k) * 8, k); }
  T.end(); RT.end(21);
}
/* Storåsen, 955 m, the top of the course: a cairn of flat stones, the sign, the flag, and riders coming over */
function buildSummit() {
  const RT = kit(), T = kit(), cx = -11560, cz = -872, y0 = groundTop(cx, cz); let n = 0;
  for (let l = 0; l < 15; l++) { const f = l / 14, R = 5.2 * (1 - Math.pow(f, 1.25)) + 0.7, m = Math.max(4, Math.round(R * 2.6)); for (let k = 0; k < m; k++) { const a = k / m * 6.2832 + l * 0.55 + hash(n) * 0.3, r = R * (0.72 + hash(n + 3) * 0.3), s = 0.95 + hash(n + 7) * 0.9, c = ['#8f8c85', '#7d7a74', '#a19e96', '#6e6b66', '#98917f'][Math.floor(hash(n + 11) * 5)]; T.at(cx + Math.cos(a) * r, cz + Math.sin(a) * r, a + 1.57 + (hash(n) - 0.5) * 0.5, 1, y0 - 0.4 + l * 0.72 + hash(n + 9) * 0.3); T.box(-s, s, 0, 0.8 + hash(n + 1) * 0.4, -0.95, 0.95, c, hash(n + 5) > 0.93 ? '#a9ad8c' : c); n++; } }
  T.at(cx, cz, 0.4, 1, y0 + 10.4).box(-0.9, 0.9, 0, 1, -0.7, 0.7, '#a19e96').cone(0, 0, 1, 2.7, 0.7, 0.2, 5, '#8f8c85');
  for (let k = 0; k < 46; k++) { const a = hash(k * 3) * 6.28, r = 7 + hash(k * 5) * 26, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (x < -11572) continue; const s = 0.4 + hash(k) * 1.1; T.at(x, z, a, s); T.cone(0, 0, -0.3, 0.7, 1.1, 0.55, 5, k % 3 ? '#96938b' : '#827f78', a).disc(0, 0, 0.7, 0.55, 5, k % 2 ? '#a9a698' : '#b5ba8c'); }
  flagNo(T, cx + 9, cz - 9, 17, 0.7, 1.9);
  T.at(-11572, -893, -1.2, 1.8); for (const b of [-2.3, 2.3]) T.cone(0, b, -0.5, 3.7, 0.16, 0.14, 6, '#6a4a33'); T.box(-0.12, 0.12, 1.7, 3.5, -2.8, 2.8, '#7b5637');
  const sg = canvasTex(512, 164, (g, w, h) => { g.fillStyle = '#7b5637'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(40,22,8,.25)'; for (let y = 0; y < h; y += 27) g.fillRect(0, y, w, 3); g.fillStyle = '#fbf6ea'; g.textAlign = 'center'; g.font = '700 66px Inter, Helvetica, Arial, sans-serif'; g.fillText('Storåsen', w / 2, 72); g.font = '600 50px Inter, Helvetica, Arial, sans-serif'; g.fillText('955 moh.', w / 2, 134); });
  for (const s of [-1, 1]) { const p = T.W(s * 0.14, 2.6, 0), mh = new THREE.Mesh(new THREE.PlaneGeometry(5.6 * 1.8, 1.8 * 1.8), LM_MAT({ map: sg, emissive: C('#ffffff'), emissiveMap: sg, emissiveIntensity: 0.55, side: THREE.FrontSide })); mh.position.set(...p); mh.rotation.y = Math.atan2(s * Math.cos(-1.2), s * Math.sin(-1.2)); scene.add(mh); }
  RT.up(1.62); const C1 = [[-11556, -970], [-11570, -933], [-11581, -895], [-11595, -857], [-11611, -820], [-11628, -784]]; n = 0; for (let k = 0; k < C1.length - 1; k++) { const [a, b] = [C1[k], C1[k + 1]], an = Math.atan2(b[1] - a[1], b[0] - a[0]); for (let q = 0; q < 5; q++) { const f = (q + hash(k * 7 + q)) / 5, s = (hash(k * 3 + q * 5) - 0.5) * 7; rider(RT, a[0] + (b[0] - a[0]) * f - Math.sin(an) * s, a[1] + (b[1] - a[1]) * f + Math.cos(an) * s, an, n++, 1.7); } }
  T.up(0); for (let k = 0; k < 9; k++) person(T, -11574 + hash(k) * 9, -878 + k * 3.1, Math.PI, k, 1.7);
  T.end(); RT.end(21);
}
/* Håkons Hall, the 1994 Olympic ice hall: two shells of silver shingles on a glass base, the larger one rising over the smaller in a
   white arched crest, a long roof wing, and a timber canopy on slanted struts round the entrance side */
function buildHakons(flat) {
  const T = kit(), R = ringOf(flat), cx = -24115.6, cz = 3552, gs = R.map((p) => groundTop(p[0], p[1])).sort((a, b) => a - b), y = gs[Math.floor(gs.length * 0.35)], S = [-0.4226, 0.9063], Q = [0.9063, 0.4226], CUT = -14;      // S: towards the canopy side, Q: across, away from the entrance
  const sq = R.map((p) => [(p[0] - cx) * S[0] + (p[1] - cz) * S[1], (p[0] - cx) * Q[0] + (p[1] - cz) * Q[1]]), W = (s, q, h) => [cx + S[0] * s + Q[0] * q, y + h, cz + S[1] * s + Q[1] * q];
  const reach = (q, dir) => { let best = CUT; for (let i = 0; i < sq.length; i++) { const a = sq[i], b = sq[(i + 1) % sq.length]; if ((a[1] - q) * (b[1] - q) > 0 || a[1] === b[1]) continue; const s = a[0] + (b[0] - a[0]) * (q - a[1]) / (b[1] - a[1]); if (dir > 0 ? s > best : s < best) best = s; } return best; };
  const qs = sq.map((p) => p[1]), q0 = Math.min(...qs) + 0.6, q1 = Math.max(...qs) - 0.6, qm = (q0 + q1) / 2, qr = (q1 - q0) / 2, A = (q) => Math.pow(Math.max(0, 1 - Math.pow(Math.abs((q - qm) / qr), 2.3)), 0.62);
  const big = (s, q) => 7.5 + 25 * A(q) * (1 - 0.86 * Math.pow(clamp((s - CUT) / Math.max(8, reach(q, 1) - CUT), 0, 1), 1.55)), small = (s, q) => 7.5 + 17.5 * A(q) * Math.sqrt(Math.max(0, 1 - Math.pow(clamp((CUT - s) / Math.max(6, CUT - reach(q, -1)), 0, 1), 2)));
  const NQ = 44, NS = 16, sil = ['#c0c6ca', '#bcc3c7', '#c3c9cc', '#b9c0c5'];
  for (const [f, dir] of [[big, 1], [small, -1]]) for (let i = 0; i < NQ; i++) { const a = q0 + (q1 - q0) * i / NQ, b = q0 + (q1 - q0) * (i + 1) / NQ, ra = reach(a, dir), rb = reach(b, dir); for (let j = 0; j < NS; j++) { const u = j / NS, v = (j + 1) / NS, sa = (t) => CUT + (ra - CUT) * t, sb = (t) => CUT + (rb - CUT) * t; T.quad(W(sa(u), a, f(sa(u), a)), W(sb(u), b, f(sb(u), b)), W(sb(v), b, f(sb(v), b)), W(sa(v), a, f(sa(v), a)), j % 4 === 3 ? '#a9b1b7' : sil[(i * 3 + j) % 4]); } }
  // the glass and concrete base under the shells
  const per = []; for (let i = 0; i < sq.length; i++) { const a = sq[i], b = sq[(i + 1) % sq.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 2.4)); for (let k = 0; k < n; k++) per.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
  const top = (p) => { const q = clamp(p[1], q0, q1); return (p[0] > CUT ? big(Math.min(p[0], reach(q, 1)), q) : small(Math.max(p[0], reach(q, -1)), q)) + 0.15; };
  for (let i = 0; i < per.length; i++) { const a = per[i], b = per[(i + 1) % per.length], g = i % 5 === 4 ? '#a7a69f' : i % 2 ? '#3d6073' : '#4a7186'; T.quad(W(a[0], a[1], -16), W(b[0], b[1], -16), W(b[0], b[1], top(b)), W(a[0], a[1], top(a)), g); if (i % 5 !== 4) { const m = [(a[0] + b[0]) / 2 * 1.004, (a[1] + b[1]) / 2 * 1.004]; T.bar(W(m[0], m[1], 0), W(m[0], m[1], 7), 0.14, '#e4e8ea'); } }
  // the terrace the hall stands on, with grass banks down to the ground
  { const o2 = per.map((p) => { const l = Math.hypot(...p), f = (d) => [p[0] + p[0] / l * d, p[1] + p[1] / l * d], a = f(17), e = f(33), w = W(...e, 0); return { i: f(-2), a, e: [w[0], groundTop(w[0], w[2]) - 0.6, w[2]] }; }); for (let i = 0; i < o2.length; i++) { const a = o2[i], b = o2[(i + 1) % o2.length], ya = Math.max(0, 0), pa = W(...a.a, ya), pb = W(...b.a, ya); T.quad(W(...a.i, 0), W(...b.i, 0), pb, pa, '#b7b1a5'); if (a.e[1] < y + 2 || b.e[1] < y + 2) T.quad(pa, pb, b.e, a.e, '#8a9b56'); } }
  // the crest: dark clerestory with white posts, the white arch, the wing
  for (let i = 0; i < NQ * 2; i++) { const a = q0 + (q1 - q0) * i / (NQ * 2), b = q0 + (q1 - q0) * (i + 1) / (NQ * 2), hb = big(CUT, a), hc = big(CUT, b); T.quad(W(CUT, a, small(CUT, a)), W(CUT, b, small(CUT, b)), W(CUT, b, hc), W(CUT, a, hb), i % 2 ? '#27353f' : '#e9ecec'); const e = 3.4, t = 1.1; T.quad(W(CUT - e, a, hb + t), W(CUT - e, b, hc + t), W(CUT + 2, b, hc + t), W(CUT + 2, a, hb + t), '#f4f5f3'); T.quad(W(CUT - e, a, hb), W(CUT - e, b, hc), W(CUT - e, b, hc + t), W(CUT - e, a, hb + t), '#ffffff'); T.quad(W(CUT - e, a, hb), W(CUT - e, b, hc), W(CUT, b, hc), W(CUT, a, hb), '#c08a52'); T.quad(W(CUT + 2, a, hb - 0.4), W(CUT + 2, b, hc - 0.4), W(CUT + 2, b, hc + t), W(CUT + 2, a, hb + t), '#e4e7e7'); }
  const wg = (s) => big(CUT, qm) + 3.9 - Math.pow(Math.max(0, s - CUT) / 62, 1.6) * 12; for (let k = 0; k < 14; k++) { const s = CUT - 9 + k * 4.2, t = s + 4.2, w = 6.4 - k * 0.12, a = wg(s), b = wg(t); T.quad(W(s, qm - w, a), W(t, qm - w, b), W(t, qm + w, b), W(s, qm + w, a), '#f6f7f5'); T.quad(W(s, qm - w, a - 1), W(t, qm - w, b - 1), W(t, qm + w, b - 1), W(s, qm + w, a - 1), '#c08a52'); for (const d of [-1, 1]) { T.quad(W(s, qm + d * w, a - 1), W(t, qm + d * w, b - 1), W(t, qm + d * w, b), W(s, qm + d * w, a), '#e8eaea'); if (k > 1 && k % 2) T.bar(W(s, qm + d * (w - 1), a - 1), W(s + 2, qm + d * (w + 3), big(Math.max(CUT, s + 2), qm)), 0.28, '#c08a52'); } }
  // the canopy
  const can = per.filter((p) => p[0] > -8 && p[1] < 34), outw = (p, d) => { const l = Math.hypot(...p); return [p[0] + p[0] / l * d, p[1] + p[1] / l * d]; };
  for (let i = 0; i < can.length - 1; i++) { const a = can[i], b = can[i + 1]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 6) continue; const c = outw(a, 15), d = outw(b, 15), e = outw(a, -1), f = outw(b, -1); T.quad(W(...e, 8.4), W(...f, 8.4), W(...d, 10.6), W(...c, 10.6), '#8d949a'); T.quad(W(...e, 7.8), W(...f, 7.8), W(...d, 10), W(...c, 10), i % 2 ? '#c58f57' : '#b37d47'); T.quad(W(...c, 10), W(...d, 10), W(...d, 10.6), W(...c, 10.6), '#a8703c');
    if (i % 4 === 0) { const g = outw(a, 6.5), l = Math.max(0, i - 2), r = Math.min(can.length - 1, i + 2); T.bar(W(...g, -15), W(...g, 1.6), 0.75, '#a7a69f'); for (const k of [l, r]) if (Math.hypot(can[k][0] - a[0], can[k][1] - a[1]) < 9) T.bar(W(...g, 1.6), W(...outw(can[k], 13), 10), 0.24, '#b37d47').bar(W(...g, 1.6), W(...outw(can[k], 1.5), 8), 0.24, '#b37d47'); } }
  // the stone and wood column on the forecourt
  { const p = W(6, qm - qr - 11, 0); T.at(p[0], p[2], 0.6, 1, y); for (const [a, b, h] of [[-2.4, 0, 6], [2.3, 0.6, 5], [0, -2.2, 7]]) T.box(a - 1.1, a + 1.1, 0, h, b - 0.8, b + 0.8, '#8b8d8c'); T.box(-0.8, 0.8, 0, 21, -0.8, 0.8, '#cbb48e'); for (let k = 0; k < 24; k++) T.box(-1.05, 1.05, 5 + k * 0.66, 5.3 + k * 0.66, -1.05, 1.05, '#b79d75'); }
  T.end();
}
/* The finish beside the hall: arch, barriers, the last riders, crowd and tents */
function buildFinish() {
  const RT = kit(), T = kit(), L = [[-24110, 3685], [-24118, 3682], [-24128, 3671], [-24136.6, 3658.1]], a = Math.atan2(3658.1 - 3671, -24136.6 + 24128), c = Math.cos(a), s = Math.sin(a), P = (d, b) => [-24136.6 + c * d - s * b, 3658.1 + s * d + c * b];
  T.lay([P(-23, -10), P(27, -10), P(27, 12), P(-23, 12)], '#b9b3a5', 1.75, 5); T.up(1.8); arch(T, ...P(1, 0), a, 6.4, 7.6);
  T.at(...P(-1, 0), a); for (let q = 0; q < 12; q++) for (let v = 0; v < 2; v++) T.q([v * 0.7, 1.05, -5.4 + q * 0.9], [v * 0.7 + 0.7, 1.05, -5.4 + q * 0.9], [v * 0.7 + 0.7, 1.05, -4.5 + q * 0.9], [v * 0.7, 1.05, -4.5 + q * 0.9], (q + v) % 2 ? '#15181b' : '#ffffff');
  for (const b of [-6, 6]) { fence(T, ...P(-20, b), ...P(-1, b)); fence(T, ...P(3, b), ...P(24, b)); for (let k = 0; k < 40; k++) person(T, ...P(-20 + hash(k * 3 + b) * 44, b + Math.sign(b) * (0.9 + hash(k * 7) * 2.4)), a - Math.sign(b) * 1.57, k); for (const d of [-16, -5, 8, 18]) feather(T, ...P(d, b * 1.12), a + (b > 0 ? 1.5 : -1.5), 6.5, d % 2 ? '#0b2546' : '#80ddff'); }
  RT.up(1.95); let n = 0; for (let k = 0; k < 7; k++) rider(RT, ...P(-15 + k * 2.6 + hash(k) * 2, (hash(k * 5) - 0.5) * 7), a, n++); for (let k = 0; k < 8; k++) rider(RT, ...P(6 + k * 2.1, (hash(k * 9) - 0.5) * 8), a + (hash(k) - 0.5) * 0.7, n++);
  T.up(0.8); for (let k = 0; k < 5; k++) tent(T, ...P(2 + k * 6, 15), a, 4.6, '#f6f8f9', k % 2 ? '#0b2546' : '#80ddff'); flagNo(T, ...P(4, -10.5), 11, 0.6); flagNo(T, ...P(12, -10.5), 11, 0.6); T.end(); RT.end(21);
}
/* Lysgårdsbakkene, the 1994 Olympic ski jumps: both hills lie on the slope (HS138 and HS100, on their real axes), green matting between
   timber fences, concrete inruns, stands round a horseshoe arena, the judges' tower, stairs, chairlift, floodlights and the lattice mast */
function buildJumps() {
  const T = kit(), GR = ['#2f7f5e', '#338765', '#2b7857'], wood = '#9a7044', con = '#a9a9a4';
  T.lay([[-23150, 3266], [-23162, 3240], [-23268, 3294], [-23338, 3318], [-23398, 3326], [-23440, 3318], [-23464, 3330], [-23492, 3366], [-23507, 3396], [-23509, 3426], [-23497, 3458], [-23470, 3478], [-23440, 3484], [-23412, 3480], [-23388, 3480], [-23352, 3486], [-23312, 3412], [-23296, 3378], [-23268, 3360], [-23184, 3320]], '#8a9a58', 1.1, 5.5);
  T.lay([[-23388, 3376], [-23420, 3372], [-23462, 3384], [-23484, 3396], [-23490, 3414], [-23478, 3440], [-23462, 3458], [-23436, 3462], [-23412, 3444], [-23400, 3424]], '#97a861', 1.35, 5.5); T.lay([[-23462, 3384], [-23484, 3396], [-23490, 3416], [-23480, 3438], [-23466, 3434], [-23462, 3410]], '#a3a39d', 1.5, 5);
  const hill = (top, tk, end, wn, ws, K, len) => {
    const L = Math.hypot(end[0] - tk[0], end[1] - tk[1]), ux = (end[0] - tk[0]) / L, uz = (end[1] - tk[1]) / L, vx = -uz, vz = ux, at = (s, v) => [tk[0] + ux * s + vx * v, tk[1] + uz * s + vz * v], st = 4, n = Math.round(len / st), Y = [], wN = (s) => wn(clamp(s / len, 0, 1)), wS = (s) => ws(clamp(s / len, 0, 1));
    for (let i = 0; i <= n; i++) { const s = i * st; let m = -1e9; for (let v = -wS(s); v <= wN(s); v += 3) m = Math.max(m, groundTop(...at(s, v))); Y.push(m + lerp(3.6, 2.5, Math.min(1, s / 130))); }
    let Z = Y.slice(); for (let k = 0; k < 10; k++) Z = Z.map((v, i) => (i && i < n ? (Z[i - 1] + 2 * v + Z[i + 1]) / 4 : v)); Z = Z.map((v, i) => Math.max(v, Y[i] - 0.7));
    const p = (i, v, d = 0) => { const [x, z] = at(i * st, v); return [x, Z[i] + d, z]; };
    for (let i = 0; i < n; i++) { const s = i * st, t = s + st, a = -wS(s), b = wN(s), c = -wS(t), d = wN(t), m = 5; for (let k = 0; k < m; k++) T.quad(p(i, lerp(a, b, k / m)), p(i, lerp(a, b, (k + 1) / m)), p(i + 1, lerp(c, d, (k + 1) / m)), p(i + 1, lerp(c, d, k / m)), GR[(i + k * 2) % 3]);
      for (const [q, r, o] of [[a, c, -1], [b, d, 1]]) { const g = (i2, v) => { const [x, z] = at(i2 * st, v + o * 0.4); return [x, groundTop(x, z) - 2, z]; }, h = s < K + 20 ? 1.7 : 1.1; T.quad(g(i, q), g(i + 1, r), p(i + 1, r + o * 0.4, h), p(i, q + o * 0.4, h), wood); T.quad(p(i, q, 0), p(i + 1, r, 0), p(i + 1, r, h), p(i, q, h), '#b98a57'); T.quad(p(i, q, h), p(i + 1, r, h), p(i + 1, r + o * 0.4, h), p(i, q + o * 0.4, h), '#d9c09a'); } }
    const line = (s, v0, v1, w, c) => { const i = s / st, a = Math.floor(i), f = i - a, yy = (q) => { const e = q / st, k = Math.min(n - 1, Math.floor(e)); return lerp(Z[k], Z[k + 1], e - k) + 0.22; }, A2 = at(s, v0), B2 = at(s, v1), C3 = at(s + w, v1), D2 = at(s + w, v0); T.quad([A2[0], yy(s), A2[1]], [B2[0], yy(s), B2[1]], [C3[0], yy(s + w), C3[1]], [D2[0], yy(s + w), D2[1]], c); };
    for (let s = K * 0.5; s < K * 1.12; s += K * 0.082) { const m = (wN(s) - wS(s)) / 2; line(s, m - 5, m + 5, 0.75, '#f7f7f3'); }
    for (let s = K * 0.72; s < K * 1.08; s += 2) for (const [v, o] of [[-wS(s), 1], [wN(s), -1]]) line(s, v + o * 0.5, v + o * 1.5, 2, s < K * 0.9 ? '#2d62b8' : '#c8372d');
    line(K, -wS(K) + 1.5, wN(K) - 1.5, 1, '#c8372d'); line(Math.min(len - 6, K * 1.42), -wS(len) + 2, wN(len) - 2, 1, '#f7f7f3');
    // the inrun, a concrete trough down to the take-off table
    const I = Math.hypot(tk[0] - top[0], tk[1] - top[1]), ix = (tk[0] - top[0]) / I, iz = (tk[1] - top[1]) / I, m = 26, hw = 3.9, xz = (t, v) => [top[0] + ix * I * t - iz * v, top[1] + iz * I * t + ix * v];
    let F = []; for (let i = 0; i <= m; i++) { const t = i / m; let g = -1e9; for (const v of [-4.6, 0, 4.6]) g = Math.max(g, groundTop(...xz(t, v))); F.push(g + 3.2 + 5.5 * Math.pow(1 - t, 1.6)); }
    const F0 = F.slice(); F[m] = Math.max(F[m], Z[0] + 3); for (let k = 0; k < 14; k++) F = F.map((v, i) => (i && i < m ? (F[i - 1] + 2 * v + F[i + 1]) / 4 : v)); F = F.map((v, i) => Math.max(v, F0[i] - 1.4));
    const iy = (t) => { const e = clamp(t, 0, 1) * m, k = Math.min(m - 1, Math.floor(e)); return lerp(F[k], F[k + 1], e - k); }, ip = (t, v, d = 0) => { const q = xz(t, v); return [q[0], iy(t) + d, q[1]]; };
    for (let i = 0; i < m; i++) { const a = i / m, b = (i + 1) / m; for (const [v0, v1, c] of [[-hw, -1.5, '#dfe4e4'], [-1.5, 1.5, '#3f9a72'], [1.5, hw, '#dfe4e4']]) T.quad(ip(a, v0), ip(a, v1), ip(b, v1), ip(b, v0), c); for (const v of [-0.55, 0.55]) T.quad(ip(a, v - 0.16, 0.12), ip(a, v + 0.16, 0.12), ip(b, v + 0.16, 0.12), ip(b, v - 0.16, 0.12), '#f4f7f7');
      for (const v of [-hw, hw]) { const o = Math.sign(v) * 0.5; T.quad(ip(a, v, 0), ip(b, v, 0), ip(b, v, 1.5), ip(a, v, 1.5), '#c9cdcb'); T.quad(ip(a, v + o, -1.6), ip(b, v + o, -1.6), ip(b, v + o, 1.5), ip(a, v + o, 1.5), con); T.quad(ip(a, v, 1.5), ip(b, v, 1.5), ip(b, v + o, 1.5), ip(a, v + o, 1.5), '#e6e8e5'); }
      T.quad(ip(a, -hw - 0.5, -1.6), ip(a, hw + 0.5, -1.6), ip(b, hw + 0.5, -1.6), ip(b, -hw - 0.5, -1.6), '#7f807c');
      if (i % 3 === 0) for (const v of [-2.8, 2.8]) { const q = ip(a, v, -1.5), g = groundTop(q[0], q[2]) - 1; if (q[1] - g > 1) T.bar([q[0], g, q[2]], q, 0.55, '#b4b4ae'); }
      if (i % 2 === 0) { const s = ip(a, hw + 0.4, 1.5), e = ip(a, hw + 0.4, 3.2); T.bar(s, e, 0.07, '#6e7579'); } }
    { const q = ip(1, 0, 0); T.at(q[0], q[2], Math.atan2(iz, ix), 1, q[1]); T.box(-3, 0.4, -9, 0.02, -hw - 0.5, hw + 0.5, con); }
    T.at(top[0], top[1], Math.atan2(iz, ix), 1, groundTop(...top) - 2); T.box(-13, 0.5, 0, 9.6, -6, 6, '#b1b1ac', '#8d8f8c'); T.box(-12, -3, 9.6, 13.4, -5.2, 5.2, '#5b7685'); for (let k = 0; k < 5; k++) for (const s of [-1, 1]) T.box(-12 + k * 2.2, -11.7 + k * 2.2, 9.6, 13.4, s * 5.2, s * 5.32, '#e9ecec'); T.box(-13.6, -1.6, 13.4, 14.2, -6.4, 6.4, '#4c5459'); T.box(-1.5, 0.4, 12.4, 13, -6, 6, '#e9ecec');
    for (let k = 0; k < 7; k++) { const s = 14 + k * 24; if (s > len - 10) break; for (const [v, o] of [[wN(s) + 5, 1], [-wS(s) - 5, -1]]) { if (o === (K > 110 ? -1 : 1)) continue; const [x, z] = at(s, v); T.at(x, z, Math.atan2(vz, vx)); T.cone(0, 0, 0, 15, 0.22, 0.14, 6, '#cfd4d6'); T.box(-1.1, 1.1, 15, 16.4, -0.5, 0.5, '#f4f6f6'); } }
  };
  hill([-23174, 3262], [-23262, 3308.5], [-23479, 3427.5], (t) => 6 + 9 * Math.min(1, t * 1.7) + 9 * Math.max(0, t - 0.55) * 2, (t) => 6 + 5.6 * Math.min(1, t * 2.4), 123, 206);
  hill([-23207, 3307], [-23274, 3343.5], [-23468, 3447.5], (t) => 5 + 6.4 * Math.min(1, t * 2.4), (t) => 5 + 7 * Math.min(1, t * 1.7) + 8 * Math.max(0, t - 0.55) * 2, 90, 176);
  // the stands: rows of benches between an inner and an outer line
  const walk = (L, n) => { const d = [0]; for (let i = 1; i < L.length; i++) d.push(d[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1])); return Array.from({ length: n + 1 }, (_, k) => { const s = d[d.length - 1] * k / n; let i = 1; while (i < L.length - 1 && d[i] < s) i++; const f = (s - d[i - 1]) / (d[i] - d[i - 1] || 1); return [L[i - 1][0] + (L[i][0] - L[i - 1][0]) * f, L[i - 1][1] + (L[i][1] - L[i - 1][1]) * f]; }); };
  const stand = (A2, B2, rows, rise, seed) => { const n = 14, a = walk(A2, n), b = walk(B2, n), pt = (i, r) => [a[i][0] + (b[i][0] - a[i][0]) * r, a[i][1] + (b[i][1] - a[i][1]) * r], hy = []; for (let r = 0; r <= rows; r++) { let m = 0; for (let i = 0; i <= n; i++) m = Math.max(m, groundTop(...pt(i, r / rows))); hy.push(rise ? null : m); }
    const Yc = a.map((_, i) => { const o = []; let y0 = groundTop(...pt(i, 0)) + 1.9; for (let r = 0; r <= rows; r++) { const g = Math.max(groundTop(...pt(i, r / rows)), groundTop(...pt(i, Math.min(1, (r + 1) / rows)))) + 1.7; y0 = r ? Math.max(y0 + (rise || 0.35), g) : Math.max(y0, g); o.push(y0); } return o; }), y = (i, r) => Yc[i][r];
    for (let i = 0; i < n; i++) for (let r = 0; r < rows; r++) { const p = pt(i, r / rows), q = pt(i + 1, r / rows), u = pt(i + 1, (r + 1) / rows), v = pt(i, (r + 1) / rows), A = y(i, r), B = y(i + 1, r), a2 = y(i, r + 1), b2 = y(i + 1, r + 1); T.quad([p[0], A, p[1]], [q[0], B, q[1]], [u[0], B, u[1]], [v[0], A, v[1]], r % 2 ? '#8f8f88' : '#aaa9a1'); T.quad([v[0], A, v[1]], [u[0], B, u[1]], [u[0], b2, u[1]], [v[0], a2, v[1]], '#6a6b66'); if (i % 5 === 0 && i) T.quad([p[0], A + 0.2, p[1]], [lerp(p[0], q[0], 0.14), A + 0.2, lerp(p[1], q[1], 0.14)], [lerp(v[0], u[0], 0.14), a2 + 0.2, lerp(v[1], u[1], 0.14)], [v[0], a2 + 0.2, v[1]], '#dcdcd6'); }
    for (const i of [0, n]) for (let r = 0; r < rows; r++) { const p = pt(i, r / rows), v = pt(i, (r + 1) / rows); T.quad([p[0], groundTop(...p) - 1, p[1]], [v[0], groundTop(...v) - 1, v[1]], [v[0], y(i, r), v[1]], [p[0], y(i, r), p[1]], '#8a8b86'); }
    for (let i = 0; i < n; i++) { const p = pt(i, 1), q = pt(i + 1, 1), t = (y(i, rows) + y(i + 1, rows)) / 2 + 1; T.quad([p[0], groundTop(...p) - 2, p[1]], [q[0], groundTop(...q) - 2, q[1]], [q[0], t, q[1]], [p[0], t, p[1]], '#8a8b86'); const e = pt(i, 0), f = pt(i + 1, 0), z = (y(i, 0) + y(i + 1, 0)) / 2; T.quad([e[0], groundTop(...e) - 1, e[1]], [f[0], groundTop(...f) - 1, f[1]], [f[0], z + 0.9, f[1]], [e[0], z + 0.9, e[1]], ['#0b2546', '#f4f6f7', '#80ddff', '#f4f6f7'][(i + seed) % 4]); } };
  stand([[-23433, 3378], [-23449, 3375], [-23467, 3379]], [[-23421, 3365], [-23434, 3360], [-23449, 3358], [-23462, 3360], [-23476, 3365]], 9, 0.5, 0);
  stand([[-23475, 3385], [-23483, 3391], [-23488, 3398], [-23493, 3408], [-23494, 3413]], [[-23483, 3371], [-23491, 3378], [-23499, 3389], [-23505, 3402], [-23506, 3416]], 7, 0.5, 1);
  stand([[-23402, 3429], [-23406, 3443], [-23414, 3454], [-23423, 3462]], [[-23384, 3421], [-23387, 3441], [-23395, 3457], [-23413, 3475]], 10, 0.5, 2);
  stand([[-23430, 3465], [-23443, 3469], [-23459, 3468], [-23465, 3466]], [[-23422, 3477], [-23440, 3481], [-23462, 3480], [-23477, 3475]], 6, 0.5, 3);
  stand([[-23378, 3420], [-23379, 3437], [-23385, 3454], [-23395, 3469]], [[-23314, 3386], [-23317, 3405], [-23344, 3431], [-23350, 3452], [-23366, 3481]], 22, 0, 0);
  stand([[-23406, 3362], [-23426, 3353], [-23443, 3350], [-23460, 3351]], [[-23342, 3329], [-23360, 3322], [-23399, 3332], [-23439, 3322], [-23457, 3326]], 16, 0, 1);
  // the judges' tower
  T.at(-23299, 3392, Math.atan2(0.481, -0.877)); T.box(-4, 4, -4, 27, -3.4, 3.4, '#8d8f8c', '#5b6064'); T.box(-9, 5, 17, 25, -9.5, -3.4, '#c9ccca', '#5b6064'); T.box(-9.2, -9, 19, 23.4, -9.2, -3.7, '#3d5a6b'); T.box(-8.8, 4.8, 19, 23.4, -9.7, -9.5, '#3d5a6b'); for (let k = 0; k < 8; k++) T.box(-8.8 + k * 1.9, -8.6 + k * 1.9, 19, 23.4, -9.85, -9.7, '#eef0ef'); T.box(-7, 3, 9, 14.6, -7.6, -3.4, '#b7bab8', '#5b6064'); T.box(-6.8, 2.8, 10.2, 13.4, -7.8, -7.6, '#3d5a6b'); for (const a of [-7.5, 3.5]) T.beam([a, 0, -8.4], [a, 17, -8.4], 0.35, '#767b7e'); T.box(-1, 1, 27, 33, -1, 1, '#8d8f8c'); T.beam([0, 33, 0], [0, 41, 0], 0.15, '#d8dcde');
  // the press building beside the arena
  { const r = [[-23333, 3447], [-23343, 3445], [-23356, 3478], [-23342, 3495], [-23330, 3524], [-23328, 3500], [-23338, 3476]], y = Math.min(...r.map((p) => groundTop(...p))); T.ring(r, y - 2, y + 13, '#d5d8d6', '#7b8184'); T.ring(r.map((p) => [p[0] - 0.25, p[1]]), y + 7, y + 9.6, '#45606f'); T.ring(r.map((p) => [p[0] - 0.25, p[1]]), y + 2.4, y + 4.8, '#45606f'); }
  // the 936 steps beside the large hill, and the stairs by the small one
  const stairs = (L, w) => { for (let i = 0; i < L.length - 1; i++) { const [a, b] = [L[i], L[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / 2.4), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l; for (let k = 0; k < n; k++) { const s = k * l / n, e = (k + 1) * l / n, P2 = (t, v) => { const x = a[0] + dx * t - dz * v, z = a[1] + dz * t + dx * v; return [x, z]; }, y = groundTop(...P2(s, 0)) + 1.7; T.quad([P2(s, -w)[0], y, P2(s, -w)[1]], [P2(s, w)[0], y, P2(s, w)[1]], [P2(e, w)[0], groundTop(...P2(e, 0)) + 1.7, P2(e, w)[1]], [P2(e, -w)[0], groundTop(...P2(e, 0)) + 1.7, P2(e, -w)[1]], k % 2 ? '#c9b48f' : '#ab9570'); if (k % 3 === 0) for (const v of [-w, w]) { const q = P2(s, v); T.bar([q[0], y - 2.6, q[1]], [q[0], y + 1.3, q[1]], 0.09, '#8b9296'); } } } };
  stairs([[-23150, 3261], [-23189, 3281.5], [-23253, 3315]].map((p) => [p[0] + 7.6, p[1] + 13.8]).slice(0, 2), 1.6); stairs([[-23272, 3294], [-23297, 3307], [-23330, 3322]], 1.7); stairs([[-23196, 3322], [-23272, 3362], [-23308, 3379]], 1.5);
  // the chairlift on its real line
  const lift = [[-23427, 3379 - 34], [-23282, 3299 - 14], [-23218, 3264 - 8], [-23183, 3244 - 6], [-23144, 3223], [-23112, 3206]], hs = lift.map((p, i) => [p[0], groundTop(...p) + (i && i < 5 ? 11 : 5), p[1]]); for (let i = 0; i < hs.length; i++) { const h = hs[i], g = groundTop(h[0], h[2]); T.at(h[0], h[2], Math.atan2(-0.48, 0.877), 1, g); if (i && i < 5) { T.cone(0, 0, -1, 11.4, 0.55, 0.4, 7, '#d8dcde'); T.box(-0.4, 0.4, 10.8, 11.5, -3.2, 3.2, '#5f686e'); } else { T.box(-4, 4, 0, 5.4, -3.6, 3.6, '#a5492f', '#4b5257'); } if (i < hs.length - 1) { const k = hs[i + 1], l = Math.hypot(k[0] - h[0], k[2] - h[2]), nx = -(k[2] - h[2]) / l * 2.8, nz = (k[0] - h[0]) / l * 2.8, sg = 8, f = (t, v) => [h[0] + (k[0] - h[0]) * t + nx * v, h[1] + (k[1] - h[1]) * t - Math.sin(t * Math.PI) * l * 0.03, h[2] + (k[2] - h[2]) * t + nz * v]; for (const v of [-1, 1]) { for (let q = 0; q < sg; q++) T.bar(f(q / sg, v), f((q + 1) / sg, v), 0.07, '#3b4043'); for (let q = 0; q < Math.floor(l / 18); q++) { const p = f((q + 0.5) / Math.floor(l / 18), v); T.bar(p, [p[0], p[1] - 2.8, p[2]], 0.06, '#5f686e'); T.at(p[0], p[2], Math.atan2(-0.48, 0.877), 1, p[1] - 3.6); T.box(-0.3, 0.3, 0, 0.2, -1, 1, '#1f2a33').box(-0.35, -0.2, 0.2, 1, -1, 1, '#1e9bd7'); } } } }
  // the white lattice mast, the scoreboard, floodlight masts
  const mast = (x, z, h, w, c) => { T.at(x, z, 0.5); const q = (y) => w * (1 - 0.35 * y / h), n = Math.round(h / 4.2); for (let i = 0; i < n; i++) { const a = h * i / n, b = h * (i + 1) / n; for (let k = 0; k < 4; k++) { const s = [[-1, -1], [1, -1], [1, 1], [-1, 1]], e = s[k], f = s[(k + 1) % 4]; T.beam([e[0] * q(a), a, e[1] * q(a)], [e[0] * q(b), b, e[1] * q(b)], 0.16, c).beam([e[0] * q(a), a, e[1] * q(a)], [f[0] * q(b), b, f[1] * q(b)], 0.09, c).beam([e[0] * q(b), b, e[1] * q(b)], [f[0] * q(b), b, f[1] * q(b)], 0.09, c); } } return T; };
  mast(-23486, 3434, 44, 1.6, '#f4f6f6'); T.box(-2.4, 2.4, 44, 45, -2.4, 2.4, '#e4e8e9').cone(0, 0, 45, 47.4, 1.2, 2.6, 8, '#cfd4d6'); mast(-23404, 3314, 38, 1.2, '#d5dadd'); T.box(-0.5, 0.5, 36, 42, -3.4, 3.4, '#eef1f2'); mast(-23340, 3432, 38, 1.2, '#d5dadd'); T.box(-0.5, 0.5, 36, 42, -3.4, 3.4, '#eef1f2');
  T.at(-23428, 3318, Math.atan2(0.75, -0.3)); T.beam([0, 0, -4], [0, 8, -4], 0.3, '#5f686e').beam([0, 0, 4], [0, 8, 4], 0.3, '#5f686e'); T.box(-0.6, 0.6, 6, 13, -7, 7, '#1d262c'); T.box(0.6, 0.7, 6.6, 12.4, -6.4, 6.4, '#26343d'); for (let k = 0; k < 4; k++) T.box(0.7, 0.8, 7.2 + k * 1.25, 7.8 + k * 1.25, -5.6, 1 + (k * 7 % 5), '#f4c531');
  // spruce along both sides of the hill
  for (let k = 0; k < 230; k++) { const s = -30 + hash(k * 3) * 330, sd = k % 2 ? 1 : -1, v = sd > 0 ? 46 + hash(k * 7) * 46 : -64 - hash(k * 7) * 50, x = -23160 - 0.877 * s - 0.481 * v, z = 3262 + 0.481 * s - 0.877 * v; if (sd > 0 ? s > 226 : s > 128) continue; spruce(T, x, z, 13 + hash(k) * 10, k); }
  T.end();
}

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
function liftAt(x, z) {
  if (!ODINS) return terrainH(x, z);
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
function buildRibbon(tunnel, lap2) {      // one band, constant width, edges turned over ~50 m so it never twists; teal on lap 1, navy on lap 2
  const n = R.n, W = 6.5, S = 6;
  const pos = new Float32Array(n * 6), dist = new Float32Array(n * 2), side = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - S), b = Math.min(n - 1, i + S);
    let dx = R.x[b] - R.x[a], dz = R.z[b] - R.z[a]; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    const y = 1.6 + liftAt(R.x[i], R.z[i]);          // rides up over Odins Bro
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
  g.setIndex(mk((d) => !inTun(d)));
  const uni = { uReveal: { value: 1e9 }, uBlue: { value: C(PAL.blue) }, uNavy: { value: C(PAL.navy) }, uLap: { value: lap2 }, uGrey: { value: C('#8f8b86') } };
  const mat = (tun, dash = tun ? 2 : 0) => new THREE.ShaderMaterial({   // dash 0: the coloured band only, 1: the grey dashes only, 2: both
    side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -12, polygonOffsetUnits: -12, depthWrite: false, depthTest: !tun, transparent: tun,
    uniforms: uni,
    vertexShader: `attribute float aDist; attribute float aSide; varying float vD; varying float vS;
      void main(){ vD = aDist; vS = aSide; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform float uReveal; uniform vec3 uBlue; uniform vec3 uNavy; uniform float uLap; uniform vec3 uGrey; varying float vD; varying float vS;
      void main(){
        vec3 col = vD > uLap ? uNavy : uBlue;
        if (vD > uReveal) { ${dash === 0 ? 'discard;' : ''} if (abs(vS) > 0.55 || fract(vD / 36.0) > 0.5) discard; gl_FragColor = vec4(uGrey, ${tun ? '0.55' : '1.0'}); }
        else { ${dash === 1 ? 'discard;' : ''} float edge = smoothstep(1.0, 0.9, abs(vS)); ${tun ? 'if (fract(vD / 14.0) > 0.6) discard;' : ''} gl_FragColor = vec4(col * (0.92 + 0.08 * edge), ${tun ? '0.8' : '1.0'}); }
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
function buildStartArch() { }     // the start and finish arches are part of the hand-built places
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
/* a closed or long hidden page gives its memory back at once; coming back loads it again */
let GONE = false;
function release() { if (GONE) return; GONE = true; try { scene.traverse((o) => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) { m.map?.dispose(); m.dispose(); } }); sun.shadow.map?.dispose(); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.width = renderer.domElement.height = 1; } catch { /* never mind */ } }
addEventListener('pagehide', release); addEventListener('pageshow', (e) => { if (e.persisted && GONE) location.reload(); });
{ let nap = 0; document.addEventListener('visibilitychange', () => { clearTimeout(nap); if (document.hidden) nap = setTimeout(() => { if (document.hidden) release(); }, 3e5); else if (GONE) location.reload(); }); }
document.addEventListener('webglcontextlost', (e) => { if (GONE) return; e.preventDefault(); const again = () => { if (document.hidden) return; let t = 0; try { t = +sessionStorage.getItem('rv-lost') || 0; sessionStorage.setItem('rv-lost', Date.now()); } catch { return; } if (Date.now() - t > 1e4) location.reload(); }; again(); document.addEventListener('visibilitychange', again); }, true);
const camPos = new THREE.Vector3(), camTgt = new THREE.Vector3(), wantPos = new THREE.Vector3(), wantTgt = new THREE.Vector3();
let userYaw = 0, userPitch = 0, userZoom = 1, yawGoal = 0, pitchGoal = 0, zoomGoal = 1, CENTER = [0, 0], SPAN = 6000;
function overview(angle = 0, dist = 1) {
  const az = 0.55 + angle, D = SPAN * 0.62 * dist;
  wantTgt.set(CENTER[0], 0, CENTER[1]);
  wantPos.set(CENTER[0] - Math.sin(az) * D, D * 0.72, CENTER[1] + Math.cos(az) * D);
}
/* the title: close to one landmark, drifting a little; the way to the start is one timed flight, up and over, whatever the distance */
const HERO = { key: 'hakons', x: -23385, z: 3378, az: 233, el: 10, dist: 335, dy: 32, phone: 1.55, sx: 0.2 }; window.__HERO = HERO;
let FLY = null; const LASTW = new THREE.Vector3();
function heroPose(now) {
  const o = DW.find((q) => q.key === HERO.key) || { x: 0, z: 0, ty: 0 }, x = HERO.x ?? o.x, z = HERO.z ?? o.z, a = (HERO.az + Math.sin(now * 0.00012) * 3) * Math.PI / 180, e = HERO.el * Math.PI / 180, W = innerWidth / innerHeight, D = HERO.dist * (W < 1 ? HERO.phone || 1.5 : 1), y = liftAt(x, z) + (HERO.dy ?? o.ty);
  wantTgt.set(x, y, z); wantPos.set(x + Math.sin(a) * Math.cos(e) * D, y + Math.sin(e) * D, z - Math.cos(a) * Math.cos(e) * D);
}
let START_SHOT = false;     // the close view of the start: no marker disc or light beam in front of the arch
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
function startPose(P, Tg) {    // the opening shot of the course: over the start pens, the arch and Åmot church behind it
  const W = innerWidth / innerHeight, x = 24112, z = 2532, a = 196 * Math.PI / 180, el = 17 * Math.PI / 180, D = W < 1 ? 190 : 122, y = groundTop(x, z) + 8;
  Tg.set(x, y, z); P.set(x + Math.sin(a) * Math.cos(el) * D, y + Math.sin(el) * D, z - Math.cos(a) * Math.cos(el) * D);
}
function follow(d, back = 980, up = 560, side = 260) {
  const p = R.at(d, {}), [hx, hz] = camHeading(d);
  const ly = liftAt(p.x, p.z);
  wantTgt.set(p.x + hx * 260, ly, p.z + hz * 260);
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
  return 1.3 * Math.max(h / 2 / t / (freeH / H), w / 2 / (t * free / H));
}
function birdsEye() {      // the whole course from above (tilted ~7 degrees), north at the top, fitted to the space beside the card
  const W = innerWidth, H = innerHeight, card = RECT.explore;
  const free = W > 860 ? Math.max(320, card.left) : W, freeH = W > 860 ? H : H * 0.85;
  const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), w = RBOX[1] - RBOX[0], h = RBOX[3] - RBOX[2];
  const D = 1.3 * Math.max(h / 2 / t / (freeH / H), w / 2 / (t * free / H));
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
  START_SHOT = false; let startView = false, litKm = 99, focusSight = -1, focusNote = -1, focusDepot = -1, showPin = false, lead = -1, focus = null, focusW = 0, leaving = false;
  switch (ch.id) {
    case 'hero': heroPose(now); litKm = -1; break;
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
        startView = true; START_SHOT = p < HOLD * 0.75; const t = clamp(p / HOLD, 0, 1), b = smooth(clamp((t - 0.55) / 0.45, 0, 1));
        follow(0); _fp.copy(wantPos); _ft.copy(wantTgt); startPose(wantPos, wantTgt);
        wantPos.lerp(_fp, b); wantTgt.lerp(_ft, b);
        const sf = null;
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
      showPin = km < MARATHON - 0.01; pinLabel.p.set(o.x, 40 + liftAt(o.x, o.z), o.z);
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
      const f = cs.d / R.len + dt * playSpeed / (MARATHON > 30 ? PLAY_SECONDS : 100), mv0 = invSmooth(cs.d / R.len), mv = invSmooth(Math.min(1, f));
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
  document.documentElement.lang = LANG;
  $$('.lang button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === LANG)));
  $$('.race button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.race === RACE)));
  $$('[data-t]').forEach((el) => { el.textContent = T(el.dataset.t); });
  $('#h1').textContent = TEXT[LANG].title[RACE];
  $('#dist').textContent = `${distTxt()} km`;
  $$('.race button').forEach((b) => { b.textContent = TEXT[LANG].race[b.dataset.race]; });
  $('#courseP').textContent = T(RACE === 'm' ? 'course.m' : 'course.h2');
  const bw = TEXT[LANG].big; $('#big').innerHTML = `${bw[0]}<br><span>${bw[1]}</span>`;
  $('#go').textContent = LANG === 'en' ? 'Ride the course' : 'Sykle løypa'; $('#go').onclick = () => navBtns.find((b) => b[0] === 'course')[1].click();
  $('#facts').innerHTML = TEXT[LANG].facts.map((f) => `<li>${f}</li>`).join('');
  for (const [id, b] of navBtns) b.firstChild.textContent = TEXT[LANG].nav[id];
  if (!routeData) return;
  const sights = routeData.lm;
  $('#stops').innerHTML = sights.map((s, j) => `<li data-j="${j}" class="${s.same ? 'again' : ''}${s.key === 'halv' ? ' half' : ''}"><span>${fmtKm(s)} km</span><b>${stopName(s)}</b></li>`).join('');
  stopEls = $$('#stops li');
  stopEls.forEach((el) => el.addEventListener('click', () => { stopPlay(); const s = sections.find((x) => x.dataset.ch === 'course'); const j = +el.dataset.j, di = DW.findIndex((o) => o.j === j), u = di >= 0 ? uOfDwell(di, 0.6) : uOfMove(invSmooth(sights[j].km / MARATHON)); scrollToChapter(s, sights[j].kind === 'start' ? HOLD * 0.35 : HOLD + u * (0.97 - HOLD)); }));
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
  for (let i = 0; i < n; i++) { R.at(R.kmToD(i * step), o); raw[i] = terrainRaw(o.x, o.z); }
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
  c.ribbon = buildRibbon(data.tunnel || [], R.lap2);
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
  try { localStorage.setItem('bkb-race', k); } catch { /* storage blocked */ }
  if (playing) setPlay(false);
  stopOnEl = null; depOnEl = null; applyLang(); drawProfiles();
}
async function main() {
  const [city, route] = await Promise.all([getJSON('./data/city.json'), getJSON('./data/route.json?v=27dec')]);
  const [X0, X1, Z0, Z1] = city.win; WIN = city.win;
  FADE.uFadeC.value.set((X0 + X1) / 2, (Z0 + Z1) / 2); FADE.uFadeR.value.set((X1 - X0) / 2 * 1.5, (Z1 - Z0) / 2 * 1.5);   // the ground runs on into the far terrain: no fade at the map edge
  const models = route.models || {};
  ICE_META = route.ice || null; FARMASK = route.farmask || null;
  if (route.terrain) { await loadTerrain(route.terrain); setPads(route.models); setCorridor(route.courses[Object.keys(route.courses)[0]]); }
  CITY = city; buildSky(); const t0 = performance.now(); buildGround(city); if (TER) console.info(`terrain: ${DRAPED | 0} ground triangles in ${Math.round(performance.now() - t0)} ms, exaggeration ${EXAG}`); buildBuildings(city, models); buildTrees(city, models); buildLandmarks(models);
  const ath = models.stadium ? centroid(ringOf(models.stadium.out)) : null;
  for (const k of Object.keys(route.courses)) prepRace(k, route.courses[k]);
  if (route.far && route.region) buildFar(route.far, route.region); else if (route.region) buildRegion(route.region);
  STADC = [24450, 2350];
  buildStartArch(); startRing = buildStartRing(); leadPuck = buildLead();
  pinLabel = addLabel(0, 40, 0, 'pin');
  buildNav(); buildProfiles(); useRace(RACE); onResize();
  heroPose(0); camPos.copy(wantPos); camTgt.copy(wantTgt); LASTW.copy(wantPos);
  requestAnimationFrame(loop);
  $('#loading').classList.add('done');
}

let shiftX = 0, shiftY = 0, appliedX = 1e9, appliedY = 1e9;
function frameShift(ch) {      // centre the focus in the free space beside the overlay (right-hand cards; bottom cards on phones)
  const W = innerWidth, H = innerHeight;
  if (ch.id === 'hero') return W > 860 ? [W * (HERO.sx ?? .2), H * (HERO.sy || 0)] : [0, -H * (HERO.py ?? .16)];
  const r = RECT.card; if (!r) return [0, 0];
  if (r.bottom < 0 || r.top > H) return [0, 0];
  if (W > 860) return [Math.min(0, r.left / 2 - W / 2), 0];
  return [0, r.top > 80 ? Math.min(0, (r.top + 60) / 2 - H / 2) : 0];
}
let compassSet = 1e9; const needle = $('#compass svg');
let last = performance.now(); const _off = new THREE.Vector3(), _sph = new THREE.Spherical(); let shadowSize = 0, heroFadeSet = '';
const shadowAt = new THREE.Vector3(1e9, 0, 0), shadowFrom = new THREE.Vector3(1e9, 0, 0);
// resolution follows the frame rate: drop the pixel ratio a step when the GPU struggles, raise it again when there is room
const PR_MAX = Math.min(devicePixelRatio, 1.5); let pr = PR_MAX, qFrames = 0, qTime = 0;
function adaptQuality(dt) {
  qFrames++; qTime += dt; if (qTime < 2) return;
  const fps = qFrames / qTime; qFrames = 0; qTime = 0;
  const np = fps < 42 ? Math.max(1, pr - 0.25) : fps > 57 ? Math.min(PR_MAX, pr + 0.25) : pr;
  if (np !== pr) { pr = np; renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight); }
}
function loop(now) {
  updateProfiles();
  if (GONE) return; requestAnimationFrame(loop);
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
  const jump = Math.hypot(wantPos.x - LASTW.x, wantPos.z - LASTW.z); LASTW.copy(wantPos);
  if (!FLY && jump > 1500) FLY = { p: camPos.clone(), t: camTgt.clone(), a: 0, top: Math.min(jump * 0.3, 14000) };
  if (FLY) { FLY.a = Math.min(1, FLY.a + dt / 2.8); const e = smooth(FLY.a); camPos.lerpVectors(FLY.p, _off, e); camPos.y += Math.sin(Math.PI * e) * FLY.top; camTgt.lerpVectors(FLY.t, wantTgt, e); if (FLY.a >= 1) FLY = null; }
  else { camPos.lerp(_off, k); camTgt.lerp(wantTgt, k); }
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
  ribbon.material.uniforms.uReveal.value = st.reveal;
  kmPosts.visible = ch.id !== 'hero' && st.km;
  const ps = clamp(dist * 0.014, 6, 120);
  startRing.scale.setScalar(ps); startRing.visible = !START_SHOT;
  leadPuck.visible = st.lead >= 0 && st.lead < R.len - 14 && !START_SHOT;
  if (leadPuck.visible) {
    const o = R.at(st.lead, {}); leadPuck.position.set(o.x, 2.4 + liftAt(o.x, o.z), o.z); leadPuck.scale.setScalar(ps);
    const k2 = (now * 0.0012) % 1; leadPuck.userData.pulse.scale.setScalar(1 + k2 * 1.4); leadPuck.userData.pulse.material.opacity = REDUCED ? 0 : 0.8 * (1 - k2);
  }
  const pulse = 0.5 + 0.5 * Math.sin(now * 0.004);
  for (const b of beacons) {
    b.on += (b.want - b.on) * (1 - Math.exp(-dt * 5));
    b.col.material.uniforms.uOn.value = b.on; b.col.visible = b.on > 0.01 && !START_SHOT;
    const s = 1 + (REDUCED ? 0 : pulse * 0.35) * b.on; b.ring.scale.set(s, 1, s); b.ring.material.opacity = b.on * (0.55 - (REDUCED ? 0 : pulse * 0.25)); b.ring.visible = b.on > 0.01 && !START_SHOT;
  }
  const heading = Math.atan2(camPos.x - camTgt.x, camPos.z - camTgt.z);
  if (Math.abs(heading - compassSet) > 0.01) { compassSet = heading; needle.style.transform = `rotate(${heading}rad)`; }
  if (SKY) SKY.position.copy(camera.position);
  updateLabels();
  renderer.render(scene, camera);
}

/* ── interactions ─────────────────────────────────────────────────────── */
function onResize() { camera.aspect = innerWidth / innerHeight; appliedX = appliedY = 1e9; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); }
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
$$('.lang button').forEach((b) => b.addEventListener('click', () => { LANG = b.dataset.lang; try { localStorage.setItem('bkb-lang', LANG); } catch { /* storage blocked */ } applyLang(); }));
$$('.race button').forEach((b) => b.addEventListener('click', () => { if (COURSES[b.dataset.race] && b.dataset.race !== RACE) useRace(b.dataset.race); }));
$('#kmSlider').addEventListener('input', () => { $('#kmOut').textContent = `${fmtDec(sliderKm())} km`; });
$$('.chips button').forEach((b) => b.addEventListener('click', () => { const k = b.dataset.layer; LAYERS[k] = !LAYERS[k]; b.setAttribute('aria-pressed', String(LAYERS[k])); }));

applyLang();
main().catch((e) => { console.error(e); $('#loading span').textContent = LANG === 'da' ? 'Kunne ikke hente kortet' : 'Could not load the map'; });

window.__dbg = { scene, camera, THREE, get DW() { return DW; }, uOfDwell, HOLD, courseSec: () => courseSec };
