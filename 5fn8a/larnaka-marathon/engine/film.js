/* Engine 3, film: scroll position -> place on the course, camera pose, active beat, race clock.
   A pose is {x, y, z (what is looked at), az (from the target to the camera), el, dist, fov}: blending poses this way never cuts through buildings. */
import { clamp, lerp, sstep } from './light.js?v=9b62545b';
const R = Math.PI / 180, wrap = (a, b) => { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return a + d; };
export const mix = (a, b, t, raw) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t), az: lerp(a.az, raw ? b.az : wrap(a.az, b.az), t), el: lerp(a.el, b.el, t), dist: Math.exp(lerp(Math.log(a.dist), Math.log(b.dist), t)), fov: lerp(a.fov, b.fov, t) });
export class Film {
  constructor(cfg, key, course, world) {
    this.cfg = cfg; this.c = course; this.w = world; const f = cfg.follow = { dist: 900, el: 30, fov: 38, ahead: 70, side: 12, ...cfg.follow };
    this.beats = cfg.beats.filter((b) => !b.only || b.only === key).map((b) => { if (b.near) { const kk = Array.isArray(b.k) ? b.k : b.k[key], d = course.nearest(b.near[0], b.near[1], kk[0], kk[1]); return { ...b, d, km: course.km(d) }; } const km = typeof b.km === 'object' ? b.km[key] : b.km; return { ...b, km, d: course.d(km) }; }).sort((a, b) => a.d - b.d);
    const S = []; let u = 0; const push = (o, w) => { S.push({ ...o, u0: u, u1: (u += w) }); }; const ha = cfg.hero.at, h1 = this.beats[0]?.shot?.at || [course.at(0).x, course.at(0).z]; push({ t: 'hero' }, ha && Math.hypot(ha[0] - h1[0], ha[1] - h1[1]) > 8000 ? 1.6 : .9); let d = 0;
    for (const b of this.beats) { const r = b.crawl ?? 90, a = clamp(b.d - r, d, course.len), e = clamp(b.d + r, a, course.len); if (a - d > 1) push({ t: 'go', d0: d, d1: a, b }, (.45 + .34 * ((a - d) / 1000) ** .62) * (b.run || 1)); push({ t: 'beat', d0: a, d1: e, b }, b.hold || 1.15); d = e; }
    if (course.len - d > 1) push({ t: 'go', d0: d, d1: course.len, b: null }, .6); for (const ch of cfg.chapters || []) push({ t: 'ch', d0: course.len, d1: course.len, ch }, ch.hold || 1.8); push({ t: 'end', d0: course.len, d1: course.len }, 1.5); this.S = S; this.U = u; this.pages = u;
  }
  at(u) { const v = clamp(u, 0, 1) * this.U; let i = this.S.findIndex((s) => v <= s.u1); if (i < 0) i = this.S.length - 1; const s = this.S[i]; return { s, i, t: clamp((v - s.u0) / (s.u1 - s.u0), 0, 1) }; }
  uOf(d) { for (const s of this.S) if (s.d0 !== undefined && d <= s.d1 + .01 && s.t !== 'end' && s.t !== 'ch') return (s.u0 + (s.u1 - s.u0) * (s.d1 > s.d0 ? clamp((d - s.d0) / (s.d1 - s.d0), 0, 1) : 0)) / this.U; return 1; }
  uBeat(b, t = .5) { const s = this.S.find((q) => q.t === 'beat' && q.b === b); return lerp(s.u0, s.u1, t) / this.U; }
  uCh(id, t = .2) { const s = this.S.find((q) => q.t === 'ch' && q.ch.id === id); return lerp(s.u0, s.u1, t) / this.U; }       // a chapter after the course (field.js)
  /* the heading the follow camera keeps: unwrapped, then smoothed over kilometres, so a hairpin becomes one slow turn */
  heading(d) {
    if (!this.H) { const c = this.c, n = Math.ceil(c.len / 50) + 1, raw = []; let last = null; for (let i = 0; i < n; i++) { const e = i * 50, a = c.soft(c.S2, Math.max(0, e - 500)), b = c.soft(c.S2, Math.min(c.len, e + 700)), L = Math.hypot(b[0] - a[0], b[1] - a[1]); let h = Math.atan2(b[1] - a[1], b[0] - a[0]); if (last !== null) h = L < 260 ? last : wrap(last, h); raw.push(last = h); }
      let H = raw; for (let k = 0; k < 3; k++) { const r = 13, q = []; for (let i = 0; i < n; i++) { let s = 0, w = 0; for (let j = Math.max(0, i - r); j <= Math.min(n - 1, i + r); j++) { s += H[j]; w++; } q.push(s / w); } H = q; } this.H = H; }
    const f = clamp(d / 50, 0, this.H.length - 1.001), i = f | 0; return lerp(this.H[i], this.H[i + 1], f - i);
  }
  follow(d, o) {
    const f = { ...this.cfg.follow, ...(o || {}) }, c = this.c, p = c.soft(c.S, Math.min(c.len, d + f.ahead));
    return { x: p[0], z: p[1], y: this.w.h(p[0], p[1]) + 12, az: this.heading(d) + Math.PI + f.side * R, el: f.el * R, dist: f.dist, fov: f.fov };
  }
  /* shot: { at:[x,z]|undefined (the place on the course), dy (above the ground) or y (above the sea: to look up at a summit), az (compass degrees from the subject to the camera), el, dist, fov, sweep } */
  shot(s, d, t) { const p = this.c.at(d), x = s.at ? s.at[0] : p.x, z = s.at ? s.at[1] : p.z, y = s.y !== undefined ? s.y * this.w.EX : (s.at ? this.w.h(x, z) : p.y) + (s.dy || 0), e = t - .5, port = innerWidth / innerHeight < .8; return { x, y, z, az: (s.az - 90 + (s.sweep || 0) * e) * R, el: (s.el + (s.rise || 0) * e) * R, dist: s.dist * (1 - (s.push || 0) * e) * (port ? 1.14 : 1), fov: (s.fov || 36) * (port ? 1.24 : 1) }; }
  /* the whole course from above; on a narrow screen it centres the course above the controls and moves back until all of it fits */
  overview() {
    const o = this.cfg.overview, asp = innerWidth / innerHeight, T = Math.tan(18 * R); if (!this.box) { const B = [1e9, -1e9, 1e9, -1e9]; for (let d = 0; d <= this.c.len; d += 50) { const p = this.c.soft(this.c.S, d); B[0] = Math.min(B[0], p[0]); B[1] = Math.max(B[1], p[0]); B[2] = Math.min(B[2], p[1]); B[3] = Math.max(B[3], p[1]); } this.box = B; }
    if (o.fit !== false) return this.fit(o); const [a, b, c, e] = this.box, up = Math.abs(o.az - 180) < 1 && asp < .8; let x = o.at[0], z = o.at[1], dist = o.dist; if (up) { dist = Math.max((b - a) / 2 * 1.1 / (T * asp), (e - c) / 2 * 1.06 / (T * .6)); x = (a + b) / 2; z = (c + e) / 2 + .2 * T * dist; }
    return { x, z, y: this.w.h(x, z), az: (o.az - 90) * R, el: o.el * R, dist, fov: 36 };
  }
  /* from any direction, back until the whole course is in view with room for the controls (overview.fit: false = the fixed place and distance) */
  fit(o) {
    const asp = innerWidth / innerHeight, port = asp < .8, az = (o.az - 90) * R, el = (port ? o.elPort || o.el : o.el) * R, ty = Math.tan(18 * R), tx = ty * asp, F = [Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)], rx = [Math.sin(az), 0, -Math.cos(az)], up = [-Math.cos(az) * Math.sin(el), Math.cos(el), -Math.sin(az) * Math.sin(el)], Q = []; for (let d = 0; d <= this.c.len; d += 150) { const p = this.c.at(d, {}); Q.push([p.x, p.y, p.z]); }
    let C = [o.at[0], this.w.h(...o.at), o.at[1]], dist = 9000; const top = 1 - (port ? .34 : .28), bot = 1 - (port ? .50 : .36), side = port ? .82 : .66;
    for (let k = 0; k < 40; k++) { const B = [9, -9, 9, -9]; for (const p of Q) { const v = [p[0] - C[0], p[1] - C[1], p[2] - C[2]], z = Math.max(500, dist - (v[0] * F[0] + v[1] * F[1] + v[2] * F[2])), x = (v[0] * rx[0] + v[2] * rx[2]) / z / tx, y = (v[0] * up[0] + v[1] * up[1] + v[2] * up[2]) / z / ty; B[0] = Math.min(B[0], x); B[1] = Math.max(B[1], x); B[2] = Math.min(B[2], y); B[3] = Math.max(B[3], y); }
      const s = Math.max((B[1] - B[0]) / (2 * side), (B[3] - B[2]) / (top + bot)), mx = ((B[0] + B[1]) / 2 - (port ? 0 : o.sx || 0)) * tx * dist, my = ((B[2] + B[3]) / 2 - (top - bot) / 2) * ty * dist; for (let i = 0; i < 3; i++) C[i] += (rx[i] * mx + up[i] * my) * .7; dist *= 1 + clamp(s - 1, -.4, 1) * .6; }
    const h = (this.w.h(C[0], C[2]) - C[1]) / Math.sin(el); return { x: C[0] + F[0] * h, y: C[1] + F[1] * h, z: C[2] + F[2] * h, az, el, dist: dist - h, fov: 36 };
  }
  pose(u, time) {
    const { s, t } = this.at(u), hero = (k) => this.shot({ ...this.cfg.hero, sweep: 0 }, 0, .5 + k); let P, d = 0, b = null, on = 0, foc = 0, fb = null;
    const arc = (a, b, k) => { const far = Math.hypot(a.x - b.x, a.z - b.z); if (far < 1500) return; const q = Math.sin(Math.PI * k) * Math.min(1, (far - 1500) / 1500); P.dist += far * .55 * q; P.el += (1.05 - P.el) * .6 * q; };      // the title picture can lie far from the start (a finish 30 km away): fly over the country, not through it
    const live = (q) => q && (q.t === 'go' || q.t === 'beat');
    if (s.t === 'hero') { P = hero(0); P.az += Math.sin(time * .05) * .05; const f = this.S[1], q = f.t === 'beat' ? this.shot(f.b.shot, f.d0, 0) : this.follow(0); const h0 = P, k0 = sstep(.35, 1, t) * .5; P = mix(P, q, k0); arc(h0, q, k0); on = 0; }
    else if (s.t === 'go') { d = lerp(s.d0, s.d1, t); P = this.follow(d, s.b?.via); }
    else if (s.t === 'beat') {
      d = lerp(s.d0, s.d1, t); b = s.b; const i = this.S.indexOf(s), pr = this.S[i - 1], nx = this.S[i + 1]; P = this.shot(b.shot, b.shot.lock ? b.d : d, t);
      // which way round the camera turns is decided once per beat, from its two ends, so it never changes its mind halfway
      const sh = (q) => this.shot(q.b.shot, q.b.shot.lock ? q.b.d : q === s ? s.d0 : q.d1, q === s ? 0 : 1), from = pr.t === 'go' ? this.follow(s.d0, b.via) : pr.t === 'hero' ? hero(0) : sh(pr), z0 = this.shot(b.shot, b.shot.lock ? b.d : s.d0, 0).az, turn = wrap(from.az, z0) - z0; P.az += turn;
      if (t < .32) { const k = sstep(0, .32, t); if (pr.t === 'go') P = mix(this.follow(d, b.via), P, k, true); else { const p1 = P; P = mix(from, P, .5 + .5 * k, true); if (pr.t === 'hero') arc(from, p1, .5 + .5 * k); } }
      if (t > .74 && live(nx)) { const k = sstep(.74, 1, t), z1 = this.shot(b.shot, b.shot.lock ? b.d : s.d1, 1).az + turn, to = nx.t === 'go' ? this.follow(s.d1, nx.b?.via) : this.shot(nx.b.shot, nx.b.shot.lock ? nx.b.d : nx.d0, 0), back = wrap(z1, to.az) - to.az, a = nx.t === 'go' ? this.follow(d, nx.b?.via) : to; a.az += back; P = mix(P, a, nx.t === 'go' ? k : k * .5, true); }
      on = sstep(.06, .2, t) * (1 - sstep(.86, .97, t)); fb = b; foc = sstep(.04, .28, t) * (live(nx) ? 1 - sstep(.72, 1, t) : 1);
    } else {      // a chapter, or the end: both come from the last highlight or from the chapter before, over the roofs
      d = s.d1; const l = this.beats[this.beats.length - 1], pr = this.S[this.S.indexOf(s) - 1], from = pr.t === 'ch' ? this.chPose(pr.ch, 1, time) : this.shot(l.shot, l.shot.lock ? l.d : d, 1);
      if (s.t === 'ch') { P = this.chPose(s.ch, t, time); const k = sstep(0, .2, t); if (k < 1) { const far = Math.hypot(P.x - from.x, P.z - from.z); P = mix(from, P, k); P.dist += far * .28 * Math.sin(Math.PI * k); } on = sstep(.05, .16, t) * (1 - sstep(.92, .99, t)); } else { const O = this.overview(), k = sstep(.04, .8, t); P = mix(from, O, k); if (Math.abs(O.dist - from.dist) > 1) { const w = clamp((P.dist - from.dist) / (O.dist - from.dist), 0, 1); for (const q of ['x', 'y', 'z']) P[q] = lerp(from[q], O[q], w); } }      // a straight zoom out: the aim moves in step with the distance, so the picture opens without sliding sideways
      if (pr.t !== 'ch') { fb = l; foc = 1 - sstep(0, s.t === 'ch' ? .2 : .66, t); }
    }
    return { P, d, b, on, s, t, fb, foc };
  }
  clock(d) { const T = this.cfg.time; return T.start + (typeof T.run === 'object' ? T.run[this.c.key] : T.run) * 1000 * (d / this.c.len); }          // UTC ms for a runner at even pace
}
