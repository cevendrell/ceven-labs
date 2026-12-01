/* ══════════════════════════════════════════════════════════════════════════
   BESTSELLER Aarhus City Half 2026 in 3D: the course, the city around it, and the morning rebuilt from the public results.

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
const QS = new URLSearchParams(location.search);
const EMBED = QS.has('embed');          // drawn behind cevenlabs.com: the homepage says which scene to show
const EXT = { id: 'hero', p: 0, side: 0, at: -1e9 };
if (EMBED) document.documentElement.classList.add('embed');
const MARATHON = 21.0975;          // the race distance (km)
// the first six highlights get a short pause: the course stops, the camera circles the place, everything around it dims
const FOCUS = { aros: { g: 'aros', r: 110, ty: 44 }, bestseller: { g: 'bestseller', also: ['navitas'], r: 110, ty: 18 }, lighthouse: { g: 'lighthouse', r: 140, ty: 60 },
  dokk1: { g: 'dokk1', r: 110, ty: 8 }, domkirke: { g: 'domkirke', r: 100, ty: 22 }, finish: { g: 'radhus', r: 120, ty: 20 } };   // highlight -> its model, and how far to circle (m)
const DWELL = 0.035;         // share of the Ruten chapter each pause takes
const DWELL_SECONDS = 5;  // how long autoplay lingers at 1×
let DW = [], DW_W = 0, DW_M = 1;
function setupDwells() {
  DW = routeData.lm.map((sg, j) => ({ sg, j })).filter((o) => FOCUS[o.sg.key]).map(({ sg, j }) => ({ j, key: sg.key, x: sg.x, z: sg.z, r: FOCUS[sg.key].r, g: FOCUS[sg.key].g, ty: FOCUS[sg.key].ty, fR: FOCUS[sg.key].R, fY: FOCUS[sg.key].Y, keep: [FOCUS[sg.key].g, ...(FOCUS[sg.key].also || [])].join('+'), d: R.kmToD(sg.km), mv: invSmooth(R.kmToD(sg.km) / R.len) })).sort((a, b) => a.d - b.d);
  DW_W = DWELL / (0.97 - HOLD); DW_M = 1 - DW.length * DW_W;
  for (const o of DW) {         // the pause starts exactly from the runners' camera and turns, one way only, towards where the route goes next
    follow(o.d); o.tIn = wantTgt.clone(); const pIn = wantPos.clone();
    o.aIn = Math.atan2(pIn.z - o.z, pIn.x - o.x); o.rIn = Math.hypot(pIn.x - o.x, pIn.z - o.z); o.yIn = pIn.y;
    follow(Math.min(R.len, o.d + LEAVE)); const aOut = Math.atan2(wantPos.z - o.z, wantPos.x - o.x);
    const turn = Math.atan2(Math.sin(aOut - o.aIn), Math.cos(aOut - o.aIn));
    o.A = Math.sign(turn || 1) * clamp(Math.abs(turn), 0.3, 0.7);
    o.R = o.fR ?? o.r * 2.0 + 220; o.Y = o.fY ?? o.r * 1.0 + 170 + o.ty * 0.6; o.T = new THREE.Vector3(o.x, o.ty, o.z);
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
try { LANG = localStorage.getItem('bach-lang') || 'da'; } catch { /* storage blocked */ }
if (QS.get('lang') === 'en' || QS.get('lang') === 'da') LANG = QS.get('lang');
const fmtDec = (n, d = 1) => (LANG === 'da' ? n.toFixed(d).replace('.', ',') : n.toFixed(d));
const fmtKm = (s) => (s.key === 'finish' ? fmtDec(MARATHON, 4) : fmtDec(s.km));     // the finish shows the exact distance
const stopName = (s) => (s.kind === 'start' ? 'Rådhusparken' : sight(s));           // in the stop list the start is the park; its map label says start and finish
const fmtInt = (n) => Math.round(n).toLocaleString(LANG === 'da' ? 'da-DK' : 'en-US');
function hms(sec) { sec = Math.max(0, Math.round(sec)); const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, x = sec % 60; return `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}`; }
const clockStr = (t) => { const a = 36000 + Math.round(t), h = Math.floor(a / 3600), m = Math.floor(a / 60) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; };   // t = seconds after 10:00
const durWords = (sec) => { const m = Math.round(sec / 60); if (m < 60) return LANG === 'da' ? `${m} minutter` : `${m} minutes`; const h = Math.floor(m / 60), r = m % 60; return LANG === 'da' ? (r ? `${h} t ${r} min` : `${h} timer`) : (r ? `${h} h ${r} min` : `${h} hours`); };
const ordinal = (n) => { if (LANG === 'da') return `nr. ${fmtInt(n)}`; const x = ['th', 'st', 'nd', 'rd'], v = n % 100; return fmtInt(n) + (x[(v - 20) % 10] || x[v] || x[0]); };
const kmList = (ks) => { const f = ks.map((k) => fmtDec(k)); return f.length < 2 ? f[0] : `${f.slice(0, -1).join(', ')} ${LANG === 'da' ? 'og' : 'and'} ${f[f.length - 1]}`; };
const GROUP_NAMES = ['A', 'B', 'C', 'D'];
function escapeHtml(x) { return String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
const TEXT = {
  da: {
    loading: 'Bygger Aarhus',
    nav: { hero: 'Start', course: 'Ruten', notes: 'Hensyn', raceday: 'Løbsdagen', find: 'Dit løb', explore: 'Udforsk' },
    'hero.date': 'Søndag 14. juni 2026',
    wave: (v) => `21,0975 KM · ${v.n} LØBERE · AARHUS · 14. JUNI 2026`,
    'hero.sub': 'En søndag formiddag i Aarhus: ruten i 3D, og hele feltet genskabt ud fra de offentlige resultater.',
    'course.h': 'Ruten', play: 'Afspil', pause: 'Pause',
    'notes.h': 'Hensyn til byen',
    'notes.p': 'Hvornår løbet bruger vejene, beregnet ud fra løbernes egne tider.',
    win: (v) => `fra ca. kl. ${v.a} til ${v.b}`,
    'start.h': 'Starten',
    'start.p1': (v) => `Startskuddet lyder kl. 10:00, men ikke alle løber afsted på én gang. Chiptiderne viser fire startgrupper, der krydser startmåtten fra kl. 10:00 til omkring kl. ${v.lastStart}.`,
    'start.p2': 'Følg farverne: hurtige løbere fra de senere grupper arbejder sig op gennem feltet.',
    'start.note': (v) => `Grupper og starttider er udledt af chiptiderne for ${v.samples} løbere.`,
    group: (v) => `fra kl. ${v.from} · ${v.n} løbere`,
    'river.h': 'Formiddagen', 'heat.lo': 'Roligt', 'heat.hi': 'Travlt',
    'heat.h': 'Hvornår er der travlt hvor?',
    'heat.p': 'Formiddagen spillet igen fra kl. 10:00. Ruten farves fra blå til rød, efterhånden som feltet bliver tættere, så man kan se, hvornår der er travlt hvor.',
    'heat.note': 'Beregnet ud fra hver løbers nettotid og starttid.',
    'river.p1': (v) => `Vinderen er i mål efter <strong>${v.win}</strong>. I det øjeblik har omkring <strong>${v.not10} løbere</strong> endnu ikke passeret 10 km.`,
    'river.p2': (v) => `Hurtigste kvinde løber <strong>${v.woman}</strong> og bliver ${v.womanPl} samlet.`,
    'river.p3': (v) => `Den sidste løber er i mål <strong>${v.last}</strong> efter startskuddet.`,
    'cheer.h': 'Heppesteder',
    'cheer.p': 'Her kan man se de samme løbere flere gange på kort tid. Tryk på et sted for at se det.',
    poiOutback: (v) => `Ud og hjem: løberne kommer forbi i begge retninger (km ${v.a} og ${v.b}) fra kl. ${v.from} i ${v.dur}`,
    poiTimes: (v) => `Feltet kommer forbi ${v.n} gange: km ${v.km}`,
    'dist.h': 'Ruset mod sub-2',
    'dist.p1': 'Sluttiderne følger ikke en pæn klokkekurve. Lige før de runde tider topper søjlerne, og lige efter falder de: folk presser på for at nå under målet.',
    'dist.p2': (v) => `<strong>${v.a} løbere</strong> kom i mål i de to minutter før 2:00:00, og kun ${v.b} i de to minutter efter. Ved 1:30 er det ${v.c} lige under og ${v.d} lige over.`,
    distAxis: 'løbere pr. minut', distTarget: 'runde sluttider',
    'pace.h': 'Tempoet',
    'pace.p': (v) => `Mediantempo på hver del af ruten, efter sluttid. Alle taber fart efter 15 km, men <strong>${v.kick} %</strong> sætter tempoet op på den sidste kilometer.`,
    paceAxis: 'min/km, hurtigst øverst', paceGroups: ['Under 1:35', '1:35–1:55', '1:55–2:15', 'Over 2:15'],
    'com.h': 'Fællesskab',
    'com.s1': 'løbere i mål', 'com.s2': (v) => `km tilsammen, ${v.earth} gange rundt om Jorden`, 'com.s3': 'nationaliteter', 'com.s4': 'kvinder',
    'com.p': (v) => `<strong>${v.eftN} elever</strong> fra ${v.eftClubs} efterskoler, <strong>${v.young}</strong> løbere under 16 og <strong>${v.old}</strong> på 75 år eller mere. Den hurtigste over 75 løb ${v.oldBest}.`,
    'com.teams': 'Største hold',
    'find.h': 'Dit løb',
    'find.p': 'Skriv dit startnummer, og følg dit eget løb blandt de løbere, der var omkring dig. Tilføj flere startnumre for at sammenligne jeres løb.',
    'find.ph': 'Startnummer, fx 1122, 2045', 'find.go': 'Find',
    cmpPlace: (v) => `nr. ${v.pl}`, cmpRemove: 'Fjern', cmpAdd: 'Tilføj et startnummer mere for at sammenligne (op til 5).',
    'find.time': 'Tid', 'find.place': 'Placering', 'find.cat': 'Aldersgruppe', 'find.group': 'Startgruppe', 'find.passed': 'Overhalet / blev overhalet',
    'find.k1': 'du har overhalet', 'find.k2': 'har overhalet dig',
    notFound: (v) => `Intet startnummer ${v.bib} blandt de gennemførte løbere i 2026.`, typeBib: 'Skriv et startnummer.',
    of: 'af', pin: (v) => `#${v.bib}<small>km ${v.km}</small><em class="up">▲${v.up}</em><em class="down">▼${v.down}</em>`,
    cats: { M: 'Mænd', K: 'Kvinder', U: 'Åben' },
    'ex.h': 'Udforsk',
    'ex.p': 'Hele ruten set oppefra, med nord opad. Træk i kortet for at flytte det, og træk med højre museknap (eller hold Shift) for at dreje og vippe. Zoom med knapperne eller knib. Tidslinjen spoler gennem formiddagen.',
    'ex.sights': 'Steder', 'ex.kms': 'Km-skilte', 'ex.notes': 'Hensyn',
    footer: (v) => `Resultater fra aarhusmotion.dk. Løbernes positioner er modelleret ud fra hver løbers nettotid, med startgrupper og tempo fra ${v.samples} løberes chiptider, og uden navne. Kortdata © OpenStreetMap-bidragydere. Tagfarver udledt af luftfoto fra Esri, Maxar, Earthstar Geographics.`,
  },
  en: {
    loading: 'Building Aarhus',
    nav: { hero: 'Start', course: 'Course', notes: 'The city', raceday: 'Race day', find: 'Your race', explore: 'Explore' },
    'hero.date': 'Sunday 14 June 2026',
    wave: (v) => `21.0975 KM · ${v.n} RUNNERS · AARHUS · 14 JUNE 2026`,
    'hero.sub': 'One Sunday morning in Aarhus: the course in 3D, and the whole field rebuilt from the public results.',
    'course.h': 'The course', play: 'Play', pause: 'Pause',
    'notes.h': 'The city around the race',
    'notes.p': 'When the race uses the roads, worked out from the runners\' own times.',
    win: (v) => `from about ${v.a} to ${v.b}`,
    'start.h': 'The start',
    'start.p1': (v) => `The gun goes at 10:00, but not everyone leaves at once. The chip times show four start groups crossing the mat from 10:00 until about ${v.lastStart}.`,
    'start.p2': 'Follow the colours: fast runners from the later groups work their way up through the field.',
    'start.note': (v) => `Groups and start times are estimated from ${v.samples} runners' chip times.`,
    group: (v) => `from ${v.from} · ${v.n} runners`,
    'river.h': 'The morning', 'heat.lo': 'Quiet', 'heat.hi': 'Busy',
    'heat.h': 'When is it busy where?',
    'heat.p': 'The morning replayed from 10:00. The course turns from blue to red as the field gets denser, so you can see when it is busy where.',
    'heat.note': "Worked out from each runner's net time and start time.",
    'river.p1': (v) => `The winner finishes in <strong>${v.win}</strong>. At that moment, about <strong>${v.not10} runners</strong> haven't reached 10 km.`,
    'river.p2': (v) => `The fastest woman runs <strong>${v.woman}</strong>, ${v.womanPl} overall.`,
    'river.p3': (v) => `The last finisher comes home <strong>${v.last}</strong> after the gun.`,
    'cheer.h': 'Cheering spots',
    'cheer.p': 'Places where you can see the same runners several times in a short while. Tap a place to see it.',
    poiOutback: (v) => `Out and back: runners pass in both directions (km ${v.a} and ${v.b}) from ${v.from} for ${v.dur}`,
    poiTimes: (v) => `The field passes ${v.n} times: km ${v.km}`,
    'dist.h': 'The sub-2 rush',
    'dist.p1': "Finish times don't follow a neat bell curve. The bars peak just before the round times and drop just after: people push to get under their target.",
    'dist.p2': (v) => `<strong>${v.a} runners</strong> finished in the two minutes before 2:00:00, and only ${v.b} in the two minutes after. At 1:30 it's ${v.c} just under and ${v.d} just over.`,
    distAxis: 'runners per minute', distTarget: 'round finish times',
    'pace.h': 'Pacing',
    'pace.p': (v) => `Median pace on each part of the course, by finish time. Everyone slows after 15 km, but <strong>${v.kick}%</strong> speed up again for the last kilometre.`,
    paceAxis: 'min/km, fastest at the top', paceGroups: ['Under 1:35', '1:35–1:55', '1:55–2:15', 'Over 2:15'],
    'com.h': 'Fællesskab',
    'com.s1': 'finishers', 'com.s2': (v) => `km together, ${v.earth} times around the Earth`, 'com.s3': 'nationalities', 'com.s4': 'women',
    'com.p': (v) => `<strong>${v.eftN} students</strong> from ${v.eftClubs} efterskoler, <strong>${v.young}</strong> runners under 16 and <strong>${v.old}</strong> aged 75 or more. The fastest 75+ runner finished in ${v.oldBest}.`,
    'com.teams': 'Biggest teams',
    'find.h': 'Your race',
    'find.p': 'Type your bib number to follow your own race among the runners around you. Add more bib numbers to compare your races.',
    'find.ph': 'Bib number, e.g. 1122, 2045', 'find.go': 'Find',
    cmpPlace: (v) => `#${v.pl}`, cmpRemove: 'Remove', cmpAdd: 'Add another bib number to compare (up to 5).',
    'find.time': 'Time', 'find.place': 'Place', 'find.cat': 'Age group', 'find.group': 'Start group', 'find.passed': 'Passed / passed by',
    'find.k1': 'you passed them', 'find.k2': 'they passed you',
    notFound: (v) => `No finisher with bib ${v.bib} in the 2026 results.`, typeBib: 'Type a bib number.',
    of: 'of', pin: (v) => `#${v.bib}<small>km ${v.km}</small><em class="up">▲${v.up}</em><em class="down">▼${v.down}</em>`,
    cats: { M: 'Men', K: 'Women', U: 'Open' },
    'ex.h': 'Explore',
    'ex.p': 'The whole course from above, north up. Drag the map to move it, and drag with the right mouse button (or hold Shift) to rotate and tilt. Zoom with the buttons or pinch. The timeline scrubs through the morning.',
    'ex.sights': 'Places', 'ex.kms': 'Km markers', 'ex.notes': 'The city',
    footer: (v) => `Results from aarhusmotion.dk. Runner positions are modelled from each finisher's net time, with start groups and pacing from ${v.samples} runners' chip times, and no names. Map data © OpenStreetMap contributors. Roof colours derived from imagery by Esri, Maxar, Earthstar Geographics.`,
  },
};
const T = (k, v = {}) => { const x = TEXT[LANG][k] ?? TEXT.da[k]; return typeof x === 'function' ? x(v) : (x ?? k); };

/* ── palette ──────────────────────────────────────────────────────────── */
const PAL = {
  blue: '#0d00c4', sand: '#cdbfa9', brown: '#8c7461', red: '#d7141a', sweater: '#cdbfa9', coral: '#e4572e',
  heatMid: '#cdbfa9', heatHi: '#e3122b', groups: ['#ffffff', '#9fd0ff', '#e6d3b3', '#ff9d7a'], chart: ['#0d00c4', '#6a62de', '#b39b80', '#5f4a3a'],
  skyTop: '#9dbcd9', skyHorizon: '#efe9df', fog: '#ebe5da',
  land: '#e6dccb', green: '#b4c99a', water: '#a9c6d6', pier: '#dcd1bf', beach: '#e9dfc4',
  road: ['#f8f3ea', '#f5efe4', '#f1eadd', '#ece3d4'],
  wall: '#efe6d8', roofFlat: '#cdbfa9', roofTile: '#b4826a', roofSlate: '#8a8580',
  tree: ['#8aa872', '#779a60', '#9cb783', '#6b8d57'],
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
const SUN_DIR = new THREE.Vector3(0.48, 0.78, 0.40).normalize();
scene.add(new THREE.HemisphereLight(C('#eef1f5'), C(PAL.sand), 1.15));
const sun = new THREE.DirectionalLight(C('#fff3e0'), 2.1);
sun.castShadow = true;
sun.shadow.mapSize.set(MOBILE ? 1024 : 2048, MOBILE ? 1024 : 2048);
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 1.2;
sun.shadow.camera.near = 10; sun.shadow.camera.far = 9000;
scene.add(sun, sun.target);
const OUTPUT = '\n#include <colorspace_fragment>\n';   // preprocessor line: must stand alone

async function getJSON(p) {
  const r = await fetch(new URL(p, import.meta.url));
  if (!r.ok) throw new Error(p + ' ' + r.status);
  return r.json();
}

/* soft edge: the city dissolves into the ground colour towards the edge of the data */
const FADE = { uFadeC: { value: new THREE.Vector2() }, uFadeR: { value: new THREE.Vector2(1, 1) }, uFadeCol: { value: new THREE.Color('#ebe5da') },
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
      void main(){ float h = clamp(vDir.y, 0.0, 1.0); vec3 c = mix(uHor, uTop, pow(smoothstep(0.0, 0.6, h), 0.8)); gl_FragColor = vec4(c, 1.0); ${OUTPUT} }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(60000, 32, 16), m);
  sky.renderOrder = -10; scene.add(sky);
}
function lambert(hex, off = 0, fade = true) {
  const m = new THREE.MeshLambertMaterial({ color: C(hex), polygonOffset: off !== 0, polygonOffsetFactor: off, polygonOffsetUnits: off });
  return fade ? withFade(m) : m;
}
function upTri(pos, ax, az, bx, bz, cx, cz, y) {
  if ((bz - az) * (cx - ax) - (bx - ax) * (cz - az) >= 0) pos.push(ax, y, az, bx, y, bz, cx, y, cz);
  else pos.push(ax, y, az, cx, y, cz, bx, y, bz);
}
function flatGeo(pos) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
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
  const g = flatGeo(pos); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
}
function buildGround(city) {
  const u = city.unit;
  const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; scene.add(m); return m; };
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(160000, 160000).rotateX(-Math.PI / 2), lambert(PAL.water, 0, true));
  sea.position.y = -0.4; scene.add(sea);
  add(polyGeometry(city.land, u, 0), lambert(PAL.land, -1, true));
  add(polyGeometry(city.beach, u, 0.08), lambert(PAL.beach, -2));
  add(polyGeometry(city.green, u, 0.1), lambert(PAL.green, -2));
  add(polyGeometry(city.railArea, u, 0.12), lambert('#d3cbbd', -2));
  add(polyGeometry(city.water, u, 0.2), lambert(PAL.water, -3));
  add(ribbonGeometry(city.rivers, u, 7, 0.2), lambert(PAL.water, -3));
  add(polyGeometry(city.pier, u, 0.25), lambert(PAL.pier, -3));
  const widths = [13, 9, 6.5, 2.6];
  for (let k = 2; k >= 0; k--) add(ribbonGeometry(city.roads[k], u, widths[k] + 1.1, 0.28 + (3 - k) * 0.02), lambert('#d6ccbb', -4 - (3 - k)));
  for (let k = 3; k >= 0; k--) add(ribbonGeometry(city.roads[k], u, widths[k], 0.3 + (3 - k) * 0.02), lambert(PAL.road[k], -4 - (3 - k)));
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
  const mesh = new THREE.Mesh(g, m); mesh.position.set(cx, 0.45, cz); mesh.renderOrder = 1; scene.add(mesh);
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
  const replaced = ['lighthouse', 'dokk1', 'navitas', 'bestseller', 'moesgaard'].filter((k) => models[k]).map((k) => ringOf(models[k]));
  for (const d of Object.values(models.detail || {})) replaced.push(ringOf(d.out));
  if (models.stadium) replaced.push(ringOf(models.stadium.out));
  if (models.mindet) replaced.push(ringOf(models.mindet.out));
  if (models.sosterhoj) { const [sx, sz] = models.sosterhoj; replaced.push([[sx - 8, sz - 8], [sx + 8, sz - 8], [sx + 8, sz + 8], [sx - 8, sz + 8]]); }
  if (models.kultaarn) replaced.push(scaleRing(ringOf(models.kultaarn), 1.3));
  const radhus = models.radhus ? ringOf(models.radhus) : null;
  const stadNear = models.stadium ? scaleRing(ringOf(models.stadium.out), 1.55) : null;
  const tivPark = models.tivoli && models.tivoli.park ? ringOf(models.tivoli.park) : null, TIV = ['#e4573d', '#f2b632', '#3f9fd3', '#68b86b', '#ef86ad', '#f6f3ea', '#8a5fbf'];
  const marble = C('#d9d6cd'), copper = C('#8fb3a1'), leadGrey = C('#9a9c9e');
  const cells = new Map(); let pos, col;     // one mesh per ~700 m tile: off-screen tiles are skipped when drawing and in the shadow pass
  const push = (x, y, z, c) => { pos.push(x, y, z); col.push(c.r, c.g, c.b); };
  const tri = (a, b, c, k) => { push(a[0], a[1], a[2], k); push(b[0], b[1], b[2], k); push(c[0], c[1], c[2], k); };
  for (let bi = 0; bi < city.b.length; bi++) {
    const b = city.b[bi];
    const h = b[0] * u, mh = b[1] * u, rc = b[2], rh = b[3] * u, wc = b[4], rcol = b[5];
    const pts = []; for (let i = 6; i < b.length; i += 2) pts.push([b[i] * u, b[i + 1] * u]);
    const n = pts.length; if (n < 3) continue;
    const ctr = centroid(pts);
    if (replaced.some((r) => pip(ctr[0], ctr[1], r) || pts.filter((q2) => pip(q2[0], q2[1], r)).length * 2 >= n)) continue;   // inside a hand-built model, or mostly
    if (models.aros && mh >= 44 && Math.hypot(ctr[0] - models.aros[0], ctr[1] - models.aros[1]) < models.aros[2] + 8) continue;
    const ck = tivPark && pip(ctr[0], ctr[1], tivPark) ? 'tivoli' : models.aros && h > 12 && Math.hypot(ctr[0] - models.aros[0], ctr[1] - models.aros[1]) < models.aros[2] + 30 ? 'aros' : Math.floor(ctr[0] / 700) + ',' + Math.floor(ctr[1] / 700);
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
  const arosMat = withFade(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); (GROUPS.aros ||= []).push(arosMat);
  for (const [key, cell] of cells) {
    if (!cell.pos.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(cell.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cell.col, 3));
    g.computeVertexNormals(); g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, key === 'tivoli' ? tivMat : key === 'aros' ? arosMat : mat); mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh);
  }
}
function buildTrees(city, models = {}) {
  const u = city.unit, greens = PAL.tree.map((h) => C(h));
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
        p.set(list[i * 2] * u, r * ky, list[i * 2 + 1] * u); s.set(r, r * 1.2, r);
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
function lm(geo, mat) { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; scene.add(m); return m; }
let LM_GROUP = null; const GROUPS = {};     // the materials of each hand-built model, so one can stay lit while the rest dims
const LM_MAT = (o) => { const m = withFade(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, ...o })); if (LM_GROUP) (GROUPS[LM_GROUP] ||= []).push(m); return m; };
let keptGroup = null;
function keepGroup(g) { if (g === keptGroup) return; keptGroup = g; const keep = g.split('+'); for (const [k, list] of Object.entries(GROUPS)) for (const m of list) m.userData.keep.value = keep.includes(k) ? 1 : 0; }   // 'deer+trees' keeps both
const FACADE = {
  lighthouse: () => canvasTex(128, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#a9c0cf'); gr.addColorStop(1, '#8aa5b8'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(w * 0.48, 0, 3, h); g.fillStyle = '#f7f6f2'; g.fillRect(0, 0, w, h * 0.3); }),
  dokk1: () => canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#dedad2'; g.fillRect(0, 0, w, h); g.fillStyle = '#4a5560'; g.fillRect(0, h * 0.36, w, h * 0.34); g.fillStyle = 'rgba(255,255,255,.25)'; for (let x = 0; x < w; x += 32) g.fillRect(x, h * 0.36, 2, h * 0.34); }),
  dark: () => canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#34353b'; g.fillRect(0, 0, w, h); g.fillStyle = '#7d8a96'; for (let x = 10; x < w; x += 32) g.fillRect(x, h * 0.18, 12, h * 0.66); }),   // tall slit windows
  glass: () => canvasTex(128, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#9db8c2'); gr.addColorStop(1, '#7f9ea9'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#eef0ee'; g.fillRect(0, 0, w, 10); g.fillStyle = 'rgba(238,240,238,.8)'; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 3, h); }),
};
function buildLandmarks(m) {
  LM_GROUP = 'lighthouse';
  if (m.lighthouse) {                       // Aarhus Ø, 142 m: glass, undulating balconies, sloping crown
    const r = ringOf(m.lighthouse), c = centroid(r);
    let far = r[0]; for (const p of r) if (Math.hypot(p[0] - c[0], p[1] - c[1]) > Math.hypot(far[0] - c[0], far[1] - c[1])) far = p;
    const dx = far[0] - c[0], dz = far[1] - c[1], dl = Math.hypot(dx, dz) || 1;
    const crown = (i) => 128 + 14 * (0.5 + 0.5 * ((r[i][0] - c[0]) * dx + (r[i][1] - c[1]) * dz) / (dl * dl));
    lm(wallGeo(r, 0, crown, 4, 3.15), LM_MAT({ map: FACADE.lighthouse() }));
    lm(capGeo(r, crown), LM_MAT({ color: C('#f2f1ec') }));
    const slabs = []; for (let f = 2; f * 3.15 < 124; f++) slabs.push(slabGeo(scaleRing(r, 1.035 + 0.03 * Math.sin(f * 0.55), c), f * 3.15 - 0.35, f * 3.15));
    const pos = slabs.flatMap((g) => [...g.attributes.position.array]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    lm(g, LM_MAT({ color: C('#fbfaf6') }));
  }
  LM_GROUP = 'dokk1';
  if (m.dokk1) {
    const r = ringOf(m.dokk1), c = centroid(r);
    const base = canvasTex(64, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2f3b44'); gr.addColorStop(1, '#55656f'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,240,210,.18)'; g.fillRect(0, h * 0.55, w, h * 0.3); g.fillStyle = '#c9cdd0'; g.fillRect(0, 0, 2, h); g.fillRect(0, 0, w, 3); });
    const skin = canvasTex(128, 128, (g, w, h) => {     // white bands round a blue-green glass ribbon
      g.fillStyle = '#eef0f0'; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(0,0,0,.06)'; for (let y = 8; y < h; y += 12) g.fillRect(0, y, w, 1);
      const gr = g.createLinearGradient(0, h * 0.42, 0, h * 0.74); gr.addColorStop(0, '#5b7f93'); gr.addColorStop(1, '#8fb0c0'); g.fillStyle = gr; g.fillRect(0, h * 0.42, w, h * 0.32);
      g.fillStyle = 'rgba(255,255,255,.55)'; for (let x = 0; x < w; x += 16) g.fillRect(x, h * 0.42, 2, h * 0.32);
      g.fillStyle = '#d9dcdd'; g.fillRect(0, h * 0.4, w, 3); g.fillRect(0, h * 0.74, w, 3);
    });
    skin.wrapT = THREE.ClampToEdgeWrapping;
    const loft = (ra, ya, rb, yb, bay) => {     // a band between two rings with the same corners, v running 0..1 up the band
      const pos = [], uv = []; let run = 0;
      for (let i = 0; i < ra.length; i++) {
        const j = (i + 1) % ra.length, L = Math.hypot(ra[j][0] - ra[i][0], ra[j][1] - ra[i][1]);
        pos.push(ra[i][0], ya, ra[i][1], ra[j][0], ya, ra[j][1], rb[j][0], yb, rb[j][1], ra[i][0], ya, ra[i][1], rb[j][0], yb, rb[j][1], rb[i][0], yb, rb[i][1]);
        uv.push(run / bay, 0, (run + L) / bay, 0, (run + L) / bay, 1, run / bay, 0, (run + L) / bay, 1, run / bay, 1); run += L;
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
    };
    const rBase = scaleRing(r, 0.88, c), rUnder = scaleRing(r, 0.93, c), rUp = scaleRing(r, 1.07, c);
    lm(loft(rBase, 0, rBase, 6.2, 4), LM_MAT({ map: base }));                       // glazed ground floor
    lm(capGeo(rBase, 6.2), LM_MAT({ color: C('#b9bcbe') }));
    lm(loft(rUnder, 6.2, rUp, 10, 12), LM_MAT({ color: C('#e7e9e9') }));            // the canted white underside of the overhang
    lm(capGeo(rUnder, 6.2), LM_MAT({ color: C('#dfe1e1') }));
    lm(loft(rUp, 10, rUp, 21.5, 10), LM_MAT({ map: skin }));                        // upper volume
    lm(capGeo(rUp, 21.5), LM_MAT({ color: C('#d7d9d8') }));
    lm(slabGeo(scaleRing(r, 0.42, c), 21.5, 24.5), LM_MAT({ color: C('#e3e5e5') })); // the rooftop box
  }
  LM_GROUP = 'navitas';
  if (m.navitas) {
    const r = ringOf(m.navitas);
    lm(wallGeo(r, 0, 30, 4, 3.75), LM_MAT({ map: FACADE.glass() })); lm(capGeo(r, 30), LM_MAT({ color: C('#d8d6d0') }));
  }
  LM_GROUP = 'bestseller';
  if (m.bestseller) {                      // BESTSELLER: the dark office wing at Navitas, rising just above it
    const r = ringOf(m.bestseller);
    lm(wallGeo(r, 0, 35, 4, 3.5), LM_MAT({ map: FACADE.dark() })); lm(capGeo(r, 35.03), LM_MAT({ color: C('#55565c') }));
  }
  LM_GROUP = 'moesgaard'; if (m.moesgaard) buildMoesgaard(ringOf(m.moesgaard));
  LM_GROUP = 'stadium'; if (m.stadium) buildStadium(m.stadium);
  LM_GROUP = 'kulbro'; if (m.kulbro2) buildKulbro(m.kulbro2, m.kultaarn ? ringOf(m.kultaarn) : null);
  LM_GROUP = 'other';
  if (m.nordre) buildNordre(m.nordre);
  LM_GROUP = 'sosterhoj'; if (m.sosterhoj) buildSosterhoj(m.sosterhoj);
  LM_GROUP = 'mindet'; if (m.mindet) buildMindet(m.mindet);
  LM_GROUP = 'tivoli'; if (m.tivoli) buildTivoli(m.tivoli);
  LM_GROUP = 'deer'; if (m.deer) buildDeer({ ...m.deer, deerMesh: m.deerMesh });
  if (m.detail) for (const [k, d] of Object.entries(m.detail)) { LM_GROUP = k; buildDetail(d.parts); }
  LM_GROUP = 'other';
  if (m.tower) {                            // Rådhus: clock faces on the tower
    const [tx, tz, hx, hz] = m.tower;
    const face = canvasTex(128, 128, (g, w) => {
      g.fillStyle = '#f4f1e6'; g.beginPath(); g.arc(w / 2, w / 2, w * 0.46, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#2f3a36'; g.lineWidth = 6; g.stroke(); g.lineCap = 'round';
      g.lineWidth = 7; g.beginPath(); g.moveTo(w / 2, w / 2); g.lineTo(w / 2, w * 0.2); g.stroke();
      g.lineWidth = 9; g.beginPath(); g.moveTo(w / 2, w / 2); g.lineTo(w * 0.72, w / 2); g.stroke();
    });
    face.wrapS = face.wrapT = THREE.ClampToEdgeWrapping;
    const fm = new THREE.MeshBasicMaterial({ map: face, transparent: true, side: THREE.DoubleSide });
    for (const [ox, oz, ry] of [[hx + 0.15, 0, Math.PI / 2], [-hx - 0.15, 0, -Math.PI / 2], [0, hz + 0.15, 0], [0, -hz - 0.15, Math.PI]]) {
      const f = new THREE.Mesh(new THREE.CircleGeometry(Math.min(hx, hz) * 0.62, 32), fm); f.position.set(tx + ox, 48, tz + oz); f.rotation.y = ry; scene.add(f);
    }
  }
  if (m.aros) {                             // ARoS: Your rainbow panorama
    const [ax, az, rad, aRed, dir] = m.aros;
    const tint = (geo, l) => {
      const p = geo.attributes.position, c = [], tmp = new THREE.Color();
      for (let i = 0; i < p.count; i++) { const h = ((((Math.atan2(p.getZ(i), p.getX(i)) - aRed) * dir) / (Math.PI * 2)) % 1 + 1) % 1; tmp.setHSL(h * 0.85, 0.85, l); c.push(tmp.r, tmp.g, tmp.b); }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    };
    LM_GROUP = 'aros'; const mat = LM_MAT({ vertexColors: true, emissive: C('#2a2a2a') });
    for (const rr of [rad + 2.6, rad - 2.6]) { const g = new THREE.CylinderGeometry(rr, rr, 3.5, 128, 1, true); tint(g, 0.55); const mm = new THREE.Mesh(g, mat); mm.position.set(ax, 46.25, az); scene.add(mm); }
    const deck = new THREE.RingGeometry(rad - 2.6, rad + 2.6, 128, 1).rotateX(-Math.PI / 2); tint(deck, 0.72);
    for (const y of [44.5, 48]) { const d = new THREE.Mesh(deck, mat); d.position.set(ax, y, az); scene.add(d); }
  }
}

function buildMoesgaard(r) {               // Moesgaard Museum: a tilted, slightly twisted lawn roof rising out of the hillside, glass under its high edge
  // the building's own frame: ey along its length (pointing south), ex across it (pointing east); lo..hi and z0..z1 are its extents
  let ey = obbAxis(r); if (ey[1] < 0) ey = [-ey[0], -ey[1]];
  const ex = [-ey[1], ey[0]].map((v, i, a) => (a[0] < 0 ? -v : v));
  const PX = (x, z) => x * ex[0] + z * ex[1], PY = (x, z) => x * ey[0] + z * ey[1];
  let lo = Infinity, hi = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const p of r) { const u = PX(p[0], p[1]), v = PY(p[0], p[1]); lo = Math.min(lo, u); hi = Math.max(hi, u); z0 = Math.min(z0, v); z1 = Math.max(z1, v); }
  const FXw = (x, z) => (PX(x, z) - lo) / (hi - lo || 1), FYw = (x, z) => (PY(x, z) - z0) / (z1 - z0 || 1);
  // the roof rises along its length from the lawn at the south end to the high, glazed north end (as the shadow in aerial photos shows)
  const H = 19, roofXZ = (x, z) => 0.3 + H * Math.pow(1 - FYw(x, z), 1.05) * (0.92 + 0.08 * FXw(x, z));
  const roofAt = (i) => roofXZ(r[i][0], r[i][1]);
  const highEdge = (i) => { const a = r[i], b = r[(i + 1) % r.length]; return FYw((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) < 0.1; };
  const concrete = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#d5d0c6'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.06)'; for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 1, h); g.fillStyle = '#5d6a72'; g.fillRect(0, h * 0.62, w, h * 0.12); });
  const glass = canvasTex(128, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#4f6772'); gr.addColorStop(1, '#86a2ad'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, 0, w * 0.45, h); g.fillStyle = '#dcdad4'; for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 2, h); for (let y = 0; y < h; y += 42) g.fillRect(0, y, w, 3); });
  lm(wallGeo(r, 0, roofAt, 12, 10, (i) => !highEdge(i)), LM_MAT({ map: concrete }));
  lm(wallGeo(scaleRing(r, 0.985), 0, (i) => roofAt(i) - 1.2, 3, 6, highEdge), LM_MAT({ map: glass }));
  // the roof, drawn from the aerial photo (north up): grass inside white edge walls, curving pale paths,
  // sunken courtyards with white rims, long skylight slits. Coordinates are pixels of that photo's roof (165..750 × 130..1250).
  const SZ = 1024, FX = (px) => (px - 165) / 585, FY = (py) => (py - 130) / 1120;
  const W2 = (fx, fz) => { const u = lo + fx * (hi - lo), v = z0 + fz * (z1 - z0); return [u * ex[0] + v * ey[0], u * ex[1] + v * ey[1]]; };
  const PATHS = [
    [[165, 400], [250, 393], [330, 408], [385, 432], [420, 470]],
    [[165, 548], [260, 527], [380, 517], [480, 522], [555, 540], [600, 580], [705, 592]],
    [[555, 540], [580, 520], [600, 500]], [[600, 580], [575, 620]],
    [[592, 330], [640, 338], [700, 352], [750, 360]], [[655, 500], [700, 520]],
    [[165, 925], [250, 890], [360, 865], [430, 878], [560, 905], [690, 935]],
    [[385, 640], [385, 760], [400, 868]], [[165, 1238], [440, 1238]], [[690, 1240], [750, 1240]],
  ];
  const COURTS = [   // [x0, y0, x1, y1, floor colour]
    [585, 265, 700, 330, '#4a4d4f'], [232, 432, 368, 484, '#d8d3c6'], [590, 442, 675, 500, '#4a4d4f'],
    [440, 918, 590, 1248, '#d2c7ae'], [368, 618, 585, 642, '#e8e4da'],
  ];
  const SLITS = [[238, 258, 264, 355], [440, 262, 455, 462], [488, 262, 500, 462], [562, 265, 598, 525], [565, 690, 580, 860], [358, 618, 372, 880]];
  const LINES = [[[330, 272], [580, 228]], [[270, 318], [330, 302]], [[180, 657], [360, 628]], [[590, 228], [720, 250]]];
  const lawn = canvasTex(SZ, SZ, (g, w, h) => {
    const X = (px) => FX(px) * w, Y = (py) => FY(py) * h;
    g.fillStyle = '#7fa75a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { g.fillStyle = i % 3 ? 'rgba(40,70,20,.08)' : 'rgba(255,255,220,.07)'; g.fillRect(hash(i) * w, hash(i + 77) * h, 6, 3); }
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const pl of PATHS) { g.strokeStyle = '#e7e1d3'; g.lineWidth = 3.6 * SZ / (hi - lo); g.beginPath(); pl.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.stroke(); }
    g.lineCap = 'butt';
    for (const [p0, p1] of LINES) { g.strokeStyle = '#d9dbd6'; g.lineWidth = 2; g.beginPath(); g.moveTo(X(p0[0]), Y(p0[1])); g.lineTo(X(p1[0]), Y(p1[1])); g.stroke(); }
    for (const [x0, y0, x1, y1, col] of COURTS) { g.fillStyle = '#f2f0ea'; g.fillRect(X(x0) - 3, Y(y0) - 3, X(x1) - X(x0) + 6, Y(y1) - Y(y0) + 6); g.fillStyle = col; g.fillRect(X(x0) + 3, Y(y0) + 3, X(x1) - X(x0) - 6, Y(y1) - Y(y0) - 6); }
    for (const [x0, y0, x1, y1] of SLITS) { g.fillStyle = '#f2f0ea'; g.fillRect(X(x0), Y(y0), X(x1) - X(x0), Y(y1) - Y(y0)); g.fillStyle = '#9aa6ab'; g.fillRect(X(x0) + 2, Y(y0) + 2, Math.max(1, X(x1) - X(x0) - 4), Y(y1) - Y(y0) - 4); }
    g.strokeStyle = '#f2f0ea'; g.lineWidth = 10; g.strokeRect(0, 0, w, h);                       // the white edge
  });
  lawn.wrapS = lawn.wrapT = THREE.ClampToEdgeWrapping; lawn.anisotropy = 8;
  const cap = capGeo(r, roofAt), p = cap.attributes.position, uv = [];
  for (let i = 0; i < p.count; i++) { p.setY(i, roofXZ(p.getX(i), p.getZ(i))); uv.push(FXw(p.getX(i), p.getZ(i)), 1 - FYw(p.getX(i), p.getZ(i))); }
  cap.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); cap.computeVertexNormals();
  lm(cap, LM_MAT({ map: lawn }));
  // white concrete rims round the courtyards and slits, following the slope
  const wallPos = [];
  const slopeWall = (A, Bp, hgt) => {
    const [ax, az] = W2(A[0], A[1]), [bx, bz] = W2(Bp[0], Bp[1]), L = Math.hypot(bx - ax, bz - az) || 1, K = Math.max(1, Math.ceil(L / 4));
    for (let k = 0; k < K; k++) {
      const xa = lerp(ax, bx, k / K), za = lerp(az, bz, k / K), xb = lerp(ax, bx, (k + 1) / K), zb = lerp(az, bz, (k + 1) / K);
      if (!pip(xa, za, r) || !pip(xb, zb, r)) continue;
      const ya = roofXZ(xa, za) - 0.3, yb = roofXZ(xb, zb) - 0.3;
      wallPos.push(xa, ya, za, xb, yb, zb, xb, yb + hgt, zb, xa, ya, za, xb, yb + hgt, zb, xa, ya + hgt, za);
    }
  };
  for (const [x0, y0, x1, y1] of [...COURTS, ...SLITS]) {
    const c4 = [[FX(x0), FY(y0)], [FX(x1), FY(y0)], [FX(x1), FY(y1)], [FX(x0), FY(y1)]];
    for (let i = 0; i < 4; i++) slopeWall(c4[i], c4[(i + 1) % 4], 1.0);
  }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wallPos, 3)); wg.computeVertexNormals();
  lm(wg, LM_MAT({ color: C('#efede7') }));
  const rimG = wallGeo(r, 0, (i) => roofAt(i) + 1.1, 10, 10), rp = rimG.attributes.position;   // the roof edge: a thick white fascia on the high, glazed side
  for (let i = 0; i < rp.count; i++) if (rp.getY(i) < 0.01) rp.setY(i, roofXZ(rp.getX(i), rp.getZ(i)) - (FYw(rp.getX(i), rp.getZ(i)) < 0.12 ? 2.6 : 0.9));
  rimG.computeVertexNormals(); lm(rimG, LM_MAT({ color: C('#f1efea') }));
}

/* the new Aarhus stadium on Stadion Allé (Zaha Hadid Architects with Sweco and Tredje Natur, under construction):
   rhythmic timber ribs around the bowl, a translucent roof ring over the stands */
function rayHit(ring, c, ang) {      // distance from c to the ring along a direction
  const dx = Math.cos(ang), dz = Math.sin(ang); let best = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], ex = b[0] - a[0], ez = b[1] - a[1];
    const den = dx * ez - dz * ex; if (Math.abs(den) < 1e-9) continue;
    const t = ((a[0] - c[0]) * ez - (a[1] - c[1]) * ex) / den, u = ((a[0] - c[0]) * dz - (a[1] - c[1]) * dx) / den;
    if (t > 0 && u >= 0 && u <= 1) best = Math.max(best, t);
  }
  return best;
}
function buildStadium(st) {
  // after ZHA's renders: a rounded bowl under a pale grey roof with a thick white edge and a glazed strip round the opening;
  // below it slender white columns that branch into pointed arches, warm timber between them, a glazed concourse at the foot;
  // dark blue seats in one tier
  const out = ringOf(st.out), inn = ringOf(st.in), c = centroid(inn), N = 200, HC = 12, HT = 23, HR = 27;
  const A = [], Ro = [], Ri = [];
  for (let k = 0; k <= N; k++) { const a = k / N * Math.PI * 2; A.push(a); Ro.push(rayHit(out, c, a) - 4); Ri.push(rayHit(inn, c, a)); }
  for (let pass = 0; pass < 6; pass++) for (let k = 1; k < N; k++) Ro[k] = (Ro[k - 1] + 2 * Ro[k] + Ro[k + 1]) / 4;   // round the corners
  Ro[N] = Ro[0];
  const at = (f) => { f = ((f % N) + N) % N; const k = Math.min(N - 1, Math.floor(f)), t = f - k; return { a: lerp(A[k], A[k + 1], t), ro: lerp(Ro[k], Ro[k + 1], t), ri: lerp(Ri[k], Ri[k + 1], t) }; };
  const P = (o, r, y, side = 0) => [c[0] + Math.cos(o.a) * r - Math.sin(o.a) * side, y, c[1] + Math.sin(o.a) * r + Math.cos(o.a) * side];
  const geo = (pos, uv) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g; };
  const ring = (rA, yA, rB, yB, uvV = [0, 1], uScale = 1) => {        // a strip all round the bowl between two (radius, height) curves
    const pos = [], uv = [];
    for (let k = 0; k < N; k++) {
      const o0 = at(k), o1 = at(k + 1);
      pos.push(...P(o0, rA(o0), yA(o0)), ...P(o1, rA(o1), yA(o1)), ...P(o1, rB(o1), yB(o1)), ...P(o0, rA(o0), yA(o0)), ...P(o1, rB(o1), yB(o1)), ...P(o0, rB(o0), yB(o0)));
      uv.push(k * uScale, uvV[0], (k + 1) * uScale, uvV[0], (k + 1) * uScale, uvV[1], k * uScale, uvV[0], (k + 1) * uScale, uvV[1], k * uScale, uvV[1]);
    }
    return geo(pos, uv);
  };
  const flare = (o, y) => o.ro + 2.5 * Math.pow(clamp(y / HT, 0, 1), 2);    // the façade leans out towards the roof
  // glazed concourse, then warm timber up to the roof
  const conc = canvasTex(64, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5d686e'); gr.addColorStop(1, '#8f8062'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,214,150,.35)'; g.fillRect(0, h * 0.55, w, h * 0.3); g.fillStyle = '#d9d4c8'; g.fillRect(0, 0, 3, h); });
  lm(ring((o) => o.ro - 1.2, () => 0, (o) => o.ro - 1.2, () => 6.5), LM_MAT({ map: conc }));
  const slats = canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#c99d68'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 6) { g.fillStyle = x % 12 ? '#b98b58' : '#d7b07c'; g.fillRect(x, 0, 2, h); } });
  slats.wrapS = THREE.RepeatWrapping;
  const facY = (t) => lerp(6.5, HT, t);
  const fac = []; for (let j = 0; j < 4; j++) fac.push(ring((o) => flare(o, facY(j / 4)) - 0.8, () => facY(j / 4), (o) => flare(o, facY((j + 1) / 4)) - 0.8, () => facY((j + 1) / 4), [j / 4, (j + 1) / 4], 0.5));
  for (const g of fac) lm(g, LM_MAT({ map: slats }));
  // the columns and their arches: white, one every ~7 m; each column branches at 12 m into two curves that meet the neighbours'
  let per = 0; for (let k = 0; k < N; k++) per += Math.hypot(Ro[k + 1] * Math.cos(A[k + 1]) - Ro[k] * Math.cos(A[k]), Ro[k + 1] * Math.sin(A[k + 1]) - Ro[k] * Math.sin(A[k]));
  const NR = Math.round(per / 7), sp = per / NR, col = [];
  const beam = (pts, wd, dp) => {      // a square-ish beam along a list of [side, y] points in the column's plane
    for (let i = 0; i < pts.length - 1; i++) for (const [s0, s1, r0, r1] of [[-wd, wd, 0, 0], [-wd, -wd, 0, -dp], [wd, wd, 0, -dp]]) {
      const [a, b] = [pts[i], pts[i + 1]];
      const q = (p, sd, dr) => P(p.o, flare(p.o, p.y) + dr, p.y, p.side + sd);
      const A0 = q({ ...a }, s0, r0), A1 = q({ ...a }, s1, r1), B0 = q({ ...b }, s0, r0), B1 = q({ ...b }, s1, r1);
      col.push(...A0, ...A1, ...B1, ...A0, ...B1, ...B0);
    }
  };
  for (let j = 0; j < NR; j++) {
    const f = j / NR * N, o = at(f);
    beam([{ o, y: 0, side: 0 }, { o, y: HC, side: 0 }], 0.45, 0.9);
    for (const dir of [-1, 1]) {
      const pts = []; for (let i = 0; i <= 10; i++) { const u = i / 10; pts.push({ o: at(f + dir * u * 0.5 * N / NR), y: HC + (HT - HC) * Math.sin(u * Math.PI / 2), side: 0 }); }
      beam(pts, 0.3, 0.7);
    }
  }
  lm(geo(col), LM_MAT({ color: C('#f3f1ec') }));
  // the roof: a thick white edge, pale grey metal over the stands, a glazed strip round the opening
  const edgeR = (o) => flare(o, HT) + 4;
  lm(ring(edgeR, () => HT - 1.2, edgeR, () => HR - 1.5), LM_MAT({ color: C('#fbfbf9') }));
  lm(ring((o) => flare(o, HT) - 0.8, () => HT, edgeR, () => HT - 1.2), LM_MAT({ color: C('#e9e7e2') }));       // soffit
  const metal = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#d6d9dc'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.35)'; for (let x = 0; x < w; x += 8) g.fillRect(x, 0, 2, h); });
  metal.wrapS = metal.wrapT = THREE.RepeatWrapping;
  const inR = (o) => o.ri + (o.ro - o.ri) * 0.22, midR = (o) => o.ri + (o.ro - o.ri) * 0.42;
  lm(ring(edgeR, () => HR - 1.5, midR, () => HR + 0.6, [0, 1], 0.6), LM_MAT({ map: metal }));
  const glass = new THREE.Mesh(ring(midR, () => HR + 0.6, inR, () => HR + 0.2), LM_MAT({ color: C('#cfe0e8'), transparent: true, opacity: 0.55, depthWrite: false }));
  glass.renderOrder = 5; scene.add(glass);
  lm(ring(inR, () => HR - 1.2, inR, () => HR + 0.4), LM_MAT({ color: C('#ffffff') }));
  // one tier of dark blue seats down to the pitch
  const seats = canvasTex(64, 256, (g, w, h) => { g.fillStyle = '#dcdde0'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) { g.fillStyle = '#1c2f6e'; g.fillRect(0, y + 2, w, 5); } g.fillStyle = '#dcdde0'; g.fillRect(w * 0.47, 0, w * 0.06, h); });
  lm(ring((o) => o.ri + 2, () => 1.5, (o) => o.ro - 2, () => 20, [0, 1], 0.25), LM_MAT({ map: seats }));
  const ax = obbAxis(inn), ay = [-ax[1], ax[0]], PU = (x, z) => x * ax[0] + z * ax[1], PV = (x, z) => x * ay[0] + z * ay[1];
  let x0 = Infinity, x1 = -Infinity, q0 = Infinity, q1 = -Infinity; for (const p of inn) { x0 = Math.min(x0, PU(p[0], p[1])); x1 = Math.max(x1, PU(p[0], p[1])); q0 = Math.min(q0, PV(p[0], p[1])); q1 = Math.max(q1, PV(p[0], p[1])); }
  x0 -= 2; x1 += 2; q0 -= 2; q1 += 2;
  const LU = x1 - x0, LV = q1 - q0, CW = 1024, CH = Math.round(CW * LV / LU), mpx = CW / LU;
  const pitch = canvasTex(CW, CH, (g, w, h) => {
    g.fillStyle = '#4f8a3c'; g.fillRect(0, 0, w, h);                                                   // run-off
    const cx = w / 2, cy = h / 2, P = (u, v) => [cx + u * mpx, cy + v * mpx], hl = 52.5, hw = 34;
    for (let i = 0; i < 14; i++) { g.fillStyle = i % 2 ? '#5f9a45' : '#68a44d'; const [sx] = P(-hl + i * 7.5, 0); g.fillRect(sx, cy - hw * mpx, 7.5 * mpx + 1, 2 * hw * mpx); }
    g.strokeStyle = 'rgba(255,255,255,.92)'; g.lineWidth = Math.max(2, 0.12 * mpx);
    const rect = (u0, v0, u1, v1) => { const [a0, b0] = P(u0, v0), [a1, b1] = P(u1, v1); g.strokeRect(a0, b0, a1 - a0, b1 - b0); };
    const circ = (u, v, rad, s0 = 0, s1 = Math.PI * 2) => { const [a0, b0] = P(u, v); g.beginPath(); g.arc(a0, b0, rad * mpx, s0, s1); g.stroke(); };
    rect(-hl, -hw, hl, hw);                                                                              // touchlines and goal lines
    g.beginPath(); g.moveTo(...P(0, -hw)); g.lineTo(...P(0, hw)); g.stroke();                            // halfway line
    circ(0, 0, 9.15); g.fillStyle = '#fff'; for (const u of [0, -hl + 11, hl - 11]) { const [a0, b0] = P(u, 0); g.beginPath(); g.arc(a0, b0, 0.3 * mpx + 1, 0, Math.PI * 2); g.fill(); }
    for (const sg of [-1, 1]) {
      rect(Math.min(sg * hl, sg * (hl - 16.5)), -20.16, Math.max(sg * hl, sg * (hl - 16.5)), 20.16);     // penalty area
      rect(Math.min(sg * hl, sg * (hl - 5.5)), -9.16, Math.max(sg * hl, sg * (hl - 5.5)), 9.16);         // goal area
      const a = Math.acos(5.5 / 9.15); circ(sg * (hl - 11), 0, 9.15, sg > 0 ? Math.PI - a : -a, sg > 0 ? Math.PI + a : a);   // penalty arc
      for (const sv of [-1, 1]) circ(sg * hl, sv * hw, 1, 0, Math.PI * 2);                              // corner arcs (clipped by the run-off look)
    }
  });
  const pg = capGeo(scaleRing(inn, 1.03, c), 0.6), pp = pg.attributes.position, pu = [];
  for (let i = 0; i < pp.count; i++) pu.push((PU(pp.getX(i), pp.getZ(i)) - x0) / LU, 1 - (PV(pp.getX(i), pp.getZ(i)) - q0) / LV);
  pg.setAttribute('uv', new THREE.Float32BufferAttribute(pu, 2)); lm(pg, LM_MAT({ map: pitch }));
  // a pale plaza round the stadium
  const plaza = new THREE.Mesh(ring((o) => o.ro - 1.5, () => 0.32, (o) => o.ro + 16, () => 0.32), withFade(new THREE.MeshLambertMaterial({ color: C('#e3ddd2'), polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 })));
  plaza.receiveShadow = true; scene.add(plaza);
}

