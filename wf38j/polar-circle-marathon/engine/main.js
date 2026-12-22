/* Race Visualizer, engine 3 (Ceven Labs, Dec 2026). A race = race.js (words, colours, beats, landmarks) + data/ (bake.py). Nothing here is race-specific. */
import * as THREE from 'three';
import { Rig, U, state, clamp, lerp, sstep, mat, setLook } from './light.js';
import { World, load } from './world.js';
import { Course } from './course.js';
import { Film, mix } from './film.js';
import { Post } from './post.js';
import { Kit } from './kit.js';
import { UI } from './ui.js';
import cfg from '../race.js';
setLook(cfg.look); const $ = (s) => document.querySelector(s), MOBILE = matchMedia('(max-width: 860px), (pointer: coarse)').matches, REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const Q = new URLSearchParams(location.search); history.scrollRestoration = 'manual';
const keys = Object.keys(cfg.courses); let key = keys[0]; try { const v = localStorage.getItem(cfg.key + '-race'); if (keys.includes(v)) key = v; } catch { /* storage blocked */ }
const ui = new UI(cfg, key);
const R = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false }); R.outputColorSpace = THREE.LinearSRGBColorSpace; R.toneMapping = THREE.NoToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = false; $('#stage').append(R.domElement);
let pr = Math.min(devicePixelRatio || 1, MOBILE ? 1.5 : 2); const prMax = pr; R.setPixelRatio(pr); R.setSize(innerWidth, innerHeight);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 5, 80000), rig = new Rig(scene, cfg, MOBILE); let post, world, films = {}, courses = {}, kit;
const st = { u: 0, want: 0, mode: 'film', play: false, speed: 1, pose: null, ex: null, exD: 0, vx: 0, vy: 0, grip: false, back: null };
async function boot() {
  rig.set(cfg.time.start); const W = await load(keys); world = new World(W, cfg, scene, MOBILE, R.capabilities.getMaxAnisotropy()); U.uBase.value = W.hmin * world.EX; ui.load(.12); await world.textures(); ui.load(.3); world.ground(); if (W.land) st.zmax = 60000;
  for (const k of keys) { const c = courses[k] = new Course(W.C[k], cfg, scene, world.EX); c.key = k; c.group.visible = k === key; films[k] = new Film(cfg, k, c, world); }
  kit = new Kit(scene, world, cfg); await cfg.models?.(kit, { world, courses, THREE, mat, U }); const a = courses[key].at(0);
  await world.city((f) => ui.load(.3 + .55 * f), [a.x, a.z], kit.zones.filter((z) => z[3].includes('b'))); await world.trees(kit.skipTree()); world.traffic(courses[keys[0]]); ui.load(.95);
  post = new Post(R, scene, cam, MOBILE, cfg); resize(); addEventListener('resize', resize); select(key, true); R.shadowMap.needsUpdate = true; requestAnimationFrame(loop); window.__rv = { scene, cam, st, films, courses, world, rig, U, state, THREE, R, post, cfg, go: (u) => { st.u = st.want = u; scrollTo(0, u * span()); } };
}
function select(k, first) {
  key = k; const f = films[k]; for (const q of keys) courses[q].group.visible = q === k; $('#track').style.height = Math.round((f.pages * (MOBILE ? .95 : 1.05) + 1) * 100) + 'vh'; ui.course(f, courses[k]); try { localStorage.setItem(cfg.key + '-race', k); } catch { /* storage blocked */ } if (!first) { st.exD = courses[k].len; jump(Math.min(st.u, 1), true); }
  if (first && Q.has('u')) jump(+Q.get('u'), true); else if (first) scrollTo(0, 0);
}
const span = () => Math.max(1, $('#track').offsetHeight - innerHeight);       // the film; below it the page goes on to the footer
function jump(u, now) { st.want = clamp(u, 0, 1); if (now || REDUCED) st.u = st.want; scrollTo({ top: st.want * span(), behavior: 'instant' }); }
function resize() { cam.aspect = innerWidth / innerHeight; R.setPixelRatio(pr); R.setSize(innerWidth, innerHeight); post.size(innerWidth, innerHeight, pr); cam.updateProjectionMatrix(); ui.resize(); }
/* ── the map: the film ends by zooming out to it. Scrolling goes on to the footer; after a click on the map (grip) the wheel zooms, until the whole course is in view again */
function grip(g) { if (g !== st.grip) { st.grip = g; ui.grip(g); } }
function setMode(m) { if (m === st.mode) return; st.mode = m; if (m === 'explore') { st.play = false; ui.playing(false); st.exD = courses[key].len; st.ex = films[key].overview(); } else grip(false); ui.mode(m); }
function toMap(on) { if (on) { if (st.mode === 'film') st.back = st.want; st.play = false; ui.playing(false); jump(1, true); setMode('explore'); grip(true); } else { const f = films[key], u = st.back !== null && f.at(st.back).s.t !== 'end' ? st.back : f.uOf(0); st.back = null; jump(u, true); setMode('film'); } }
ui.on = { play: () => { st.play = !st.play; if (st.play && (st.want > .995 || st.mode === 'explore')) { jump(0, true); setMode('film'); } ui.playing(st.play); }, speed: (s) => { st.speed = s; }, race: (k) => select(k), explore: toMap, seek: (d) => { if (st.mode === 'explore') st.exD = d; else { st.play = false; ui.playing(false); jump(films[key].uOf(d), true); } }, beat: (b) => { if (st.mode === 'explore') { const s = films[key].shot(b.shot, b.d, .5); st.ex = { ...s, dist: s.dist * 1.15 }; grip(true); } else jump(films[key].uBeat(b, .42), true); }, zoom: (k) => { if (st.ex) { st.ex.dist = clamp(st.ex.dist * k, 160, st.zmax || 32000); grip(true); } }, north: () => { if (st.ex) st.ex.az = Math.PI / 2; } };
addEventListener('scroll', () => { if (!st.play) st.want = clamp(scrollY / span(), 0, 1); }, { passive: true });
for (const e of ['wheel', 'touchstart']) addEventListener(e, () => { if (st.play && st.mode === 'film') { st.play = false; ui.playing(false); } }, { passive: true });
addEventListener('keydown', (e) => { if (e.key === ' ' && !e.target.closest('button, input, a')) { e.preventDefault(); ui.on.play(); } if (e.key === 'Escape' && st.mode === 'explore') toMap(false); });
{ const el = R.domElement, P = new Map(); let pin = 0, pa = 0; el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('pointerdown', (e) => { if (st.mode !== 'explore') return; el.setPointerCapture(e.pointerId); if (e.pointerType === 'mouse') grip(true); P.set(e.pointerId, [e.clientX, e.clientY]); pin = 0; });
  el.addEventListener('pointermove', (e) => { const a = P.get(e.pointerId); if (!a || !st.ex) return; const dx = e.clientX - a[0], dy = e.clientY - a[1]; P.set(e.pointerId, [e.clientX, e.clientY]); const X = st.ex;
    if (P.size === 2) { const [p, q] = [...P.values()], L = Math.hypot(p[0] - q[0], p[1] - q[1]), an = Math.atan2(p[1] - q[1], p[0] - q[0]); if (pin) { X.dist = clamp(X.dist * pin / L, 160, st.zmax || 32000); X.az -= an - pa; X.el = clamp(X.el + dy * .0016, .14, 1.5); } pin = L; pa = an; return; }
    if (e.buttons === 2 || e.shiftKey) { X.az += dx * .005; X.el = clamp(X.el + dy * .004, .10, 1.52); } else { const k = X.dist * 2 * Math.tan(X.fov * Math.PI / 360) / innerHeight, fx = -Math.cos(X.az), fz = -Math.sin(X.az), v = dy * k / Math.max(.35, Math.sin(X.el)); X.x += fx * v + fz * dx * k; X.z += fz * v - fx * dx * k; const w = world.W.win; X.x = clamp(X.x, w[0], w[1]); X.z = clamp(X.z, w[2], w[3]); } });
  for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, (e) => { P.delete(e.pointerId); pin = 0; }); el.addEventListener('wheel', (e) => { if (st.mode !== 'explore' || !(st.grip || e.ctrlKey)) return; const far = films[key].overview().dist; if (e.deltaY > 0 && st.ex.dist > far * 1.02 && !e.ctrlKey) { grip(false); return; } e.preventDefault(); st.ex.dist = clamp(st.ex.dist * Math.exp(e.deltaY * (e.ctrlKey ? .008 : .0012)), 160, st.zmax || 32000); }, { passive: false }); }
