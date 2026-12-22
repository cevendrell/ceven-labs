/* ══════════════════════════════════════════════════════════════════════════
   CPH Half 2025 in 3D: the course, the city around it, and the morning rebuilt from the public results.
   A Ceven Labs demo made from public data; not made with or for the organiser.

   data/city.json   OpenStreetMap buildings (+ parts, roof shapes, colours and a
                    satellite-sampled roof colour), streets, water, green, trees,
                    railways; local metres around Rådhuspladsen (x east, z south), ×0.5
   data/route.json  the course (smoothed, 5 m steps), street half-width, sights with km,
                    resident notes, cheering spots, start pens, finish area, landmark models
   data/field.json  every finisher (net time, start, age group, nation, club; no names) and the pace model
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
const EXT = { id: 'hero', p: 0, side: innerWidth > 860 ? 1 : 0, at: -1e9 };
if (EMBED) document.documentElement.classList.add('embed');
const MARATHON = 21.0975;          // the race distance (km)
const DIST = MARATHON;
// the highlights with a 3D model get a short pause: the course stops, the camera circles the place, everything around it dims
const FOCUS = { rosenborg: { g: 'rosenborg', r: 95, ty: 12, R: 300, Y: 230 }, marmor: { g: 'marmor', r: 90, ty: 28 }, amalienborg: { g: 'amalienborg', r: 120, ty: 8 },
  nyhavn: { g: 'nyhavn', also: ['water'], r: 110, ty: 6, R: 270, Y: 190 }, diamant: { g: 'diamant', also: ['water'], r: 90, ty: 10, R: 300, Y: 210 }, tivoli: { g: 'tivoli', r: 150, ty: 18 }, radhus: { g: 'radhus', r: 110, ty: 36 },
  parken: { g: 'parken', r: 150, ty: 12 } };   // highlight -> its model, and how far to circle (m)
const DWELL = 0.04;          // share of the Ruten chapter each pause takes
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
try { LANG = localStorage.getItem('cph-lang') || 'da'; } catch { /* storage blocked */ }
if (QS.get('lang') === 'en' || QS.get('lang') === 'da') LANG = QS.get('lang');
const fmtDec = (n, d = 1) => (LANG === 'da' ? n.toFixed(d).replace('.', ',') : n.toFixed(d));
const fmtKm = (s) => (s.kind === 'finish' ? fmtDec(MARATHON, 4) : fmtDec(s.km));     // the finish shows the exact distance
const stopName = (s) => sight(s);
const fmtInt = (n) => Math.round(n).toLocaleString(LANG === 'da' ? 'da-DK' : 'en-US');
function hms(sec) { sec = Math.max(0, Math.round(sec)); const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, x = sec % 60; return `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}`; }
const GUN = 9 * 3600 + 30 * 60;     // the gun went at 09:30
const clockStr = (t) => { const a = GUN + Math.round(t), h = Math.floor(a / 3600), m = Math.floor(a / 60) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; };   // t = seconds after the gun
const durWords = (sec) => { const m = Math.round(sec / 60); if (m < 60) return LANG === 'da' ? `${m} minutter` : `${m} minutes`; const h = Math.floor(m / 60), r = m % 60; return LANG === 'da' ? (r ? `${h} t ${r} min` : `${h} timer`) : (r ? `${h} h ${r} min` : `${h} hours`); };
const ordinal = (n) => { if (LANG === 'da') return `nr. ${fmtInt(n)}`; const x = ['th', 'st', 'nd', 'rd'], v = n % 100; return fmtInt(n) + (x[(v - 20) % 10] || x[v] || x[0]); };
const kmList = (ks) => { const f = ks.map((k) => fmtDec(k)); return f.length < 2 ? f[0] : `${f.slice(0, -1).join(', ')} ${LANG === 'da' ? 'og' : 'and'} ${f[f.length - 1]}`; };
let GROUP_NAMES = ['1', '2', '3', '4', '5', '6'];
function escapeHtml(x) { return String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
const TEXT = {
  da: {
    loading: 'Bygger København', kicker: '',
    meta: (v) => ['14.09.2025', '21,0975K', `${v.n} løbere i mål`],
    nav: { hero: 'Start', course: 'Ruten', notes: 'Hensyn', raceday: 'Løbsdagen', find: 'Dit løb', explore: 'Udforsk' },
    big: ['CPH', 'Half'],
    'hero.sub': 'En søndag formiddag i København: ruten i 3D, og hele feltet genskabt ud fra de offentlige resultater.',
    'course.k': '21,0975 km', 'course.h': 'Ruten', play: 'Afspil', pause: 'Pause',
    'notes.k': 'Byen omkring løbet', 'notes.h': 'Hensyn',
    'notes.p': 'Hvornår løbet bruger vejene, beregnet ud fra løbernes egne tider. Hele ruten er lukket fra kl. 7 til senest kl. 15 og genåbnes løbende, når feltet har passeret.',
    win: (v) => `fra ca. kl. ${v.a} til ${v.b}`,
    'start.k': 'Kl. 9:30', 'start.h': 'Starten',
    'start.p1': (v) => `Startskuddet lyder kl. 9:30, men ${v.n} løbere kan ikke komme afsted på én gang. De starter i bølger efter forventet sluttid og krydser startmåtten fra kl. 9:30 til omkring kl. ${v.lastStart}. Her er de delt i fire grupper efter starttid.`,
    'start.p2': 'Følg farverne: hurtige løbere fra de senere grupper arbejder sig op gennem feltet.',
    'start.note': (v) => `Bølgerne og starttiderne er udledt af chiptiderne for ${v.samples} løbere.`,
    group: (v) => `fra kl. ${v.from} · ${v.n} løbere`, groupWord: 'Gruppe',
    'heat.k': 'Hele formiddagen', 'heat.lo': 'Roligt', 'heat.hi': 'Travlt',
    'heat.h': 'Hvornår er der travlt hvor?',
    'heat.p': 'Formiddagen spillet igen fra kl. 9:30. Ruten farves fra grå til orange, efterhånden som feltet bliver tættere, så man kan se, hvornår der er travlt hvor.',
    'heat.note': 'Beregnet ud fra hver løbers nettotid og starttid.',
    'river.p1': (v) => `Vinderen er i mål efter <strong>${v.win}</strong>. I det øjeblik har omkring <strong>${v.not10} løbere</strong> endnu ikke passeret 10 km.`,
    'cheer.k': 'For tilskuere', 'cheer.h': 'Heppesteder',
    'cheer.p': 'Her kan man se de samme løbere flere gange på kort tid. Tryk på et sted for at se det.',
    poiOutback: (v) => `Ud og hjem: løberne kommer forbi i begge retninger (km ${v.a} og ${v.b}) fra kl. ${v.from} i ${v.dur}`,
    poiTimes: (v) => `Feltet kommer forbi ${v.n} gange: km ${v.km}`,
    poi: { startfinish: 'Se starten på Jagtvej, og gå et par hundrede meter til målet på Øster Allé.' },
    'dist.k': 'Sluttiderne', 'dist.h': 'Ruset mod de runde tider',
    'dist.p1': 'Sluttiderne følger ikke en pæn klokkekurve. Lige før de runde tider topper søjlerne, og lige efter falder de: folk presser på for at nå under målet.',
    'dist.p2': (v) => `<strong>${v.a} løbere</strong> kom i mål i de to minutter før 2:00:00, og kun ${v.b} i de to minutter efter. Ved 1:30 er det ${v.c} lige under og ${v.d} lige over.`,
    distAxis: 'løbere pr. minut', distTarget: 'runde sluttider', distBefore: 'de to minutter før',
    'pace.k': 'Fra start til mål', 'pace.h': 'Tempoet',
    'pace.p': (v) => `Mediantempo på hver del af ruten, efter sluttid. Løberne under 1:50 holder et jævnt tempo hele vejen, mens dem over 2:10 taber omkring et halvt minut pr. km fra 5 til 20 km. På den sidste strækning efter 20 km sætter <strong>${v.kick} %</strong> tempoet op.`,
    paceAxis: 'min/km, hurtigst øverst', paceGroups: ['Under 1:30', '1:30–1:50', '1:50–2:10', 'Over 2:10'],
    'com.k': 'Feltet', 'com.h': 'Fællesskab',
    'com.s1': 'løbere i mål', 'com.s2': (v) => `km tilsammen, ${v.earth} gange rundt om Jorden`, 'com.s3': 'nationer', 'com.s4': 'kvinder',
    'com.p': (v) => `Løbere fra <strong>${v.countries} nationer</strong>, og <strong>${v.foreign}</strong> af dem kom udefra Danmark. <strong>${v.old}</strong> løbere var 70 år eller mere, og den hurtigste af dem løb ${v.oldBest}.`,
    'com.teams': 'Største klubber',
    'find.k': 'Dit løb', 'find.h': 'Find din tid',
    'find.p': 'Skriv dit startnummer, og følg dit eget løb blandt de løbere, der var omkring dig. Tilføj flere startnumre for at sammenligne jeres løb.',
    'find.ph': 'Startnummer, fx 5000, 12000', 'find.go': 'Find',
    cmpPlace: (v) => `nr. ${v.pl}`, cmpRemove: 'Fjern', cmpAdd: 'Tilføj et startnummer mere for at sammenligne (op til 5).',
    'find.time': 'Tid', 'find.place': 'Placering', 'find.cat': 'Aldersgruppe', 'find.group': 'Startgruppe', 'find.passed': 'Overhalet / blev overhalet',
    'find.k1': 'du har overhalet', 'find.k2': 'har overhalet dig',
    notFound: (v) => `Intet startnummer ${v.bib} blandt de gennemførte løbere i 2025.`, typeBib: 'Skriv et startnummer.',
    of: 'af', pin: (v) => `#${v.bib}<small>km ${v.km}</small><em class="up">▲${v.up}</em><em class="down">▼${v.down}</em>`,
    cats: { M: 'Mænd', K: 'Kvinder', U: 'Åben' },
    'ex.k': 'Hele ruten', 'ex.h': 'Udforsk',
    'ex.p': 'Hele ruten set oppefra, med nord opad. Træk i kortet for at flytte det, og træk med højre museknap (eller hold Shift) for at dreje og vippe. Zoom med knapperne eller knib. Tidslinjen spoler gennem formiddagen.',
    'ex.sights': 'Steder', 'ex.kms': 'Km-skilte', 'ex.notes': 'Hensyn',
    footer: (v) => `En demo fra Ceven Labs, lavet ud fra offentlige data; ikke lavet med eller for arrangøren. Løbernes positioner er modelleret ud fra hver løbers nettotid, med startgrupper og tempo fra ${v.samples} løberes chiptider, og uden navne. Kortdata © OpenStreetMap-bidragydere. Tagfarver udledt af luftfoto fra Esri, Maxar, Earthstar Geographics.`,
  },
  en: {
    loading: 'Building Copenhagen', kicker: '',
    meta: (v) => ['14.09.2025', '21.0975K', `${v.n} finishers`],
    nav: { hero: 'Start', course: 'Course', notes: 'The city', raceday: 'Race day', find: 'Your race', explore: 'Explore' },
    big: ['CPH', 'Half'],
    'hero.sub': 'One Sunday morning in Copenhagen: the course in 3D, and the whole field rebuilt from the public results.',
    'course.k': '21.0975 km', 'course.h': 'The course', play: 'Play', pause: 'Pause',
    'notes.k': 'The city around the race', 'notes.h': 'Residents',
    'notes.p': 'When the race uses the roads, worked out from the runners\' own times. The whole course is closed from 07:00 until 15:00 at the latest and reopens bit by bit once the field has passed.',
    win: (v) => `from about ${v.a} to ${v.b}`,
    'start.k': '09:30', 'start.h': 'The start',
    'start.p1': (v) => `The gun goes at 09:30, but ${v.n} runners can't all leave at once. They start in waves by expected finish time and cross the mat from 09:30 until about ${v.lastStart}. Here they are split into four groups by start time.`,
    'start.p2': 'Follow the colours: fast runners from the later groups work their way up through the field.',
    'start.note': (v) => `Groups and start times are estimated from ${v.samples} runners' chip times.`,
    group: (v) => `from ${v.from} · ${v.n} runners`, groupWord: 'Group',
    'heat.k': 'The whole morning', 'heat.lo': 'Quiet', 'heat.hi': 'Busy',
    'heat.h': 'When is it busy where?',
    'heat.p': 'The morning replayed from 09:30. The course turns from grey to orange as the field gets denser, so you can see when it is busy where.',
    'heat.note': "Worked out from each runner's net time and start time.",
    'river.p1': (v) => `The winner finishes in <strong>${v.win}</strong>. At that moment, about <strong>${v.not10} runners</strong> haven't reached 10 km.`,
    'cheer.k': 'For spectators', 'cheer.h': 'Cheering spots',
    'cheer.p': 'Places where you can see the same runners several times in a short while. Tap a place to see it.',
    poiOutback: (v) => `Out and back: runners pass in both directions (km ${v.a} and ${v.b}) from ${v.from} for ${v.dur}`,
    poiTimes: (v) => `The field passes ${v.n} times: km ${v.km}`,
    poi: { startfinish: 'Watch the start on Jagtvej, then walk a few hundred metres to the finish on Øster Allé.' },
    'dist.k': 'Finish times', 'dist.h': 'The rush for round times',
    'dist.p1': "Finish times don't follow a neat bell curve. The bars peak just before the round times and drop just after: people push to get under their target.",
    'dist.p2': (v) => `<strong>${v.a} runners</strong> finished in the two minutes before 2:00:00, and only ${v.b} in the two minutes after. At 1:30 it's ${v.c} just under and ${v.d} just over.`,
    distAxis: 'runners per minute', distTarget: 'round finish times', distBefore: 'the two minutes before',
    'pace.k': 'Start to finish', 'pace.h': 'Pacing',
    'pace.p': (v) => `Median pace on each part of the course, by finish time. Runners under 1:50 hold an even pace all the way, while those over 2:10 lose about half a minute per km between 5 and 20 km. On the last stretch after 20 km, <strong>${v.kick}%</strong> speed up.`,
    paceAxis: 'min/km, fastest at the top', paceGroups: ['Under 1:30', '1:30–1:50', '1:50–2:10', 'Over 2:10'],
    'com.k': 'The field', 'com.h': 'Community',
    'com.s1': 'finishers', 'com.s2': (v) => `km together, ${v.earth} times around the Earth`, 'com.s3': 'nations', 'com.s4': 'women',
    'com.p': (v) => `Runners from <strong>${v.countries} nations</strong>, and <strong>${v.foreign}</strong> of them came from outside Denmark. <strong>${v.old}</strong> runners were 70 or older, and the fastest of them ran ${v.oldBest}.`,
    'com.teams': 'Biggest clubs',
    'find.k': 'Your race', 'find.h': 'Find your time',
    'find.p': 'Type your bib number to follow your own race among the runners around you. Add more bib numbers to compare your races.',
    'find.ph': 'Bib number, e.g. 5000, 12000', 'find.go': 'Find',
    cmpPlace: (v) => `#${v.pl}`, cmpRemove: 'Remove', cmpAdd: 'Add another bib number to compare (up to 5).',
    'find.time': 'Time', 'find.place': 'Place', 'find.cat': 'Age group', 'find.group': 'Start group', 'find.passed': 'Passed / passed by',
    'find.k1': 'you passed them', 'find.k2': 'they passed you',
    notFound: (v) => `No finisher with bib ${v.bib} in the 2025 results.`, typeBib: 'Type a bib number.',
    of: 'of', pin: (v) => `#${v.bib}<small>km ${v.km}</small><em class="up">▲${v.up}</em><em class="down">▼${v.down}</em>`,
    cats: { M: 'Men', K: 'Women', U: 'Open' },
    'ex.k': 'The whole course', 'ex.h': 'Explore',
    'ex.p': 'The whole course from above, north up. Drag the map to move it, and drag with the right mouse button (or hold Shift) to rotate and tilt. Zoom with the buttons or pinch. The timeline scrubs through the morning.',
    'ex.sights': 'Places', 'ex.kms': 'Km markers', 'ex.notes': 'The city',
    footer: (v) => `A Ceven Labs demo made from public data; not made with or for the organiser. Runner positions are modelled from each finisher's net time, with start groups and pacing from ${v.samples} runners' chip times, and no names. Map data © OpenStreetMap contributors. Roof colours derived from imagery by Esri, Maxar, Earthstar Geographics.`,
  },
};
const T = (k, v = {}) => { const x = TEXT[LANG][k] ?? TEXT.da[k]; return typeof x === 'function' ? x(v) : (x ?? k); };

/* ── palette ──────────────────────────────────────────────────────────── */
const PAL = {
  accent: '#ff4d00', ink: '#292929', grey: '#898989', line: '#c9c9c9',
  blue: '#ff4d00', red: '#d7141a', sand: '#d9d6cf', sweater: '#9fc3d6', coral: '#ff4d00',
  heatMid: '#8f8d89', heatHi: '#ff4d00', groups: ['#ffffff', '#ffb38a', '#ff4d00', '#292929'], chart: ['#ff4d00', '#ff9a66', '#898989', '#292929'],
  skyTop: '#bccbd6', skyHorizon: '#f3f2ef', fog: '#efeeea',
  land: '#ecebe7', green: '#c4d3ae', water: '#bfd4df', pier: '#e2e0db', beach: '#ece6d6',
  road: ['#fdfcfa', '#fbfaf8', '#f8f7f4', '#f3f1ed'],
  wall: '#f3f1ec', roofFlat: '#d4d1ca', roofTile: '#ad6f5a', roofSlate: '#7f8286',
  tree: ['#93ae7e', '#7f9e6b', '#a2bb8c', '#738f61'],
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
scene.add(new THREE.HemisphereLight(C('#eef1f5'), C('#d9d6cf'), 1.15));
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
const FADE = { uFadeC: { value: new THREE.Vector2() }, uFadeR: { value: new THREE.Vector2(1, 1) }, uFadeCol: { value: new THREE.Color('#efeeea') },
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
  const wmat = (off) => { const m = lambert(PAL.water, off); (GROUPS.water ||= []).push(m); return m; };     // water stays lit while a harbour highlight is in focus
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(160000, 160000).rotateX(-Math.PI / 2), wmat(0));
  sea.position.y = -0.4; scene.add(sea);
  add(polyGeometry(city.land, u, 0), lambert(PAL.land, -1, true));
  add(polyGeometry(city.beach, u, 0.08), lambert(PAL.beach, -2));
  add(polyGeometry(city.green, u, 0.1), lambert(PAL.green, -2));
  add(polyGeometry(city.railArea, u, 0.12), lambert('#dddad4', -2));
  add(polyGeometry(city.water, u, 0.2), wmat(-3));
  add(ribbonGeometry(city.rivers, u, 7, 0.2), wmat(-3));
  add(polyGeometry(city.pier, u, 0.25), lambert(PAL.pier, -3));
  const widths = [13, 9, 6.5, 2.6];
  for (let k = 2; k >= 0; k--) add(ribbonGeometry(city.roads[k], u, widths[k] + 1.1, 0.28 + (3 - k) * 0.02), lambert('#dedbd5', -4 - (3 - k)));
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
  const replaced = [];
  for (const d of Object.values(models.detail || {})) { if (d.keepOthers) for (const pt of d.parts) replaced.push(scaleRing(ringOf(pt.r), 1.04)); else replaced.push(ringOf(d.out)); }
  if (models.diamant) replaced.push(scaleRing(ringOf(models.diamant), 1.05));
  if (models.parken) replaced.push(scaleRing(ringOf(models.parken.out), 1.04));
  if (models.tivoli && models.tivoli.pagoda) replaced.push(scaleRing(ringOf(models.tivoli.pagoda), 1.1));
  const tivPark = models.tivoli && models.tivoli.park ? ringOf(models.tivoli.park) : null, TIV = ['#d9634a', '#e6b54a', '#5c9cc4', '#7fb07a', '#e597ae', '#f4f1ea', '#9a78bf'];
  const NYH = new Set((models.nyhavn && models.nyhavn.b) || []), NYC = ['#d9a441', '#c4553f', '#3f7393', '#e8c65c', '#d98048', '#efe3cc', '#88a990', '#b44c3c', '#e6d2a6', '#5b8ba6'];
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
    const inTiv = tivPark && pip(ctr[0], ctr[1], tivPark), inNyh = NYH.has(bi);
    const ck = inTiv ? 'tivoli' : inNyh ? 'nyhavn' : Math.floor(ctr[0] / 700) + ',' + Math.floor(ctr[1] / 700);
    if (!cells.has(ck)) cells.set(ck, { pos: [], col: [] });
    ({ pos, col } = cells.get(ck));
    const jitter = (hash(bi) - 0.5) * 0.06;
    let roof;
    if (rcol >= 0) roof = flatBase.clone().lerp(cols[rcol], 0.7);
    else if (rc === 1 || rc === 2) roof = (hash(bi * 3 + 1) < 0.62 ? tile : slate).clone();
    else roof = flatBase.clone();
    const sat = !inNyh && city.sat ? satRoof(city.sat[bi], roof) : null;
    if (sat) roof = sat;
    roof.offsetHSL(0, 0, jitter);
    let wall = (wc >= 0 ? wallBase.clone().lerp(cols[wc], 0.55) : wallBase.clone()).offsetHSL(0, 0, jitter);
    if (sat && wc < 0) wall.lerp(sat, 0.14);
    if (inTiv) { wall = C(TIV[bi % TIV.length]).lerp(wallBase, 0.25); roof = C(TIV[(bi * 3 + 2) % TIV.length]).lerp(C('#ffffff'), 0.2); }   // Tivoli: its pavilions in garden colours
    if (inNyh) { wall = C(NYC[(bi * 7) % NYC.length]); roof = (hash(bi * 5) < 0.7 ? C('#9c4f3c') : slate.clone()).offsetHSL(0, 0, jitter); }   // Nyhavn's painted gabled houses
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
  const nyhMat = withFade(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); (GROUPS.nyhavn ||= []).push(nyhMat);
  for (const [key, cell] of cells) {
    if (!cell.pos.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(cell.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cell.col, 3));
    g.computeVertexNormals(); g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, key === 'tivoli' ? tivMat : key === 'nyhavn' ? nyhMat : mat); mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh);
  }
}
function buildTrees(city, models = {}) {
  const u = city.unit, greens = PAL.tree.map((h) => C(h));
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
  glass: () => canvasTex(128, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#9db8c2'); gr.addColorStop(1, '#7f9ea9'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#eef0ee'; g.fillRect(0, 0, w, 10); g.fillStyle = 'rgba(238,240,238,.8)'; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 3, h); }),
};
function loft(ra, ya, rb, yb, bay) {     // a band between two rings with the same corners, v running 0..1 up the band
  const pos = [], uv = []; let run = 0;
  for (let i = 0; i < ra.length; i++) {
    const j = (i + 1) % ra.length, L = Math.hypot(ra[j][0] - ra[i][0], ra[j][1] - ra[i][1]);
    pos.push(ra[i][0], ya, ra[i][1], ra[j][0], ya, ra[j][1], rb[j][0], yb, rb[j][1], ra[i][0], ya, ra[i][1], rb[j][0], yb, rb[j][1], rb[i][0], yb, rb[i][1]);
    uv.push(run / bay, 0, (run + L) / bay, 0, (run + L) / bay, 1, run / bay, 0, (run + L) / bay, 1, run / bay, 1); run += L;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
function buildLandmarks(m) {
  if (m.detail) for (const [k, d] of Object.entries(m.detail)) { LM_GROUP = k; buildDetail(d.parts); }
  LM_GROUP = 'amalienborg'; if (m.statue) buildStatue(m.statue);
  LM_GROUP = 'diamant'; if (m.diamant) buildDiamant(ringOf(m.diamant));
  LM_GROUP = 'tivoli'; if (m.tivoli) buildTivoli(m.tivoli);
  LM_GROUP = 'parken'; if (m.parken) buildParken(m.parken);
  LM_GROUP = 'other';
}

/* Amalienborg: Saly's statue of Frederik V on horseback in the middle of the octagon (pale stone plinth, green bronze) */
function buildStatue([x, z]) {
  const stone = LM_MAT({ color: C('#e6e1d6') }), bronze = LM_MAT({ color: C('#5f8f7a') }), grp = new THREE.Group();
  const add = (geo, mat, px, py, pz) => { const o = new THREE.Mesh(geo, mat); o.position.set(px, py, pz); o.castShadow = true; grp.add(o); return o; };
  add(new THREE.BoxGeometry(9, 1, 6), stone, 0, 0.5, 0); add(new THREE.BoxGeometry(6.5, 5.5, 3.6), stone, 0, 3.75, 0);
  add(new THREE.SphereGeometry(1, 14, 10).scale(2.1, 1.1, 0.9), bronze, 0, 8.6, 0);           // the horse
  add(new THREE.CylinderGeometry(0.5, 0.7, 2.2, 8).rotateZ(-0.7), bronze, 2.1, 9.6, 0);       // neck
  add(new THREE.SphereGeometry(0.7, 10, 8).scale(1.4, 0.8, 0.7), bronze, 3, 10.4, 0);         // head
  for (const [lx, lz] of [[1.2, 0.5], [1.2, -0.5], [-1.2, 0.5], [-1.2, -0.5]]) add(new THREE.CylinderGeometry(0.22, 0.2, 2.2, 6), bronze, lx, 6.6, lz);
  add(new THREE.CylinderGeometry(0.55, 0.75, 2.4, 8), bronze, -0.2, 10.6, 0);                 // the king
  add(new THREE.SphereGeometry(0.45, 10, 8), bronze, -0.2, 12.2, 0);
  grp.position.set(x, 0, z); grp.rotation.y = 0.55; scene.add(grp);
}

/* Den Sorte Diamant (Schmidt Hammer Lassen, 1999): polished black granite and smoked glass, the façade leaning out over the harbour */
function buildDiamant(r) {
  const c = centroid(r), H = 24;
  const skin = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#16181b'; g.fillRect(0, 0, w, h);
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, 'rgba(120,135,150,.22)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(90,100,115,.18)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(150,160,170,.28)'; g.lineWidth = 1.2;
    for (let k = -w; k < w * 2; k += 32) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + h, h); g.stroke(); g.beginPath(); g.moveTo(k, h); g.lineTo(k + h, 0); g.stroke(); }
  });
  const top = r.map(([x, z]) => [c[0] + (x - c[0]) * 1.07 + 3.2, c[1] + (z - c[1]) * 1.07]);    // the top leans east, over the water
  lm(loft(r, 0, top, H, 10), LM_MAT({ map: skin }));
  lm(capGeo(top, H), LM_MAT({ color: C('#2a2d31') }));
  const glass = LM_MAT({ color: C('#a9c3cf'), transparent: true, opacity: 0.85 });         // the glass cut through the middle (the atrium)
  const ax = obbAxis(r), ay = [-ax[1], ax[0]];
  const pts = [[-1.6, -30], [1.6, -30], [1.6, 30], [-1.6, 30]].map(([u, v]) => [c[0] + ax[0] * u + ay[0] * v + 1.6, c[1] + ax[1] * u + ay[1] * v]);
  lm(slabGeo(pts, 2, H - 1), glass);
}