/* Kulbroen: the old coal conveyor bridge in Sydhavnen, now a raised walkway, and its tower */
function buildKulbro(kb, tower) {
  const Y0 = 9, W = 2.4, pos = [], side = [], legs = [], su = [];
  const geo = (p) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; };
  // the low buildings next to the walkway (4–14 m): where the deck meets one it rides up onto its roof
  const low = [];
  if (CITY) for (const bb of CITY.b) {
    const h = bb[0] * CITY.unit; if (h < 4 || h > 14) continue;
    const r = []; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 6; i < bb.length; i += 2) { const x = bb[i] * CITY.unit, z = bb[i + 1] * CITY.unit; r.push([x, z]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    if (x1 < 480 || x0 > 880 || z1 < 160 || z0 > 420) continue;
    low.push({ h, r, x0, x1, z0, z1 });
  }
  const edgeD = (x, z, r) => { let d = 1e9; for (let i = 0; i < r.length; i++) { const a2 = r[i], b2 = r[(i + 1) % r.length], dx = b2[0] - a2[0], dz = b2[1] - a2[1], L2 = dx * dx + dz * dz || 1, t = clamp(((x - a2[0]) * dx + (z - a2[1]) * dz) / L2, 0, 1); d = Math.min(d, Math.hypot(x - a2[0] - t * dx, z - a2[1] - t * dz)); } return d; };
  const onRoof = (x, z) => { let y = 0; for (const o of low) { if (x < o.x0 - 3 || x > o.x1 + 3 || z < o.z0 - 3 || z > o.z1 + 3) continue; if (pip(x, z, o.r) || edgeD(x, z, o.r) < 2.6) y = Math.max(y, o.h + 0.35); } return y; };
  const deckYAt = (x, z) => Math.max(Y0, onRoof(x, z));
  for (const flat of kb.decks) {
    const path = ringOf(flat), D = [];                       // resample every ~3 m, then limit the slope to 1:4 so it ramps up and down
    for (let i = 0; i < path.length - 1; i++) { const a2 = path[i], b2 = path[i + 1], L = Math.hypot(b2[0] - a2[0], b2[1] - a2[1]), K = Math.max(1, Math.ceil(L / 3)); for (let k = 0; k < K; k++) D.push([lerp(a2[0], b2[0], k / K), lerp(a2[1], b2[1], k / K)]); }
    D.push(path[path.length - 1]);
    const raw = D.map(([x, z]) => deckYAt(x, z)), run = [0]; for (let i = 1; i < D.length; i++) run.push(run[i - 1] + Math.hypot(D[i][0] - D[i - 1][0], D[i][1] - D[i - 1][1]));
    const Y = raw.map((_, i) => { let y = Y0; for (let j = 0; j < D.length; j++) y = Math.max(y, raw[j] - Math.abs(run[i] - run[j]) * 0.25); return y; });
    for (let i = 0; i < D.length - 1; i++) {
      const a2 = D[i], b2 = D[i + 1], L = Math.hypot(b2[0] - a2[0], b2[1] - a2[1]); if (L < 0.01) continue;
      const nx = -(b2[1] - a2[1]) / L * W, nz = (b2[0] - a2[0]) / L * W, ya = Y[i], yb = Y[i + 1];
      for (const d of [0, -1.2]) pos.push(a2[0] - nx, ya + d, a2[1] - nz, b2[0] - nx, yb + d, b2[1] - nz, b2[0] + nx, yb + d, b2[1] + nz, a2[0] - nx, ya + d, a2[1] - nz, b2[0] + nx, yb + d, b2[1] + nz, a2[0] + nx, ya + d, a2[1] + nz);
      for (const sg of [-1, 1]) {
        const ax2 = a2[0] + nx * sg, az2 = a2[1] + nz * sg, bx2 = b2[0] + nx * sg, bz2 = b2[1] + nz * sg, u0 = run[i] / 8, u1 = run[i + 1] / 8;
        side.push(ax2, ya - 1.2, az2, bx2, yb - 1.2, bz2, bx2, yb + 2.6, bz2, ax2, ya - 1.2, az2, bx2, yb + 2.6, bz2, ax2, ya + 2.6, az2);
        su.push(u0, 0, u1, 0, u1, 1, u0, 0, u1, 1, u0, 1);
      }
      if (Math.floor(run[i + 1] / 16) > Math.floor(run[i] / 16) && onRoof(a2[0], a2[1]) === 0) legs.push([a2[0], a2[1], ya]);
    }
  }
  for (const flat of kb.steps || []) {        // stairs from the street up to the deck (Den Spanske Trappe, and down at the east end)
    const l = ringOf(flat); let a2 = l[0]; const b2 = l[l.length - 1], top = deckYAt(b2[0], b2[1]);
    let L = Math.hypot(b2[0] - a2[0], b2[1] - a2[1]); const need = top * 1.4;
    if (L < need) { a2 = [b2[0] + (a2[0] - b2[0]) / L * need, b2[1] + (a2[1] - b2[1]) / L * need]; L = need; }
    const nx = -(b2[1] - a2[1]) / L * 2, nz = (b2[0] - a2[0]) / L * 2, K = 24;
    for (let k = 0; k < K; k++) {
      const t0 = k / K, t1 = (k + 1) / K, y0 = top * t0 + 0.3, y1 = top * t1 + 0.3, x0 = lerp(a2[0], b2[0], t0), z0 = lerp(a2[1], b2[1], t0), x1 = lerp(a2[0], b2[0], t1), z1 = lerp(a2[1], b2[1], t1);
      pos.push(x0 - nx, y0, z0 - nz, x1 - nx, y0, z1 - nz, x1 + nx, y0, z1 + nz, x0 - nx, y0, z0 - nz, x1 + nx, y0, z1 + nz, x0 + nx, y0, z0 + nz);
      pos.push(x1 - nx, y0, z1 - nz, x1 - nx, y1, z1 - nz, x1 + nx, y1, z1 + nz, x1 - nx, y0, z1 - nz, x1 + nx, y1, z1 + nz, x1 + nx, y0, z1 + nz);
    }
  }
  lm(geo(pos), LM_MAT({ color: C('#6d625a') }));
  const truss = canvasTex(256, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#5a5049'; g.lineWidth = 5; g.strokeRect(2, 2, w - 4, h - 4); g.beginPath(); for (let x = 0; x < w; x += 32) { g.moveTo(x, h); g.lineTo(x + 16, 0); g.lineTo(x + 32, h); } g.stroke(); });
  truss.wrapS = THREE.RepeatWrapping;
  const sg = geo(side); sg.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2));
  lm(sg, LM_MAT({ map: truss, transparent: true, alphaTest: 0.4 }));
  const legG = new THREE.CylinderGeometry(0.5, 0.6, 1, 8).translate(0, 0.5, 0), legM = LM_MAT({ color: C('#5a5049') });
  for (const [x, z, y] of legs) { const m = new THREE.Mesh(legG, legM); m.scale.set(1, y - 1.2, 1); m.position.set(x, 0, z); m.castShadow = true; scene.add(m); }
  if (tower) {
    const lattice = canvasTex(64, 128, (g, w, h) => { g.fillStyle = '#7a6b60'; g.fillRect(0, 0, w, h); g.strokeStyle = '#4e443e'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke(); g.fillStyle = '#4e443e'; g.fillRect(0, 0, w, 6); });
    lm(wallGeo(tower, 0, 26, 8, 8), LM_MAT({ map: lattice })); lm(capGeo(tower, 26), LM_MAT({ color: C('#5a5049') }));
  }
}

