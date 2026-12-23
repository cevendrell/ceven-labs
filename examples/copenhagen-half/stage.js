/* The 3D view behind cevenlabs.com's homepage: the CPH Half city on engine 3 in its real light, driven by the page's scroll.
   It shares engine/, data/ and race.js with examples/copenhagen-half/; stage.html swaps race.js for this file with an import map.
   The page sends { type: 'cl-scene', id, p, side }; one day passes from top to bottom, from sunrise to the street lamps. */
import base from './race.js?home';
import { sstep, clamp, lerp, sunAt } from './engine/light.js?v=8963550a';
const Q = new URLSearchParams(location.search), R = Math.PI / 180, T = (h, m = 0) => Date.UTC(2025, 8, 14, h - 2, m), LOOK = Q.get('look') || 'real', SHOT = Q.get('shot'), NAR = () => SHOT === 'poster-m' || (!SHOT && innerWidth < 860);
const S = { id: Q.get('scene') || 'hero', p: +(Q.get('p') || 0), side: 1 }, ORDER = ['hero', 'highlights', 'notes', 'heat', 'cheer', 'chase', 'dist', 'night'], CHASE = [[2116, 7870], [2843, 7143], [3164, 6826]];
const beat = (id) => base.beats.find((b) => b.focus === id), NOTES = [0, 2, 3, 5].map((i) => base.notes[i]), CHEER = base.cheer;
let t0 = 0, born = 0, run = null, W, C, F, said = '', told = false;
const seat = (o, t = .5) => ({ x: o.at[0], z: o.at[1], y: W.h(o.at[0], o.at[1]) + (o.dy || 0), az: (o.az - 90 + (o.sweep || 0) * (t - .5)) * R, el: (o.el + (o.rise || 0) * (t - .5)) * R, dist: o.dist * (1 - (o.push || 0) * (t - .5)) * (NAR() ? 1.3 : 1), fov: o.fov || 36 });
const hop = (A, B, k) => { const d = Math.hypot(A.x - B.x, A.z - B.z), da = Math.atan2(Math.sin(B.az - A.az), Math.cos(B.az - A.az)), up = Math.sin(Math.PI * k); return { x: lerp(A.x, B.x, k), y: lerp(A.y, B.y, k), z: lerp(A.z, B.z, k), az: A.az + da * k, el: lerp(A.el, B.el, k) + up * Math.min(.22, d / 9000), dist: Math.exp(lerp(Math.log(A.dist), Math.log(B.dist), k)) + up * Math.min(1500, d * .42), fov: lerp(A.fov, B.fov, k) }; };
const at = seat;
/* a scene that visits places: stay, then fly on; the camera never stands quite still */
const MID = () => !SHOT && !NAR() && innerWidth < 1200, tour = (L, p, stay = .7) => { const at = (o, t) => { const P = seat(o, t); if (MID()) P.dist *= 1.2; return P; }, v = clamp(p, 0, .9999) * L.length, k = v | 0, l = v - k, n = k < L.length - 1 ? sstep(stay, 1, l) : 0; return { k, l, n, P: n ? hop(at(L[k], l), at(L[k + 1], (l - 1) * .5), n) : at(L[k], l) }; };
export const V = window.__V = {
  hero: { at: [640, 110], az: 268, el: 11, dist: 1400, dy: 15, fov: 40 }, wide: 2.7,
  highlights: [{ ...beat('rosenborg').shot, dist: 150 }, { ...beat('marmor').shot, dist: 205 }, { ...beat('nyhavn').shot, dist: 175 }],
  notes: NOTES.map((n) => ({ at: n.at, az: n.az, el: n.el || 32, dist: n.dist * .95, sweep: 16 })),
  cheer: CHEER.map((n) => ({ at: n.at, az: n.az, el: Math.min(n.el, 46), dist: n.dist, sweep: 16 })),
  dist: { at: [735, -1600], az: 232, el: 24, dist: 780, sweep: 26 },
  look: { at: [640, 60], az: 260, el: 17, dist: 1250, dy: 0, fov: 40 },
  night: { at: [1500, 700], az: 205, el: 13, dist: 2300, fov: 36, sweep: 22 },
  time: { hero: [T(7, 12), T(7, 40)], highlights: [T(8, 0), T(9, 20)], notes: [T(9, 30), T(11, 0)], heat: [T(9, 30), T(12, 45)], cheer: [T(13, 0), T(14, 30)], chase: [T(17, 50), T(18, 50)], dist: [T(18, 55), T(19, 40)], night: [T(19, 45), T(20, 25)] },
};
const own = {
  hero: (p, t) => { const a = at(V.hero); a.az += Math.sin((t - born) * .05) * .035; return a; },
  highlights: (p) => tour(V.highlights, p).P, notes: (p) => tour(V.notes, p).P, cheer: (p) => tour(V.cheer, p).P,
  heat: (p) => { const o = F.overview(); return { ...o, az: o.az + (.5 - p) * .55 - .2, el: 47 * R, dist: o.dist * (NAR() ? 1.05 : 1.16) }; },
  chase: (p) => { const d = near(p); const a = F.follow(d); return { ...a, el: 27 * R, dist: (NAR() ? 1000 : 820) + spread(p) * .8, fov: 36 }; },
  dist: (p) => at(V.dist, p), night: (p, t) => { const a = at(V.night, p); a.az += Math.sin(t * .05) * .02; return a; },
};
const simC = (p) => lerp(3164 + 5200, 9992, sstep(0, .92, p)), spots = (p) => (run ? run.map((i) => { const [q, s] = own.f.dist(i, simC(p)); return s === 1 ? q : s ? C.len : 0; }) : [C.len * .8]), near = (p) => { const L = spots(p); return L.reduce((a, b) => a + b, 0) / L.length; }, spread = (p) => { const L = spots(p); return Math.max(...L) - Math.min(...L); };
const DONE = [3.7, 6.1, 7.3];
function drive(o) {
  const { f, c, field, world, st, T: time } = o; W = world; C = c; F = f; if (!born) born = time; if (field?.F && !run) { own.f = field; run = CHASE.map(([s, t]) => { let b = 0, q = 1e9; for (let i = 0; i < field.F.N; i++) { const e = Math.abs(field.F.S[i] - s) + Math.abs(field.F.T[i] - t); if (e < q) { q = e; b = i; } } return b; }); }
  const { id } = S, p = clamp(S.p, 0, 1), i = ORDER.indexOf(id), pr = ORDER[i - 1]; let P = own[id](p, time);
  if (id === 'hero') { const k = sstep(.15, 1, p); if (k) P = hop(P, own.highlights(0), k); } else { const nx = ORDER[i + 1];      // the flight to the next scene starts in the last part of this one, so it gets more of the scroll
    if (pr && pr !== 'hero' && id !== 'night' && p < .22) P = hop(own[pr](1, time), P, sstep(0, 1, .42 + .58 * p / .22)); else if (nx && nx !== 'night' && p > .86) P = hop(P, own[nx](0, time), sstep(0, 1, .42 * (p - .86) / .14)); }
  let d = c.len, focus = null, foc = 0, ch = null, t = .12 + .84 * p;
  if (id === 'hero') d = lerp(lerp(c.d(15.4), c.len, Q.has('still') ? +(Q.get('draw') || 1) : (t0 ? sstep(.3, 5, (performance.now() - t0) / 1000) : 0)), c.d(3.48), sstep(.35, .75, p)); else if (id === 'highlights') { const v = tour(V.highlights, p), n = DONE.map((k) => c.d(k)); d = lerp(n[v.k] - 220, n[v.k] + 220, clamp(v.l / .7, 0, 1)); if (v.n) d = lerp(n[v.k] + 220, n[v.k + 1] - 220, v.n); focus = ['rosenborg', 'marmor', 'nyhavn'][v.n > .5 ? v.k + 1 : v.k]; foc = v.k === 0 && v.l < .2 ? sstep(0, .2, v.l) : v.n ? Math.abs(v.n - .5) * 2 : v.k === 2 ? 1 - sstep(.85, 1, v.l) : 1; }
  if (id === 'heat' || id === 'cheer') ch = { id };
  if (id === 'chase' && run) { ch = { id: 'find' }; field.rp.list = run; field.rp.play = false; field.rp.t = simC(p); d = Math.max(...spots(p)); } else if (id === 'dist') ch = { id: 'dist' };
  if (ch && ch.id !== 'find' && field?.rp.list.length) field.rp.list = [];
  if (id === 'heat' && field?.F) { const s = field.clock(lerp(0, field.F.maxEnd + 60, p)); if (s !== said) { said = s; parent.postMessage({ type: 'cl-clock', text: s }, location.origin); } }
  const a = V.time[id], date = lerp(a[0], a[1], p), w = innerWidth, pad = NAR() ? [0, -innerHeight * (id === 'hero' ? .14 : .2)] : [S.side * Math.min(w * (MID() ? lerp(.17, .215, id === 'hero' ? p : 1) : .17), 330), 0];
  if (SHOT) pad[0] = pad[1] = 0; if (SHOT === 'look') return { P: at(V.look), d: c.len, date: LOOK === 'night' ? T(20, 10) : T(10, 0), pad, wide: 1.9, ghost: LOOK === 'night' ? .6 : .5, b: null, on: 0, foc: 0, fb: null, s: { t: 'ch' }, t: 0 };
  return { P, d, date, pad, wide: id === 'hero' ? V.wide * (1 - p) + p : id === 'night' || id === 'heat' ? 1.5 : 1.15, b: null, on: ch ? 1 : 0, foc, fb: focus ? { focus, shot: {} } : null, ghost: id === 'hero' ? .75 : id === 'night' ? .6 : .3, s: { t: ch || (id === 'hero' && p < .5) || id === 'night' || id === 'dist' ? 'ch' : 'go', ch }, t };
}
const cfg = { ...base, key: 'clhome', drive, chapters: base.chapters, haze: 1.05, exposure: 1.12, fill: 1.12, mist: { k: 2.2, h: 24, full: 2, gone: 11 }, moon: { az: 150, el: 38, k: .5 }, cityGlow: 1.05, bloomDay: true, arch: { color: '#ffffff', top: '#ff4d00', start: 10, end: 10 },
  course: { line: '#ff4d00', edge: '#ffffff', ahead: '#ffffff', width: 6.4, cold: '#e9e4da', hot: '#ff3c00' }, field: { ...base.field, groups: ['#ffffff', '#ffdcc8', '#ff9d6b', '#ff5a14'], rim: '#6b2a0c', picks: ['#ff4d00', '#ffffff', '#58b4ea', '#a87a00', '#8e3fb8'] } };