/* Tivoli: Himmelskibet and Det Gyldne Tårn above the trees, striped carousels, the old wooden roller coaster and Dæmonen on their mapped tracks, the pagoda by the lake */
function buildTivoli(tv) {
  const add = (geo, mat, x = 0, y = 0, z = 0, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; scene.add(m); return m; };
  const white = LM_MAT({ color: C('#f4f2ec') }), steel = LM_MAT({ color: C('#c9ccd0') }), gold = LM_MAT({ color: C('#d4a845') }), red = LM_MAT({ color: C('#c8432f') });
  const cols = ['#d9634a', '#e6b54a', '#5c9cc4', '#7fb07a', '#e597ae', '#9a78bf'];
  for (const [x, z, hgt] of tv.towers || []) {
    const isGold = hgt === 70, mast = isGold ? gold : white;
    add(new THREE.CylinderGeometry(hgt > 60 ? 1.6 : 1.1, hgt > 60 ? 2.2 : 1.5, hgt, 12).translate(0, hgt / 2, 0), mast, x, 0, z);
    if (hgt === 80) {      // Himmelskibet: the swing ring near the top
      add(new THREE.CylinderGeometry(9, 9, 1.4, 32).translate(0, hgt - 8, 0), red, x, 0, z);
      const seats = new THREE.Mesh(new THREE.TorusGeometry(12, 0.35, 6, 48).rotateX(Math.PI / 2), white); seats.position.set(x, hgt - 14, z); scene.add(seats);
      for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; add(new THREE.BoxGeometry(1.2, 1.2, 1.2), LM_MAT({ color: C(cols[k % cols.length]) }), x + Math.cos(a) * 12, hgt - 15, z + Math.sin(a) * 12); }
    } else add(new THREE.CylinderGeometry(3.2, 3.2, 2, 20).translate(0, hgt * 0.72, 0), isGold ? red : LM_MAT({ color: C(cols[Math.round(hgt) % cols.length]) }), x, 0, z);
    add(new THREE.ConeGeometry(isGold ? 2.4 : 1.4, 4, 12).translate(0, hgt + 2, 0), isGold ? red : gold, x, 0, z);
  }
  const tent = canvasTex(256, 32, (g, w, h) => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#f6f3ea' : '#c8432f'; g.fillRect(i * w / 16, 0, w / 16 + 1, h); } });
  const tent2 = canvasTex(256, 32, (g, w, h) => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#e6b54a' : '#3f7393'; g.fillRect(i * w / 16, 0, w / 16 + 1, h); } });
  (tv.carousels || []).forEach(([x, z, rad], i) => {
    const r = Math.max(5, Math.min(rad, 11));
    add(new THREE.ConeGeometry(r, r * 0.6, 24, 1, true).translate(0, 5 + r * 0.3, 0), LM_MAT({ map: i % 2 ? tent2 : tent }), x, 0, z);
    add(new THREE.CylinderGeometry(r * 0.96, r * 0.96, 0.8, 24, 1, true).translate(0, 4.8, 0), LM_MAT({ color: C(cols[(i + 2) % cols.length]) }), x, 0, z);
    add(new THREE.CylinderGeometry(0.3, 0.3, 5, 6).translate(0, 2.5, 0), steel, x, 0, z);
    add(new THREE.ConeGeometry(0.5, 1.6, 6).translate(0, 5.8 + r * 0.6, 0), gold, x, 0, z);
  });
  if (tv.wheel) {        // Ballongyngen: a small wheel of balloon gondolas
    const [x, z] = tv.wheel, R0 = 6.5, H = 8, grp = new THREE.Group(); grp.position.set(x, 0, z); grp.rotation.y = 0.4; scene.add(grp);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(R0, 0.25, 6, 40), white); rim.position.y = H; grp.add(rim);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, gd = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), LM_MAT({ color: C(cols[i % cols.length]) })); gd.position.set(Math.cos(a) * R0, H + Math.sin(a) * R0 - 1, 0); grp.add(gd); }
    for (const sx of [-1, 1]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, H + 1, 6), white); leg.position.set(sx * 2, H / 2, 0); leg.rotation.z = sx * 0.25; grp.add(leg); }
  }
  // roller coasters on their mapped tracks: the 1914 wooden Rutschebanen (west), Dæmonen and the smaller coasters (east)
  const wood = LM_MAT({ color: C('#a97c52') }), blue = LM_MAT({ color: C('#2f6f9a') }), sup = new THREE.CylinderGeometry(0.18, 0.22, 1, 5).translate(0, 0.5, 0);
  for (const flat of tv.tracks || []) {
    const l = ringOf(flat), c = centroid(l), isWood = c[0] < -40, pos = []; let run = 0;
    const yAt = (d) => (isWood ? 7 : 9) + (isWood ? 4 : 7) * Math.sin(d / (isWood ? 28 : 22) + c[0] * 0.05) ** 2;
    for (let i = 0; i < l.length - 1; i++) {
      const a = l[i], b = l[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.05) continue;
      const nx = -(b[1] - a[1]) / L * 0.8, nz = (b[0] - a[0]) / L * 0.8, ya = yAt(run), yb = yAt(run + L);
      pos.push(a[0] - nx, ya, a[1] - nz, b[0] - nx, yb, b[1] - nz, b[0] + nx, yb, b[1] + nz, a[0] - nx, ya, a[1] - nz, b[0] + nx, yb, b[1] + nz, a[0] + nx, ya, a[1] + nz);
      for (let t = 0; t < L; t += 6) { const s2 = new THREE.Mesh(sup, isWood ? wood : steel); const y = yAt(run + t); s2.scale.set(1, y, 1); s2.position.set(lerp(a[0], b[0], t / L), 0, lerp(a[1], b[1], t / L)); scene.add(s2); }
      run += L;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); add(g, isWood ? wood : blue);
  }
  if (tv.pagoda) {       // the Chinese tower by the lake: five tiers of red walls under flared green roofs
    const r = ringOf(tv.pagoda), c = centroid(r), rad = Math.max(3, Math.min(6, Math.sqrt(Math.abs(r.reduce((a, p, i) => a + p[0] * r[(i + 1) % r.length][1] - r[(i + 1) % r.length][0] * p[1], 0)) / 2 / Math.PI)));
    const roofM = LM_MAT({ color: C('#3f7a5c') });
    for (let k = 0; k < 5; k++) {
      const y0 = k * 4.6, rr = rad * (1 - k * 0.13);
      add(new THREE.CylinderGeometry(rr * 0.78, rr * 0.78, 3.4, 8).translate(0, y0 + 1.7, 0), red, c[0], 0, c[1], Math.PI / 8);
      add(new THREE.ConeGeometry(rr * 1.35, 1.8, 8).translate(0, y0 + 4.1, 0), roofM, c[0], 0, c[1], Math.PI / 8);
    }
    add(new THREE.CylinderGeometry(0.15, 0.3, 4, 6).translate(0, 25, 0), gold, c[0], 0, c[1]);
  }
}