/* Mindet 6 (C.F. Møller, ~145 m): a bright, slender tower of stacked segments in light terrazzo fins with glass between,
   recessed green foyer bands where the segments meet, rising from the preserved grain store with its public roof garden */
function buildMindet(md) {
  // after photos of the finished tower: four stacked blocks, each shifted a little against the one below; every bay pairs a tall
  // dark window with a folded white terrazzo panel that juts out at one edge (the sawtooth relief), a thin white line at each floor;
  // the top block is mostly dark glass; recessed green foyers between blocks; the old grain store below with its green roof.
  // The relief is real geometry and the only texture is low-frequency (one floor), so nothing shimmers at a distance.
  const out = ringOf(md.out), tw = ringOf(md.tower), c = centroid(tw), H = md.h || 145, BASE = 22;
  const ax = obbAxis(tw), ay = [-ax[1], ax[0]];
  const store = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#eeebe4'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.05)'; g.fillRect(0, h - 3, w, 3); g.fillStyle = '#4e5960'; g.fillRect(w * 0.3, h * 0.28, w * 0.4, h * 0.42); });
  lm(wallGeo(out, 0, BASE, 4, 4.4), LM_MAT({ map: store }));
  const garden = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#86aa63'; g.fillRect(0, 0, w, h); for (let i = 0; i < 46; i++) { g.fillStyle = i % 2 ? '#67944c' : '#a3c283'; g.beginPath(); g.arc(hash(i) * w, hash(i + 9) * h, 4 + hash(i + 3) * 7, 0, Math.PI * 2); g.fill(); } g.fillStyle = '#e7e0d1'; g.fillRect(0, h * 0.47, w, h * 0.06); g.fillRect(w * 0.47, 0, w * 0.06, h); });
  garden.wrapS = garden.wrapT = THREE.RepeatWrapping;
  const cap = capGeo(out, BASE), cp = cap.attributes.position, cu = []; for (let i = 0; i < cp.count; i++) cu.push(cp.getX(i) / 24, cp.getZ(i) / 24);
  cap.setAttribute('uv', new THREE.Float32BufferAttribute(cu, 2)); lm(cap, LM_MAT({ map: garden }));
  const par = []; for (let i = 0; i < out.length; i++) { const p = out[i], q = out[(i + 1) % out.length]; par.push(p[0], BASE, p[1], q[0], BASE, q[1], q[0], BASE + 1.1, q[1], p[0], BASE, p[1], q[0], BASE + 1.1, q[1], p[0], BASE + 1.1, p[1]); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(par, 3)); pg.computeVertexNormals(); lm(pg, LM_MAT({ color: C('#f3f1eb') }));
  // glazing behind the panels: dark glass with a thin white line per floor (3.6 m), the only texture on the tower
  const glazing = (dark) => canvasTex(16, 64, (g, w, h) => { g.fillStyle = dark ? '#4a5c68' : '#6c8494'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, 0, w, h * 0.5); g.fillStyle = '#efede7'; g.fillRect(0, 0, w, h * 0.09); });
  const glassM = LM_MAT({ map: glazing(false) }), white = LM_MAT({ color: C('#f2f0ea') });
  const foyerM = LM_MAT({ color: C('#4f7355') });
  const cuts = [BASE, 54, 84, 114, H], shift = [[0, 0], [2.2, 0.6], [-0.8, -1.4], [1.4, 1.2]];
  const fins = [], caps = [];
  for (let k = 0; k < 4; k++) {
    const y0 = k ? cuts[k] + 2.8 : BASE + 0.05, y1 = cuts[k + 1], [su, sv] = shift[k];
    const ring = tw.map(([x, z]) => [x + ax[0] * su + ay[0] * sv, z + ax[1] * su + ay[1] * sv]);
    lm(wallGeo(ring, y0, y1, 2.8, 3.6), glassM);
    const BAY = 2.8, DEPTH = 0.55, every = 1;
    for (let i = 0; i < ring.length; i++) {                 // the folded white panels, one per bay (every other bay on the top block)
      const p = ring[i], q = ring[(i + 1) % ring.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 3) continue;
      const ux = (q[0] - p[0]) / L, uz = (q[1] - p[1]) / L, nx = uz, nz = -ux;           // outward normal for a counter-clockwise ring
      const nb = Math.floor(L / BAY), off = (L - nb * BAY) / 2;
      for (let j = 0; j < nb; j += every) {
        const t0 = off + j * BAY + 0.1, t1 = t0 + BAY * 0.62;
        const ax0 = p[0] + ux * t0, az0 = p[1] + uz * t0, bx = p[0] + ux * t1, bz = p[1] + uz * t1, ox = bx + nx * DEPTH, oz = bz + nz * DEPTH;
        fins.push(ax0, y0, az0, ox, y0, oz, ox, y1, oz, ax0, y0, az0, ox, y1, oz, ax0, y1, az0);       // the sloping face
        fins.push(ox, y0, oz, bx, y0, bz, bx, y1, bz, ox, y0, oz, bx, y1, bz, ox, y1, oz);             // the short return
      }
    }
    caps.push(capGeo(scaleRing(ring, 1.015, centroid(ring)), y1 + 0.03));
    if (k) lm(wallGeo(scaleRing(tw, 0.9, c), cuts[k] + 0.03, y0 - 0.03, 6, 2.8), foyerM);     // recessed green foyer between blocks
  }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fins, 3)); fg.computeVertexNormals(); lm(fg, white);
  for (const cg of caps) lm(cg, white);
  const top = tw.map(([x, z]) => [x + ax[0] * shift[3][0] + ay[0] * shift[3][1], z + ax[1] * shift[3][0] + ay[1] * shift[3][1]]);
  lm(slabGeo(scaleRing(top, 0.5, centroid(top)), H + 0.03, H + 3.5), LM_MAT({ color: C('#d9d7d1') }));
}

