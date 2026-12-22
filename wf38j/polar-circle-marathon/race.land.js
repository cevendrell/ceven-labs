/* Polar Circle Marathon: the landmarks. Airport, aircraft, signpost and muskoxen come from the first sketch (19 Dec 2026); the ice front is new. */
export default function build(k, THREE, D) {
const C = (h) => h, scene = k.scene, gnd = (x, z) => k.h(x, z), ringOf = (f) => k.ring(f), hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const centroid = (r) => { let x = 0, z = 0; for (const p of r) { x += p[0] / r.length; z += p[1] / r.length; } return [x, z]; };
const canvasTex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
const mats = new Map(), LM_MAT = (o) => { const { color, map, flatShading, emissive, ...r } = o, key = map ? null : k.fid + JSON.stringify([color, !!flatShading, r]); if (key && mats.has(key)) return mats.get(key); const m = k.mat({ color: color || '#ffffff', flat: flatShading }); if (map) m.map = map; Object.assign(m, r); if (key) mats.set(key, m); return m; };
const mg = (l) => k.merge(l), pile = new Map(), lmAt = (g, m, y = 0) => { if (y) g.translate(0, y, 0); if (m.map) { const e = new THREE.Mesh(g, m); e.castShadow = !m.transparent; e.receiveShadow = true; scene.add(e); return; } if (!pile.has(m)) pile.set(m, []); pile.get(m).push(g); }, flush = () => { for (const [m, L] of pile) k.add(L, m); pile.clear(); };
const wallGeo = (ring, y0, y1, uT, vT) => { let A = 0; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; A += p[0] * q[1] - q[0] * p[1]; }); const R = A > 0 ? ring : ring.slice().reverse(), P = [], V = []; let u = 0; R.forEach((p, i) => { const q = R[(i + 1) % R.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), a = u / uT, b = (u + L) / uT, h = (y1 - y0) / vT; u += L; P.push(p[0], y0, p[1], q[0], y1, q[1], q[0], y0, q[1], p[0], y0, p[1], p[0], y1, p[1], q[0], y1, q[1]); V.push(a, 0, b, h, b, 0, a, 0, a, h, b, h); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2)); g.computeVertexNormals(); return g; };
const capGeo = (ring, y) => k.flat(ring, y);
/* the ice front: columns every few metres along the measured edge, leaning, split by fractures, blue where the ice is dense, white where it weathers */
function iceFront(runs) {
  const P = [], K = [], N = 8, cT = [.93, .97, 1], cM = [.56, .79, .90], cD = [.20, .47, .66], mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), n2 = (a, b) => { const i = Math.floor(a), f = a - i, s = f * f * (3 - 2 * f); return hash(i + b * 57) * (1 - s) + hash(i + 1 + b * 57) * s; };
  for (const F of runs) { const n = F.length / 6, col = [];
    for (let i = 0; i < n; i++) { const [x, z, a, b, y0, y1] = F.slice(i * 6, i * 6 + 6), nx = a / 10, nz = b / 10, tp = Math.min(1, i / 14, (n - 1 - i) / 14), frac = hash(i * 3 + 1) > .72 ? 5 + 7 * hash(i) : 0, big = 16 * (n2(i / 7, 3) - .5), top = y0 + (y1 - y0 + 14 * (n2(i / 5, 1) - .25) + 5 * hash(i + 9)) * tp, c = [];
      for (let r = 0; r <= N; r++) { const f = r / N, o = -6 + 13 * f ** 1.6 + (big + frac * (1 - f * .4) + 5 * (n2(i / 1.6, r + 5) - .5)) * tp; c.push([x + nx * o, y0 - 5 + (top - y0 + 5) * f + (r && r < N ? 2.4 * (hash(i * 11 + r) - .5) : 0), z + nz * o, mix(mix(cD, cM, Math.min(1, f * 1.7)), cT, Math.max(0, f - .55) / .45 * .9), frac ? .72 : 1]); }
      for (const [o, d] of [[34, -1.5], [80, .4]]) { const X = x + nx * o, Z = z + nz * o; c.push([X, Math.max(gnd(X, Z) + (d > 0 ? .3 : 1), o < 40 ? top * .55 + gnd(X, Z) * .45 : -1e9), Z, cT, 1]); } col.push(c); }
    for (let i = 0; i + 1 < n; i++) for (let r = 0; r < N + 2; r++) { const A = col[i][r], B = col[i + 1][r], E = col[i + 1][r + 1], G = col[i][r + 1]; for (const p of [A, B, E, A, E, G]) { P.push(p[0], p[1], p[2]); K.push(p[3][0] * p[4], p[3][1] * p[4], p[3][2] * p[4]); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.computeVertexNormals();
  k.add(g, k.mat({ color: '#ffffff', vc: true, shade: 'diffuseColor.rgb *= .80 + .26 * vn(vec2(vW.y * .55, dot(vW.xz, vec2(.012, .017)))) + .16 * vn(vec2(dot(vW.xz, vec2(.31, .27)), vW.y * .06));' }));
  const bl = []; for (const F of runs) for (let i = 0; i < F.length / 6; i += 2) { const [x, z, a, b] = F.slice(i * 6, i * 6 + 4), nx = a / 10, nz = b / 10; if (hash(i + 77) < .45) continue; const s = 1.5 + 5.5 * hash(i * 7) ** 2, d = 9 + 34 * hash(i * 3), t = (hash(i * 13) - .5) * 14, X = x - nx * d - nz * t, Z = z - nz * d + nx * t; bl.push(new THREE.IcosahedronGeometry(s, 0).scale(1.25, .8, 1).rotateY(hash(i) * 6.28).translate(X, gnd(X, Z) + s * .3, Z)); }
  lmAt(mg(bl), LM_MAT({ color: '#a9d2e6', flatShading: true }));
}
/* the loop on the ice, marked with poles and flags as on race day */
function buildIce(o) {
  const P = ringOf(o.loop), pole = [], flag = []; let run = 0, last = null, n = 0;
  for (let i = 0; i + 1 < P.length; i++) { const [x, z] = P[i], [x2, z2] = P[i + 1]; run += last ? Math.hypot(x - last[0], z - last[1]) : 60; last = P[i]; if (run < 45) continue; run = 0; n++; const a = Math.atan2(z2 - z, x2 - x), s = n % 2 ? 8 : -8, px = x - Math.sin(a) * s, pz = z + Math.cos(a) * s, y = gnd(px, pz); pole.push(k.cyl(.26, .2, 9, px, y, pz, 6)); flag.push(new THREE.PlaneGeometry(5.6, 3.3).translate(2.8, 0, 0).rotateY(.5 + .3 * hash(n)).translate(px, y + 7.2, pz)); }
  lmAt(mg(pole), LM_MAT({ color: '#1d1b24' })); lmAt(mg(flag), LM_MAT({ color: '#f2552c' }));
  const [cx, cz] = o.p660, y = gnd(cx, cz); lmAt(k.cyl(.3, .3, 6, cx, y, cz - 7, 8), LM_MAT({ color: '#2e293f' })); lmAt(k.cyl(.3, .3, 6, cx, y, cz + 7, 8), LM_MAT({ color: '#2e293f' }));
  const T = canvasTex(256, 96, (g, w, h) => { g.fillStyle = '#2e293f'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '700 58px sans-serif'; g.textAlign = 'center'; g.fillText('660', w / 2, 70); }); for (const s of [1, -1]) lmAt(new THREE.PlaneGeometry(15, 5).rotateY(s * Math.PI / 2).translate(cx + s * .1, y + 7.5, cz), LM_MAT({ map: T }));
}
function arch(p, s) { const a = Math.atan2(p.dz, p.dx), col = LM_MAT({ color: '#2e293f' }), ice = LM_MAT({ color: '#88cce8' }), W = 7 * s, H = 7 * s, T = 1.7 * s, q = (u, y, w, h, m, t = T) => { const x = p.x - Math.sin(a) * u, z = p.z + Math.cos(a) * u; lmAt(k.box(t, h, w, x, gnd(p.x, p.z) + y - 1, z, -a), m); }; q(-W, 0, T, H, col); q(W, 0, T, H, col); q(0, H - .2, 2 * W + T, 2.2 * s, col, T * 1.1); q(0, H + .4 * s, 2 * W * .8, 1 * s, ice, T * 1.18); }
const obbOf2 = (ring) => {
  const c = centroid(ring); let best = null;
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length], L = Math.hypot(bx - ax, bz - az); if (L < 0.5) continue;
    const ux = (bx - ax) / L, uz = (bz - az) / L; let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const [x, z] of ring) { const u = (x - c[0]) * ux + (z - c[1]) * uz, v = -(x - c[0]) * uz + (z - c[1]) * ux; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const ar = (u1 - u0) * (v1 - v0); if (!best || ar < best.ar) best = { ar, ux, uz, u0, u1, v0, v1 };
  }
  if (best.u1 - best.u0 < best.v1 - best.v0) { const b = best; best = { ar: b.ar, ux: -b.uz, uz: b.ux, u0: b.v0, u1: b.v1, v0: -b.u1, v1: -b.u0 }; }
  return { ...best, c, L: best.u1 - best.u0, W: best.v1 - best.v0, ry: -Math.atan2(best.uz, best.ux) };
};
const toW2 = (o, u, v) => [o.c[0] + o.ux * u - o.uz * v, o.c[1] + o.uz * u + o.ux * v];
const textTex = (txt, w, h, fg, bg = null, font = 'bold 44px Arial') => canvasTex(w, h, (g, W, H) => { if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W, H); } g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, W / 2, H / 2 + 2); });
function buildAirport(o) {
  const OFF = (k) => ({ polygonOffset: true, polygonOffsetFactor: -k, polygonOffsetUnits: -k });
  const asph = LM_MAT({ color: C('#6f757c'), ...OFF(6) }), apronM = LM_MAT({ color: C('#8a9096'), ...OFF(5) });
  const mark = LM_MAT({ color: C('#f2f4f5'), ...OFF(9) }), yel = LM_MAT({ color: C('#e3b23c'), ...OFF(9) });
  const drapeStrip = (P, w, y0, step = 25) => {      // a strip along a line, draped on the ground
    const pos = [];
    for (let i = 0; i + 1 < P.length; i++) {
      const [ax, az] = P[i], [bx, bz] = P[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 0.01) continue;
      const n = Math.max(1, Math.ceil(L / step)), nx = -(bz - az) / L * w / 2, nz = (bx - ax) / L * w / 2;
      for (let k = 0; k < n; k++) {
        const t0 = k / n, t1 = (k + 1) / n, x0 = ax + (bx - ax) * t0, z0 = az + (bz - az) * t0, x1 = ax + (bx - ax) * t1, z1 = az + (bz - az) * t1;
        const v = [[x0 + nx, z0 + nz], [x0 - nx, z0 - nz], [x1 - nx, z1 - nz], [x1 + nx, z1 + nz]].map(([x, z]) => [x, gnd(x, z) + y0, z]);
        pos.push(...v[0], ...v[2], ...v[1], ...v[0], ...v[3], ...v[2]);
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
  };
  const quadAt = (x, z, ang, len, wid, y0, mat) => {        // a flat rectangle on the ground, long side along ang
    const g = new THREE.PlaneGeometry(len, wid).rotateX(-Math.PI / 2).rotateY(-ang).translate(x, gnd(x, z) + y0, z); return lmAt(g, mat);
  };
  // aprons first (under the taxiways and the runway)
  for (const a of o.apron) {
    const R = ringOf(a); if (R.length < 3) continue;
    const sh = new THREE.Shape(R.map(([x, z]) => new THREE.Vector2(x, -z))), g0 = new THREE.ShapeGeometry(sh).toNonIndexed(); g0.rotateX(-Math.PI / 2);
    // split the big flat triangles (edges under 12 m) so the apron follows the ground instead of dipping under it
    let T = []; const a0 = g0.attributes.position.array; for (let i = 0; i < a0.length; i += 9) T.push([[a0[i], a0[i + 2]], [a0[i + 3], a0[i + 5]], [a0[i + 6], a0[i + 8]]]);
    for (let it = 0; it < 8; it++) {
      const N2 = []; let split = false;
      for (const [A, B, Cc] of T) {
        const d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]), m = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
        if (Math.max(d(A, B), d(B, Cc), d(Cc, A)) < 12) { N2.push([A, B, Cc]); continue; }
        split = true; const ab = m(A, B), bc = m(B, Cc), ca = m(Cc, A); N2.push([A, ab, ca], [ab, B, bc], [ca, bc, Cc], [ab, bc, ca]);
      }
      T = N2; if (!split) break;
    }
    const pos = []; for (const t of T) for (const [x, z] of t) pos.push(x, gnd(x, z) + 0.8, z);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    lmAt(g, apronM);
  }
  for (const t of o.taxi) { const P = ringOf(t); lmAt(drapeStrip(P, 20, 0.85), apronM); lmAt(drapeStrip(P, 0.6, 0.97, 15), yel); }
  for (const r of o.runway) {
    const P = ringOf(r.line), W = r.w; lmAt(drapeStrip(P, W, 0.9), asph);
    const [ax, az] = P[0], [bx, bz] = P[P.length - 1], L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, nx = -uz, nz = ux, ang = Math.atan2(uz, ux);
    const at = (s, d) => [ax + ux * s + nx * d, az + uz * s + nz * d];
    const dash = []; for (let s = 150; s < L - 150; s += 60) dash.push([at(s, 0), at(s + 30, 0)]);
    for (const d of dash) lmAt(drapeStrip(d, 1.0, 1.05, 40), mark);
    for (const sd of [-1, 1]) lmAt(drapeStrip([at(0, sd * (W / 2 - 1)), at(L, sd * (W / 2 - 1))], 0.9, 1.05, 40), mark);     // edge lines
    for (const [s0, dir, num] of [[0, 1, '10'], [L, -1, '28']]) {
      for (let k = 0; k < 6; k++) for (const sd of [-1, 1]) { const [x, z] = at(s0 + dir * 21, sd * (3.6 + k * 3.4)); quadAt(x, z, ang, 30, 1.8, 1.06, mark); }   // threshold bars
      const [nxp, nzp] = at(s0 + dir * 62, 0); quadAt(nxp, nzp, ang + (dir > 0 ? Math.PI / 2 : -Math.PI / 2), 9, 18, 1.07, LM_MAT({ map: textTex(num, 128, 256, '#f2f4f5', null, 'bold 210px Arial'), transparent: true, ...OFF(10) }));
      for (const sd of [-1, 1]) { const [x, z] = at(s0 + dir * 330, sd * 9); quadAt(x, z, ang, 45, 8, 1.06, mark); }   // aiming points
      for (const sd of [-1, 1]) for (const s1 of [150, 450]) { const [x, z] = at(s0 + dir * s1, sd * 7); quadAt(x, z, ang, 22, 3, 1.06, mark); }
      // the approach lights: a centre row of light bars on posts out from the runway end, with a cross bar at 150 m
      const posts = [], lamps = [];
      for (let s = 30; s <= 300; s += 30) for (let k = -2; k <= 2; k++) {
        if (s !== 150 && Math.abs(k) > 0) continue;
        const span = s === 150 ? k * 5 : k * 1.2, [x, z] = at(s0 - dir * s, span), y = gnd(x, z), h = 1 + s * 0.006;
        posts.push(new THREE.BoxGeometry(0.25, h, 0.25).translate(x, y + h / 2, z)); lamps.push(new THREE.BoxGeometry(0.7, 0.35, 0.7).translate(x, y + h + 0.17, z));
        if (s !== 150) for (const kk of [-1, 1]) { const [x2, z2] = at(s0 - dir * s, kk * 2); lamps.push(new THREE.BoxGeometry(0.6, 0.3, 0.6).translate(x2, gnd(x2, z2) + h + 0.15, z2)); }
      }
      lmAt(mg(posts), LM_MAT({ color: C('#4a4f55') })); lmAt(mg(lamps), LM_MAT({ color: C('#fff3c4'), emissive: C('#6a5a20') }));
    }
    // the windsock, north side of the runway near the 10 end; the localiser aerial beyond the 28 end
    const [wx, wz] = at(420, W / 2 + 70), wy = gnd(wx, wz), ws = [];
    lmAt(new THREE.CylinderGeometry(0.12, 0.16, 9, 8).translate(wx, wy + 4.5, wz), LM_MAT({ color: C('#d8d8d4') }));
    for (let k = 0; k < 5; k++) ws.push([new THREE.CylinderGeometry(0.75 - k * 0.1, 0.65 - k * 0.1, 1.1, 12, 1, true).rotateZ(Math.PI / 2 - 0.25).translate(wx - 1.1 * k - 0.6, wy + 8.6 - k * 0.27, wz), k % 2 ? '#f4f4f0' : '#ee6a1e']);
    for (const [g, c] of ws) lmAt(g, LM_MAT({ color: C(c) }));
    const loc = []; for (let k = -6; k <= 6; k++) { const [x, z] = at(L + 280, k * 2.4), y = gnd(x, z); loc.push(new THREE.BoxGeometry(0.3, 3, 0.3).translate(x, y + 1.5, z), new THREE.BoxGeometry(0.2, 0.2, 2.0).rotateY(-ang).translate(x, y + 3, z)); }
    const [lx, lz] = at(L + 280, 0); loc.push(new THREE.BoxGeometry(2, 1, 30).rotateY(-ang).translate(lx, gnd(lx, lz) + 0.5, lz));
    lmAt(mg(loc), LM_MAT({ color: C('#c9ccce') }));
  }
  // the terminal (with the hotel): long two-storey blocks, ribbon windows, flat roofs; the control tower on the runway side
  const runP = o.runway.length ? ringOf(o.runway[0].line) : null;
  const winT = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#e9e6df'; g.fillRect(0, 0, w, h); g.fillStyle = '#39434b'; g.fillRect(0, 18, w, 12); g.fillRect(0, 46, w, 12); g.fillStyle = '#b9b3a8'; for (let x = 0; x < w; x += 16) g.fillRect(x, 18, 2, 40); });
  (o.terminal || []).forEach((flat, k) => {
    const ring = ringOf(flat), y = Math.min(...ring.map(([x, z]) => gnd(x, z))), H = k === 0 ? 8.5 : 11;
    lmAt(wallGeo(ring, y, y + H, 8, H / 2), LM_MAT({ map: winT })); lmAt(capGeo(ring, y + H + 0.02), LM_MAT({ color: C('#4b5157') }));
    if (k === 0 && runP) {
      let q = ring[0], bd = 1e18; for (const p of ring) for (const r of runP) { const d = (p[0] - r[0]) ** 2 + (p[1] - r[1]) ** 2; if (d < bd) { bd = d; q = p; } }
      const c = centroid(ring), dx = c[0] - q[0], dz = c[1] - q[1], dl = Math.hypot(dx, dz) || 1, tx = q[0] + dx / dl * 6, tz = q[1] + dz / dl * 6;
      lmAt(new THREE.BoxGeometry(5.5, 12, 5.5).translate(tx, y + H + 6, tz), LM_MAT({ color: C('#eceae4') }));
      lmAt(new THREE.CylinderGeometry(4.2, 3.4, 3.6, 8).translate(tx, y + H + 13.8, tz), LM_MAT({ color: C('#2d4a55') }));      // the glass cab
      lmAt(new THREE.CylinderGeometry(4.6, 4.6, 0.5, 8).translate(tx, y + H + 15.85, tz), LM_MAT({ color: C('#d6d3cc') }));
      lmAt(new THREE.CylinderGeometry(0.08, 0.08, 6, 6).translate(tx, y + H + 19, tz), LM_MAT({ color: C('#d71f26') }));
    }
  });
  // the hangars: pale green-grey walls under barrel roofs, the big doors toward the apron
  for (const flat of o.hangar || []) {
    const ring = ringOf(flat), ob = obbOf2(ring), y = Math.min(...ring.map(([x, z]) => gnd(x, z))), H = 9;
    lmAt(wallGeo(ring, y, y + H, 10, H), LM_MAT({ color: C('#a9b3ab') }));
    const r = ob.W / 2, roof = new THREE.CylinderGeometry(r, r, ob.L, 20, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, 0.42, 1).rotateY(ob.ry);
    const [cx, cz] = toW2(ob, (ob.u0 + ob.u1) / 2, (ob.v0 + ob.v1) / 2); roof.translate(cx, y + H, cz); lmAt(roof, LM_MAT({ color: C('#7f8a86') }));
    for (const e of [ob.u0, ob.u1]) { const [ex, ez] = toW2(ob, e, (ob.v0 + ob.v1) / 2); lmAt(new THREE.CircleGeometry(r, 20, 0, Math.PI).scale(1, 0.42, 1).rotateY(ob.ry + Math.PI / 2).translate(ex, y + H, ez), LM_MAT({ color: C('#98a39b') })); }
  }
}