/* Parken: the national stadium on Øster Allé, grey-clad stands under a pale roof ring, the pitch inside */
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
function buildParken(pk) {
  // Parken on Øster Allé: a rectangular bowl with rounded corners. Every ring below is the same rounded rectangle (a superellipse
  // on the pitch's own axes) at a different size, sampled at the same parameters, so stands, roof and façade meet cleanly at the corners.
  const inn = ringOf(pk.in), out = ringOf(pk.out), c = centroid(inn), ax = obbAxis(inn), ay = [-ax[1], ax[0]];
  const U = (p) => (p[0] - c[0]) * ax[0] + (p[1] - c[1]) * ax[1], V = (p) => (p[0] - c[0]) * ay[0] + (p[1] - c[1]) * ay[1];
  const ext = (r) => { let a = 0, b = 0; for (const p of r) { a = Math.max(a, Math.abs(U(p))); b = Math.max(b, Math.abs(V(p))); } return [a, b]; };
  const [pa, pb] = ext(inn), [oa0, ob0] = ext(out), oa = oa0 - 4, ob = ob0 - 4;          // the OSM outline includes the entrance stairs
  const N = 240, E = 7, ra = pa + (oa - pa) * 0.32, rb = pb + (ob - pb) * 0.32, ma = (pa + oa) / 2, mb = (pb + ob) / 2;
  const at = (a, b, k) => { const t = k / N * Math.PI * 2, cs = Math.cos(t), sn = Math.sin(t), x = a * Math.sign(cs) * Math.pow(Math.abs(cs), 2 / E), z = b * Math.sign(sn) * Math.pow(Math.abs(sn), 2 / E); return [c[0] + ax[0] * x + ay[0] * z, c[1] + ax[1] * x + ay[1] * z]; };
  const strip = (a0, b0, y0, a1, b1, y1, uS = 1) => {     // a band from one rounded rectangle at height y0 to another at y1
    const pos = [], uv = [];
    for (let k = 0; k < N; k++) {
      const p = at(a0, b0, k), q = at(a0, b0, k + 1), r = at(a1, b1, k + 1), s = at(a1, b1, k);
      pos.push(p[0], y0, p[1], q[0], y0, q[1], r[0], y1, r[1], p[0], y0, p[1], r[0], y1, r[1], s[0], y1, s[1]);
      uv.push(k * uS, 0, (k + 1) * uS, 0, (k + 1) * uS, 1, k * uS, 0, (k + 1) * uS, 1, k * uS, 1);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
  };
  const HF = 27, HR = 30.5;
  // glazed concourse at street level, then light grey cladding with a dark ribbon window under the roof
  const glass = canvasTex(64, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#46525b'); gr.addColorStop(1, '#6f7f89'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,230,190,.22)'; g.fillRect(0, h * 0.55, w, h * 0.3); g.fillStyle = '#d9dcde'; g.fillRect(0, 0, 3, h); g.fillRect(0, 0, w, 3); });
  const clad = canvasTex(64, 128, (g, w, h) => { g.fillStyle = '#c9cdd0'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.4)'; for (let x = 0; x < w; x += 8) g.fillRect(x, 0, 2, h); g.fillStyle = 'rgba(0,0,0,.06)'; for (let y = 0; y < h; y += 32) g.fillRect(0, y, w, 1); g.fillStyle = '#3e4850'; g.fillRect(0, h * 0.06, w, h * 0.1); });
  lm(strip(oa - 1.5, ob - 1.5, 0, oa - 1.5, ob - 1.5, 5.5, 0.5), LM_MAT({ map: glass }));
  lm(strip(oa - 1.5, ob - 1.5, 5.5, oa, ob, 6.2), LM_MAT({ color: C('#e9ebec') }));                      // a slab edge over the concourse
  lm(strip(oa, ob, 6.2, oa, ob, HF, 0.5), LM_MAT({ map: clad }));
  // the roof: white fascia, pale top sloping up to a thick inner edge round the opening, grey underside seen from the stands
  lm(strip(oa + 1.5, ob + 1.5, HF - 1, oa + 1.5, ob + 1.5, HF + 1.2), LM_MAT({ color: C('#f6f7f7') }));
  lm(strip(oa, ob, HF - 1, oa + 1.5, ob + 1.5, HF - 1), LM_MAT({ color: C('#dfe2e4') }));
  lm(strip(oa + 1.5, ob + 1.5, HF + 1.2, ra, rb, HR, 0.5), LM_MAT({ color: C('#e7eaec') }));
  lm(strip(oa, ob, HF - 1, ra, rb, HR - 2.2), LM_MAT({ color: C('#b9bec2') }));
  lm(strip(ra, rb, HR - 2.2, ra, rb, HR), LM_MAT({ color: C('#fbfbfb') }));
  const lights = new THREE.Mesh(strip(ra + 0.4, rb + 0.4, HR - 2.3, ra + 2.5, rb + 2.5, HR - 2.1, 2), withFade(new THREE.MeshBasicMaterial({ color: C('#fff8e6') }))); scene.add(lights); (GROUPS.parken ||= []).push(lights.material);
  // two tiers of seats with a walkway between, in dark blue-grey rows
  const seats = canvasTex(64, 256, (g, w, h) => { g.fillStyle = '#d6d8db'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) { g.fillStyle = '#263044'; g.fillRect(0, y + 2, w, 5); } g.fillStyle = '#d6d8db'; g.fillRect(w * 0.48, 0, w * 0.04, h); });
  const seatM = LM_MAT({ map: seats });
  lm(strip(pa + 2.5, pb + 2.5, 1.6, ma, mb, 12, 0.35), seatM);
  lm(strip(ma, mb, 12, ma + 2.2, mb + 2.2, 12, 1), LM_MAT({ color: C('#a7adb2') }));                    // the walkway
  lm(strip(ma + 2.2, mb + 2.2, 12, ma + 2.2, mb + 2.2, 14, 1), LM_MAT({ color: C('#39434b') }));         // its back wall with the boxes' glass
  lm(strip(ma + 2.2, mb + 2.2, 14, oa - 0.6, ob - 0.6, HF - 1.4, 0.35), seatM);
  lm(strip(pa + 2.5, pb + 2.5, 0.9, pa + 2.5, pb + 2.5, 1.6), LM_MAT({ color: C('#e9ebec') }));          // the low wall round the pitch
  // the pitch: one flat rectangle on the pitch axes, well clear of the map's own green so nothing flickers
  const PA = pa + 4, PB = pb + 4, LU = PA * 2, LV = PB * 2, mpx = 1024 / LU;
  const pitch = canvasTex(1024, Math.round(1024 * LV / LU), (g, w, h) => {
    g.fillStyle = '#4f8a3c'; g.fillRect(0, 0, w, h);
    const hl = Math.min(52.5, pa - 2), hw = Math.min(34, pb - 3), cx = w / 2, cy = h / 2, P = (u, v) => [cx + u * mpx, cy + v * mpx];
    for (let i = 0; i < 14; i++) { g.fillStyle = i % 2 ? '#5d9944' : '#67a44c'; const [sx] = P(-hl + i * hl / 7, 0); g.fillRect(sx, cy - hw * mpx, hl / 7 * mpx + 1, 2 * hw * mpx); }
    g.strokeStyle = 'rgba(255,255,255,.92)'; g.lineWidth = Math.max(2, 0.12 * mpx);
    const rect = (u0, v0, u1, v1) => { const [a0, b0] = P(u0, v0), [a1, b1] = P(u1, v1); g.strokeRect(a0, b0, a1 - a0, b1 - b0); };
    const circ = (u, v, rad, s0 = 0, s1 = Math.PI * 2) => { const [a0, b0] = P(u, v); g.beginPath(); g.arc(a0, b0, rad * mpx, s0, s1); g.stroke(); };
    rect(-hl, -hw, hl, hw); g.beginPath(); g.moveTo(...P(0, -hw)); g.lineTo(...P(0, hw)); g.stroke(); circ(0, 0, 9.15);
    for (const sg of [-1, 1]) {
      rect(Math.min(sg * hl, sg * (hl - 16.5)), -20.16, Math.max(sg * hl, sg * (hl - 16.5)), 20.16);
      rect(Math.min(sg * hl, sg * (hl - 5.5)), -9.16, Math.max(sg * hl, sg * (hl - 5.5)), 9.16);
      const a = Math.acos(5.5 / 9.15); circ(sg * (hl - 11), 0, 9.15, sg > 0 ? Math.PI - a : -a, sg > 0 ? Math.PI + a : a);
      g.fillStyle = '#fff'; g.fillRect(P(sg * (hl + 0.6), -3.66)[0] - 3, P(0, -3.66)[1], 6, 7.32 * mpx);  // goals
    }
  });
  pitch.wrapS = pitch.wrapT = THREE.ClampToEdgeWrapping;
  const corner = (u, v) => [c[0] + ax[0] * u + ay[0] * v, c[1] + ax[1] * u + ay[1] * v];
  const q = [corner(-PA, -PB), corner(PA, -PB), corner(PA, PB), corner(-PA, PB)], Y = 1.0, pos = [], uv = [];
  for (const [i, uu, vv] of [[0, 0, 1], [1, 1, 1], [2, 1, 0], [0, 0, 1], [2, 1, 0], [3, 0, 0]]) { pos.push(q[i][0], Y, q[i][1]); uv.push(uu, vv); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); pg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); pg.computeVertexNormals();
  const pm = new THREE.Mesh(pg, LM_MAT({ map: pitch, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); pm.receiveShadow = true; scene.add(pm);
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
  else if (kind === 'rbrick') t = canvasTex(64, 64, (g, w, h) => {    // Danish red brick: white-framed windows, a sandstone band at each floor
    g.fillStyle = '#a9533c'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 3) { g.fillStyle = (y / 3) % 2 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.04)'; g.fillRect(0, y, w, 1.5); }
    g.fillStyle = '#dccfb6'; g.fillRect(0, h - 4, w, 4);
    g.fillStyle = '#efe9de'; g.fillRect(w * 0.3 - 2, h * 0.22 - 2, w * 0.4 + 4, h * 0.5 + 4);
    g.fillStyle = '#46505a'; g.fillRect(w * 0.3, h * 0.22, w * 0.4, h * 0.5); g.fillStyle = '#efe9de'; g.fillRect(w * 0.49, h * 0.22, 2, h * 0.5);
  });
  else if (kind === 'rococo') t = canvasTex(64, 64, (g, w, h) => {    // Amalienborg: pale sandstone, tall windows with white frames
    g.fillStyle = '#e6d8c3'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,.05)'; g.fillRect(0, h - 3, w, 3);
    g.fillStyle = '#f6f2ea'; g.fillRect(w * 0.3 - 3, h * 0.14 - 3, w * 0.4 + 6, h * 0.66 + 6);
    g.fillStyle = '#4a545c'; g.fillRect(w * 0.3, h * 0.14, w * 0.4, h * 0.66); g.fillStyle = '#f6f2ea'; g.fillRect(w * 0.49, h * 0.14, 2, h * 0.66); g.fillRect(w * 0.3, h * 0.45, w * 0.4, 2);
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
    const kind = pt.mat === 'brick' ? 'brick' : ['render', 'stone', 'palace', 'rococo'].includes(pt.mat) ? pt.mat : pt.mat === 'glass' ? 'glass' : (['marble', 'rbrick'].includes(pt.mat) && per > 14 && h - mh > 3) ? pt.mat : null;
    const wk = kind ? 'wall-' + kind : 'wall' + pt.w, wm = matFor(wk, () => LM_MAT(kind ? { map: detailTex(kind) } : { color: C(pt.w) }));
    const BF = { brick: [6.5, 24], render: [5, 12], stone: [h - mh, h - mh], palace: [3.4, 4.2], rbrick: [3.2, 3.8], rococo: [3.4, 4.4], marble: [3.6, 4.6] }, [bay, floor] = BF[kind] || [3.2, 3.6];
    const rk = 'roof' + pt.rf, rm = matFor(rk, () => LM_MAT({ color: C(pt.rf) }));
    let bx0 = Infinity, bx1 = -Infinity, bz0 = Infinity, bz1 = -Infinity; for (const p of ring) { bx0 = Math.min(bx0, p[0]); bx1 = Math.max(bx1, p[0]); bz0 = Math.min(bz0, p[1]); bz1 = Math.max(bz1, p[1]); }
    const compact = Math.max(bx1 - bx0, bz1 - bz0) / Math.max(0.1, Math.min(bx1 - bx0, bz1 - bz0)) < 1.35;
    const domed = ['dome', 'onion'].includes(pt.rs) || (pt.rs === 'round' && compact);
    const gabled = !domed && ['gabled', 'half-hipped', 'round', 'gambrel', 'mansard', 'saltbox', 'skillion'].includes(pt.rs) && rh > 0.4;
    if (domed) {                         // a dome over the drum: rings that close in towards the top
      const c = centroid(ring), drh = rh > 0.4 ? rh : Math.min((h - mh) * 0.9, Math.min(bx1 - bx0, bz1 - bz0) / 2), eave = h - drh;
      if (eave - mh > 0.3) put(wk, wm, wallGeo(ring, mh, eave, bay, floor));
      const pos = []; let prev = ring.map((q2) => [q2[0], eave, q2[1]]);
      for (let k = 1; k <= 7; k++) {
        const ang = k / 7 * Math.PI / 2, sc = Math.cos(ang), y = eave + drh * Math.sin(ang), rg = ring.map((q2) => [c[0] + (q2[0] - c[0]) * sc, y, c[1] + (q2[1] - c[1]) * sc]);
        for (let i = 0; i < n; i++) { const j = (i + 1) % n; pos.push(...prev[i], ...prev[j], ...rg[j], ...prev[i], ...rg[j], ...rg[i]); }
        prev = rg;
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); put(rk, rm, g);
    } else if (gabled) {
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
  let xx = 70; for (let r = 0; r < 2; r++) { for (const ch of '') { g.fillText(ch, xx, 68); xx += g.measureText(ch).width + 9; } xx += 160; }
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
          float textMask = 0.0;
          float h = clamp(vH, 0.0, 1.0);
          vec3 band = mix(uMid, uHi, smoothstep(0.08, 0.95, h)); band = mix(uBlue, band, uHeat);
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
    const L = addLabel(o.x, 36, o.z, 'km'); setLabel(L, `${k}K`); kmMarks.push({ k, L });
  }
  const s = R.at(0, {}), [hx, hz] = R.heading(0, 40), w = Math.max(9, (routeData.hw[0] || 60) / 10 + 3);
  scene.add(buildArch(s.x + hx * 30, s.z + hz * 30, Math.atan2(hx, hz), Math.max(24, w * 2.2)));   // the start arch, a few metres up the course; oversized so it reads from the route camera
  const fd = R.len - 28, f = R.at(fd, {}), [fx, fz] = R.heading(fd, 30), fw = Math.max(9, (routeData.hw[routeData.hw.length - 1] || 60) / 10 + 3);
  scene.add(buildArch(f.x, f.z, Math.atan2(fx, fz), Math.max(24, fw * 2.2)));      // the finish arch, just before the finish circle in Fælledparken
  scene.add(grp); return grp;
}
function buildArch(x, z, ry, w) {
  const H = 22, cut = 7, R0 = 3.2, grp = new THREE.Group(), blue = new THREE.MeshLambertMaterial({ color: C(PAL.accent) }), navy = new THREE.MeshLambertMaterial({ color: C(PAL.ink) });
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
  const m = new THREE.Mesh(geo.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: C(hex), transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -24, polygonOffsetUnits: -24 }));   // hidden behind buildings, never by the street
  m.renderOrder = 26; grp.add(m); return m;
}
function buildStartRing() {    // the circle where the ribbon begins (start and finish), as on the half marathon page
  const grp = new THREE.Group(), s = R.at(0, {});
  flatDisc(grp, new THREE.CircleGeometry(1.25, 48), PAL.ink); flatDisc(grp, new THREE.CircleGeometry(0.9, 48), '#ffffff'); flatDisc(grp, new THREE.CircleGeometry(0.45, 32), PAL.accent);
  grp.position.set(s.x, 2.2, s.z); scene.add(grp);
  const f = R.at(R.len, {}), fg = new THREE.Group();                      // the finish, a few hundred metres from the start
  flatDisc(fg, new THREE.CircleGeometry(1.25, 48), PAL.accent); flatDisc(fg, new THREE.CircleGeometry(0.9, 48), '#ffffff'); flatDisc(fg, new THREE.CircleGeometry(0.45, 32), PAL.ink);
  fg.position.set(f.x, 2.2, f.z); scene.add(fg); grp.userData.finish = fg; return grp;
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
const SEL_COL = ['#ff4d00', '#292929', '#2f7fb5', '#c99700', '#8e3fb8'];   // one colour per selected runner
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
    const e = d, fp = R.fin[Math.floor(hash(i * 5 + 11) * R.fin.length)]; if (e > LINGER + FADE_OUT) { out.x = fp[0]; out.z = fp[1]; out.v = 0; return st; }
    R.at(R.len, _o);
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
    uniforms: { uSize: { value: 4.4 }, uScale: { value: 1 }, uOp: { value: 0 }, uAspect: { value: 1 }, uRim: { value: C('#292929') } },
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
  const svg = $('#distChart'); const W = 380, H = 200, L = 34, Rr = 10, Tp = 26, Bm = 24, FS = 10, DIM = '#898989';
  const t0 = 3600, t1 = 12600, bins = new Array((t1 - t0) / 60).fill(0);
  for (let i = 0; i < F.N; i++) { const k = Math.floor((F.T[i] - t0) / 60); if (k >= 0 && k < bins.length) bins[k]++; }
  const mx = Math.max(...bins), targets = [5400, 6300, 7200, 8100, 9000, 9900], RED = PAL.accent, GS = mx > 700 ? 200 : 100;
  const X = (t) => L + (t - t0) / (t1 - t0) * (W - L - Rr), Y = (v) => H - Bm - v / mx * (H - Tp - Bm), bw = (W - L - Rr) / bins.length;
  let o = '';
  for (let v = 0; v <= mx; v += GS) o += `<line x1="${L}" x2="${W - Rr}" y1="${Y(v)}" y2="${Y(v)}" stroke="rgba(0,0,0,${v ? .07 : .25})"/><text x="${L - 5}" y="${Y(v) + 3.5}" fill="${DIM}" font-size="${FS}" text-anchor="end">${fmtInt(v)}</text>`;
  bins.forEach((n, k) => { const t = t0 + k * 60; o += `<rect class="b" style="--k:${k}" x="${(X(t) + 0.15).toFixed(2)}" y="${Y(n).toFixed(1)}" width="${Math.max(0.6, bw - 0.3).toFixed(2)}" height="${(H - Bm - Y(n)).toFixed(1)}" fill="${targets.some((g) => t >= g - 120 && t < g) ? PAL.accent : '#9a9a9a'}"/>`; });
  for (const g of targets) { const x = X(g).toFixed(1), lab = `${Math.floor(g / 3600)}:${String((g / 60) % 60).padStart(2, '0')}`; o += `<line x1="${x}" x2="${x}" y1="15" y2="${H - Bm}" stroke="${RED}" stroke-width="1.2"/><text x="${x}" y="11" fill="${RED}" font-size="9" font-weight="700" text-anchor="middle">${lab}</text>`; }
  for (let t = t0; t <= t1; t += 1800) o += `<text x="${X(t)}" y="${H - 7}" fill="${t === 7200 ? PAL.ink : DIM}" font-size="${FS}" font-weight="${t === 7200 ? 700 : 400}" text-anchor="${t === t1 ? 'end' : t === t0 ? 'start' : 'middle'}">${Math.floor(t / 3600)}:${String((t / 60) % 60).padStart(2, '0')}</text>`;
  svg.innerHTML = o; svg.setAttribute('aria-label', `${T('distAxis')}, 1:00–3:30`);
  $('#distLegend').innerHTML = `<span><i class="sq" style="background:#9a9a9a"></i>${T('distAxis')}</span><span><i class="sq" style="background:${PAL.accent}"></i>${T('distBefore')}</span><span><i class="sq" style="background:${RED};width:3px"></i>${T('distTarget')}</span>`;
}
function drawPaceChart(md) {
  const svg = $('#paceChart'); const W = 380, H = 190, L = 38, Rr = 18, Tp = 24, Bm = 24, FS = 10, secs = md.D.slice(1).map((k, i) => `${Math.round(md.D[i])}–${Math.floor(k)}`), rows = md.paceTable;
  let lo = Infinity, hi = -Infinity; for (const r of rows) for (const v of r.pace) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  lo = Math.floor(lo / 30) * 30; hi = Math.ceil(hi / 30) * 30;
  const X = (i) => L + i * (W - L - Rr) / (secs.length - 1), Y = (v) => Tp + (v - lo) / (hi - lo) * (H - Tp - Bm);
  let o = '';
  for (let v = lo; v <= hi; v += 30) o += `<line x1="${L}" x2="${W - Rr}" y1="${Y(v)}" y2="${Y(v)}" stroke="rgba(0,0,0,.07)"/><text x="${L - 6}" y="${Y(v) + 3}" fill="#898989" font-size="${FS}" text-anchor="end">${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}</text>`;
  secs.forEach((t, i) => { o += `<text x="${X(i)}" y="${H - 7}" fill="#898989" font-size="${FS}" text-anchor="middle">${t}</text>`; });
  rows.forEach((r, j) => { const c = PAL.chart[j % PAL.chart.length];
    o += `<path class="ln" style="--k:${j}" pathLength="1" d="${r.pace.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join('')}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round"/>`;
    r.pace.forEach((v, i) => { o += `<circle class="dot" style="--k:${j}" cx="${X(i)}" cy="${Y(v)}" r="3" fill="${c}" stroke="#fff" stroke-width="1.2"/>`; }); });
  o += `<text x="${L - 30}" y="${Tp - 12}" fill="#898989" font-size="${FS}">${T('paceAxis')}</text>`;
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
    if (vis && L.sel == null && (sx - L.w / 2 < 4 || sx + L.w / 2 > w - 4)) vis = false;                                   // only labels that fit on screen
    if (vis && MOBILE && RECT.card && RECT.card.top > 0 && RECT.card.top < h && sy > RECT.card.top - 6) vis = false;   // never behind the phone panel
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
function startPose(P, Tg) {    // the start on Jagtvej from above Fælledparken, looking along the first kilometre
  const s0 = R.at(0, {}), [hx, hz] = camHeading(0), tx = s0.x + hx * 60, tz = s0.z + hz * 60;
  Tg.set(tx, 4, tz); P.set(tx - hx * 520 + hz * 280, 380, tz - hz * 520 - hx * 280);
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
  RECT.kicker = $('.hero .kicker').getBoundingClientRect();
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
const NOTE_VIEW = { jagtvej: Math.PI * 0.6, oesterbro: Math.PI * 0.85, frederiksstaden: Math.PI * 1.15, hcab: Math.PI * 0.75, fasanvej: 0, dronning: Math.PI * 0.6 };
const _fp = new THREE.Vector3(), _ft = new THREE.Vector3();
function orbitAround(x, z, ang, dist, up) { wantTgt.set(x, 0, z); wantPos.set(x + Math.cos(ang) * dist, up, z + Math.sin(ang) * dist); }

let routeData, ribbon, kmPosts, startRing, leadPuck, pinLabel, sightLabels = [], noteLabels = [], stopEls = [], noteEls = [];
const sight = (s) => (LANG === 'da' ? s.name : s.nameEn);
// the race-day chapters share one forward-moving clock (seconds after 10:00): each owns the next stretch of the morning
const RACE_T = { start: [-240, 5400], cheer: [5400, 9000], dist: [9000, 12600], pace: [12600, 15000], community: [15000, 18000] };   // the heatmap between start and cheer replays the morning on its own clock
const raceT = (id, p) => lerp(RACE_T[id][0], RACE_T[id][1], p);
function chapterState(ch, now, dt) {
  const p = ch.p; let reveal = 1e9;
  const sights = routeData.lm, notes = routeData.notes;
  runnersOp = 0; heatOn = 0; clockOn = false;
  let startView = false, litKm = 99, focusSight = -1, focusNote = -1, showPin = false, lead = -1, focus = null, focusW = 0, leaving = false;
  switch (ch.id) {
    case 'hero': if (EMBED) { const h = heroShot(p, now); reveal = h.reveal; lead = h.lead; litKm = h.km; break; } overview(Math.sin(now * 0.00004) * 0.1 + p * 0.2, 1.0 - p * 0.1); litKm = -1; break;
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
      litKm = -1; heatOn = 1; simT = lerp(0, F.maxEnd + 60, clamp((p - 0.16) / 0.8, 0, 1));
      const D = fitDist(); orbitAround(CENTER[0], CENTER[1] - 150, Math.PI / 2 + 0.3 - p * 0.6, D * 0.72, D * 0.86);
      break;
    }
    // race day: one clock that only moves forward as you scroll, from the start groups to the last finishers
    case 'start': { litKm = -1; simT = raceT('start', clamp((p - 0.18) / 0.82, 0, 1)); const s0 = R.at(0, {}), sc = R.stage.reduce((a, q) => [a[0] + q[0] / R.stage.length, a[1] + q[1] / R.stage.length], [0, 0]); orbitAround(lerp(sc[0], s0.x, 0.4), lerp(sc[1], s0.z, 0.4), 0.9 + p * 0.6, 950, 620); runnersOp = 1; break; }
    case 'cheer': {                // a tour of the cheering spots while the field passes them
      litKm = -1; runnersOp = 1; simT = raceT('cheer', p);
      const k = Math.min(CHEER.length - 1, Math.floor(p * CHEER.length * 0.999)), q = CHEER[k], lp = (p * CHEER.length) % 1;
      orbitAround(q.x, q.z, -0.7 + k * 0.9 + lp * 0.4, q.key === 'startfinish' ? 760 : 460, q.key === 'startfinish' ? 560 : 380);
      hotLabels.forEach((L, j) => { L.on = j === k; }); poiEls.forEach((el, j) => el.classList.toggle('on', j === k));
      break;
    }
    case 'dist': { litKm = -1; simT = raceT('dist', p); const f0 = R.at(R.len, {}); orbitAround(f0.x - 120, f0.z - 80, 2.2 + p * 0.5, 720, 560); runnersOp = 1; break; }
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
      } else { simT = lerp(3000, 4800, p); orbitAround(CENTER[0], CENTER[1], 0.6 + p, 1400, 1100); }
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
    countries: fmtInt(fx.countries ?? 0), foreign: fmtInt(fx.foreign ?? 0), old: fmtInt(fx.oldest?.[1] ?? 0), oldBest: fx.oldest ? hms(fx.oldest[2]) : '–',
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
  $('#big').innerHTML = TEXT[LANG].big.map((w) => `<span>${w}</span>`).join('');
  const meta = TEXT[LANG].meta(v); $$('[data-meta]').forEach((el) => { el.textContent = meta[+el.dataset.meta]; }); $('#heroMeta').textContent = meta.join(' · ');
  if (!routeData || !F) return;
  const sights = routeData.lm;
  $('#stops').innerHTML = sights.map((x, j) => `<li data-j="${j}"><span>${fmtKm(x)}K</span><b>${stopName(x)}</b></li>`).join('');
  stopEls = $$('#stops li');
  stopEls.forEach((el) => el.addEventListener('click', () => { stopPlay(); const sc = sections.find((x) => x.dataset.ch === 'course'); const j = +el.dataset.j, di = DW.findIndex((o) => o.j === j), u = di >= 0 ? uOfDwell(di, 0.35) : uOfMove(invSmooth(R.kmToD(sights[j].km) / R.len)); scrollToChapter(sc, HOLD + u * (0.97 - HOLD)); }));
  sightLabels.forEach((L, j) => setLabel(L, `${sight(sights[j])}<small>${fmtKm(sights[j])}K</small>`));
  const notes = routeData.notes;
  const noteText = (nn, j) => (LANG === 'da' ? nn.da : nn.en).replace('{win}', noteWins[j] ? T('win', { a: clockStr(noteWins[j][0]), b: clockStr(noteWins[j][1]) }) : '');
  $('#notes').innerHTML = notes.map((nn, j) => `<li data-j="${j}"><span>${fmtDec(nn.km)} km</span><span style="min-width:0;font-weight:400"><b>${nn.place}</b><em>${noteText(nn, j)}</em></span></li>`).join('');
  noteEls = $$('#notes li');
  noteEls.forEach((el) => el.addEventListener('click', () => { const sc = sections.find((x) => x.dataset.ch === 'notes'); scrollToChapter(sc, (+el.dataset.j + 0.5) / notes.length); }));
  noteLabels.forEach((L, j) => setLabel(L, `${notes[j].place}<small>km ${kmList(notes[j].kms || [notes[j].km])}</small>`));
  // start groups
  const fd = F.raw, N = F.N, counts = fd.groups.map(() => 0); for (let i = 0; i < N; i++) counts[F.G[i]]++;
  $('#groups').innerHTML = fd.groups.map((g, k) => `<li><i style="background:${PAL.groups[k]}"></i><b>${T('groupWord')} ${GROUP_NAMES[k]}</b><span>${T('group', { from: clockStr(g[0]), n: fmtInt(counts[k]) })}</span></li>`).join('');
  // biggest teams
  const cnt = new Map(); for (let i = 0; i < N; i++) if (fd.club[i] >= 0) cnt.set(fd.club[i], (cnt.get(fd.club[i]) || 0) + 1);
  const top = [...cnt.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5), mx = top.length ? top[0][1] : 1;
  $('#clubBars').innerHTML = top.map(([c, n], k) => `<div class="bar"><span>${escapeHtml(fd.clubs[c])}</span><em>${fmtInt(n)}</em><i style="width:${(n / mx * 100).toFixed(1)}%;--k:${k}"></i></div>`).join('');
  // cheering spots
  $('#poiList').innerHTML = CHEER.map((q, j) => {
    const detail = TEXT[LANG].poi[q.key] ? `${TEXT[LANG].poi[q.key]} (km ${kmList(q.km)})` : q.win ? T('poiOutback', { a: fmtDec(q.km[0]), b: fmtDec(q.km[1]), from: clockStr(q.win[0]), dur: durWords(q.win[1] - q.win[0]) }) : T('poiTimes', { n: q.km.length, km: kmList(q.km) });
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
  GROUP_NAMES = field.groups.map((_, k) => String(k + 1));
  route.notes.forEach((nn, j) => { nn.i = j; nn.kind = 'note'; });
  buildBeacons([...route.lm, ...route.notes]);
  for (const s of route.lm) sightLabels.push(addLabel(s.x, 70, s.z, s.kind === 'start' || s.kind === 'finish' ? 'end' : ''));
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
  if (EMBED) { setupEmbed(); heroStart(); try { parent.postMessage({ type: 'cl-ready' }, location.origin); } catch { /* not framed */ } }
}

let shiftX = 0, shiftY = 0, appliedX = 1e9, appliedY = 1e9;
function frameShift(ch) {      // centre the focus in the free space beside the overlay (right-hand cards; bottom cards on phones)
  if (EMBED) return innerWidth > 860 ? [EXT.side * innerWidth * 0.24, 0] : [0, -innerHeight * 0.16];
  const W = innerWidth, H = innerHeight;
  if (ch.id === 'hero') { const k = RECT.kicker; return [0, Math.min(0, (64 + k.top) / 2 - H / 2) * (1 - ch.p)]; }
  const r = RECT.card; if (!r) return [0, 0];
  if (r.bottom < 0 || r.top > H) return [0, 0];
  if (W > 860) return [r.left > W - r.right ? Math.min(0, r.left / 2 - W / 2) : Math.max(0, (r.right + W) / 2 - W / 2), ch.id === 'explore' ? 34 : 0];      // cards alternate sides; the overview clears the header bar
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
  kmPosts.visible = ch.id !== 'hero' && st.km;
  const ps = clamp(dist * 0.008, 5, 34);
  startRing.scale.setScalar(ps); if (startRing.userData.finish) startRing.userData.finish.scale.setScalar(ps);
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
  if (cs !== ui.clock) { ui.clock = cs; if (cs) { const hc = $('#heatClock'); if (hc) hc.textContent = cs; } if (parent !== window) parent.postMessage({ type: 'cl-clock', text: cs }, location.origin); }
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
$$('.lang button').forEach((b) => b.addEventListener('click', () => { LANG = b.dataset.lang; try { localStorage.setItem('cph-lang', LANG); } catch { /* storage blocked */ } applyLang(); }));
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
  // the first two pauses on the course, Rosenborg and the Marble Church, from a run-in before the first to a little past the second
  const D = DW.filter((o) => o.key === 'rosenborg' || o.key === 'marmor').sort((x, y) => x.d - y.d);
  const a = D[0], c = D[D.length - 1], uOfD = (d) => uOfMove(invSmooth(clamp(d, 0, R.len) / R.len));
  HL = [uOfD(a.d - 400), uOfDwell(DW.indexOf(c), 1) + (uOfD(c.d + 250) - uOfD(c.d))];
  HLD = [a.d - 400, c.d + 250];
  const ids = [2684, 3840, 3731].map((b) => F.raw.bib.indexOf(b)).filter((i) => i >= 0);
  if (ids.length) {
    const fin = ids.map((i) => F.S[i] + F.T[i]);
    CHASE = { ids, t0: Math.min(...fin) - 900, t1: Math.max(...fin) + 50 };
  }
}
function embedChapter() {
  const { id, p } = EXT;
  if (id === 'highlights') return { id: 'course', p: HOLD + lerp(HL[0], HL[1], p) * (0.97 - HOLD), el: null };
  if (id === 'chase' && CHASE) {
    if (rp.list.join() !== CHASE.ids.join()) { rp.list = CHASE.ids.slice(); setSelection(); }
    rp.playing = false; rp.t = lerp(CHASE.t0, CHASE.t1, p);
    return { id: 'find', p, el: null };
  }
  if (id !== 'chase' && rp.list.length) { rp.list = []; setSelection(); }
  return { id: id === 'chase' ? 'find' : id, p, el: null };
}
// the hero: one shot from high over the run-in to Rosenborg, looking back up the first kilometres to the start by
// Fælledparken: the lakes and Parken in the frame, the line drawing itself towards the viewer
let HERO = null, HERO_T0 = -1;
const STILL = QS.has('still'), HERO_DRAW = REDUCED ? [0, 0.001] : [1.8, 7.5];   // seconds after the map shows
function heroSetup() {
  const d1 = HLD[0]; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let d = 0; d <= d1; d += 25) { const o = R.at(d, {}); x0 = Math.min(x0, o.x); x1 = Math.max(x1, o.x); z0 = Math.min(z0, o.z); z1 = Math.max(z1, o.z); }
  follow(d1); const B = { p: wantPos.clone(), t: wantTgt.clone() };
  const s0 = R.at(0, {}), e1 = R.at(d1, {});
  HERO = { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, r: Math.max(x1 - x0, z1 - z0), az: Math.atan2(e1.z - s0.z, e1.x - s0.x), ex: e1.x, ez: e1.z, B, d1 };
}
function heroPose(t, P, Tg) {
  const az = HERO.az + HERO_AZ + (REDUCED ? 0 : 0.07 * Math.sin(t * 0.06)), D = HERO.r * HERO_DIST, el = HERO_EL;
  const tx = lerp(HERO.cx, HERO.ex, HERO_BIAS), tz = lerp(HERO.cz, HERO.ez, HERO_BIAS);    // a little towards the near end
  Tg.set(tx, 0, tz);
  P.set(tx - Math.cos(az) * Math.cos(el) * D, Math.sin(el) * D, tz - Math.sin(az) * Math.cos(el) * D);
}
// framed by projecting the stretch: on wide screens the start and the run-in both sit right of the title; on phones the
// whole stretch sits between the top bar and the title (the city runs on under the text)
const HERO_AZ = MOBILE ? 3.05 : 2.95, HERO_DIST = MOBILE ? 1.7 : 1.0, HERO_EL = MOBILE ? 0.45 : 0.5, HERO_BIAS = MOBILE ? 0.6 : 0.3;
function heroShot(p, now) {
  const t = STILL || HERO_T0 < 0 ? 0 : (now - HERO_T0) / 1000, b = smooth(p);
  heroPose(t, wantPos, wantTgt);
  if (b > 0) {                // scrolling on: down into the runners' view where the highlights scene begins
    _fp.subVectors(wantPos, wantTgt); _ft.subVectors(HERO.B.p, HERO.B.t);
    wantTgt.lerp(HERO.B.t, b); wantPos.copy(wantTgt).add(_fp.lerp(_ft, b));
  }
  if (t < HERO_DRAW[0] && b === 0) return { reveal: 0, lead: -1, km: -1 };
  const dr = smooth(clamp((t - HERO_DRAW[0]) / (HERO_DRAW[1] - HERO_DRAW[0]), 0, 1)), d = Math.max(dr, b) * HERO.d1;
  return { reveal: d + 2, lead: d, km: R.dToKm(d) + 0.15 };
}
function heroStart() {
  heroSetup(); heroPose(0, wantPos, wantTgt); camPos.copy(wantPos); camTgt.copy(wantTgt);
  [shiftX, shiftY] = frameShift({ id: 'hero' });
  HERO_T0 = performance.now();
}
if (STILL) window.__still = (w, h) => {     // the hero's first frame at w x h, centred (the homepage adds the offset)
  heroPose(0, camera.position, _ft); camera.lookAt(_ft);
  renderer.setPixelRatio(1); renderer.setSize(w, h, false); camera.aspect = w / h; camera.clearViewOffset(); camera.updateProjectionMatrix();
  renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/webp', 0.82);
  renderer.setPixelRatio(pr); onResize(); appliedX = 1e9; return url;
};
if (EMBED) addEventListener('message', (e) => {
  if (e.origin !== location.origin) return;
  const d = e.data || {};
  if (d.type === 'cl-scene') { const pair = (EXT.id + String(d.id)).replace('highlights', '').replace('hero', '') === '' && String(d.id) !== EXT.id;
    if (String(d.id) !== EXT.id && !pair) EXT.at = performance.now(); EXT.id = String(d.id); EXT.p = clamp(+d.p || 0, 0, 1); EXT.side = clamp(+d.side || 0, -1, 1); }
  else if (d.type === 'cl-lang' && (d.lang === 'en' || d.lang === 'da') && d.lang !== LANG) { LANG = d.lang; applyLang(); }
});

applyLang();
main().catch((e) => { console.error(e); $('#loading span').textContent = LANG === 'da' ? 'Kunne ikke hente kortet' : 'Could not load the map'; });