/* Søsterhøjsenderen (Cibicom): concrete shaft with the equipment rooms near the top, a red-and-white steel mast on it, guy wires */
function buildSosterhoj([x, z]) {
  const shaftTex = canvasTex(64, 256, (g, w, h) => { g.fillStyle = '#e4dcc4'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(60,60,60,.55)'; for (let y = 10; y < h; y += 22) for (let xx = 6; xx < w; xx += 21) g.fillRect(xx + ((y / 22) % 2) * 10, y, 3, 4); });
  const deck = LM_MAT({ color: C('#d9d8d3') }), steel = LM_MAT({ color: C('#b4b7ba') });
  const ring = canvasTex(128, 32, (g, w, h) => { g.fillStyle = '#cfd2d2'; g.fillRect(0, 0, w, h); g.fillStyle = '#56636b'; g.fillRect(0, h * 0.3, w, h * 0.4); });
  const blue = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#a9c8de'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, 0, w, h * 0.08); g.fillStyle = 'rgba(70,90,110,.25)'; for (let i = 0; i < w; i += 16) g.fillRect(i, 0, 1, h); });
  const parts = [
    [new THREE.CylinderGeometry(4.0, 4.6, 52, 28).translate(0, 26, 0), LM_MAT({ map: shaftTex })],        // the cream concrete shaft
    [new THREE.CylinderGeometry(8.6, 8.2, 2.6, 36).translate(0, 53.3, 0), deck],                          // lower platform
    [new THREE.CylinderGeometry(6.4, 6.4, 4.2, 32).translate(0, 56.7, 0), LM_MAT({ map: ring })],          // equipment ring between the platforms
    [new THREE.CylinderGeometry(8.6, 8.2, 2.6, 36).translate(0, 60.1, 0), deck],                          // upper platform
    [new THREE.CylinderGeometry(5.0, 5.0, 14, 32).translate(0, 68.4, 0), LM_MAT({ map: blue })],          // the pale blue top section
    [new THREE.CylinderGeometry(4.2, 5.2, 1.4, 32).translate(0, 76.1, 0), deck],
    [new THREE.CylinderGeometry(0.5, 0.85, 140, 10).translate(0, 76.8 + 70, 0), steel],                   // steel mast to 216 m
  ];
  for (const [geo, mat] of parts) { const m = new THREE.Mesh(geo, mat); m.position.set(x, 0, z); m.castShadow = true; scene.add(m); }
  const wires = [];
  for (const [y, rr] of [[110, 70], [160, 105], [205, 135]]) for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 + 0.4; wires.push(x, y, z, x + Math.cos(a) * rr, 0, z + Math.sin(a) * rr); }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
  scene.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: C('#6b6e72'), transparent: true, opacity: 0.6 })));
}

/* Tivoli Friheden: Pariserhjulet, the Sky Tower and drop tower, striped carousel tents, roller-coaster track */
function buildTivoli(tv) {
  const add = (geo, mat, x = 0, y = 0, z = 0, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; scene.add(m); return m; };
  const white = LM_MAT({ color: C('#f4f2ec') }), steel = LM_MAT({ color: C('#c9ccd0') }), cols = ['#e4573d', '#f2b632', '#3f9fd3', '#68b86b', '#ef86ad', '#8a5fbf'];
  if (tv.wheel) {                      // the Ferris wheel: 30 m, white rim and spokes on an A-frame, colourful gondolas
    const [x, z] = tv.wheel, R0 = 14, H = 16.5, grp = new THREE.Group(); grp.position.set(x, 0, z); grp.rotation.y = 0.5; scene.add(grp);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(R0, 0.35, 8, 64), white); rim.position.y = H; grp.add(rim);
    const rim2 = rim.clone(); rim2.position.z = 1.6; grp.add(rim2);
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, sp = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, R0, 5), white); sp.position.set(Math.cos(a) * R0 / 2, H + Math.sin(a) * R0 / 2, 0.8); sp.rotation.z = a - Math.PI / 2; grp.add(sp);
      const gd = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 0.8, 1.6, 10), LM_MAT({ color: C(cols[i % cols.length]) })); gd.position.set(Math.cos(a) * R0, H + Math.sin(a) * R0 - 1.2, 0.8); grp.add(gd); }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 2.4, 12).rotateX(Math.PI / 2), steel); hub.position.set(0, H, 0.8); grp.add(hub);
    for (const zz of [-1.2, 2.8]) for (const sx of [-1, 1]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, Math.hypot(H, 6), 6), white); leg.position.set(sx * 3, H / 2, zz); leg.rotation.z = sx * Math.atan2(6, H); grp.add(leg); }
    grp.traverse((o) => { o.castShadow = true; });
  }
  for (const [x, z, hgt] of tv.towers || []) {   // Sky Tower and the drop tower: a tall mast with a coloured ring of seats
    add(new THREE.CylinderGeometry(0.9, 1.2, hgt, 10).translate(0, hgt / 2, 0), white, x, 0, z);
    add(new THREE.CylinderGeometry(3.2, 3.2, 1.4, 20).translate(0, hgt * 0.7, 0), LM_MAT({ color: C('#e4573d') }), x, 0, z);
    add(new THREE.ConeGeometry(1.4, 3, 10).translate(0, hgt + 1.5, 0), LM_MAT({ color: C('#f2b632') }), x, 0, z);
  }
  const tent = canvasTex(256, 32, (g, w, h) => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#f6f3ea' : '#e4573d'; g.fillRect(i * w / 16, 0, w / 16 + 1, h); } });
  const tent2 = canvasTex(256, 32, (g, w, h) => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#f2b632' : '#3f9fd3'; g.fillRect(i * w / 16, 0, w / 16 + 1, h); } });
  (tv.carousels || []).forEach(([x, z, rad], i) => {   // carousels: a striped tent roof on posts, a pennant on top
    const r = Math.max(5, Math.min(rad, 11));
    add(new THREE.ConeGeometry(r, r * 0.6, 24, 1, true).translate(0, 5 + r * 0.3, 0), LM_MAT({ map: i % 2 ? tent2 : tent }), x, 0, z);
    add(new THREE.CylinderGeometry(r * 0.96, r * 0.96, 0.8, 24, 1, true).translate(0, 4.8, 0), LM_MAT({ color: C(cols[(i + 2) % cols.length]) }), x, 0, z);
    add(new THREE.CylinderGeometry(0.3, 0.3, 5, 6).translate(0, 2.5, 0), steel, x, 0, z);
    add(new THREE.ConeGeometry(0.5, 1.6, 6).translate(0, 5.8 + r * 0.6, 0), LM_MAT({ color: C('#f2b632') }), x, 0, z);
  });
  (tv.coasters || []).forEach((flat, ci) => {    // roller coasters: a looping track ribbon on supports
    const l = ringOf(flat), c = centroid(l), pos = [], N = 72, rr = Math.max(8, Math.max(...l.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1])))) * 0.9;
    const at = (k) => { const a = k / N * Math.PI * 2; return [c[0] + Math.cos(a) * rr, 5 + 4 * Math.sin(a * 3 + ci) + 3, c[1] + Math.sin(a) * rr * 0.7]; };
    for (let k = 0; k < N; k++) { const [ax2, ay2, az2] = at(k), [bx2, by2, bz2] = at(k + 1), dx = bx2 - ax2, dz = bz2 - az2, L = Math.hypot(dx, dz) || 1, nx = -dz / L * 0.9, nz = dx / L * 0.9;
      pos.push(ax2 - nx, ay2, az2 - nz, bx2 - nx, by2, bz2 - nz, bx2 + nx, by2, bz2 + nz, ax2 - nx, ay2, az2 - nz, bx2 + nx, by2, bz2 + nz, ax2 + nx, ay2, az2 + nz);
      if (k % 6 === 0) add(new THREE.CylinderGeometry(0.2, 0.25, ay2, 5).translate(0, ay2 / 2, 0), steel, ax2, 0, az2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); add(g, LM_MAT({ color: C(ci % 2 ? '#3f9fd3' : '#e4573d') }));
  });
}

/* Marselisborg Dyrehave: small herds of deer at true size (about 1.6 m long) grazing in open glades */
const DEER_SIZE = 2.5;     // drawn 2.5× life size so the herds read from the pause camera
function buildDeer(dz) {
  const lawn = LM_MAT({ color: C('#a9c785'), polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 });   // drawn over the map's own green
  for (const gl of dz.glades) { const m = new THREE.Mesh(capGeo(ringOf(gl.poly), 0.34), lawn); m.receiveShadow = true; scene.add(m); }   // irregular meadows
  if (dz.deerMesh) {                // the deer model (an STL reduced to ~900 triangles), one instanced mesh for the whole herd
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(dz.deerMesh.map((v) => v / 1000), 3)); g.computeVertexNormals();
    const inst = new THREE.InstancedMesh(g, LM_MAT({ color: C('#8f5d38'), flatShading: true }), dz.deer.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), sv = new THREE.Vector3(), pv = new THREE.Vector3();
    dz.deer.forEach(([x, z, rot, sc], i) => { q.setFromAxisAngle(up, rot); pv.set(x, 0.3, z); sv.setScalar(sc * DEER_SIZE); M.compose(pv, q, sv); inst.setMatrixAt(i, M); });
    inst.castShadow = true; inst.computeBoundingSphere(); scene.add(inst);
    return;
  }
  const coat = LM_MAT({ color: C('#94603a') }), dark = LM_MAT({ color: C('#5b3a23') }), pale = LM_MAT({ color: C('#efe6d6') }), horn = LM_MAT({ color: C('#d7c7a6') });
  const body = new THREE.SphereGeometry(1, 12, 8).scale(0.78, 0.42, 0.3), rump = new THREE.SphereGeometry(0.18, 8, 6);
  const leg = new THREE.CylinderGeometry(0.045, 0.035, 0.8, 5).translate(0, -0.4, 0), neck = new THREE.CylinderGeometry(0.09, 0.13, 0.55, 6).translate(0, 0.27, 0);
  const head = new THREE.ConeGeometry(0.13, 0.42, 7).rotateZ(-Math.PI / 2), ear = new THREE.ConeGeometry(0.05, 0.16, 4), tine = new THREE.CylinderGeometry(0.018, 0.025, 0.45, 4).translate(0, 0.22, 0);
  for (const [x, z, rot, sc, stag, grazing] of dz.deer) {
    const d = new THREE.Group(); d.position.set(x, 0, z); d.rotation.y = rot; d.scale.setScalar(sc);
    const add = (geo, mat, px, py, pz, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); m.rotation.set(rx, ry, rz); m.castShadow = true; d.add(m); return m; };
    add(body, coat, 0, 1.1, 0);
    add(rump, pale, -0.72, 1.12, 0);
    for (const [lx, lz] of [[0.5, 0.15], [0.5, -0.15], [-0.5, 0.15], [-0.5, -0.15]]) add(leg, dark, lx, 0.82, lz);
    const nk = add(neck, coat, 0.62, 1.22, 0, 0, 0, grazing ? -2.1 : -0.45);       // neck up, or down to the grass
    const hx = grazing ? 1.05 : 0.86, hy = grazing ? 0.45 : 1.72;
    add(head, coat, hx + 0.12, hy, 0, 0, 0, grazing ? -1.1 : 0.2);
    for (const ez of [0.08, -0.08]) add(ear, coat, hx, hy + 0.14, ez, ez * 4, 0, 0);
    if (stag) for (const az of [0.07, -0.07]) { add(tine, horn, hx - 0.02, hy + 0.12, az, az * 5, 0, -0.35); add(tine, horn, hx + 0.06, hy + 0.3, az * 2.2, az * 9, 0, 0.45); }
    scene.add(d);
  }
}