if (LOOK === 'real' || LOOK === 'night') Object.assign(cfg, { look: undefined, muteWater: 0, ground: { land: '#b3aa8d', yard: '#a99d8b', road: '#908c87', main: '#7e7b78', lawn: '#75893f', field: '#8a9a52', wood: '#56692f', water: '#2f5263', town: '#8f8171' }, beyond: '#6d8570', trees: ['#5f7a33', '#6f8a3a', '#7d8f3c', '#557030', '#8a9440', '#668238'], facade: { frame: '#efe8da', lit: 1.05, warm: .84 },
  palette: { walls: ['#b0705a', '#9d5f4c', '#c9a468', '#d8c7a4', '#cdc6b8', '#b98a63', '#8d5848', '#ddd3bd', '#a9a39a', '#c48d72'], roofs: ['#9a5f4c', '#8b5342', '#a36c57', '#5b5a5c', '#83503f', '#6b6765', '#9d6450', '#75493c'], flat: ['#8f8a84', '#75716d', '#a39d94', '#666361', '#988f86'] } });
if (LOOK !== 'model') cfg.models = (k, o) => { const m = k.mat.bind(k); k.mat = (q) => { const c = new o.THREE.Color(q.color || '#ccc'), h = c.getHSL({}); if (h.s > .5) c.setHSL(h.h, .5 + (h.s - .5) * .25, h.l * .94); return m({ ...q, color: '#' + c.getHexString() }); }; return base.models(k, o); };      // the landmarks' colours were chosen for the white model; real light needs calmer ones
if (LOOK === 'tint') Object.assign(cfg, { look: { kind: 'tint', tint: { k: .92, dark: '#0b1a4a', mid: '#2f63e0', light: '#eaf1ff' } } });
addEventListener('message', (e) => { if (e.origin !== location.origin || !e.data) return; const m = e.data; if (m.type === 'cl-scene') { Object.assign(S, { id: m.id, p: m.p, side: m.side }); cfg.paused = false; } if (m.type === 'cl-pause') cfg.paused = m.on; });
new MutationObserver(() => { if (!told && window.__rv && document.body.classList.contains('ready')) { told = true; born = 0; t0 = performance.now(); parent.postMessage({ type: 'cl-ready' }, location.origin); } }).observe(document.documentElement, { attributes: true, subtree: true, childList: true });
export default cfg;