/* Air Greenland's De Havilland Canada Dash 8-200, the twin turboprop on the domestic routes out of Kangerlussuaq, in the all-red
   livery (red nacelles and tail too, white titles and logo). Real size: 22.25 m long, 25.9 m span, 7.5 m tall; a high wing,
   four-blade propellers, a T-tail. Built in metres, x forward, y up, the wheels on y = -2.35. Returns a Group. */
function dash8() {
  const red = LM_MAT({ color: C('#d2232a') }), white = LM_MAT({ color: C('#f4f2ee') }), dark = LM_MAT({ color: C('#1f2428') }), grey = LM_MAT({ color: C('#6e747a') }), boot = LM_MAT({ color: C('#3a3f44') });
  const G = new THREE.Group(), add = (geo, m) => { const ms = new THREE.Mesh(geo, m); ms.castShadow = ms.receiveShadow = true; G.add(ms); return ms; };
  const lathe = (pts, seg = 20) => new THREE.LatheGeometry(pts.map(([x, r]) => new THREE.Vector2(r, x)), seg).rotateZ(-Math.PI / 2);
  add(lathe([[11.1, 0], [10.95, 0.38], [10.5, 0.72], [9.7, 1.02], [8.6, 1.26], [7.4, 1.35], [-5.4, 1.35], [-7.6, 1.12], [-9.6, 0.72], [-11.1, 0.26]]), red);    // fuselage
  add(new THREE.BoxGeometry(1.0, 0.42, 2.05).translate(9.5, 0.62, 0), dark);                                        // windscreen
  const win = []; for (let x = 6.0; x > -5.2; x -= 0.82) for (const sd of [-1, 1]) win.push(new THREE.BoxGeometry(0.3, 0.4, 0.06).translate(x, 0.28, sd * 1.34));
  add(mg(win), dark);
  const ttl = LM_MAT({ map: textTex('Air Greenland', 512, 96, '#ffffff', null, 'bold 64px Arial'), transparent: true });
  for (const sd of [-1, 1]) add(new THREE.PlaneGeometry(6.4, 1.2).rotateY(sd > 0 ? 0 : Math.PI).translate(1.4, 0.95, sd * 1.37), ttl);
  // the high wing (tapered) on top of the fuselage, rubber de-icing boots on the leading edge
  const half = (sd) => { const sh = new THREE.Shape([new THREE.Vector2(1.4, 0), new THREE.Vector2(0.75, 12.95 * sd), new THREE.Vector2(-0.85, 12.95 * sd), new THREE.Vector2(-1.3, 0)]);
    return new THREE.ExtrudeGeometry(sh, { depth: 0.34, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, 1.22, 0); };
  add(half(1), red); add(half(-1), red);
  for (const sd of [-1, 1]) add(new THREE.BoxGeometry(0.22, 0.36, 11.4).rotateY(sd * 0.05).translate(1.05, 1.39, sd * 6.9), boot);
  // engines: nacelles under the wing at 4.05 m, spinners, four-blade propellers (3.96 m), the main gear under the nacelles
  for (const sd of [-1, 1]) {
    const z = sd * 4.05;
    add(lathe([[3.55, 0.35], [3.3, 0.62], [2.9, 0.74], [-1.6, 0.74], [-3.6, 0.22]], 16).translate(0, 0.78, z), red);
    add(new THREE.ConeGeometry(0.36, 0.75, 14).rotateZ(-Math.PI / 2).translate(3.92, 0.78, z), grey);
    const bl = []; for (let k = 0; k < 4; k++) bl.push(new THREE.BoxGeometry(0.07, 1.95, 0.24).translate(0, 1.0, 0).rotateX(k * Math.PI / 2 + 0.4).translate(3.72, 0.78, z));
    add(mg(bl), dark);
    add(new THREE.BoxGeometry(0.22, 2.2, 0.22).translate(-0.6, -0.95, z), grey);
    for (const w of [-0.24, 0.24]) add(new THREE.CylinderGeometry(0.42, 0.42, 0.24, 14).rotateX(Math.PI / 2).translate(-0.6, -1.93, z + w), dark);
  }
  add(new THREE.BoxGeometry(0.14, 0.95, 0.14).translate(8.7, -1.6, 0), grey);                                   // nose gear
  for (const w of [-0.17, 0.17]) add(new THREE.CylinderGeometry(0.32, 0.32, 0.16, 12).rotateX(Math.PI / 2).translate(8.7, -2.03, w), dark);
  // the T-tail: swept fin with the white logo, the tailplane on top
  const fin = new THREE.Shape([new THREE.Vector2(-7.4, 0.9), new THREE.Vector2(-9.7, 5.05), new THREE.Vector2(-11.25, 5.05), new THREE.Vector2(-10.9, 0.9)]);
  add(new THREE.ExtrudeGeometry(fin, { depth: 0.3, bevelEnabled: false }).translate(0, 0, -0.15), red);
  for (const sd of [-1, 1]) add(new THREE.CircleGeometry(0.85, 20).rotateY(sd > 0 ? 0 : Math.PI).translate(-9.9, 3.0, sd * 0.17), white);
  const tp = new THREE.Shape([new THREE.Vector2(-9.5, -3.95), new THREE.Vector2(-9.0, 0), new THREE.Vector2(-9.5, 3.95), new THREE.Vector2(-10.6, 3.95), new THREE.Vector2(-11.2, 0), new THREE.Vector2(-10.6, -3.95)]);
  add(new THREE.ExtrudeGeometry(tp, { depth: 0.18, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, 4.95, 0), red);
  return G;
}
/* Air Greenland's red Airbus H125 / AS350 helicopter on the helicopter apron (11 m long, a 10.7 m three-blade rotor) */
function heli() {
  const red = LM_MAT({ color: C('#d2232a') }), dark = LM_MAT({ color: C('#23282c') }), grey = LM_MAT({ color: C('#8a9095') });
  const G = new THREE.Group(), add = (geo, m) => { const ms = new THREE.Mesh(geo, m); ms.castShadow = true; G.add(ms); };
  add(new THREE.SphereGeometry(1, 16, 12).scale(2.1, 1.25, 1.05).translate(0.6, 1.75, 0), red);
  add(new THREE.SphereGeometry(1, 12, 8).scale(1.0, 0.75, 0.9).translate(1.7, 1.75, 0), dark);
  add(new THREE.CylinderGeometry(0.16, 0.32, 5.4, 10).rotateZ(Math.PI / 2).translate(-3.6, 2.1, 0), red);
  add(new THREE.BoxGeometry(1.1, 1.5, 0.12).translate(-6.1, 2.7, 0), red);
  add(new THREE.BoxGeometry(0.5, 0.08, 2.2).translate(-5.6, 2.1, 0), red);
  add(new THREE.CylinderGeometry(0.15, 0.15, 0.6, 8).translate(0.4, 3.2, 0), grey);
  const bl = []; for (let k = 0; k < 3; k++) bl.push(new THREE.BoxGeometry(5.35, 0.06, 0.3).translate(2.67, 0, 0).rotateY(k * 2 * Math.PI / 3 + 0.3).translate(0.4, 3.52, 0)); add(mg(bl), dark);
  for (const sd of [-1, 1]) { add(new THREE.CylinderGeometry(0.06, 0.06, 3.4, 6).rotateZ(Math.PI / 2).translate(0.4, 0.08, sd * 1.1), grey);
    for (const x of [-0.5, 1.4]) add(new THREE.BoxGeometry(0.08, 0.75, 0.08).rotateX(sd * 0.35).translate(x, 0.45, sd * 0.95), grey); }
  return G;
}
/* stand a model on uneven ground: its feet (local x, z, foot height y) sit on the ground, the highest foot decides */
function standOn(G, x, z, ang, S, feet, lift = 0.8) {
  G.scale.setScalar(S); G.rotation.y = -ang;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  let top = -1e9; for (const [fx, fz, fy] of feet) { const wx = x + (fx * ca - fz * sa) * S, wz = z + (fx * sa + fz * ca) * S; top = Math.max(top, gnd(wx, wz) + lift - fy * S); }
  G.position.set(x, top, z); scene.add(G); return G;
}
/* the finish town: the 'Top of the World' signpost by the hotel (distances to the North Pole, New York, Copenhagen...),
   and on the apron by the terminal an Air Greenland Dash 8-200 and a red helicopter */
function buildKanger(o, ap) {
  const [sx, sz] = o.sign, y = gnd(sx, sz), S = 6;     // drawn ~6x so it reads from the air
  const wood = LM_MAT({ color: C('#5b3f2c') });
  const boardTex = (bg, fg) => canvasTex(128, 32, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; for (let k = 0; k < 3; k++) g.fillRect(12 + k * 34, 13, 24, 6); });
  lmAt(new THREE.CylinderGeometry(0.3 * S, 0.34 * S, 5.4 * S, 8).translate(sx, y + 2.7 * S, sz), wood);
  const dirs = [0.3, 1.2, 2.0, 2.7, 3.6, 4.4, 5.2, 5.9], cols = [['#2e293f', '#ffffff'], ['#88cce8', '#2e293f'], ['#d6203a', '#ffffff'], ['#f4f2ec', '#2e293f']];
  for (let k = 0; k < dirs.length; k++) {
    const [bg, fg] = cols[k % cols.length];
    lmAt(new THREE.BoxGeometry(2.4 * S, 0.5 * S, 0.1 * S).translate(1.2 * S, 0, 0).rotateY(dirs[k]).translate(sx, y + (2.2 + k * 0.4) * S, sz), LM_MAT({ map: boardTex(bg, fg) }));
  }
  if (!ap || !ap.apron.length || !ap.runway.length) return;
  const area = (r) => Math.abs(r.reduce((s2, p, i) => s2 + p[0] * r[(i + 1) % r.length][1] - r[(i + 1) % r.length][0] * p[1], 0)) / 2;
  const T = (ap.terminal && ap.terminal.length) ? centroid(ringOf(ap.terminal[0])) : o.lodge;
  const dl = (r) => Math.hypot(centroid(r)[0] - T[0], centroid(r)[1] - T[1]);
  const rings = ap.apron.map(ringOf), A = rings.filter((r) => area(r) > 4000).sort((a, b) => dl(a) - dl(b))[0] || rings[0];
  const P = ringOf(ap.runway[0].line), rang = Math.atan2(P[P.length - 1][1] - P[0][1], P[P.length - 1][0] - P[0][0]);
  // the Dash 8 on the stand nearest the terminal, nose in toward the building, drawn 1.6x so it reads from the air
  const SP = 1.6, c = centroid(A), tdx = T[0] - c[0], tdz = T[1] - c[1], td = Math.hypot(tdx, tdz) || 1;
  const px = c[0] + tdx / td * Math.min(35, td * 0.35), pz = c[1] + tdz / td * Math.min(35, td * 0.35), ang = Math.atan2(tdz, tdx);
  standOn(dash8(), px, pz, ang, SP, [[8.7, 0, -2.35], [-0.6, 4.05, -2.35], [-0.6, -4.05, -2.35]]);
  const yel = LM_MAT({ color: C('#e3b23c'), polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -9 });
  for (let s = -40; s <= 26; s += 2) { const x = px + Math.cos(ang) * s, z = pz + Math.sin(ang) * s; lmAt(new THREE.PlaneGeometry(2.1, 0.45).rotateX(-Math.PI / 2).rotateY(-ang).translate(x, gnd(x, z) + 0.92, z), yel); }   // the lead-in line
  // the helicopter on the smallest apron (the helicopter apron)
  const H = rings.slice().sort((a, b) => area(a) - area(b))[0], hc = centroid(H);
  if (H !== A) standOn(heli(), hc[0], hc[1], rang + 0.5, 1.6, [[0.4, 1.1, 0.02], [0.4, -1.1, 0.02], [-1.2, 1.1, 0.02], [2.0, -1.1, 0.02]]);
}
/* muskoxen grazing in Sandflugtsdalen (Kangerlussuaq is muskox country): low-poly, dark shaggy coats with pale horns */
function buildMuskox(list) {
  const coat = LM_MAT({ color: C('#3b2f27'), flatShading: true }), horn = LM_MAT({ color: C('#d9cfbd') }), saddle = LM_MAT({ color: C('#8d7b66'), flatShading: true });
  const body = [], skirt = [], hr = [], sad = [], S = 2.2;      // drawn ~2.2x so the herd reads from the follow camera
  for (const [x, z, a] of list) {
    const y = gnd(x, z), M = new THREE.Matrix4().makeRotationY(a).setPosition(x, y, z);
    body.push(new THREE.SphereGeometry(1.1 * S, 7, 5).scale(1.6, 1.0, 1.0).translate(0, 1.5 * S, 0).applyMatrix4(M));
    skirt.push(new THREE.CylinderGeometry(1.15 * S, 1.45 * S, 1.2 * S, 8).scale(1.5, 1, 1).translate(0, 0.75 * S, 0).applyMatrix4(M));
    body.push(new THREE.BoxGeometry(0.9 * S, 0.9 * S, 0.8 * S).translate(1.7 * S, 1.2 * S, 0).applyMatrix4(M));
    sad.push(new THREE.SphereGeometry(0.55 * S, 6, 4).scale(1.4, 0.5, 1).translate(-0.2 * S, 2.35 * S, 0).applyMatrix4(M));
    for (const s of [-1, 1]) hr.push(new THREE.TorusGeometry(0.4 * S, 0.1 * S, 4, 8, Math.PI).rotateX(Math.PI / 2).translate(1.75 * S, 1.6 * S, s * 0.35 * S).applyMatrix4(M));
  }
  lmAt(mg(body), coat); lmAt(mg(skirt), coat); lmAt(mg(sad), saddle); lmAt(mg(hr), horn);
}
const m = D.data, dx = -1085, dz = -220, end = (c) => c.at(c.len - 6);
k.as('start'); arch(D.courses.m.at(12), 1.3); flush();
k.as('ice'); buildIce({ loop: m.loop, p660: D.p660 }); flush();
k.as('russell'); iceFront(m.front); if (D.courses.h) arch(end(D.courses.h), 1.2); flush();
k.as('kanger'); buildAirport(m); buildKanger({ sign: [-14023.2 + dx, 7820 + dz], lodge: [-14229 + dx, 7851 + dz] }, m); arch(end(D.courses.m), 1.3); flush();
k.as('muskox'); buildMuskox(D.muskox.map(([x, z, a]) => [x + dx, z + dz, a])); flush();
}
