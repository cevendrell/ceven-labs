/* Engine 3, world: the ground (one mesh, one shader), the country round it, the buildings, the trees and the traffic. */
import * as THREE from 'three';
import { U, mat, clamp, lerp, sstep, LOOK_ } from './light.js';
let EXT = 'png'; const PLAIN = () => LOOK_.kind === 'model';
const V = () => (window.RV_VERSION ? '?v=' + window.RV_VERSION : '');
const json = (u) => fetch(u + V()).then((r) => { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); });
async function pixels(u) { const b = await createImageBitmap(await (await fetch(u + V())).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); const c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0); return g.getImageData(0, 0, b.width, b.height); }
async function bytes(u, n) { const p = (await pixels(u)).data, o = new Uint8Array(n + (n & 1)); for (let i = 0, j = 0; j < n; i += 4) { o[j++] = p[i]; o[j++] = p[i + 1]; o[j++] = p[i + 2]; } return o.buffer; }
async function texture(u, max, aniso) {
  let b = await createImageBitmap(await (await fetch(u + V())).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); const k = Math.min(1, max / Math.max(b.width, b.height));
  if (k < 1) b = await createImageBitmap(b, { resizeWidth: Math.round(b.width * k), resizeHeight: Math.round(b.height * k), resizeQuality: 'medium' });
  const t = new THREE.Texture(b); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = aniso; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
export async function load(courses) {
  const W = await json('./data/world.json'); EXT = W.ext || 'png'; const [h, fh] = await Promise.all([pixels(`./data/height.${EXT}`), pixels(`./data/far_h.${EXT}`)]); W.C = {};
  await Promise.all(courses.map(async (k) => { W.C[k] = await json(`./data/course_${k}.json`); }));
  const un = (d) => { const o = new Float32Array(d.width * d.height); for (let i = 0; i < o.length; i++) o[i] = ((d.data[i * 4] << 8) + d.data[i * 4 + 1] - 3000) / 10; return o; };
  W.H = un(h); W.FH = un(fh); return W;
}
export class World {
  constructor(W, cfg, scene, mobile, aniso) {
    this.W = W; this.cfg = cfg; this.scene = scene; this.mobile = mobile; this.aniso = aniso; this.EX = cfg.exaggeration || 1; this.groups = {};
    U.uWin.value.set(W.win[0], W.win[2], W.win[1] - W.win[0], W.win[3] - W.win[2]); U.uFarR.value = W.far;
  }
  h(x, z) { const { W } = this, s = W.step, a = clamp((x - W.win[0]) / s, 0, W.nx - 1.001), b = clamp((z - W.win[2]) / s, 0, W.nz - 1.001), i = a | 0, j = b | 0, f = a - i, g = b - j, H = W.H, k = j * W.nx + i; return this.EX * ((H[k] * (1 - f) + H[k + 1] * f) * (1 - g) + (H[k + W.nx] * (1 - f) + H[k + W.nx + 1] * f) * g); }
  async textures() {
    const m = this.mobile; [U.uMask.value, U.uLight.value, U.uFar.value] = await Promise.all([texture(`./data/ground.${EXT}`, m ? 2048 : 4096, this.aniso), texture(`./data/light.${EXT}`, m ? 1024 : 2048, this.aniso), texture(`./data/far.${EXT}`, m ? 1024 : 2048, this.aniso)]);
  }
  /* ── ground ── */
  ground() {
    const { W, cfg } = this, p = cfg.ground, C = (h) => ({ value: new THREE.Color(h) });
    const un = { cLand: C(p.land), cYard: C(p.yard), cRoad: C(p.road), cMain: C(p.main), cLawn: C(p.lawn), cField: C(p.field || p.lawn), cWood: C(p.wood), cWater: C(p.water), cTown: C(p.town || p.yard), uCityGlow: { value: cfg.cityGlow ?? 1 } }; this.un = un;
    const LOOK = `uniform vec3 cLand, cYard, cRoad, cMain, cLawn, cField, cWood, cWater, cTown; uniform float uCityGlow; float gWater, gLamp, gMain, gRoad;
      vec3 farLook(vec2 p){ vec2 g = p / (2.0 * uFarR) + .5; vec3 m = texture2D(uFar, g).rgb; ${PLAIN() ? 'float n = .5, k = .5;' : 'float n = vn(p * .012), k = vn(p * .0031);'} vec3 c = mix(mix(cField, cLand, .35 + .3 * k), cField * (.86 + .3 * n), .6); vec2 sq = floor(p / vec2(170.0, 420.0)); ${PLAIN() ? '' : 'c *= .92 + .16 * h21(sq);'}
        c = mix(c, cTown * ${PLAIN() ? '1.0' : '(.82 + .36 * vn(p * .045))'}, smoothstep(.2, .5, m.r)); c = mix(c, cWood * (.85 + .3 * n), smoothstep(.3, .7, m.g)); gWater = smoothstep(.35, .65, m.b); return c; }`;
    const COLOR = `{ vec2 g = (vW.xz - uWin.xy) / uWin.zw; float L = length(vW - cameraPosition);
      vec3 m = texture2D(uMask, g).rgb, l = texture2D(uLight, g).rgb; vec2 tx = fwidth(g) * vec2(textureSize(uMask, 0)); float w = mix(.13, .5, clamp(max(tx.x, tx.y) * .8 - .35, 0.0, 1.0));
      float road = smoothstep(.5 - w, .5 + w, m.r), wat = smoothstep(.5 - w, .5 + w, m.b), gr = smoothstep(.3 - w * .5, .3 + w * .5, m.g), wd = smoothstep(.72, .92, m.g), town = clamp(l.g * 2.2, 0.0, 1.0);
      ${PLAIN() ? 'float n = .5, n2 = .5, k = .5;' : 'float n = vn(vW.xz * .055), n2 = vn(vW.xz * .4), k = vn(vW.xz * .004);'}
      vec3 c = mix(mix(cLand, cField, .35 * k), cYard, town); c *= .93 + .14 * n;
      vec3 lawn = mix(cField, cLawn, clamp(town * 1.5 + .25 * k, 0.0, 1.0)) * (.88 + .16 * n + .1 * n2); c = mix(c, lawn, gr); c = mix(c, cWood * (.85 + .3 * n), wd);
      c = mix(c, mix(cRoad, cMain, l.b), road); c = mix(c, cWater, wat);
      vec2 e = min(g, 1.0 - g) * uWin.zw; float ed = smoothstep(60.0, 620.0, min(e.x, e.y) + 160.0 * (vn(vW.xz * .006) - .5)); vec3 f = farLook(vW.xz); wat = mix(gWater, wat, ed); c = mix(mix(f, cWater, gWater), c, ed);
      c *= 1.0 - .5 * l.g * ed * (1.0 - wat); gWater = wat; gLamp = pow(l.r, 1.4) * 1.5 * ed; gMain = l.b; gRoad = road * ed; diffuseColor.rgb = c; }`;
    const EMIT = `vec3 LC = lampCol(gMain); totalEmissiveRadiance += diffuseColor.rgb * (1.0 - gWater) * LC * gLamp * uLampK * (.62 + 1.75 * gRoad) * uCityGlow;`;
    const LAST = PLAIN() ? '' : `if (gWater > .02) { vec3 v = normalize(vW - cameraPosition); float L = length(vW - cameraPosition), q = 1.0 / (1.0 + L * .0012);
        vec2 w1 = vW.xz * .55, w2 = vW.xz * .21; vec2 r = (vec2(vn(w1 + uTime * .5), vn(w1 + 31.0 - uTime * .45)) - .5) * .075 * q * q + (vec2(vn(w2 + 9.0 - uTime * .21), vn(w2 + 57.0 + uTime * .24)) - .5) * .05 * q; vec3 N = normalize(vec3(r.x, 1.0, r.y)), R = reflect(v, N); R.y = abs(R.y);
        float F = .05 + .95 * pow(clamp(1.0 - dot(-v, N), 0.0, 1.0), 4.0); vec3 sk = skyCol(R); sk = mix(sk, vec3(dot(sk, vec3(.3, .55, .15))), .38); vec3 c = mix(outgoingLight, sk, clamp(F * .92 + .10, 0.0, .94));
        if (uLampK > .01) { vec2 d = normalize(v.xz) * 1.0; vec3 a = vec3(0.0); float t = 0.0; for (int i = 1; i <= 7; i++) { float s = float(i); vec2 p = vW.xz + d * s * 9.0 + r * 90.0; vec2 l = lampAt(p); float k = exp(-s * .33); a += lampCol(l.y) * l.x * k; t += k; } c += a / t * uLampK * (.25 + 1.5 * F) * .75; }   // the quay lamps, drawn out towards the viewer
        outgoingLight = mix(outgoingLight, c, gWater); }`;
    const m = mat({ color: '#fff' }, { key: 'ground', head: LOOK, color: COLOR, emit: EMIT, last: LAST, uniforms: un });
    const s = W.step, T = 64, H = W.H, nx = W.nx, nz = W.nz, EX = this.EX; this.chunks = [];
    const mk = (n, st) => { const id = [], at = (i, j) => j * (n + 1) + i; for (let j = 0; j < n; j += st) for (let i = 0; i < n; i += st) id.push(at(i, j), at(i, j + st), at(i + st, j), at(i + st, j), at(i, j + st), at(i + st, j + st));
      const b = (n + 1) * (n + 1); for (const [k, o] of [[0, 0], [1, 1], [2, 2], [3, 3]]) for (let i = 0; i < n; i += st) { const a = k === 0 ? at(i, 0) : k === 1 ? at(i, n) : k === 2 ? at(0, i) : at(n, i), c = k === 0 ? at(i + st, 0) : k === 1 ? at(i + st, n) : k === 2 ? at(0, i + st) : at(n, i + st), sa = b + o * (n + 1) + i, sc = sa + st; id.push(a, c, sa, c, sc, sa, a, sa, c, c, sa, sc); } return id; };      // skirts hide the seams between detail levels
    const ix = [1, 2, 4, 8].map((st) => new THREE.Uint16BufferAttribute(mk(T, st), 1));
    for (let cj = 0; cj < nz - 1; cj += T) for (let ci = 0; ci < nx - 1; ci += T) {
      const N1 = T + 1, N = N1 * N1, pos = new Float32Array((N + 4 * N1) * 3), nor = new Int8Array((N + 4 * N1) * 4); const hh = (i, j) => H[clamp(j, 0, nz - 1) * nx + clamp(i, 0, nx - 1)] * EX;
      for (let j = 0; j <= T; j++) for (let i = 0; i <= T; i++) { const a = Math.min(ci + i, nx - 1), b = Math.min(cj + j, nz - 1), k = j * N1 + i; pos[k * 3] = W.win[0] + a * s; pos[k * 3 + 1] = hh(a, b); pos[k * 3 + 2] = W.win[2] + b * s; const dx = hh(a - 1, b) - hh(a + 1, b), dz = hh(a, b - 1) - hh(a, b + 1), L = Math.hypot(dx, 2 * s, dz); nor[k * 4] = dx / L * 127; nor[k * 4 + 1] = 2 * s / L * 127; nor[k * 4 + 2] = dz / L * 127; }
      for (let k = 0; k < 4; k++) for (let i = 0; i <= T; i++) { const a = k === 0 ? i : k === 1 ? T * N1 + i : k === 2 ? i * N1 : i * N1 + T, b = N + k * N1 + i; for (let q = 0; q < 3; q++) pos[b * 3 + q] = pos[a * 3 + q]; pos[b * 3 + 1] -= 14; for (let q = 0; q < 3; q++) nor[b * 4 + q] = nor[a * 4 + q]; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setIndex(ix[2]); g.computeBoundingSphere();
      const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.castShadow = !!cfg.hills; o.matrixAutoUpdate = false; this.scene.add(o); this.chunks.push({ o, c: g.boundingSphere.center, l: 2 });
    }
    this.lod = (cam) => { for (const k of this.chunks) { const d = cam.distanceTo(k.c), l = d < 1500 ? 0 : d < 3200 ? 1 : d < 7000 ? 2 : 3; if (l !== k.l) { k.l = l; k.o.geometry.setIndex(ix[l]); } } for (const t of this.treeTiles || []) { const d = cam.distanceTo(t.c), n = d < 950 ? 2 : d < 2600 ? 1 : 0; if (n !== t.n) { t.n = n; t.o.geometry = [this.treeFar, this.treeLo, this.treeHi][n]; t.o.castShadow = n > 0; } } };
    // the country beyond the map
    const n = W.far_n, R = W.far, fp = new Float32Array(n * n * 3), q = [], win = W.win;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = -R + i / (n - 1) * 2 * R, z = -R + j / (n - 1) * 2 * R, k = j * n + i, inn = Math.min(x - win[0], win[1] - x, z - win[2], win[3] - z); fp.set([x, this.W.FH[k] * EX - 3 - 40 * sstep(60, 400, inn), z], k * 3); if (i < n - 1 && j < n - 1) q.push(k, k + n, k + 1, k + 1, k + n, k + n + 1); }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3)); fg.setIndex(q); fg.computeVertexNormals();
    const fm = mat({ color: '#fff' }, { key: 'far', head: LOOK, uniforms: un, last: LAST, color: `{ vec2 g = (vW.xz - uWin.xy) / uWin.zw; if (g.x > .004 && g.x < .996 && g.y > .004 && g.y < .996) discard; vec3 f = farLook(vW.xz); diffuseColor.rgb = mix(f, cWater, gWater); }`,
      emit: `{ vec3 fm = texture2D(uFar, vW.xz / (2.0 * uFarR) + .5).rgb; float L = length(vW - cameraPosition), S = 31.0; vec2 c = floor(vW.xz / S), f = fract(vW.xz / S) - .5 - (vec2(h21(c), h21(c + 7.7)) - .5) * .7; float r = h21(c + 3.1), px = L * .0011 / S, d = smoothstep(.09 + px, .0, length(f)) / (1.0 + 70.0 * px * px); float on = step(1.0 - fm.r * (.18 + .55 * vn(vW.xz * .004)), r) * (1.0 - fm.b);
        float lim = clamp(1.6 - L / 26000.0, .35, 1.0); totalEmissiveRadiance += uLampK * uCityGlow * lim * (1.0 - gWater) * mix(vec3(1.0, .58, .27), vec3(1.0, .82, .62), h21(c + 11.0)) * (d * on * 2.4 + fm.r * .05); }` });
    const fo = new THREE.Mesh(fg, fm); fo.receiveShadow = false; this.scene.add(fo);
    const sea = new THREE.Mesh(new THREE.RingGeometry(R * .98, 70000, 64).rotateX(-Math.PI / 2), mat({ color: cfg.beyond || p.field }, { key: 'sea' })); sea.position.y = this.W.hmin * EX - 6; this.scene.add(sea);
  }
  /* ── buildings ── */
  facade(o = {}) {
    if (PLAIN()) return mat({ color: '#fff' }, { key: 'plain' + (o.own ? 1 : 0), fid: o.fid, uniforms: { cMW: { value: new THREE.Color(LOOK_.wall) }, cMR: { value: new THREE.Color(LOOK_.roof || LOOK_.wall) } }, vhead: 'attribute vec2 aF; attribute vec4 aS, aC; varying vec2 vF; varying vec4 vS; varying vec3 vC;\n', vert: 'vF = aF * .1; vS = aS; vC = aC.rgb;',
      head: 'varying vec2 vF; varying vec4 vS; varying vec3 vC; uniform vec3 cMW, cMR;', color: `{ bool roof = vS.y > 7.5; vec3 c = ${o.own ? 'vC * vC' : '(roof ? cMR : cMW) * (.95 + .08 * vS.x / 255.0)'}; if (!roof) c *= mix(.84, 1.0, smoothstep(0.0, 16.0, vF.y)); ${o.own ? 'if (!roof) { float a = fwidth(vF.y) / 3.4; c *= 1.0 - .12 * (1.0 - smoothstep(.06, .06 + a * 1.5, abs(fract(vF.y / 3.4) - .5))) * (1.0 - smoothstep(.15, .5, a)); }' : ''} diffuseColor.rgb = c; }` });
    const f = this.cfg.facade || {}; return mat({ color: '#fff' }, { key: 'city', fid: o.fid, uniforms: { cFrame: { value: new THREE.Color(f.frame || '#efe9dc') }, uLit: { value: f.lit ?? 1 }, uWarm: { value: f.warm ?? 1 }, uShop: { value: f.shop ?? 1 } },
      vhead: 'attribute vec2 aF; attribute vec4 aS, aC; varying vec2 vF; varying vec4 vS; varying vec3 vC, vNW;\n', vert: 'vF = aF * .1; vS = aS; vC = aC.rgb; vNW = normalize(normal);',
      head: `varying vec2 vF; varying vec4 vS; varying vec3 vC, vNW; uniform vec3 cFrame; uniform float uLit, uWarm, uShop; float wWin, wLod, wSt, wShop; vec2 wId; vec3 wLamp;
        float bx(vec2 e, vec2 a){ return (1.0 - smoothstep(-a.x, a.x, e.x)) * (1.0 - smoothstep(-a.y, a.y, e.y)); }`,
      color: `{ float st = mod(vS.y, 8.0); bool roof = vS.y > 7.5; float se = vS.x / 255.0; vec3 c = vC * vC; wWin = 0.0; wShop = 0.0; wLod = 1.0; wSt = st; vec2 lm = lampAt(vW.xz + vNW.xz * 5.0); wLamp = lampCol(lm.y) * lm.x;
        if (!roof) {
          vec2 sz = st < .5 ? vec2(1.75, 3.5) : st < 1.5 ? vec2(2.5, 3.15) : st < 2.5 ? vec2(3.1, 2.9) : vec2(1.7, 3.7), ha = st < .5 ? vec2(.25, .34) : st < 1.5 ? vec2(.31, .29) : st < 2.5 ? vec2(.38, .27) : vec2(.43, .40); if (st > 4.5) { sz = vec2(3.6, 15.5); ha = vec2(.19, .41); }   // 5 = Gothic: tall lancets; 6 = plain stone
          vec2 q = vec2(vF.x / sz.x, vF.y / sz.y), a = fwidth(q) * .75 + 1e-4; wId = floor(q); vec2 fr = fract(q); wLod = smoothstep(.22, .8, max(a.x, a.y)); vec2 e = abs(fr - vec2(.5, .53)) - ha; float edge = step(vF.y + .35, vS.w * .5);
          float cov = ha.x * ha.y * 4.0; wWin = mix(bx(e, a), cov, wLod) * edge * step(st, 5.5); float out_ = mix(bx(e - vec2(.055, .035), a), min(1.0, cov * 1.3), wLod) * edge, fra = clamp(out_ - wWin, 0.0, 1.0);
          float gf = 1.0 - smoothstep(3.3, 3.6, vF.y); wShop = gf * step(st, 1.5) * lm.y * step(.35, h21(vec2(floor(vF.x / 5.2), se * 91.0)));
          c *= .90 + .2 * h21(vec2(se * 37.0, 3.0)); c *= 1.0 - .10 * (1.0 - wLod) * vn(vec2(vF.x * 2.2, vF.y * 6.0)); if (st < 1.5) c = mix(c, cFrame, fra * (st < .5 ? .85 : .6)); if (st > .5 && st < 1.5) c *= 1.0 - .12 * (1.0 - smoothstep(.0, .1, abs(fr.y - .04))) * (1.0 - wLod);
          vec3 v = normalize(vW - cameraPosition), R = reflect(v, vNW); float F = .06 + .6 * pow(clamp(1.0 - abs(dot(v, vNW)), 0.0, 1.0), 3.0); vec3 gl = vec3(.025, .035, .05) + skyCol(vec3(R.x, abs(R.y) + .05, R.z)) * (st > 2.5 && st < 4.5 ? .30 + F * .7 : .10 + F * .3); c = mix(c, gl * .8, wWin * (st > 2.5 && st < 4.5 ? .92 : .84)); c = mix(c, gl * .6, wShop * .55 * bx(abs(fract(vec2(vF.x / 2.6, vF.y / 3.4)) - vec2(.5, .47)) - vec2(.42, .33), fwidth(vF) * .4 + .01));
          c *= mix(.66, 1.0, smoothstep(0.0, 11.0, vF.y));
        } else c *= .88 + .2 * vn(vW.xz * .35) + .06 * (se - .5);
        diffuseColor.rgb = c; }`,
      emit: `if (uNight > .003) { float se = vS.x / 255.0, fr = vS.z / 255.0 * uLit * uNight; vec3 wcA = mix(vec3(1.0, .55, .22), vec3(1.0, .78, .52), h21(vec2(se, 5.0)));
          float on = step(1.0 - fr, h21(wId + se * 197.0)), b = .45 + 1.1 * h21(wId * 1.7 + se * 71.0); vec3 wc = mix(wcA, vec3(.80, .90, 1.0), step(uWarm, h21(wId + se * 13.0)) * .75);
          totalEmissiveRadiance += wWin * mix(wc * on * b, wcA * fr * .82, wLod) * 1.55; totalEmissiveRadiance += wShop * vec3(1.0, .80, .52) * uShop * uNight * 1.25 * smoothstep(.3, 1.0, vF.y);
          totalEmissiveRadiance += (vS.y > 7.5 ? .10 : exp(-vF.y / 6.5) * 1.25 + .05) * vC * vC * wLamp * uLampK; }` });
  }
  async city(tick, order, zones) {
    const { W, EX } = this, buf = await bytes(`./data/city.${EXT}`, W.bytes.city), m = this.cityMat = this.facade();
    const pal = W.pal.map((h) => { const c = new THREE.Color(h); return [Math.sqrt(c.r) * 255, Math.sqrt(c.g) * 255, Math.sqrt(c.b) * 255]; });
    const tiles = W.tiles.map((t) => ({ t: t[0], o: t[1] / 2, n: t[2], d: Math.hypot(t[0][0] * 500 + 250 - order[0], t[0][1] * 500 + 250 - order[1]) })).sort((a, b) => a.d - b.d); let done = 0;
    const put = (r) => { tick(++done / tiles.length); if (!r) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(r.P, 4)); g.setAttribute('normal', new THREE.BufferAttribute(r.N, 4, true)); g.setAttribute('aF', new THREE.BufferAttribute(r.F, 2)); g.setAttribute('aS', new THREE.BufferAttribute(r.S, 4)); g.setAttribute('aC', new THREE.BufferAttribute(r.C, 4, true)); g.setIndex(new THREE.BufferAttribute(r.I, 1)); g.computeBoundingSphere();
      const o = new THREE.Mesh(g, m); o.scale.setScalar(.1); o.position.set(r.ox, 0, r.oz); o.castShadow = o.receiveShadow = true; o.updateMatrixWorld(); o.matrixAutoUpdate = false; this.scene.add(o); (this.tiles ||= []).push(o); };
    const n = clamp((navigator.hardwareConcurrency || 4) - 2, 1, 4); let i = 0;
    try { await new Promise((ok, no) => { let live = n; for (let k = 0; k < n; k++) { const w = new Worker(new URL('./cityworker.js', import.meta.url), { type: 'module' }); w.onerror = (e) => no(e); const go = () => { if (i < tiles.length) w.postMessage({ t: tiles[i++] }); else { w.terminate(); if (!--live) ok(); } }; w.onmessage = (e) => { put(e.data.g); go(); }; w.postMessage({ buf, pal, EX, zones }); go(); } }); }
    catch { const { tileGeo } = await import('./citygeo.js'), u = new Uint16Array(buf), v = new Int16Array(buf); for (const o of this.tiles || []) this.scene.remove(o); this.tiles = []; done = 0; let last = performance.now(); for (const t of tiles) { put(tileGeo(u, v, t, pal, EX, zones)); if (performance.now() - last > 30) { await new Promise((r) => setTimeout(r)); last = performance.now(); } } }
  }
  /* ── trees ── */
  async trees(skip) {
    const d = new Int16Array(await bytes(`./data/trees.${EXT}`, this.W.bytes.trees)), n = d.length / 3, pal = this.cfg.trees.map((h) => new THREE.Color(h));
    const hs0 = (i) => { const x = Math.sin(i * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };
    const crown = (blobs, det, trunk) => { const P = [], N = [], T = []; for (let b = 0; b < blobs; b++) { const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position; const a = b * 2.4, one = blobs === 1, up = one ? .5 : (b + .5) / blobs, rr = one ? 0 : .52 * Math.sqrt(1 - (up * 1.7 - .75) ** 2 * .8), r = one ? 1 : .56 - .18 * up + .1 * hs0(b), cx = Math.cos(a) * rr, cz = Math.sin(a) * rr, cy = one ? 1.05 : .55 + up * 1.15;
        for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = r * (1 + .12 * Math.sin(x * 7 + b) * Math.cos(z * 6 + y * 5)), X = cx + x * k, Y = cy + y * k * (one ? .95 : .85), Z = cz + z * k; P.push(X, Y, Z); let nx = X * .75 + x * .45, ny = (Y - .8) * .75 + y * .45, nz = Z * .75 + z * .45; const l = Math.hypot(nx, ny, nz) || 1; N.push(nx / l, ny / l, nz / l); T.push(1); } }
      if (trunk) { const g = new THREE.CylinderGeometry(.045, .07, .75, 5, 1, true).toNonIndexed(), p = g.attributes.position, q = g.attributes.normal; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i) + .3, p.getZ(i)); N.push(q.getX(i), q.getY(i), q.getZ(i)); T.push(0); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aL', new THREE.Float32BufferAttribute(T, 1)); return g; };
    this.treeHi = crown(this.mobile ? 5 : 9, this.mobile ? 0 : 1, true); this.treeLo = crown(this.mobile ? 1 : 3, 0, false); this.treeFar = crown(1, 0, false);
    const m = mat({ color: '#fff' }, { key: 'tree', vhead: 'attribute float aL; varying float vY, vLf; varying vec3 vNW;\n', vert: 'vY = position.y; vLf = aL; vNW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);',
      head: `varying float vY, vLf; varying vec3 vNW; vec3 tL; float h31(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
        float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + 1.0), f.x), f.y), f.z); }`,
      color: PLAIN() ? 'if (vLf < .5) diffuseColor.rgb *= .45; else diffuseColor.rgb *= mix(.78, 1.08, smoothstep(.15, 1.95, vY));' : `{ vec2 l = lampAt(vW.xz); tL = lampCol(l.y) * l.x; float L = length(vW - cameraPosition), far = smoothstep(350.0, 1100.0, L); vec3 v = (vW - cameraPosition) / L; float n = .5;
        if (far < 1.0) { n = mix(n3(vW * 1.5) * .45 + n3(vW * 3.7) * .55, .5, far); float gz = 1.0 - abs(dot(v, vNW)); if (vLf > .5 && n < (gz * gz * .62 - .04) * (1.0 - far)) discard; }
        if (vLf < .5) diffuseColor.rgb = vec3(.09, .07, .05); else { diffuseColor.rgb *= mix(.40, 1.15, smoothstep(.15, 1.95, vY)) * (.50 + 1.0 * smoothstep(.2, .8, n)); float b = pow(max(dot(v, uSunDir), 0.0), 3.0); diffuseColor.rgb *= 1.0 + b * 1.3; } }`, emit: PLAIN() ? '' : 'totalEmissiveRadiance += diffuseColor.rgb * tL * uLampK * mix(1.3, .12, smoothstep(.0, 1.3, vY));' });
    const by = new Map(), hs = (i) => { let x = (i + 1) * 668265263; x = (x ^ (x >>> 13)) * 1274126177; return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
    for (let i = 0; i < n; i++) { const x = d[i * 3] / 2, z = d[i * 3 + 1] / 2; if (this.mobile && i % 2) continue; if (skip && skip(x, z)) continue; const k = Math.floor(x / 500) + ',' + Math.floor(z / 500); if (!by.has(k)) by.set(k, []); by.get(k).push([x, z, d[i * 3 + 2], i]); }
    this.treeTiles = []; const M = new THREE.Matrix4(), c = new THREE.Color(), hsl = {};
    for (const L of by.values()) { const o = new THREE.InstancedMesh(this.treeLo, m, L.length); let cx = 0, cz = 0, cy = 0;
      L.forEach(([x, z, k, i], j) => { const r = (k ? 3.5 : 2.6) + 2.1 * hs(i), a = hs(i * 3) * 6.28, y = this.h(x, z), s = Math.sin(a) * r, q = Math.cos(a) * r, h = r * (1.15 + .45 * hs(i * 7)); M.set(q, 0, s, x, 0, h, 0, y + .3, -s, 0, q, z, 0, 0, 0, 1); o.setMatrixAt(j, M); c.copy(pal[Math.floor(hs(i * 5) ** (this.cfg.treeBias || 1) * pal.length)]); c.getHSL(hsl); c.setHSL(hsl.h + (hs(i * 13) - .5) * .03, hsl.s, hsl.l * (.85 + .3 * hs(i * 17))); o.setColorAt(j, c); cx += x / L.length; cz += z / L.length; cy = y; });
      o.computeBoundingSphere(); o.castShadow = true; o.receiveShadow = true; this.scene.add(o); this.treeTiles.push({ o, c: new THREE.Vector3(cx, cy, cz), n: 1 }); }
  }
  /* ── traffic: head and tail lights on the main streets that are open ── */
  traffic(course) {
    const T = this.W.traffic, cars = [], close = (x, z) => { for (let i = 0; i < course.n; i += 12) if (Math.abs(course.P[i * 2] - x) < 70 && Math.abs(course.P[i * 2 + 1] - z) < 70) return true; return false; }; const w = this.W.win;
    for (const p of T) { const L = [0]; let ok = 0, m = 0; for (let i = 2; i < p.length; i += 2) L.push(L[L.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1])); for (let i = 0; i < p.length; i += 2) { m++; if (p[i] > w[0] && p[i] < w[1] && p[i + 1] > w[2] && p[i + 1] < w[3] && !close(p[i], p[i + 1])) ok++; } if (ok < m) continue; const len = L[L.length - 1], n = Math.min(14, Math.round(len / 85)); for (let k = 0; k < n; k++) cars.push({ p, L, len, s: Math.random() * len, v: (9 + 5 * Math.random()) * (Math.random() < .5 ? 1 : -1), i: 0 }); }
    if (!cars.length) return; if (cars.length > 1500) cars.length = 1500; const n = cars.length, pos = new Float32Array(n * 3), dir = new Float32Array(n * 2), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aD', new THREE.BufferAttribute(dir, 2));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, uPx: { value: 1 } }, vertexShader: 'attribute vec2 aD; varying float vF; uniform float uPx; void main(){ vec4 v = viewMatrix * vec4(position, 1.0); vec3 c = normalize(cameraPosition - position); vF = dot(normalize(c.xz), aD); gl_Position = projectionMatrix * v; gl_PointSize = clamp(uPx * 5.2 / -v.z, 1.6, 14.0); }', fragmentShader: 'varying float vF; uniform float uLampK; void main(){ float d = length(gl_PointCoord - .5) * 2.0; float a = exp(-d * d * 4.0) * uLampK; vec3 c = mix(vec3(1.0, .08, .03) * 1.2, vec3(1.0, .93, .8) * 2.4, smoothstep(-.1, .25, vF)); gl_FragColor = vec4(c * a, 1.0); }' });
    const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 6; this.scene.add(o); this.trafficMat = m;
    this.drive = (dt) => { o.visible = U.uLampK.value > .05; if (!o.visible) return; for (let k = 0; k < n; k++) { const c = cars[k]; c.s += c.v * dt; if (c.s > c.len) c.s -= c.len; if (c.s < 0) c.s += c.len; while (c.i < c.L.length - 2 && c.L[c.i + 1] < c.s) c.i++; while (c.i > 0 && c.L[c.i] > c.s) c.i--; const i = c.i * 2, l = Math.max(.1, c.L[c.i + 1] - c.L[c.i]), f = (c.s - c.L[c.i]) / l, sg = Math.sign(c.v), dx = (c.p[i + 2] - c.p[i]) / l * sg, dz = (c.p[i + 3] - c.p[i + 1]) / l * sg, x = lerp(c.p[i], c.p[i + 2], f) - dz * 2.8, z = lerp(c.p[i + 1], c.p[i + 3], f) + dx * 2.8; pos[k * 3] = x; pos[k * 3 + 1] = this.h(x, z) + 1.6; pos[k * 3 + 2] = z; dir[k * 2] = dx; dir[k * 2 + 1] = dz; } g.attributes.position.needsUpdate = g.attributes.aD.needsUpdate = true; };
  }
}