/* Nordre Kirkegård: hedged grave plots on lawn, gravel paths, avenues of trees */
function buildNordre(nk) {
  const T = 36;       // texture tile in metres
  const plots = canvasTex(512, 512, (g, w, h) => {
    const m = w / T; g.fillStyle = '#8fb07a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.fillStyle = i % 2 ? 'rgba(40,70,25,.07)' : 'rgba(255,255,230,.06)'; g.fillRect(hash(i + 3) * w, hash(i + 31) * h, 5, 3); }
    g.fillStyle = '#c9c3a9'; g.fillRect(0, 0, w, 0.8 * m); g.fillRect(0, 0, 0.8 * m, h);                 // narrow gravel lanes between the blocks
    for (let by = 2.4; by < T - 3; by += 5.6) for (let bx = 2.4; bx < T - 4; bx += 4.2) {          // a plot: low clipped hedge, gravel, a headstone
      const x = bx * m, y = by * m, pw = 3.4 * m, ph = 4.6 * m;
      g.fillStyle = '#4f6e44'; g.fillRect(x, y, pw, ph);                                             // a thin clipped hedge round a grassed plot
      g.fillStyle = '#9cbb84'; g.fillRect(x + 0.25 * m, y + 0.25 * m, pw - 0.5 * m, ph - 0.5 * m);
      if (hash(bx * 3 + by * 5) < 0.3) { g.fillStyle = '#d6cfbd'; g.fillRect(x + 0.6 * m, y + 0.5 * m, pw - 1.2 * m, 1.2 * m); }
      g.fillStyle = hash(bx * 7 + by) < 0.5 ? '#9a9c9c' : '#b9b5ad'; g.fillRect(x + pw / 2 - 0.6 * m, y + 0.6 * m, 1.2 * m, 0.5 * m);
      if (hash(bx + by * 13) < 0.5) { g.fillStyle = '#c96b6b'; g.fillRect(x + pw / 2 - 0.3 * m, y + 1.6 * m, 0.6 * m, 0.6 * m); }
    }
  });
  plots.wrapS = plots.wrapT = THREE.RepeatWrapping; plots.anisotropy = 8;
  const big = ringOf(nk.out.reduce((a, b) => (b.length > a.length ? b : a))), ax = obbAxis(big), ay = [-ax[1], ax[0]];
  for (const flat of nk.out) {
    const g = capGeo(ringOf(flat), 0.18), p = g.attributes.position, uv = [];
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); uv.push((x * ax[0] + z * ax[1]) / T, (x * ay[0] + z * ay[1]) / T); }
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const m = new THREE.Mesh(g, withFade(new THREE.MeshLambertMaterial({ map: plots, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }))); m.receiveShadow = true; scene.add(m);
  }
  const pm = new THREE.Mesh(ribbonGeometry(nk.paths, 1, 2.2, 0.26), withFade(new THREE.MeshLambertMaterial({ color: C('#d8cfb9'), polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })));
  pm.receiveShadow = true; scene.add(pm);
  // avenues: tall clipped limes along the tree rows, one every 7 m
  const spots = [];
  for (const flat of nk.rows) { const l = ringOf(flat); for (let i = 0; i < l.length - 1; i++) { const a = l[i], b = l[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let t = 0; t < L; t += 7) spots.push([lerp(a[0], b[0], t / L), lerp(a[1], b[1], t / L)]); } }
  for (let i = 0; i < (nk.trees || []).length; i += 2) spots.push([nk.trees[i], nk.trees[i + 1]]);
  const rings = nk.out.map(ringOf), inside = (x, z) => rings.some((r) => pip(x, z, r));
  let n = 0;                     // trees lining the paths, alternating sides, with gaps
  for (const flat of nk.paths) { const l = ringOf(flat); for (let i = 0; i < l.length - 1; i++) { const a = l[i], b = l[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1) continue;
    for (let t = 6; t < L; t += 15) { n++; if (hash(n * 17) < 0.35) continue; const sd = n % 2 ? 3.4 : -3.4, x = lerp(a[0], b[0], t / L) - (b[1] - a[1]) / L * sd, z = lerp(a[1], b[1], t / L) + (b[0] - a[0]) / L * sd; if (inside(x, z)) spots.push([x, z]); } } }
  const B = rings.flat(); let bx0 = Infinity, bx1 = -Infinity, bz0 = Infinity, bz1 = -Infinity; for (const [x, z] of B) { bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); bz0 = Math.min(bz0, z); bz1 = Math.max(bz1, z); }
  for (let i = 0; i < 260; i++) { const x = lerp(bx0, bx1, hash(i * 5 + 1)), z = lerp(bz0, bz1, hash(i * 5 + 2)); if (inside(x, z)) spots.push([x, z]); }   // and old trees scattered among the graves
  if (!spots.length) return;
  const inst = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), withFade(new THREE.MeshLambertMaterial({ flatShading: true })), spots.length);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pv = new THREE.Vector3(), cols = [C('#4f6f43'), C('#5b7c4b'), C('#46663d')];
  spots.forEach(([x, z], i) => { const r = 2.8 + hash(i * 3) * 1.8, k = 1.3 + hash(i * 7) * 0.8; pv.set(x, r * k, z); sc.set(r, r * k, r); M.compose(pv, q, sc); inst.setMatrixAt(i, M); inst.setColorAt(i, cols[i % 3]); });
  inst.castShadow = true; inst.receiveShadow = true; scene.add(inst);
}

/* detailed OSM building parts (Domkirken, Rådhuset): textured walls and real roof shapes */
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
function buildDetail(parts) {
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
    const mh = pt.mh, h = pt.h, rh = Math.min(pt.rh || 0, (h - mh) * 0.95);
    let per = 0; for (let i = 0; i < n; i++) per += Math.hypot(ring[(i + 1) % n][0] - ring[i][0], ring[(i + 1) % n][1] - ring[i][1]);
    const kind = pt.mat === 'brick' ? 'brick' : pt.mat === 'ybrick' ? (h - mh > 30 ? 'ytower' : 'ybrick') : ['render', 'stone', 'palace'].includes(pt.mat) ? pt.mat : pt.mat === 'glass' ? 'glass' : (pt.mat === 'marble' && per > 14 && h - mh > 3) ? 'marble' : null;
    const wk = kind ? 'wall-' + kind : 'wall' + pt.w, wm = matFor(wk, () => LM_MAT(kind ? { map: detailTex(kind) } : { color: C(pt.w) }));
    const BF = { brick: [6.5, 24], ybrick: [3.6, 3.2], ytower: [2.6, 2.9], render: [5, 12], stone: [h - mh, h - mh], palace: [3.4, 4.2] }, [bay, floor] = BF[kind] || [3.2, 3.6];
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
function makeRoute(route) {
  const step = route.step, P = route.pts, n = P.length / 2;
  const x = new Float32Array(n), z = new Float32Array(n), hx = new Float32Array(n), hz = new Float32Array(n), hw = new Float32Array(n);
  for (let i = 0; i < n; i++) { x[i] = P[2 * i] / 10; z[i] = P[2 * i + 1] / 10; hw[i] = (route.hw ? route.hw[i] : 50) / 10; }
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 4), b = Math.min(n - 1, i + 4), dx = x[b] - x[a], dz = z[b] - z[a], L = Math.hypot(dx, dz) || 1; hx[i] = dx / L; hz[i] = dz / L; }
  const len = (n - 1) * step;
  function at(d, o = {}) {
    if (d <= 0) { o.x = x[0] + hx[0] * d; o.z = z[0] + hz[0] * d; o.hx = hx[0]; o.hz = hz[0]; o.w = hw[0]; return o; }
    const f = Math.min(d / step, n - 1.0001), i = Math.floor(f), t = f - i;
    o.x = x[i] + (x[i + 1] - x[i]) * t; o.z = z[i] + (z[i + 1] - z[i]) * t; o.hx = hx[i]; o.hz = hz[i]; o.w = hw[i]; return o;
  }
  function heading(d, span = 160) { const a = at(d - span), b = at(d + span); const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1; return [dx / L, dz / L]; }
  // the organiser's km markers: course distance <-> race km, piecewise between markers
  const marks = route.km || [], mk = [0, ...marks, len], mkKm = [0, ...marks.map((_, i) => i + 1), MARATHON];
  const interp = (v, xs, ys) => { if (v <= xs[0]) return ys[0]; for (let i = 1; i < xs.length; i++) if (v <= xs[i]) return ys[i - 1] + (v - xs[i - 1]) / (xs[i] - xs[i - 1]) * (ys[i] - ys[i - 1]); return ys[ys.length - 1]; };
  const pts2 = (arr) => { const o = []; for (let i = 0; i < (arr || []).length; i += 2) o.push([arr[i] / 10, arr[i + 1] / 10]); return o; };
  return { n, x, z, hx, hz, hw, step, len, at, heading, headingAvg: heading, kmToD: (km) => interp(km, mkKm, mk), dToKm: (d) => interp(d, mk, mkKm), stage: pts2(route.stage), fin: pts2(route.fin) };
}
async function ribbonTexture() {      // the race's own ribbon: the name in white along a blue band
  try { await document.fonts.load('700 80px "Barlow Condensed"'); } catch { /* fall back */ }
  const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 128; const g = cv.getContext('2d');
  g.fillStyle = PAL.blue; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = '#ffffff'; g.textBaseline = 'middle';
  g.font = '700 74px "Barlow Condensed", "Arial Narrow", sans-serif';
  let xx = 70; for (let r = 0; r < 2; r++) { for (const ch of (EMBED ? 'AARHUS CITY HALF' : 'BESTSELLER AARHUS CITY HALF')) { g.fillText(ch, xx, 68); xx += g.measureText(ch).width + 9; } xx += 160; }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping; tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}
function buildRibbon(tex) {      // one band, constant width, edges turned over ~50 m so it never twists; grey dashes ahead, the race's text and the field's density behind
  const n = R.n, W = 5.2, S = 6;
  const pos = new Float32Array(n * 6), dist = new Float32Array(n * 2), side = new Float32Array(n * 2), heat = new Float32Array(n * 2), nrm = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - S), b = Math.min(n - 1, i + S);
    let dx = R.x[b] - R.x[a], dz = R.z[b] - R.z[a]; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    for (let k2 = 0; k2 < 2; k2++) { const sg = k2 ? 1 : -1, k = i * 2 + k2; pos[k * 3] = R.x[i] - dz * W * sg; pos[k * 3 + 1] = 1.6; pos[k * 3 + 2] = R.z[i] + dx * W * sg; dist[k] = i * R.step; side[k] = sg; nrm[k * 2] = -dz; nrm[k * 2 + 1] = dx; }
  }
  const idx = []; for (let i = 0; i < n - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aDist', new THREE.BufferAttribute(dist, 1)); g.setAttribute('aSide', new THREE.BufferAttribute(side, 1));
  g.setAttribute('aHeat', new THREE.BufferAttribute(heat, 1).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aN', new THREE.BufferAttribute(nrm, 2)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -12, polygonOffsetUnits: -12, depthWrite: false,
    uniforms: { uTex: { value: tex }, uReveal: { value: 1e9 }, uFrom: { value: -1 }, uTo: { value: 1e9 }, uHeat: { value: 0 }, uWide: { value: 0 }, uBlue: { value: C(PAL.blue) }, uGrey: { value: C('#8f8b86') }, uMid: { value: C(PAL.heatMid) }, uHi: { value: C(PAL.heatHi) } },
    vertexShader: `attribute float aDist; attribute float aSide; attribute float aHeat; attribute vec2 aN; uniform float uWide; varying float vD; varying float vS; varying float vH;
      void main(){ vD = aDist; vS = aSide; vH = aHeat; vec3 p = position + vec3(aN.x, 0.0, aN.y) * aSide * uWide; gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.0); }`,   // widened while the field's density is shown
    fragmentShader: `uniform sampler2D uTex; uniform float uReveal, uHeat, uFrom, uTo; uniform vec3 uBlue, uGrey, uMid, uHi; varying float vD; varying float vS; varying float vH;
      void main(){
        if (vD < uFrom || vD > uTo) discard;
        if (vD > uReveal) { if (abs(vS) > 0.55 || fract(vD / 36.0) > 0.5) discard; gl_FragColor = vec4(uGrey, 1.0); }
        else {
          float textMask = smoothstep(0.25, 0.75, texture2D(uTex, vec2(vD / 166.0, 0.5 - vS * 0.62)).r);
          float h = clamp(vH, 0.0, 1.0);
          vec3 band = mix(uBlue, uHi, smoothstep(0.08, 0.95, h)); band = mix(uBlue, band, uHeat);
          vec3 c = mix(band, vec3(1.0), textMask * (1.0 - uHeat));
          c *= mix(0.92 + 0.08 * smoothstep(1.0, 0.9, abs(vS)), 1.0, uHeat);
          gl_FragColor = vec4(c, 1.0);
        }
        ${OUTPUT} }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 20; scene.add(mesh);
  return { mesh, heat, attr: g.getAttribute('aHeat') };
}
const kmMarks = [];
function buildKmPosts() {      // a marker every 5 km: a blue post with a white cap and a "5 km" tag, plus the start arch
  const grp = new THREE.Group();
  const poleG = new THREE.CylinderGeometry(1.2, 1.2, 1, 8).translate(0, 0.5, 0), capG = new THREE.SphereGeometry(3, 14, 10);
  const poleM = new THREE.MeshLambertMaterial({ color: C(PAL.blue) }), capM = new THREE.MeshLambertMaterial({ color: C('#ffffff') });
  const o = {};
  for (let k = 5; k < MARATHON; k += 5) {
    R.at(R.kmToD(k), o);
    const pole = new THREE.Mesh(poleG, poleM); pole.scale.set(1, 30, 1); pole.position.set(o.x, 0, o.z); pole.castShadow = true;
    const cap = new THREE.Mesh(capG, capM); cap.position.set(o.x, 32, o.z);
    grp.add(pole, cap);
    const L = addLabel(o.x, 36, o.z, 'km'); setLabel(L, `${k} km`); kmMarks.push({ k, L });
  }
  const s = R.at(0, {}), [hx, hz] = R.heading(0, 40), w = Math.max(9, (routeData.hw[0] || 60) / 10 + 3);
  scene.add(buildArch(s.x + hx * 30, s.z + hz * 30, Math.atan2(hx, hz), Math.max(24, w * 2.2)));   // deliberately oversized so it reads from the route camera   // a few metres up the course, so the start circle doesn't cover it
  scene.add(grp); return grp;
}
function buildArch(x, z, ry, w) {
  const H = 22, cut = 7, R0 = 3.2, grp = new THREE.Group(), blue = new THREE.MeshLambertMaterial({ color: C('#1f2fd0') }), navy = new THREE.MeshLambertMaterial({ color: C('#14207f') });
  const P = [[-w, 0], [-w, H - cut], [-w + cut, H], [w - cut, H], [w, H - cut], [w, 0]].map(([px, py]) => new THREE.Vector3(px, py, 0));
  for (let i = 0; i < P.length - 1; i++) {     // fat inflated tubes between the corners, a ball at each joint so it reads as one inflatable
    const a2 = P[i], b2 = P[i + 1], L = a2.distanceTo(b2), m = new THREE.Mesh(new THREE.CylinderGeometry(R0, R0, L, 14), blue);
    m.position.copy(a2).add(b2).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b2.clone().sub(a2).normalize()); m.castShadow = true; grp.add(m);
    if (i) { const j = new THREE.Mesh(new THREE.SphereGeometry(R0, 14, 10), blue); j.position.copy(a2); grp.add(j); }
  }
  for (const sx of [-w, w]) { const foot = new THREE.Mesh(new THREE.BoxGeometry(R0 * 2.6, 0.5, R0 * 2.6), navy); foot.position.set(sx, 0.25, 0); grp.add(foot); }
  const bw = (w - cut) * 2 * 0.86, bh = 4.6;
  const panel = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, R0 * 2 + 0.12), navy); panel.position.set(0, H, 0); grp.add(panel);

  grp.position.set(x, 0, z); grp.rotation.y = ry; return grp;
}
function flatDisc(grp, geo, hex, op = 1) {
  const m = new THREE.Mesh(geo.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: C(hex), transparent: true, opacity: op, depthTest: false, depthWrite: false }));
  m.renderOrder = 26; grp.add(m); return m;
}
function buildStartRing() {    // the circle where the ribbon begins (start and finish), as on the half marathon page
  const grp = new THREE.Group(), s = R.at(0, {});
  flatDisc(grp, new THREE.CircleGeometry(1.25, 48), PAL.blue); flatDisc(grp, new THREE.CircleGeometry(0.9, 48), '#ffffff'); flatDisc(grp, new THREE.CircleGeometry(0.45, 32), PAL.blue);
  grp.position.set(s.x, 2.2, s.z); scene.add(grp); return grp;
}
function buildLead() {         // the puck at the head of the ribbon while the course is drawn
  const grp = new THREE.Group();
  flatDisc(grp, new THREE.CircleGeometry(1.25, 48), PAL.blue); flatDisc(grp, new THREE.CircleGeometry(0.9, 48), '#ffffff');
  grp.userData.pulse = flatDisc(grp, new THREE.RingGeometry(1.25, 1.5, 48), '#ffffff', 0);
  grp.position.y = 2.4; grp.visible = false; scene.add(grp); return grp;
}
// a beacon for each sight: a column of light and a ring on the ground that wake up when the course reaches it
const beacons = [];
function buildBeacons(list) {
  const colG = new THREE.CylinderGeometry(3, 3, 1, 20, 1, true).translate(0, 0.5, 0);
  const ringG = new THREE.RingGeometry(16, 22, 48).rotateX(-Math.PI / 2);
  for (const s of list) {
    const col = new THREE.Mesh(colG, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uOn: { value: 0 }, uC: { value: C(s.kind === 'note' ? PAL.red : PAL.blue) } },
      vertexShader: `varying float vY; void main(){ vY = position.y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `uniform float uOn; uniform vec3 uC; varying float vY; void main(){ float a = (1.0 - vY) * uOn * 0.75; gl_FragColor = vec4(mix(uC, vec3(1.0), 0.25), a); ${OUTPUT} }`,
    }));
    col.scale.set(1, 160, 1); col.position.set(s.x, 0, s.z); col.renderOrder = 25;
    const ring = new THREE.Mesh(ringG, new THREE.MeshBasicMaterial({ color: C(s.kind === 'note' ? PAL.red : PAL.blue), transparent: true, opacity: 0, depthWrite: false }));
    ring.position.set(s.x, 2, s.z); ring.renderOrder = 24;
    scene.add(col, ring);
    beacons.push({ s, col, ring, on: 0, want: 0 });
  }
}