/* ── the loop */
let frames = 0, last = 0, slow = 0, fast = 0, sx = 1e9, sy = 0, sd = 0, sDate = 0, T = 0; const V = new THREE.Vector3();
function loop(now) {
  requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; const dt = Math.min(raw, .1); if (document.hidden) return; T += REDUCED ? 0 : dt; U.uTime.value = T;
  const f = films[key], c = courses[key]; let D, P, b = null, on = 0, seg = null, segT = 0;
  if (st.mode === 'film') { if (st.play) { st.want = Math.min(1, st.want + dt * st.speed / (f.pages * 5.2)); scrollTo(0, st.want * span()); if (st.want >= 1) { st.play = false; ui.playing(false); } } st.u += (st.want - st.u) * (REDUCED ? 1 : 1 - Math.exp(-dt * 7)); const r = f.pose(st.u, T); ({ P, b, on } = r); D = r.d; seg = r.s; segT = r.t; }
  else { st.u += (st.want - st.u) * (REDUCED ? 1 : 1 - Math.exp(-dt * 7)); P = st.ex; P.y = lerp(P.y, world.h(P.x, P.z), .1); D = st.exD; }
  { const q = f.at(st.u), m = q.s.t === 'end' && q.t > (st.mode === 'explore' ? .74 : .82) ? 'explore' : 'film'; if (m !== st.mode) { setMode(m); if (m === 'film') { const r = f.pose(st.u, T); ({ P, b, on } = r); D = r.d; seg = r.s; segT = r.t; } else { P = st.ex; D = st.exD; b = null; on = 0; } } }
  const a = 1 - Math.exp(-dt * (st.mode === 'film' ? 5.5 : 9)); st.pose = !st.pose || REDUCED ? { ...P } : mix(st.pose, P, Q.has('still') ? 1 : a); const p = st.pose;
  const el_ = world.W.land ? world.W.land.clearEl(p, (a, b) => world.h(a, b)) : p.el, ce = Math.cos(el_), h = p.dist * Math.sin(el_), x = p.x + Math.cos(p.az) * ce * p.dist, z = p.z + Math.sin(p.az) * ce * p.dist; let y = p.y + h; y = Math.max(y, world.h(x, z) + (world.W.land ? clamp(p.dist * .10, 30, 140) : 14)); cam.position.set(x, y, z); cam.fov = p.fov; cam.lookAt(p.x, p.y, p.z);
  // the picture leaves room for the words: the subject sits right of the panel (above it on a phone)
  const pad = st.mode === 'film' ? (MOBILE || innerWidth < 860 ? [0, -innerHeight * .13] : [Math.min(innerWidth * .095, 170) * (seg?.t === 'go' ? .3 : seg?.t === 'hero' ? 1.5 : 1), 0]) : [0, 0]; st.vx += (pad[0] - st.vx) * a * .6; st.vy += (pad[1] - st.vy) * a * .6; cam.setViewOffset(innerWidth, innerHeight, -st.vx, -st.vy, innerWidth, innerHeight);
  cam.near = clamp(p.dist * .03, 3, 120); cam.far = 90000; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); const px = 2 * Math.tan(p.fov * Math.PI / 360) / innerHeight;
  const date = st.mode === 'explore' ? cfg.time.explore : seg.t === 'hero' ? lerp(cfg.time.hero ?? cfg.time.start, cfg.time.start, sstep(.3, 1, segT)) : seg.t === 'end' ? lerp(f.clock(c.len), cfg.time.explore, segT) : f.clock(D); sDate = !sDate ? date : sDate + (date - sDate) * (1 - Math.exp(-dt * 3)); if (Q.has('still')) sDate = date; rig.set(sDate); world.sunmap?.update(R); rig.frame(V.set(p.x, p.y, p.z), Math.min(p.dist, 5200));
  // at a highlight everything else goes quiet; beat.focus: 'name' (a landmark, see kit.as), { r } (a circle round the shot) or { id, r, at }
  { const F = b?.focus, o = typeof F === 'object' && !Array.isArray(F) ? F : F ? { id: F } : null, w = U.uFocus.value, want = o && on > .01 ? on : 0; if (o && on > .01) { const q = o.at || b.shot.at || [c.at(b.d).x, c.at(b.d).z]; const N = kit.names || {}, I = [].concat(o.id || []), id = N[I[0]] || -1, ib = N[I[1]] || -1; if (id !== U.uFocId.value && w.w > .02 && !Q.has('still')) w.w *= .8; else { U.uFocId.value = id; U.uFocB.value = ib; w.x = q[0]; w.y = q[1]; w.z = o.r || 0; } } w.w += (want * (cfg.focusK ?? .94) - w.w) * (Q.has('still') ? 1 : 1 - Math.exp(-dt * 6)); }
  c.U.uReveal.value = st.mode === 'film' && seg.t === 'hero' ? c.len * (1 - sstep(.55, .98, segT)) : D; c.U.uAll.value = st.mode === 'explore' || seg.t === 'hero' ? 1 : 0; c.U.uPx.value = px; c.U.uMinPx.value = lerp(1.9, 3.0, sstep(900, 4000, p.dist)); if (world.trafficMat) world.trafficMat.uniforms.uPx.value = 1 / px; world.drive?.(dt); c.head(D, Math.max(c.U.uW.value, c.U.uMinPx.value * px * V.set(c.at(D).x, c.at(D).y, c.at(D).z).distanceTo(cam.position)), st.mode === 'explore' || seg.t !== 'hero' || segT > .97);
  world.lod(cam.position); kit.tick(T, dt, cam); const key_ = Math.abs(x - sx) + Math.abs(y - sy) + Math.abs(p.az - sd) * 50; if (key_ > p.dist * .002 || (now | 0) % 40 === 0) { R.shadowMap.needsUpdate = true; sx = x; sy = y; sd = p.az; }
  post.render(T); if (frames < 4 && ++frames === 4) ui.ready(); ui.frame({ cam, D, km: c.km(D), b, on, seg, segT, clock: st.mode === 'film' ? f.clock(D) : null, mode: st.mode, y: c.at(D).y / world.EX, az: p.az, dist: p.dist, h: (qx, qz) => world.h(qx, qz) });
  // keep it smooth: drop resolution before dropping frames
  if (raw < .5) { if (raw > 1 / 40) slow++; else if (raw < 1 / 57) fast++; if (slow > 45 && pr > 1) { pr = Math.max(1, pr - .25); slow = fast = 0; resize(); } else if (fast > 420 && pr < prMax) { pr = Math.min(prMax, pr + .25); slow = fast = 0; resize(); } else if (slow + fast > 900) slow = fast = 0; }
}
boot().catch((e) => { console.error(e); ui.fail(e); });
