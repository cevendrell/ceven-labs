/* Engine 3, landscapes (22 Dec 2026): for races where the country is the attraction. A world with "photo" in world.json gets a real aerial or satellite
   photograph draped over measured terrain, a normal map worked out from the heights, and real mountain shadows: a small pass marches from every point
   towards the sun over the height field, and all materials read the result. City races never load this. */
import * as THREE from 'three';
import { U } from './light.js?v=cc70a7b7';
const half = (H, mid) => { const o = new Uint16Array(H.length); for (let i = 0; i < o.length; i++) o[i] = THREE.DataUtils.toHalfFloat(H[i] - mid); return o; };
export function heightTex(H, nx, nz, mid) { const t = new THREE.DataTexture(half(H, mid), nx, nz, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; }
/* x and z of the normal in r and g, openness to the sky in b (valleys and gullies get less of it) */
export function normalTex(H, nx, nz, s, EX, aniso) {
  const n = nx * nz, o = new Uint8Array(n * 4), q = 6, bx = Math.ceil(nx / q), bz = Math.ceil(nz / q); let B = new Float32Array(bx * bz);
  for (let j = 0; j < bz; j++) for (let i = 0; i < bx; i++) B[j * bx + i] = H[Math.min(nz - 1, j * q) * nx + Math.min(nx - 1, i * q)];
  const r = Math.max(2, Math.round(520 / (s * q)));
  for (let k = 0; k < 2; k++) for (const [d, len, w] of [[1, bx, bz], [bx, bz, bx]]) {
    const C = new Float32Array(B.length);
    for (let a = 0; a < w; a++) { const o0 = d === 1 ? a * bx : a; let sum = 0, c = 0; for (let i = -r; i < len; i++) { if (i + r < len) { sum += B[o0 + (i + r) * d]; c++; } if (i - r - 1 >= 0) { sum -= B[o0 + (i - r - 1) * d]; c--; } if (i >= 0) C[o0 + i * d] = sum / c; } }
    B = C;
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, a = H[k - (i ? 1 : 0)], b = H[k + (i < nx - 1 ? 1 : 0)], c = H[k - (j ? nx : 0)], e = H[k + (j < nz - 1 ? nx : 0)], dx = (a - b) * EX, dz = (c - e) * EX, L = Math.hypot(dx, 2 * s, dz);
    o[k * 4] = 127.5 + 127 * dx / L; o[k * 4 + 1] = 127.5 + 127 * dz / L; const w = B[Math.min(bz - 1, j / q | 0) * bx + Math.min(bx - 1, i / q | 0)] - H[k]; o[k * 4 + 2] = 255 * Math.max(.45, Math.min(1, 1 - w / 620)); o[k * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(o, nx, nz, THREE.RGBAFormat, THREE.UnsignedByteType); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t;
}
export class SunMap {
  constructor(W, EX, mobile) {
    const mid = (W.hmin + W.hmax) / 2, w = W.win[1] - W.win[0], d = W.win[3] - W.win[2], px = mobile ? 768 : 1536, k = px / Math.max(w, d), R = (a, b) => new THREE.WebGLRenderTarget(a, b, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.a = R(Math.round(w * k), Math.round(d * k)); this.b = R(mobile ? 512 : 1024, mobile ? 512 : 1024); this.dir = new THREE.Vector3(); this.W = W; U.uSunW.value = this.a.texture; U.uSunF.value = this.b.texture;
    this.m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uSunDir: U.uSunDir, uWin: U.uWin, uFarR: U.uFarR, tH: { value: heightTex(W.H, W.nx, W.nz, mid) }, tF: { value: heightTex(W.FH, W.far_n, W.far_n, mid) }, uBox: { value: new THREE.Vector4() }, uTop: { value: (W.top || W.hmax) - mid }, uEX: { value: EX } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `varying vec2 vUv; uniform vec3 uSunDir; uniform vec4 uWin, uBox; uniform float uFarR, uTop, uEX; uniform sampler2D tH, tF;
        float hh(vec2 p){ vec2 g = (p - uWin.xy) / uWin.zw; vec2 e = min(g, 1.0 - g); return min(e.x, e.y) > .001 ? texture2D(tH, g).r : texture2D(tF, p / (2.0 * uFarR) + .5).r; }
        void main(){ vec2 p = uBox.xy + vUv * uBox.zw, d = normalize(uSunDir.xz); float k = max(uSunDir.y, .012) / max(length(uSunDir.xz), .01) / uEX, h0 = hh(p) + 3.0, t = 0.0, s = ${mobile ? '34.0' : '22.0'}, v = 1.0;
          for (int i = 0; i < ${mobile ? 48 : 76}; i++) { t += s; s *= ${mobile ? '1.10' : '1.066'}; vec2 q = p + d * t; float y = h0 + t * k; if (y > uTop || max(abs(q.x), abs(q.y)) > uFarR) break; v = min(v, .5 + (y - hh(q)) / (6.0 + t * .022)); if (v <= 0.0) break; }
          gl_FragColor = vec4(vec3(clamp(v, 0.0, 1.0)), 1.0); }` });
    this.s = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m); q.frustumCulled = false; this.s.add(q); this.c = new THREE.Camera();
  }
  update(R) {              // only when the sun has moved
    if (this.dir.distanceTo(U.uSunDir.value) < .0022) return; this.dir.copy(U.uSunDir.value); const t = R.getRenderTarget(), nu = R.shadowMap.needsUpdate, w = this.W.win, F = this.W.far; R.shadowMap.needsUpdate = false;
    for (const [r, b] of [[this.a, [w[0], w[2], w[1] - w[0], w[3] - w[2]]], [this.b, [-F, -F, 2 * F, 2 * F]]]) { this.m.uniforms.uBox.value.set(...b); R.setRenderTarget(r); R.render(this.s, this.c); } R.setRenderTarget(t); R.shadowMap.needsUpdate = nu;
  }
}
/* the ground. cfg.land: { gain, sat, warm: [r, g, b], rock, snow: { snow, earth, at, soft, k } (makes a coarse satellite picture crisp close by), ice: { hi, lo } } */
export const HEAD = `uniform sampler2D uPhoto, uNrm, uPhotoF, uNrmF; uniform vec3 cWarm, cRock, cSnow, cEarth, cIceHi, cIceLo; uniform vec4 uSnow; uniform float uGain, uSat, uIceOn; vec3 gN; float gWater, gIce, gOpen;
  vec3 pic(vec3 s){ vec3 c = pow(s, vec3(2.2)); float l = dot(c, vec3(.2126, .7152, .0722)); return max(mix(vec3(l), c, uSat), 0.0) * cWarm * uGain; }
  vec3 nrm(vec3 t){ vec2 q = (t.rg * 255.0 - 127.5) / 127.0; return vec3(q.x, sqrt(max(1.0 - dot(q, q), .0004)), q.y); }
  float fb(vec2 p){ return vn(p) * .5 + vn(p * 2.13 + 7.0) * .3 + vn(p * 4.4 + 19.0) * .2; }
  vec3 farPic(vec2 p){ vec2 g = p / (2.0 * uFarR) + .5; vec3 m = texture2D(uFar, g).rgb, t = texture2D(uNrmF, g).rgb; gN = nrm(t); gOpen = t.b; gWater = smoothstep(.35, .65, m.b); gIce = smoothstep(.35, .65, m.g) * uIceOn; return pic(texture2D(uPhotoF, g).rgb); }`;
export const COLOR = `{ vec2 g = (vW.xz - uWin.xy) / uWin.zw; float L = length(vW - cameraPosition), nearK = 1.0 - smoothstep(500.0, 3800.0, L); vec2 e = min(g, 1.0 - g) * uWin.zw; float ed = smoothstep(80.0, 760.0, min(e.x, e.y));
  vec3 fc = farPic(vW.xz), fN = gN; float fO = gOpen, fw = gWater, fi = gIce;
  vec3 m = texture2D(uMask, g).rgb, t = texture2D(uNrm, g).rgb; vec2 tx = fwidth(g) * vec2(textureSize(uMask, 0)); float w = mix(.13, .5, clamp(max(tx.x, tx.y) * .8 - .35, 0.0, 1.0));
  gWater = mix(fw, smoothstep(.5 - w, .5 + w, m.b), ed); gIce = mix(fi, smoothstep(.35, .65, m.g) * uIceOn, ed); gN = normalize(mix(fN, nrm(t), ed)); gOpen = mix(fO, t.b, ed);
  vec3 c = pic(texture2D(uPhoto, g).rgb); float lum = dot(c, vec3(.2126, .7152, .0722)), dry = 1.0 - gWater;
  if (uSnow.w > .001) { float n = fb(vW.xz * .085) * .55 + mix(.5, fb(vW.xz * .55 + 3.0), 1.0 - smoothstep(260.0, 900.0, L)) * .45, s = smoothstep(uSnow.x - uSnow.y, uSnow.x + uSnow.y, lum + (n - .5) * uSnow.z + (gN.y - .97) * .8); vec3 q = mix(cEarth * (.55 + .9 * mix(vn(vW.xz * .09) * .5 + .25, vn(vW.xz * 1.7), 1.0 - smoothstep(50.0, 240.0, L))), cSnow * (.90 + .14 * vn(vW.xz * vec2(.05, .19))), s); c = mix(c, q, uSnow.w * (1.0 - smoothstep(900.0, 6500.0, L)) * dry * (1.0 - gIce)); }
  else { float n = vn(vW.xz * .9) * .5 + vn(vW.xz * .27) * .5; c *= 1.0 + (n - .5) * .55 * nearK * dry; }
  float st = smoothstep(.60, .36, gN.y) * dry * (1.0 - gIce) * ed;      // cliffs: a photo taken from above smears there
  if (st > .01) { vec3 b = pic(textureLod(uPhoto, g, 4.0).rgb); float y = vW.y + 9.0 * vn(vW.xz * .02), r = vn(vec2(y * .11, 3.0)) * .5 + vn(vec2(y * .37, dot(vW.xz, vec2(.03, .021)))) * .3 + vn(vec2(dot(vW.xz, vec2(.13, -.11)), y * .035)) * .5; r = mix(r, .60, smoothstep(1200.0, 5200.0, L)); c = mix(c, mix(b, cRock, .62) * (.45 + .85 * r), st * .78); }
  if (gIce > .01) { float sl = 1.0 - gN.y, n = fb(vW.xz * .02), cr = vn(vec2(dot(vW.xz, vec2(.045, .012)), dot(vW.xz, vec2(-.004, .016)))); vec3 q = mix(cIceHi, cIceLo, clamp(smoothstep(.02, .30, sl) * .85 + smoothstep(.55, .9, cr) * .45 * nearK, 0.0, 1.0)); c = mix(c, mix(c, q * (.8 + .4 * n), .62), gIce); }
  c = mix(fc, c, ed); c *= .62 + .38 * gOpen; if (gWater > .5) gN = vec3(0.0, 1.0, 0.0); c = mix(c, c * .62, gWater); diffuseColor.rgb = c; }`;
export const FARCOL = `{ vec2 g = (vW.xz - uWin.xy) / uWin.zw; if (g.x > .004 && g.x < .996 && g.y > .004 && g.y < .996) discard; vec3 c = farPic(vW.xz); if (gIce > .01) c = mix(c, mix(cIceHi, cIceLo, smoothstep(.03, .3, 1.0 - gN.y)), .35 * gIce); c *= .62 + .38 * gOpen; if (gWater > .5) { gN = vec3(0.0, 1.0, 0.0); c *= .62; } diffuseColor.rgb = c; }`;
/* the world ends in the air, not at an edge */
export const RIM = `{ float q = smoothstep(.70, .97, length(vW.xz) / uFarR); vec3 d = normalize(vW - cameraPosition); outgoingLight = mix(outgoingLight, skyCol(normalize(vec3(d.x, max(d.y, .015), d.z))), q); }`;
export const ICE = `if (gIce > .02) { vec3 v = normalize(vW - cameraPosition), R = reflect(v, gN); float F = .04 + .5 * pow(clamp(1.0 - dot(-v, gN), 0.0, 1.0), 4.0); outgoingLight = mix(outgoingLight, skyCol(vec3(R.x, abs(R.y), R.z)), F * gIce * .55); }\n`;
/* conifers: tiers of drooping branches, unit height 2 */
export function conifer(tiers, sides, trunk) {
  const P = [], N = [], T = [], tri = (...q) => { for (const p of q) { P.push(...p); const l = Math.hypot(p[0], p[2]) || 1; N.push(p[0] / l * .86, .5, p[2] / l * .86); T.push(1); } };
  for (let k = 0; k < tiers; k++) {
    const f = k / tiers, y0 = .16 + 1.70 * f ** .92, y1 = Math.min(2, y0 + (1.95 / tiers) * 1.35 + .10), r = (1 - f) ** .85 * .96 + .10;
    const at = (i) => { const q = i % sides, a = (q + k * .37) / sides * 2 * Math.PI, rr = r * (1 - .20 * (q & 1) - .10 * Math.abs(Math.sin(q * 5.3 + k * 2.1))); return [Math.cos(a) * rr, y0 - .10 * r * (1 - (q & 1)), Math.sin(a) * rr]; };
    for (let i = 0; i < sides; i++) tri(at(i + 1), at(i), [0, y1, 0]);
  }
  if (trunk) { const g = new THREE.CylinderGeometry(.05, .08, .4, 5, 1, true).toNonIndexed(), p = g.attributes.position, q = g.attributes.normal; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i) + .15, p.getZ(i)); N.push(q.getX(i), q.getY(i), q.getZ(i)); T.push(0); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aL', new THREE.Float32BufferAttribute(T, 1)); return g;
}
/* the camera may not look through a mountain: the least angle above the horizon from which the target can still be seen */
export function clearEl(p, h) { const ca = Math.cos(p.az), sa = Math.sin(p.az), D = p.dist * Math.cos(p.el); let m = p.el; for (let i = 1; i <= 14; i++) { const f = (i / 14) ** 1.4, r = D * f; m = Math.max(m, Math.atan2(h(p.x + ca * r, p.z + sa * r) + 10 * Math.min(1, r / 160) + Math.min(.08 * D, 120) * f - p.y, r)); } return m; }