/* ── the field: every finisher, modelled from the public results (no names) ─────────────────────── */
let F = null, runners = null, markers = [], selLabels = [], hotLabels = [], poiEls = [], noteWins = [], STATS = null, CHEER = [];
let simT = 1800, runnersOp = 0, heatOn = 0, clockOn = false, exPlaying = false;
const rp = { list: [], t: 0, t0: 0, t1: 1, playing: true, speed: 1 }, SPEEDS = [0.5, 1, 2, 4], MAX_SEL = 5;
const SEL_COL = EMBED ? ['#142950', '#E93D0D', '#7D8AA6', '#c99700', '#8e3fb8'] : ['#0d00c4', '#e4572e', '#14966a', '#c99700', '#8e3fb8'];   // one colour per selected runner
function prepField(field) {
  const N = field.t.length, md = field.model;
  const TT = Float32Array.from(field.t), S = Float32Array.from(field.s), G = Uint8Array.from(field.g), B = new Uint8Array(N), O = new Float32Array(N);
  for (let i = 0; i < N; i++) { let b = 0; while (b < md.buckets.length - 1 && TT[i] > md.buckets[b].max) b++; B[i] = b; O[i] = (hash(i * 13 + 1) - 0.5) * 2; }
  let maxEnd = 0, lastStart = 0; for (let i = 0; i < N; i++) { maxEnd = Math.max(maxEnd, TT[i] + S[i]); lastStart = Math.max(lastStart, S[i]); }
  return { N, T: TT, S, G, B, O, Dm: md.D.map((k) => R.kmToD(k)), prof: md.buckets.map((b) => b.F), raw: field, maxEnd, lastStart };
}
function runnerDist(i, t) {      // distance along the course of runner i at clock t; state 0 waiting, 1 running, 2 finished
  const el = t - F.S[i]; if (el < 0) return [el, 0];
  const TT = F.T[i]; if (el >= TT) return [el - TT, 2];
  const f = el / TT, Fp = F.prof[F.B[i]], D = F.Dm; let k = 0; while (k < Fp.length - 2 && f > Fp[k + 1]) k++;
  const u = (f - Fp[k]) / (Fp[k + 1] - Fp[k] || 1); return [D[k] + (D[k + 1] - D[k]) * u, 1];
}
function passTime(i, d) {         // the clock time runner i reaches course distance d
  const D = F.Dm, Fp = F.prof[F.B[i]]; let k = 0; while (k < D.length - 2 && d > D[k + 1]) k++;
  const u = clamp((d - D[k]) / (D[k + 1] - D[k] || 1), 0, 1); return F.S[i] + (Fp[k] + (Fp[k + 1] - Fp[k]) * u) * F.T[i];
}
function windowAt(kms) {          // first and last runner past any of these race km
  let a = Infinity, b = -Infinity;
  for (const km of kms) { const d = R.kmToD(km); for (let i = 0; i < F.N; i++) { const t = passTime(i, d); if (t < a) a = t; if (t > b) b = t; } }
  return [a, b];
}
const WALK_IN = 150, WALK_OUT = 200, LINGER = 700, FADE_OUT = 140, _o = {}, _s = {};
function runnerXZ(i, t, out) {
  const [d, st] = runnerDist(i, t); out.d = d; out.hx = 0; out.hz = 0;
  if (st === 0) {                 // in the park, then walk to the mat
    const sp = R.stage[Math.floor(hash(i * 3 + 7) * R.stage.length)]; R.at(0, _s);
    const w = -d, q = w > WALK_IN ? 0 : smooth(1 - w / WALK_IN);
    const lx = _s.x - _s.hz * F.O[i] * (_s.w - 1), lz = _s.z + _s.hx * F.O[i] * (_s.w - 1);
    out.x = lerp(sp[0], lx, q); out.z = lerp(sp[1], lz, q); out.v = 1; return st;
  }
  if (st === 2) {                 // walk into Rådhusparken, linger, fade
    const e = d; if (e > LINGER + FADE_OUT) { out.v = 0; return st; }
    const fp = R.fin[Math.floor(hash(i * 5 + 11) * R.fin.length)]; R.at(R.len, _o);
    const q = smooth(Math.min(1, e / WALK_OUT)); out.x = lerp(_o.x, fp[0], q); out.z = lerp(_o.z, fp[1], q);
    out.v = e < LINGER ? 1 : 1 - (e - LINGER) / FADE_OUT; return st;
  }
  R.at(d, _o); const w = Math.max(1, _o.w - 1.2);
  out.x = _o.x - _o.hz * F.O[i] * w; out.z = _o.z + _o.hx * F.O[i] * w; out.v = 1; out.hx = _o.hx; out.hz = _o.hz; return st;
}
function progress(i, t) { const [d, st] = runnerDist(i, t); return st === 0 ? -1e6 + d : st === 1 ? d : 1e6 - (F.S[i] + F.T[i]); }
function buildRunners() {
  const N = F.N, pos = new Float32Array(N * 3), alpha = new Float32Array(N), col = new Float32Array(N * 3), size = new Float32Array(N).fill(1), base = new Float32Array(N * 3), head = new Float32Array(N * 2);
  const gc = PAL.groups.map((h) => C(h));
  for (let i = 0; i < N; i++) { const c = gc[F.G[i]]; base[i * 3] = col[i * 3] = c.r; base[i * 3 + 1] = col[i * 3 + 1] = c.g; base[i * 3 + 2] = col[i * 3 + 2] = c.b; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aCol', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aSize', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aHead', new THREE.BufferAttribute(head, 2).setUsage(THREE.DynamicDrawUsage));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uSize: { value: 4.4 }, uScale: { value: 1 }, uOp: { value: 0 }, uAspect: { value: 1 }, uRim: { value: C('#0a0870') } },
    vertexShader: `attribute float aAlpha; attribute vec3 aCol; attribute float aSize; attribute vec2 aHead;
      uniform float uSize, uScale, uOp, uAspect; varying vec3 vC; varying float vA; varying vec2 vDir; varying float vTail;
      void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mv;
        float px = clamp(uSize * aSize * uScale / -mv.z, 2.4 * aSize, 11.0 * aSize); gl_PointSize = px * 2.6;
        vec4 c1 = projectionMatrix * modelViewMatrix * vec4(position + vec3(aHead.x, 0.0, aHead.y) * 6.0, 1.0);
        vec2 d = (c1.xy / c1.w - gl_Position.xy / gl_Position.w) * vec2(uAspect, 1.0); float l = length(d);
        vDir = l > 0.000001 ? vec2(d.x, -d.y) / l : vec2(0.0); vTail = step(0.000001, l) * smoothstep(3.0, 6.5, px / aSize);
        vA = aAlpha * uOp; vC = aCol; }`,
    fragmentShader: `uniform vec3 uRim; varying vec3 vC; varying float vA; varying vec2 vDir; varying float vTail;
      void main(){ if (vA < 0.01) discard;
        vec2 p = (gl_PointCoord - 0.5) * 2.6; float r = length(p); float dotA = 1.0 - smoothstep(0.44, 0.5, r);
        float along = dot(p, -vDir), across = abs(dot(p, vec2(-vDir.y, vDir.x))); float f = clamp(along / 1.15, 0.0, 1.0), w = 0.3 * (1.0 - f);
        float tail = vTail * step(0.0, along) * (1.0 - smoothstep(w, w + 0.08, across)) * (1.0 - f) * (1.0 - f) * 0.6;
        float a = max(dotA, tail); if (a < 0.01) discard;
        vec3 c = mix(mix(vC, uRim, 0.3), mix(vC, uRim, smoothstep(0.34, 0.40, r)), dotA);
        gl_FragColor = vec4(c, a * vA); ${OUTPUT} }`,
  });
  const pts = new THREE.Points(g, m); pts.renderOrder = 30; pts.frustumCulled = false; scene.add(pts);
  return { pts, pos, alpha, col, size, base, head, m, g };
}
function buildMarker(hex) {     // a tall pin with a soft beam over a selected runner, so it can be found from far away
  const grp = new THREE.Group(), c = C(hex), mat = new THREE.MeshLambertMaterial({ color: c, emissive: c.clone().multiplyScalar(0.45) });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 30, 10).translate(0, 15, 0), mat);
  const head = new THREE.Mesh(new THREE.SphereGeometry(3.2, 16, 12), mat); head.position.y = 31;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 1, 16, 1, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uC: { value: c } },
    vertexShader: `varying float vY; void main(){ vY = position.y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uC; varying float vY; void main(){ gl_FragColor = vec4(mix(uC, vec3(1.0), 0.2), (1.0 - vY) * 0.55); ${OUTPUT} }` }));
  beam.scale.set(1, 160, 1); beam.position.y = 34; beam.renderOrder = 25;
  const ring = new THREE.Mesh(new THREE.RingGeometry(6, 8.5, 40).rotateX(-Math.PI / 2).translate(0, 2.4, 0), new THREE.MeshBasicMaterial({ color: c }));
  const pulse = new THREE.Mesh(new THREE.RingGeometry(8.5, 10.5, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false }));
  pulse.position.y = 2.2; pulse.visible = !REDUCED; pole.castShadow = true;
  grp.add(pole, head, beam, ring, pulse); grp.visible = false; grp.userData.pulse = pulse; scene.add(grp); return grp;
}
const CELL = 12, HEAT_FULL = 70;       // ~70 runners on 36 m of road reads as the densest red
let grid = null, gw = 0, gh = 0, gx0 = 0, gz0 = 0;
function initGrid(win) { gx0 = win[0] - 700; gz0 = win[2] - 700; gw = Math.ceil((win[1] - win[0] + 1400) / CELL); gh = Math.ceil((win[3] - win[2] + 1400) / CELL); grid = new Uint16Array(gw * gh); }
const cellOf = (x, z) => { const i = Math.floor((x - gx0) / CELL), j = Math.floor((z - gz0) / CELL); return (i < 0 || j < 0 || i >= gw || j >= gh) ? -1 : j * gw + i; };
function sampleGrid(x, z) { const i = Math.floor((x - gx0) / CELL), j = Math.floor((z - gz0) / CELL); let v = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const ii = i + a, jj = j + b; if (ii >= 0 && jj >= 0 && ii < gw && jj < gh) v += grid[jj * gw + ii]; } return v; }
function computeStats() {
  let winHome = Infinity; for (let i = 0; i < F.N; i++) winHome = Math.min(winHome, F.S[i] + F.T[i]);
  const ten = R.kmToD(10); let not10 = 0;
  for (let i = 0; i < F.N; i++) { const [d, st] = runnerDist(i, winHome); if (st === 0 || (st === 1 && d < ten)) not10++; }
  return { not10 };
}
function drawDistChart() {      // finish-time distribution: spikes just before the round times
  const svg = $('#distChart'); const W = 380, H = 200, L = 34, Rr = 10, Tp = 26, Bm = 24, FS = 10, DIM = '#5d5d66';
  const t0 = 3600, t1 = 12600, bins = new Array((t1 - t0) / 60).fill(0);
  for (let i = 0; i < F.N; i++) { const k = Math.floor((F.T[i] - t0) / 60); if (k >= 0 && k < bins.length) bins[k]++; }
  const mx = Math.max(...bins), targets = [5400, 6300, 7200, 8100, 9000, 9900], RED = '#d62828';
  const X = (t) => L + (t - t0) / (t1 - t0) * (W - L - Rr), Y = (v) => H - Bm - v / mx * (H - Tp - Bm), bw = (W - L - Rr) / bins.length;
  let o = '';
  for (let v = 0; v <= mx; v += 100) o += `<line x1="${L}" x2="${W - Rr}" y1="${Y(v)}" y2="${Y(v)}" stroke="rgba(0,0,0,${v ? .07 : .25})"/><text x="${L - 5}" y="${Y(v) + 3.5}" fill="${DIM}" font-size="${FS}" text-anchor="end">${fmtInt(v)}</text>`;
  bins.forEach((n, k) => { const t = t0 + k * 60; o += `<rect class="b" style="--k:${k}" x="${(X(t) + 0.15).toFixed(2)}" y="${Y(n).toFixed(1)}" width="${Math.max(0.6, bw - 0.3).toFixed(2)}" height="${(H - Bm - Y(n)).toFixed(1)}" fill="${PAL.blue}"/>`; });
  for (const g of targets) { const x = X(g).toFixed(1), lab = `${Math.floor(g / 3600)}:${String((g / 60) % 60).padStart(2, '0')}`; o += `<line x1="${x}" x2="${x}" y1="15" y2="${H - Bm}" stroke="${RED}" stroke-width="1.2"/><text x="${x}" y="11" fill="${RED}" font-size="9" font-weight="700" text-anchor="middle">${lab}</text>`; }
  for (let t = t0; t <= t1; t += 1800) o += `<text x="${X(t)}" y="${H - 7}" fill="${t === 7200 ? PAL.blue : DIM}" font-size="${FS}" font-weight="${t === 7200 ? 700 : 400}" text-anchor="${t === t1 ? 'end' : t === t0 ? 'start' : 'middle'}">${Math.floor(t / 3600)}:${String((t / 60) % 60).padStart(2, '0')}</text>`;
  svg.innerHTML = o; svg.setAttribute('aria-label', `${T('distAxis')}, 1:00–3:30`);
  $('#distLegend').innerHTML = `<span><i class="sq" style="background:${PAL.blue}"></i>${T('distAxis')}</span><span><i class="sq" style="background:${RED};width:3px"></i>${T('distTarget')}</span>`;
}
function drawPaceChart(md) {
  const svg = $('#paceChart'); const W = 380, H = 190, L = 38, Rr = 18, Tp = 24, Bm = 24, FS = 10, secs = ['0–1', '1–5', '5–10', '10–15', '15–20', '20–21'], rows = md.paceTable;
  let lo = Infinity, hi = -Infinity; for (const r of rows) for (const v of r.pace) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  lo = Math.floor(lo / 30) * 30; hi = Math.ceil(hi / 30) * 30;
  const X = (i) => L + i * (W - L - Rr) / (secs.length - 1), Y = (v) => Tp + (v - lo) / (hi - lo) * (H - Tp - Bm);
  let o = '';
  for (let v = lo; v <= hi; v += 30) o += `<line x1="${L}" x2="${W - Rr}" y1="${Y(v)}" y2="${Y(v)}" stroke="rgba(0,0,0,.07)"/><text x="${L - 6}" y="${Y(v) + 3}" fill="#5d5d66" font-size="${FS}" text-anchor="end">${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}</text>`;
  secs.forEach((t, i) => { o += `<text x="${X(i)}" y="${H - 7}" fill="#5d5d66" font-size="${FS}" text-anchor="middle">${t}</text>`; });
  rows.forEach((r, j) => { const c = PAL.chart[j % PAL.chart.length];
    o += `<path class="ln" style="--k:${j}" pathLength="1" d="${r.pace.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join('')}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round"/>`;
    r.pace.forEach((v, i) => { o += `<circle class="dot" style="--k:${j}" cx="${X(i)}" cy="${Y(v)}" r="3" fill="${c}" stroke="#fff" stroke-width="1.2"/>`; }); });
  o += `<text x="${L - 30}" y="${Tp - 12}" fill="#5d5d66" font-size="${FS}">${T('paceAxis')}</text>`;
  svg.setAttribute('aria-label', T('paceAxis')); svg.innerHTML = o;
  $('#paceLegend').innerHTML = rows.map((r, j) => `<span><i style="background:${PAL.chart[j % PAL.chart.length]}"></i>${TEXT[LANG].paceGroups[j] || r.label}</span>`).join('');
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
  const w = innerWidth, h = innerHeight, placed = [], meSeen = [];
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
      const stack = navActive === 'course' || navActive === 'find' ? 5 : 1;      // during the route, lift overlapping labels; elsewhere hide them to keep the overview clean
      const was = L.level || 0;
      if (L.sel != null) {          // selected runners keep a fixed order: each label sits above the earlier ones it is close to, and only drops once well clear
        let lv = 0; L.near = L.near || [];
        for (const P of meSeen) {
          const pad = L.near[P.sel] ? 34 : 0, close = Math.abs(sx - P.sx) < (bw + P.bw) / 2 + 6 + pad && Math.abs(sy - P.sy) < bh * 2.2 + pad;
          L.near[P.sel] = close; if (close) lv = Math.max(lv, P.lv + 1);
        }
        lift = lv * (bh + 4); vis = true; L.level = lv; meSeen.push({ sel: L.sel, sx, sy, bw, lv });
        placed.push([sx - bw / 2, sy - L.h - lift, sx + bw / 2, sy - L.h - lift + bh]);
      }
      for (let k = 0; k < stack && !vis; k++) {
        // hysteresis: a label that is lifted only drops to a lower level once there is clear room (a margin round it),
        // so two labels moving side by side don't flip up and down every frame
        const lf = k * (bh + 4), pad = k < was ? 26 : 0, box = [sx - bw / 2 - pad, sy - L.h - lf - pad * 0.5, sx + bw / 2 + pad, sy - L.h - lf + bh + pad * 0.5];
        if (!placed.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) { placed.push([sx - bw / 2, sy - L.h - lf, sx + bw / 2, sy - L.h - lf + bh]); vis = true; lift = lf; L.level = k; }
      }
    }
    const wasOn = L.el.classList.contains('on');
    L.el.classList.toggle('on', vis);
    if (vis) {
      L.liftS = L.liftS == null || !wasOn ? lift : L.liftS + (lift - L.liftS) * 0.2;     // the lift eases instead of snapping
      const lv = Math.round(L.liftS);
      if (L.lift !== lv) { L.lift = lv; L.el.style.setProperty('--lift', lv + 'px'); }
      L.el.style.transform = `translate(${sx}px, ${sy}px) translate(-50%, -100%)`;
    }
  }
}

/* ── chapters, camera ─────────────────────────────────────────────────── */
const sections = $$('[data-ch]');
const courseSec = sections.find((x) => x.dataset.ch === 'course');
const footerEl = $('footer'), wmEl = $('.wm'); let wmLift = -1, wmShown = null;
// the scene follows an eased copy of the scroll position, so mouse-wheel steps glide like a trackpad instead of jumping
let smoothY = scrollY;
function easeScroll(dt) {
  const d = scrollY - smoothY;
  if (playing || Math.abs(d) > innerHeight * 3) smoothY = scrollY;       // autoplay drives the scroll itself; long jumps snap
  else smoothY += d * (1 - Math.exp(-dt * 7));
  if (Math.abs(scrollY - smoothY) < 0.05) smoothY = scrollY;
}
function activeChapter() {
  if (EMBED) return embedChapter();
  const mid = innerHeight * 0.5, off = scrollY - smoothY;                  // section positions as if the page were at smoothY
  for (const s of sections) { const r = s.getBoundingClientRect(), top = r.top + off; if (top <= mid && top + r.height > mid) return { id: s.dataset.ch, p: clamp((mid - top) / r.height, 0, 1), el: s }; }
  return sections[0].getBoundingClientRect().top + off > mid ? { id: 'hero', p: 0 } : { id: 'explore', p: 1 };
}
const camPos = new THREE.Vector3(), camTgt = new THREE.Vector3(), wantPos = new THREE.Vector3(), wantTgt = new THREE.Vector3();
let userYaw = 0, userPitch = 0, userZoom = 1, yawGoal = 0, pitchGoal = 0, zoomGoal = 1, CENTER = [0, 0], SPAN = 6000;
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
function startPose(P, Tg) {    // looking north up Stadion Allé from beyond the stadium: Ceres Park in front, the start arch behind it
  const s0 = R.at(0, {}), [hx, hz] = camHeading(0), tx = lerp(STADC[0], s0.x, 0.55), tz = lerp(STADC[1], s0.z, 0.55);
  Tg.set(tx, 6, tz); P.set(tx - hx * 560 - hz * 300, 400, tz - hz * 560 + hx * 300);
}
function follow(d, back = 520, up = 360, side = 160) {
  const p = R.at(d, {}), [hx, hz] = camHeading(d);
  wantTgt.set(p.x + hx * 120, 0, p.z + hz * 120);
  wantPos.set(p.x - hx * back - hz * side, up, p.z - hz * back + hx * side);
}
const PAN = { x: 0, z: 0 }, LAYERS = { sights: true, km: true, notes: false };
let RBOX = [0, 0, 0, 0], STADC = [0, 0], WIN = [-1e4, 1e4, -1e4, 1e4];
const RECT = {};
function readRects(ch) {      // every layout read of the frame, done before anything is written
  if (EMBED) { const W = innerWidth, H = innerHeight; RECT.explore = { left: W > 860 ? W * 0.55 : W }; RECT.kicker = { top: H * 0.7 }; RECT.card = null; RECT.course = { top: 0 }; RECT.footer = H * 3; return; }
  RECT.explore = $('[data-ch="explore"] .card').getBoundingClientRect();
  RECT.kicker = $('.hero h1').getBoundingClientRect();
  const c = ch.el && ch.el.querySelector('.card'); RECT.card = c ? c.getBoundingClientRect() : null;
  RECT.course = courseSec.getBoundingClientRect();
  RECT.footer = footerEl.getBoundingClientRect().top;
}
function fitDist() {      // camera distance that fits the whole course beside the card
  const W = innerWidth, H = innerHeight, card = RECT.explore || { left: W * 0.6 };
  const free = W > 860 ? Math.max(320, card.left) : W, freeH = W > 860 ? H : H * 0.85;
  const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), w = RBOX[1] - RBOX[0], h = RBOX[3] - RBOX[2];
  return 1.22 * Math.max(h / 2 / t / (freeH / H), w / 2 / (t * free / H));
}
function birdsEye() {      // the whole course from above (tilted ~7 degrees), north at the top, fitted to the space beside the card
  const W = innerWidth, H = innerHeight, card = RECT.explore;
  const free = W > 860 ? Math.max(320, card.left) : W, freeH = W > 860 ? H : H * 0.85;
  const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), w = RBOX[1] - RBOX[0], h = RBOX[3] - RBOX[2];
  const D = 1.22 * Math.max(h / 2 / t / (freeH / H), w / 2 / (t * free / H));
  wantTgt.set((RBOX[0] + RBOX[1]) / 2 + PAN.x, 0, (RBOX[2] + RBOX[3]) / 2 + PAN.z);
  wantPos.set(wantTgt.x, D * Math.cos(0.12), wantTgt.z + D * Math.sin(0.12));
}
// which way the camera looks at each resident note: east for Marselis Boulevard, Aarhus Ø and Skåde Bakker, south for Risskov
// (orbitAround puts the camera at angle `ang` from the spot: π = to the west, so it looks east; -π/2 = to the north, so it looks south)
const NOTE_VIEW = { vaerkmester: Math.PI * 0.75, oe: Math.PI, midtbyen: Math.PI / 2, strandvejen: Math.PI };
const _fp = new THREE.Vector3(), _ft = new THREE.Vector3();
function orbitAround(x, z, ang, dist, up) { wantTgt.set(x, 0, z); wantPos.set(x + Math.cos(ang) * dist, up, z + Math.sin(ang) * dist); }

let routeData, ribbon, kmPosts, startRing, leadPuck, pinLabel, sightLabels = [], noteLabels = [], stopEls = [], noteEls = [];
const sight = (s) => (LANG === 'da' ? s.name : s.nameEn);
// the race-day chapters share one forward-moving clock (seconds after 10:00): each owns the next stretch of the morning
const RACE_T = { start: [-240, 1700], cheer: [1700, 4200], dist: [4200, 8400], pace: [8400, 10500], community: [10500, 13300] };   // the heatmap between start and cheer replays the morning on its own clock
const raceT = (id, p) => lerp(RACE_T[id][0], RACE_T[id][1], p);
function chapterState(ch, now, dt) {
  const p = ch.p; let reveal = 1e9;
  const sights = routeData.lm, notes = routeData.notes;
  runnersOp = 0; heatOn = 0; clockOn = false;
  let startView = false, litKm = 99, focusSight = -1, focusNote = -1, showPin = false, lead = -1, focus = null, focusW = 0, leaving = false;
  switch (ch.id) {
    case 'hero': overview(Math.sin(now * 0.00004) * 0.1 + p * 0.2, 1.0 - p * 0.1); if (EMBED) heroOn('domkirke'); litKm = -1; break;
    case 'course': {
      const q = clamp((p - HOLD) / (0.97 - HOLD), 0, 1), cs = courseAt(q), d = cs.d;
      reveal = d + 2; litKm = R.dToKm(d) + 0.15; if (q < 1) lead = d;
      const prev = cs.dw < 0 ? DW.find((o) => d > o.d && d - o.d < LEAVE) : null;
      if (cs.dw >= 0) {          // a pause at a highlight: from the runners' view, zoom in and arc a little way round the model
        const o = DW[cs.dw]; dwellPose(o, cs.t, wantPos, wantTgt);
        focus = o; focusW = smooth(clamp(cs.t / 0.25, 0, 1));
      } else if (prev) {         // just after a pause: hand back from where the arc ended to the runners' view
        const b = smooth((d - prev.d) / LEAVE); dwellPose(prev, 1, _fp, _ft); follow(d);
        wantPos.lerpVectors(_fp, wantPos, b); wantTgt.lerpVectors(_ft, wantTgt, b);
        focus = prev; focusW = 1 - smooth(clamp((d - prev.d) / (LEAVE * 0.6), 0, 1)); leaving = true;
      } else if (q >= 1) overview(0.25, 0.95);
      else if (p < HOLD) {     // the start: Ceres Park and the arch on Stadion Allé, stadium highlighted, then easing down into the runners' view
        startView = true; const t = clamp(p / HOLD, 0, 1), b = smooth(clamp((t - 0.55) / 0.45, 0, 1));
        follow(0); _fp.copy(wantPos); _ft.copy(wantTgt); startPose(wantPos, wantTgt);
        wantPos.lerp(_fp, b); wantTgt.lerp(_ft, b);
        const sf = DW.find((o) => o.key === 'finish');
        if (sf) { focus = sf; focusW = 1 - smooth(clamp((t - 0.5) / 0.35, 0, 1)); leaving = focusW < 0.5; }
      } else follow(d);
      break;
    }
    case 'notes': {
      const k = Math.min(notes.length - 1, Math.floor(p * notes.length * 0.999)), nn = notes[k], lp = (p * notes.length) % 1;
      orbitAround(nn.x, nn.z, (NOTE_VIEW[nn.key] ?? Math.PI) + (lp - 0.5) * 0.3, 900, 700); focusNote = k;
      break;
    }
    case 'heat': {                 // the morning replayed from 10:00: the course turns from blue to red where the field is dense
      litKm = -1; heatOn = 1; simT = lerp(0, F.maxEnd + 60, clamp((p - 0.04) / 0.92, 0, 1));
      const D = fitDist(); orbitAround(CENTER[0], CENTER[1] - 150, Math.PI / 2 + 0.3 - p * 0.6, D * 0.4, D * 0.46);
      break;
    }
    // race day: one clock that only moves forward as you scroll, from the start groups to the last finishers
    case 'start': litKm = -1; simT = raceT('start', p); orbitAround(-20, -10, -1.0 - p * 0.6, 640, 430); runnersOp = 1; break;
    case 'cheer': {                // a tour of the cheering spots while the field passes them
      litKm = -1; runnersOp = 1; simT = raceT('cheer', p);
      const k = Math.min(CHEER.length - 1, Math.floor(p * CHEER.length * 0.999)), q = CHEER[k], lp = (p * CHEER.length) % 1;
      orbitAround(q.x, q.z, -0.7 + k * 0.9 + lp * 0.4, 460, 380);
      hotLabels.forEach((L, j) => { L.on = j === k; }); poiEls.forEach((el, j) => el.classList.toggle('on', j === k));
      break;
    }
    case 'dist': litKm = -1; simT = raceT('dist', p); orbitAround(60, 0, 2.2 + p * 0.5, 620, 520); runnersOp = 1; break;
    case 'pace': litKm = -1; simT = raceT('pace', p); overview(0.5 + p * 0.3, 0.5); runnersOp = 1; break;
    case 'community': litKm = -1; simT = raceT('community', p); overview(2.4 + p * 0.9, 0.75); runnersOp = 1; break;
    case 'find': {
      litKm = -1; runnersOp = 1; clockOn = true;
      if (rp.list.length) {
        if (rp.playing) { rp.t += dt * (rp.t1 - rp.t0) / 55 * rp.speed; if (rp.t > rp.t1) { rp.t = rp.t1; rp.playing = false; syncReplayUi(); } }
        simT = rp.t;
        const o = {};
        if (rp.list.length === 1) {
          const i = rp.list[0], el = simT - F.S[i]; runnerXZ(i, simT, o);
          const [hx, hz] = (o.d > 0 && o.d < R.len && el > 0 && el < F.T[i]) ? camHeading(o.d) : [0.6, 0.8];
          wantTgt.set(o.x, 0, o.z);
          wantPos.set(o.x - hx * 300 - hz * 200, 430, o.z - hz * 300 + hx * 200);   // high enough that roofs rarely hide the pin
        } else {                    // frame everyone selected; the view widens as they spread out along the course
          let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
          for (const i of rp.list) { runnerXZ(i, simT, o); x0 = Math.min(x0, o.x); x1 = Math.max(x1, o.x); z0 = Math.min(z0, o.z); z1 = Math.max(z1, o.z); }
          const Dd = Math.max(x1 - x0, z1 - z0) * 1.5 + 650;
          orbitAround((x0 + x1) / 2, (z0 + z1) / 2, Math.PI / 2 + 0.35, Dd * 0.42, Dd * 1.05);   // high and fairly steep, so far-apart runners all stay in view
        }
      } else { simT = lerp(1200, 2400, p); orbitAround(0, 0, 0.6 + p, 900, 700); }
      break;
    }
    case 'explore': {
      birdsEye(); runnersOp = 1; clockOn = true;
      if (exPlaying) { simT += dt * 120; if (simT > F.maxEnd + 120) simT = -300; exTimeEl.value = simT; } else simT = +exTimeEl.value;
      break;
    }
  }
  if (ch.id !== 'cheer') { hotLabels.forEach((L) => { L.on = false; }); poiEls.forEach((el) => el.classList.remove('on')); }
  const ex = ch.id === 'explore', showS = !ex || LAYERS.sights, showN = ex && LAYERS.notes;
  for (const b of beacons) b.want = b.s.kind === 'note' ? ((ch.id === 'notes' && b.s.i === focusNote) || showN ? 1 : 0) : (showS && b.s.km <= litKm && !(focus && sights[focus.j] === b.s) ? 1 : 0);   // in a pause the model itself is the marker
  sightLabels.forEach((L, j) => { L.on = ch.id !== 'notes' && showS && (sights[j].km <= litKm || (focus && focus.j === j)) && (!focus || leaving || focus.j === j || sights[j].kind === 'start'); L.lit = ch.id === 'course' && (focus && !leaving ? focus.j === j : Math.abs(sights[j].km - litKm) < 1.2); L.el.classList.toggle('lit', L.lit); });
  noteLabels.forEach((L, j) => { L.on = (ch.id === 'notes' && j === focusNote) || showN; });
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
  noteEls.forEach((el, j) => el.classList.toggle('on', j === focusNote));
  pinLabel.on = showPin;
  for (const m of kmMarks) m.L.on = (!focus || leaving) && ch.id !== 'hero' && (!ex || LAYERS.km) && m.k <= litKm;
  return { reveal, lead, km: !ex || LAYERS.km, focus, focusW };
}
function nearestSightName(km) {
  let best = '', bd = 1.2;
  for (const s of routeData.lm) { const d = Math.abs(s.km - km); if (d < bd) { bd = d; best = sight(s); } }
  return best;
}
const navBtns = [], NAVOF = {};
function buildNav() {
  let grp = null;
  for (const s of sections) {
    if (s.dataset.nav) {
      grp = s.dataset.nav; const b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<span></span><i></i>';
      b.addEventListener('click', () => s.dataset.ch === 'course' ? scrollTo({ top: s.getBoundingClientRect().top + scrollY, behavior: REDUCED ? 'auto' : 'smooth' }) : scrollToChapter(s, s.dataset.ch === 'hero' ? 0 : 0.04));   // Ruten opens on the start view
      $('#chnav').appendChild(b); navBtns.push([grp, b]);
    }
    NAVOF[s.dataset.ch] = grp;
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
  for (const [cid, b] of navBtns) b.classList.toggle('on', cid === NAVOF[id]);
}

/* ── autoplay: the runners move at an even pace through Ruten ─────────── */
const PLAY_SECONDS = 110;      // the whole course at 1×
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
      const f = cs.d / R.len + dt * playSpeed / PLAY_SECONDS, mv0 = invSmooth(cs.d / R.len), mv = invSmooth(Math.min(1, f));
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
function langVals() {
  if (!F) return { n: '…', samples: '…' };
  const fd = F.raw, N = F.N, fx = fd.facts || {}, km = N * MARATHON;
  return {
    n: fmtInt(N), samples: fmtInt(fd.model.samples), lastStart: clockStr(F.lastStart),
    win: hms(F.T[0]), last: durWords(F.maxEnd), not10: STATS ? fmtInt(Math.round(STATS.not10 / 50) * 50) : '…',
    woman: fx.woman ? hms(fx.woman[0]) : '–', womanPl: fx.woman ? ordinal(fx.woman[1]) : '–',
    a: fmtInt(fx.sub2?.[0] ?? 0), b: fmtInt(fx.sub2?.[1] ?? 0), c: fmtInt(fx.sub130?.[0] ?? 0), d: fmtInt(fx.sub130?.[1] ?? 0),
    kick: fx.kick ?? '–', earth: Math.round(km / 40075),
    eftN: fmtInt(fx.eftN ?? 0), eftClubs: fmtInt(fx.eftClubs ?? 0), young: fmtInt(fx.youngN ?? 0), old: fmtInt(fx.oldest?.[1] ?? 0), oldBest: fx.oldest ? hms(fx.oldest[2]) : '–',
  };
}
let STAT = [];
function setStats(k) { for (const [sel, val, f] of STAT) $(sel).textContent = f(val * k); }
function countStats() { if (REDUCED) return; const t0 = performance.now(); const tick = (now) => { const k = clamp((now - t0 - 300) / 1500, 0, 1); setStats(1 - Math.pow(1 - k, 4)); if (k < 1) requestAnimationFrame(tick); }; tick(t0); }
function watchCards() {          // cards animate their charts and numbers the first time they come on screen
  const io = new IntersectionObserver((es) => { for (const e of es) { if (!e.isIntersecting) continue; e.target.classList.add('in'); io.unobserve(e.target); if (e.target.querySelector('.stats')) countStats(); } }, { threshold: 0.12 });
  $$('.card').forEach((c) => io.observe(c));
}
function applyLang() {
  document.documentElement.lang = LANG;
  $$('.lang button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === LANG)));
  const v = langVals();
  $$('[data-t]').forEach((el) => { el.innerHTML = T(el.dataset.t, v); });
  $$('[data-tp]').forEach((el) => { el.placeholder = T(el.dataset.tp); });
  for (const [id, b] of navBtns) b.firstChild.textContent = TEXT[LANG].nav[id];
  if (!routeData || !F) return;
  $('#waveText').textContent = T('wave', v);
  const sights = routeData.lm;
  $('#stops').innerHTML = sights.map((x, j) => `<li data-j="${j}"><span>${fmtKm(x)} km</span><b>${stopName(x)}</b></li>`).join('');
  stopEls = $$('#stops li');
  stopEls.forEach((el) => el.addEventListener('click', () => { stopPlay(); const sc = sections.find((x) => x.dataset.ch === 'course'); const j = +el.dataset.j, di = DW.findIndex((o) => o.j === j), u = di >= 0 ? uOfDwell(di, 0.35) : uOfMove(invSmooth(R.kmToD(sights[j].km) / R.len)); scrollToChapter(sc, HOLD + u * (0.97 - HOLD)); }));
  sightLabels.forEach((L, j) => setLabel(L, sights[j].key === 'finish' ? sight(sights[j]) : `${sight(sights[j])}<small>${fmtKm(sights[j])} km</small>`));
  const notes = routeData.notes;
  const noteText = (nn, j) => (LANG === 'da' ? nn.da : nn.en).replace('{win}', noteWins[j] ? T('win', { a: clockStr(noteWins[j][0]), b: clockStr(noteWins[j][1]) }) : '');
  $('#notes').innerHTML = notes.map((nn, j) => `<li data-j="${j}"><span>${fmtDec(nn.km)} km</span><span style="min-width:0;font-weight:400"><b>${nn.place}</b><em>${noteText(nn, j)}</em></span></li>`).join('');
  noteEls = $$('#notes li');
  noteEls.forEach((el) => el.addEventListener('click', () => { const sc = sections.find((x) => x.dataset.ch === 'notes'); scrollToChapter(sc, (+el.dataset.j + 0.5) / notes.length); }));
  noteLabels.forEach((L, j) => setLabel(L, `${notes[j].place}<small>km ${kmList(notes[j].kms || [notes[j].km])}</small>`));
  // start groups
  const fd = F.raw, N = F.N, counts = [0, 0, 0, 0]; for (let i = 0; i < N; i++) counts[F.G[i]]++;
  $('#groups').innerHTML = fd.groups.map((g, k) => `<li><i style="background:${PAL.groups[k]}"></i><b>${LANG === 'da' ? 'Gruppe' : 'Group'} ${GROUP_NAMES[k]}</b><span>${T('group', { from: clockStr(g[0]), n: fmtInt(counts[k]) })}</span></li>`).join('');
  // biggest teams
  const cnt = new Map(); for (let i = 0; i < N; i++) if (fd.club[i] >= 0) cnt.set(fd.club[i], (cnt.get(fd.club[i]) || 0) + 1);
  const top = [...cnt.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5), mx = top.length ? top[0][1] : 1;
  $('#clubBars').innerHTML = top.map(([c, n], k) => `<div class="bar"><span>${escapeHtml(fd.clubs[c])}</span><em>${fmtInt(n)}</em><i style="width:${(n / mx * 100).toFixed(1)}%;--k:${k}"></i></div>`).join('');
  // cheering spots
  $('#poiList').innerHTML = CHEER.map((q, j) => {
    const detail = q.win ? T('poiOutback', { a: fmtDec(q.km[0]), b: fmtDec(q.km[1]), from: clockStr(q.win[0]), dur: durWords(q.win[1] - q.win[0]) }) : T('poiTimes', { n: q.km.length, km: kmList(q.km) });
    const L = hotLabels[j]; if (L) setLabel(L, `${q.street}<small>km ${kmList(q.km)}</small>`);
    return `<li data-j="${j}"><i></i><span style="min-width:0;font-weight:400"><b>${q.street}</b><em>${detail}</em></span></li>`;
  }).join('');
  poiEls = $$('#poiList li');
  poiEls.forEach((el) => el.addEventListener('click', () => { const sc = sections.find((x) => x.dataset.ch === 'cheer'); scrollToChapter(sc, (+el.dataset.j + 0.5) / CHEER.length); }));
  let women = 0; for (let i = 0; i < N; i++) if ((fd.cats[fd.cat[i]] || '')[0] === 'K') women++;
  STAT = [['.js-n', N, fmtInt], ['.js-km', N * MARATHON, (x) => fmtInt(Math.round(x / 1000) * 1000)], ['.js-countries', (fd.facts || {}).countries ?? fd.ctys.length, fmtInt], ['.js-women', women / N * 100, (x) => `${Math.round(x)}${LANG === 'da' ? ' %' : '%'}`]];
  setStats(1);
  drawDistChart(); drawPaceChart(fd.model);
  exTimeEl.max = Math.ceil(F.maxEnd + 120);
  if (rp.list.length) fillRace();
  setPlay(playing); syncReplayUi();
}
function invSmooth(y) { let lo = 0, hi = 1; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (smooth(m) < y) lo = m; else hi = m; } return lo; }

/* ── main ─────────────────────────────────────────────────────────────── */
async function main() {
  const [city, route, field] = await Promise.all([getJSON('./data/city.json'), getJSON('./data/route.json'), getJSON('./data/field.json')]);
  routeData = route;
  const [X0, X1, Z0, Z1] = city.win; WIN = city.win;
  FADE.uFadeC.value.set((X0 + X1) / 2, (Z0 + Z1) / 2); FADE.uFadeR.value.set((X1 - X0) / 2, (Z1 - Z0) / 2);
  R = makeRoute(route);
  let rx0 = Infinity, rx1 = -Infinity, rz0 = Infinity, rz1 = -Infinity;
  for (let i = 0; i < R.n; i++) { rx0 = Math.min(rx0, R.x[i]); rx1 = Math.max(rx1, R.x[i]); rz0 = Math.min(rz0, R.z[i]); rz1 = Math.max(rz1, R.z[i]); }
  CENTER = [(rx0 + rx1) / 2, (rz0 + rz1) / 2]; SPAN = Math.max(rx1 - rx0, rz1 - rz0); RBOX = [rx0, rx1, rz0, rz1];
  const s0 = R.at(0, {}); STADC = route.models && route.models.detail && route.models.detail.radhus ? centroid(ringOf(route.models.detail.radhus.out)) : [s0.x, s0.z];   // the Rådhus
  CITY = city; buildSky(); buildGround(city); if (route.models && route.models.region) buildRegion(route.models.region); buildBuildings(city, route.models || {}); buildTrees(city, route.models || {}); buildLandmarks(route.models || {});
  ribbon = buildRibbon(await ribbonTexture()); kmPosts = buildKmPosts(); startRing = buildStartRing(); leadPuck = buildLead();
  route.notes.forEach((nn, j) => { nn.i = j; nn.kind = 'note'; });
  buildBeacons([...route.lm, ...route.notes]);
  for (const s of route.lm) sightLabels.push(addLabel(s.x, 70, s.z));
  for (const nn of route.notes) noteLabels.push(addLabel(nn.x, 60, nn.z, 'note'));
  pinLabel = addLabel(0, 40, 0, 'pin');
  F = prepField(field); runners = buildRunners(); SEL_COL.forEach((hex, k) => { markers.push(buildMarker(hex)); const L = addLabel(0, 34, 0, 'me'); L.sel = k; L.el.style.setProperty('--c', hex); selLabels.push(L); }); initGrid(city.win);
  CHEER = (route.poi || []).filter((q) => q.kind === 'cheer');
  for (const q of CHEER) hotLabels.push(addLabel(q.x, 34, q.z, 'hot'));
  noteWins = route.notes.map((nn) => windowAt(nn.kms || [nn.km]));
  STATS = computeStats();
  buildCamHeading(); setupDwells(); buildNav(); applyLang(); onResize(); watchCards();
  overview(0, 1); camPos.copy(wantPos); camTgt.copy(wantTgt);
  requestAnimationFrame(loop);
  $('#loading').classList.add('done');
  if (EMBED) { setupEmbed(); try { parent.postMessage({ type: 'cl-ready' }, location.origin); } catch { /* not framed */ } }
}

let shiftX = 0, shiftY = 0, appliedX = 1e9, appliedY = 1e9;
function frameShift(ch) {      // centre the focus in the free space beside the overlay (right-hand cards; bottom cards on phones)
  if (EMBED) return innerWidth > 860 ? [EXT.side * innerWidth * 0.24, 0] : [0, ch.id === 'hero' ? 0 : -innerHeight * 0.16];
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
  if (np !== pr) { pr = np; renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight); }
}
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (playing) advancePlay(dt);
  easeScroll(dt); const ch = activeChapter(); readRects(ch);
  if (playing && ch.id === 'course') ch.p = clamp((playY + innerHeight * 0.5 - (RECT.course.top + scrollY)) / courseSec.offsetHeight, 0, 1);
  const [fx, fy] = frameShift(ch);
  updateNav(ch.id);
  const st = chapterState(ch, now, dt);
  const hf = ch.id === 'hero' ? (1 - smooth(clamp(ch.p / 0.42, 0, 1))).toFixed(3) : '0';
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
  const glide = EMBED ? clamp((performance.now() - EXT.at) / 2600, 0, 1) : 1;
  const k = 1 - Math.exp(-dt * (glide < 1 ? 1.2 + glide * 3 : ch.id === 'course' || (ch.id === 'find' && rp.list.length > 0) || dragging ? 6 : 2.4));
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
  ribbon.mesh.material.uniforms.uReveal.value = st.reveal;
  if (EMBED) { const u = ribbon.mesh.material.uniforms, w = EXT.id === 'highlights' ? HLD : null; u.uFrom.value = w ? w[0] : -1; u.uTo.value = w ? w[1] : 1e9; }
  kmPosts.visible = ch.id !== 'hero' && st.km;
  const ps = clamp(dist * 0.008, 5, 34);
  startRing.scale.setScalar(ps);
  leadPuck.visible = st.lead >= 0;
  if (leadPuck.visible) {
    const o = R.at(st.lead, {}); leadPuck.position.set(o.x, 2.4, o.z); leadPuck.scale.setScalar(ps);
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
  updateField(ch, now, dt, dist);
  updateLabels();
  renderer.render(scene, camera);
}
const PAL_C = { sweater: C(PAL.sweater), coral: C(PAL.coral) }, _r = {}, ui = { pin: '', passed: '', clock: '' };
let prevNear = [];
function updateField(ch, now, dt, dist) {
  const ease = 1 - Math.exp(-dt * 3), rm = ribbon.mesh.material.uniforms;
  rm.uHeat.value += (heatOn - rm.uHeat.value) * ease; rm.uWide.value = rm.uHeat.value * clamp(dist * 0.006, 0, 16);
  runners.m.uniforms.uOp.value += (runnersOp - runners.m.uniforms.uOp.value) * ease;
  const vis = runners.m.uniforms.uOp.value > 0.01, heatVis = rm.uHeat.value > 0.01, tracking = rp.list.length > 0 && ch.id === 'find', solo = tracking && rp.list.length === 1, me = rp.list[0];
  let meProg = 0, up = 0, down = 0;
  if (solo) meProg = progress(me, simT);
  if (vis || heatVis) {
    if (heatVis) grid.fill(0);
    const Pp = runners.pos, A = runners.alpha, Col = runners.col, Sz = runners.size, Base = runners.base, Hd = runners.head;
    for (const j of prevNear) { Sz[j] = 1; Col[j * 3] = Base[j * 3]; Col[j * 3 + 1] = Base[j * 3 + 1]; Col[j * 3 + 2] = Base[j * 3 + 2]; }
    prevNear = [];
    const sI = solo ? F.S[me] : 0;
    for (let i = 0; i < F.N; i++) {
      const st = runnerXZ(i, simT, _r);
      if (st === 1 && heatVis) { const c = cellOf(_r.x, _r.z); if (c >= 0) grid[c]++; }
      if (vis) { Pp[i * 3] = _r.x; Pp[i * 3 + 1] = 3.2; Pp[i * 3 + 2] = _r.z; A[i] = _r.v; Hd[i * 2] = _r.hx; Hd[i * 2 + 1] = _r.hz; }
      if (solo && i !== me) {
        const pj = st === 0 ? -1e6 + _r.d : st === 1 ? _r.d : 1e6 - (F.S[i] + F.T[i]);
        const passedThem = F.S[i] < sI && pj < meProg, passedMe = F.S[i] > sI && pj > meProg;
        if (passedThem) up++; else if (passedMe) down++;
        if (st === 1 && Math.abs(pj - meProg) < 140) { Sz[i] = 2.1; prevNear.push(i); const c = passedThem ? PAL_C.sweater : passedMe ? PAL_C.coral : null; if (c) { Col[i * 3] = c.r; Col[i * 3 + 1] = c.g; Col[i * 3 + 2] = c.b; } }
      }
    }
    if (vis) for (const a of ['position', 'aAlpha', 'aCol', 'aSize', 'aHead']) runners.g.attributes[a].needsUpdate = true;
    if (heatVis) { const H = ribbon.heat; for (let j = 0; j < R.n; j++) { const v = sampleGrid(R.x[j], R.z[j]) / HEAT_FULL; H[j * 2] = H[j * 2 + 1] = v; } ribbon.attr.needsUpdate = true; }
  }
  runners.m.uniforms.uAspect.value = innerWidth / innerHeight;
  runners.m.uniforms.uScale.value = innerHeight * renderer.getPixelRatio() / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  markers.forEach((mk, k) => {     // a pin and a label for each selected runner, in their own colour
    const i = rp.list[k], L = selLabels[k], on = tracking && i !== undefined;
    mk.visible = on; L.on = on; L.lit = on; if (!on) return;
    runnerXZ(i, simT, _r);
    const sc = clamp(dist / 520, 0.7, 6), el = simT - F.S[i], kmTxt = fmtDec(el <= 0 ? 0 : el >= F.T[i] ? 21.1 : R.dToKm(clamp(_r.d, 0, R.len)));
    mk.position.set(_r.x, 0, _r.z); mk.scale.setScalar(sc); L.p.set(_r.x, 36 * sc, _r.z);
    setLabel(L, EMBED ? `${'ABCDE'[k]}<small>km ${kmTxt}</small>` : solo ? T('pin', { bib: F.raw.bib[i], km: kmTxt, up: fmtInt(up), down: fmtInt(down) }) : `#${F.raw.bib[i]}<small>km ${kmTxt}</small>`);
    const kmEl = cmpKm[k]; if (kmEl && kmEl.textContent !== `${kmTxt} km`) kmEl.textContent = `${kmTxt} km`;
    if (k === 0) { const r2 = `${kmTxt} km`; if (ui.pin !== r2) { ui.pin = r2; $('#rpRead').textContent = r2; } }
    const pu = mk.userData.pulse, ph = (now * 0.0007 + k * 0.2) % 1; pu.scale.set(1 + ph * 2.2, 1, 1 + ph * 2.2); pu.material.opacity = (1 - ph) * (1 - ph) * 0.75;
  });
  if (solo) { const pv = `<span class="up">▲ ${fmtInt(up)}</span> / <span class="down">▼ ${fmtInt(down)}</span>`; if (ui.passed !== pv) { ui.passed = pv; $('#rPassed').innerHTML = pv; } }
  if (tracking && !rpDragging) $('#rpPos').value = Math.round(clamp((rp.t - rp.t0) / (rp.t1 - rp.t0), 0, 1) * 1000);
  $('#replayBar').classList.toggle('on', tracking);
  if (ch.id === 'explore') exClockEl.textContent = clockStr(simT);
  const cs = ch.id === 'heat' ? `${LANG === 'da' ? 'kl. ' : ''}${clockStr(simT)}` : '';      // the race clock, only with the density view: when is it busy where
  if (cs !== ui.clock) { ui.clock = cs; clockEl.classList.toggle('on', !!cs); if (cs) clockEl.textContent = cs; }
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
$$('.lang button').forEach((b) => b.addEventListener('click', () => { LANG = b.dataset.lang; try { localStorage.setItem('bach-lang', LANG); } catch { /* storage blocked */ } applyLang(); }));
const exTimeEl = $('#exTime'), exClockEl = $('#exClock'), clockEl = $('#clock');
const ICON_PLAY = '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M4 2.5v11l9-5.5z" fill="currentColor"/></svg>';
const ICON_PAUSE = '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M3.5 2.5h3v11h-3zM9.5 2.5h3v11h-3z" fill="currentColor"/></svg>';
exTimeEl.addEventListener('input', () => { exPlaying = false; $('#exPlay').innerHTML = ICON_PLAY; });
$('#exPlay').addEventListener('click', () => { exPlaying = !exPlaying; $('#exPlay').innerHTML = exPlaying ? ICON_PAUSE : ICON_PLAY; });
$('#exPlay').innerHTML = ICON_PLAY;
function catLabel(c) { return `${TEXT[LANG].cats[c[0]] || ''} ${c.slice(1).replace('-', '–')}`.trim(); }
let cmpKm = [];
function fillRace() {
  const fd = F.raw, L = rp.list, one = L.length === 1;
  $('#race').classList.toggle('on', L.length > 0); $('#race').classList.toggle('one', one);
  if (one) {
    const i = L[0], cat = fd.cats[fd.cat[i]] || '-'; let catRank = 0, catN = 0;
    for (let j = 0; j < F.N; j++) if (fd.cat[j] === fd.cat[i]) { catN++; if (fd.pl[j] <= fd.pl[i]) catRank++; }
    $('#rTime').textContent = hms(F.T[i]); $('#rPlace').textContent = `${fmtInt(fd.pl[i])} ${T('of')} ${fmtInt(F.N)}`;
    $('#rCat').textContent = cat === '-' ? '–' : `${catLabel(cat)} · ${fmtInt(catRank)} ${T('of')} ${fmtInt(catN)}`;
    $('#rGroup').textContent = `${GROUP_NAMES[F.G[i]]} · ${clockStr(F.S[i])}`;
  }
  $('#cmpList').innerHTML = L.map((i, k) => `<li><i style="background:${SEL_COL[k]}"></i><b>#${fd.bib[i]}</b><span>${hms(F.T[i])}</span><span class="pl">${T('cmpPlace', { pl: fmtInt(fd.pl[i]) })} · ${GROUP_NAMES[F.G[i]]}</span><em>–</em><button type="button" data-k="${k}" aria-label="${T('cmpRemove')}">✕</button></li>`).join('');
  cmpKm = $$('#cmpList em');
  $$('#cmpList button').forEach((b) => b.addEventListener('click', () => { rp.list.splice(+b.dataset.k, 1); setSelection(); }));
  $('#findHint').textContent = L.length && L.length < MAX_SEL ? T('cmpAdd') : '';
}
function setSelection() {        // the replay spans from the first selected start to the last selected finish
  const L = rp.list; ui.pin = ''; ui.passed = '';
  if (L.length) {
    rp.t0 = Math.min(...L.map((i) => F.S[i])) - 120; rp.t1 = Math.max(...L.map((i) => F.S[i] + F.T[i])) + 240;
    rp.t = clamp(rp.t, rp.t0, rp.t1);
  }
  fillRace(); syncReplayUi();
}
function syncReplayUi() { $('#rpPlay').innerHTML = rp.playing ? ICON_PAUSE : ICON_PLAY; $('#rpSpeed').textContent = `${String(rp.speed).replace('.', LANG === 'da' ? ',' : '.')}×`; }
$('#findForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const bibs = ($('#bib').value.match(/\d+/g) || []), er = $('#findErr'), miss = [], had = rp.list.length;
  for (const b of bibs) {
    const i = F ? F.raw.bib.indexOf(+b) : -1;
    if (i < 0) { miss.push(b); continue; }
    if (!rp.list.includes(i) && rp.list.length < MAX_SEL) rp.list.push(i);
  }
  er.textContent = !bibs.length ? T('typeBib') : miss.length ? T('notFound', { bib: miss.join(', ') }) : '';
  if (er.textContent) { er.classList.remove('shake'); void er.offsetWidth; er.classList.add('shake'); }
  if (rp.list.length === had) return;
  if (!had) { rp.t = Math.min(...rp.list.map((i) => F.S[i])) - 120; rp.playing = true; rp.speed = 1; yawGoal = 0; pitchGoal = 0; }
  $('#bib').value = ''; setSelection();
});
$('#rpPlay').addEventListener('click', () => { if (!rp.list.length) return; if (rp.t >= rp.t1) rp.t = rp.t0; rp.playing = !rp.playing; syncReplayUi(); });
$('#rpSpeed').addEventListener('click', () => { rp.speed = SPEEDS[(SPEEDS.indexOf(rp.speed) + 1) % SPEEDS.length]; syncReplayUi(); });
let rpDragging = false;
$('#rpPos').addEventListener('input', (e) => { if (!rp.list.length) return; rpDragging = true; rp.t = rp.t0 + +e.target.value / 1000 * (rp.t1 - rp.t0); });
$('#rpPos').addEventListener('change', () => { rpDragging = false; });
$('#rpClose').addEventListener('click', () => { rp.list = []; $('#bib').value = ''; $('#findErr').textContent = ''; setSelection(); });

$$('.chips button').forEach((b) => b.addEventListener('click', () => { const k = b.dataset.layer; LAYERS[k] = !LAYERS[k]; b.setAttribute('aria-pressed', String(LAYERS[k])); }));

/* ── embed mode: the homepage's scenes ───────────────────────────────── */
let HL = [0, 1], HLD = null, CHASE = null;
function setupEmbed() {
  // the Dokk1 and cathedral pauses, from a run-in before the first to a little past the second
  const D = DW.filter((o) => o.key === 'dokk1' || o.key === 'domkirke').sort((x, y) => x.d - y.d);
  const a = D[0], c = D[D.length - 1], uOfD = (d) => uOfMove(invSmooth(clamp(d, 0, R.len) / R.len));
  HL = [uOfD(a.d - 400), uOfDwell(DW.indexOf(c), 1) + (uOfD(c.d + 250) - uOfD(c.d))];
  HLD = [a.d - 400, c.d + 250];
  const ids = [12996, 5221, 14552].map((b) => F.raw.bib.indexOf(b)).filter((i) => i >= 0);
  if (ids.length) {
    const fin = ids.map((i) => F.S[i] + F.T[i]);
    CHASE = { ids, t0: Math.min(...fin) - 780, t1: Math.max(...fin) + 50 };
  }
}
function embedChapter() {
  const { id, p } = EXT;
  if (id === 'highlights') return { id: 'course', p: HOLD + lerp(HL[0], HL[1], p) * (0.97 - HOLD), el: null };
  if (id === 'notes2') return { id: 'notes', p: p * Math.min(1, 2 / Math.max(1, routeData.notes.length)) * 0.999, el: null };
  if (id === 'chase' && CHASE) {
    if (rp.list.join() !== CHASE.ids.join()) { rp.list = CHASE.ids.slice(); setSelection(); }
    rp.playing = false; rp.t = lerp(CHASE.t0, CHASE.t1, p);
    return { id: 'find', p, el: null };
  }
  if (id !== 'chase' && rp.list.length) { rp.list = []; setSelection(); }
  return { id: id === 'chase' ? 'find' : id, p, el: null };
}
if (EMBED) addEventListener('message', (e) => {
  if (e.origin !== location.origin) return;
  const d = e.data || {};
  if (d.type === 'cl-scene') { if (String(d.id) !== EXT.id) EXT.at = performance.now(); EXT.id = String(d.id); EXT.p = clamp(+d.p || 0, 0, 1); EXT.side = clamp(+d.side || 0, -1, 1); }
  else if (d.type === 'cl-lang' && (d.lang === 'en' || d.lang === 'da') && d.lang !== LANG) { LANG = d.lang; applyLang(); }
});

function heroOn(key) {        // move the overview so it looks at one landmark, at HERO_ZOOM of its distance
  const o = DW.find((d) => d.key === key); if (!o) return;
  wantPos.x += o.x - wantTgt.x; wantPos.z += o.z - wantTgt.z; wantTgt.set(o.x, o.ty, o.z);
  wantPos.sub(wantTgt).multiplyScalar(HERO_ZOOM).add(wantTgt);
}
const HERO_ZOOM = 0.3;
applyLang();
main().catch((e) => { console.error(e); $('#loading span').textContent = LANG === 'da' ? 'Kunne ikke hente kortet' : 'Could not load the map'; });
