/* Reykjavik's own effects (27 Dec 2026): surface maps made from noise, light from the photographed sky, a planar mirror for the water. */
import * as THREE from 'three';
import { U, SKY } from './light.js?v=418f05aa';
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
export class Quad { constructor() { this.s = new THREE.Scene(); this.c = new THREE.Camera(); this.m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.m.frustumCulled = false; this.s.add(this.m); } draw(R, mat, rt, layer) { this.m.material = mat; R.setRenderTarget(rt); R.render(this.s, this.c); } }
export const pass = (fs, un, o = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vUv;\n' + fs, uniforms: un, depthTest: false, depthWrite: false, ...o });
const blank = (r = 0, g = 0, b = 0, a = 255) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.needsUpdate = true; return t; };
/* ── surface maps: normal in r and g, roughness in b, tone in a. Layers: 0 cast concrete, 1 asphalt, 2 grass, 3 boulders, 4 corrugated iron, 5 waves, 6 shell-sand plaster */
export function surfaces(R, size) {
  const N = 7, rt = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false }), q = new Quad(), out = new Uint8Array(size * size * 4 * N), buf = new Uint8Array(size * size * 4), un = { L: { value: 0 }, uS: { value: size } };
  const m = pass(`uniform float L, uS;
    float h(vec2 p){ p = fract(p * vec2(.1031, .1030) + L * .017); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
    vec2 h2(vec2 p){ return vec2(h(p), h(p + 71.7)); }
    float v(vec2 p, vec2 P){ vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); return mix(mix(h(mod(i, P)), h(mod(i + vec2(1, 0), P)), f.x), mix(h(mod(i + vec2(0, 1), P)), h(mod(i + 1.0, P)), f.x), f.y); }
    float fb(vec2 u, vec2 P, float g){ float a = 0.0, k = 1.0, s = 0.0; for (int i = 0; i < 5; i++) { a += k * v(u * P, P); s += k; P *= 2.0; k *= g; } return a / s; }
    vec2 wor(vec2 u, float P){ vec2 p = u * P, i = floor(p), f = fract(p); float a = 9.0, b = 9.0; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 o = vec2(x, y), q = o + h2(mod(i + o, vec2(P))) * .9 + .05 - f; float d = dot(q, q); if (d < a) { b = a; a = d; } else b = min(b, d); } return sqrt(vec2(a, b)); }
    float H(vec2 u){ u = fract(u);
      if (L < .5) { vec2 w = wor(u, 46.0); return fb(u, vec2(6.0), .55) * .7 - smoothstep(.22, .02, w.x) * .22 * step(.62, v(u * 23.0, vec2(23.0))); }
      if (L < 1.5) { vec2 w = wor(u, 72.0); return (1.0 - w.x) * .42 + fb(u, vec2(12.0), .6) * .35; }
      if (L < 2.5) return fb(u, vec2(26.0, 18.0), .78) * .75 + v(u * vec2(120.0, 76.0), vec2(120.0, 76.0)) * .3;
      if (L < 3.5) { vec2 w = wor(u, 8.0), w2 = wor(u + .37, 19.0); float a = sqrt(max(0.0, 1.0 - w.x * w.x * 1.25)) * smoothstep(.0, .22, w.y - w.x), b = sqrt(max(0.0, 1.0 - w2.x * w2.x * 1.3)) * .45; return max(a, b) + fb(u, vec2(24.0), .6) * .16; }
      if (L < 4.5) return .5 + .5 * cos(u.x * 6.2831853 * 8.0) + fb(u, vec2(9.0, 5.0), .5) * .12;
      if (L < 5.5) { float a = 0.0; vec2 d = vec2(3.0, 2.0); float ph = fb(u, vec2(3.0), .5) * 5.0; a += (1.0 - abs(sin((u.x * 5.0 + u.y * 2.0) * 3.14159265 + ph))) * .5; a += (1.0 - abs(sin((u.x * 11.0 - u.y * 6.0) * 3.14159265 + ph * 1.7))) * .3; return a + fb(u, vec2(10.0, 8.0), .62) * .7; }
      return fb(u, vec2(60.0), .8) * .8 + fb(u, vec2(5.0), .5) * .3; }
    void main(){ float e = 1.0 / uS, a = H(vUv), dx = H(vUv + vec2(e, 0.0)) - H(vUv - vec2(e, 0.0)), dy = H(vUv + vec2(0.0, e)) - H(vUv - vec2(0.0, e)), k = L < .5 ? 5.0 : L < 1.5 ? 3.4 : L < 2.5 ? 3.2 : L < 3.5 ? 7.0 : L < 4.5 ? 7.0 : L < 5.5 ? 9.0 : 2.4; vec3 n = normalize(vec3(-dx * k * uS / 512.0 * 1.0, -dy * k * uS / 512.0, 1.0));
      float c = L < 3.5 && L > 2.5 ? a * .8 : L < 4.5 && L > 3.5 ? .5 + (fb(vUv, vec2(3.0, 14.0), .6) - .5) * 1.2 : .5 + (a - .45) * (L < .5 ? 1.0 : .9); float r = L < .5 ? .62 - c * .25 : L < 1.5 ? .35 + c * .4 : L < 4.5 && L > 3.5 ? .2 + .6 * fb(vUv, vec2(7.0), .6) : .5 + (c - .5) * .3; gl_FragColor = vec4(n.xy * .5 + .5, r, clamp(c, 0.0, 1.0)); }`, un);
  for (let i = 0; i < N; i++) { un.L.value = i; q.draw(R, m, rt); R.readRenderTargetPixels(rt, 0, 0, size, size, buf); out.set(buf, i * buf.length); } R.setRenderTarget(null); rt.dispose(); m.dispose();
  const t = new THREE.DataArrayTexture(out, size, size, N); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
/* ── image light: the photographed sky, turned to the race's sun, becomes the light in every shadow and the picture in every pane of glass */
export class Env {
  constructor(R, scene) { this.R = R; this.scene = scene; this.q = new Quad(); this.p = new THREE.PMREMGenerator(R); this.key = null; this.rt = new THREE.WebGLRenderTarget(512, 256, { type: THREE.HalfFloatType, depthBuffer: false }); this.rt.texture.mapping = THREE.EquirectangularReflectionMapping; this.rt.texture.wrapS = THREE.RepeatWrapping;
    this.m = pass(`${SKY} uniform float uE; void main(){ float p = (vUv.x - .5) * 6.2831853, t = (vUv.y - .5) * 3.14159265; vec3 d = vec3(cos(p) * cos(t), sin(t), sin(p) * cos(t)); vec3 c = min(hdri(vec3(d.x, max(d.y, .0), d.z), 2.0), vec3(5.0)); vec3 g = vec3(.105, .112, .108) * (1.0 + .5 * uSunDir.y); c = mix(g, c, smoothstep(-.04, .02, d.y)); gl_FragColor = vec4(c * uE, 1.0); }`, { ...U, uE: { value: 1 } });
    U.uSky.value = blank(150, 160, 180); this.update(true); }
  update(force) { const s = U.uSkyR.value, k = [Math.atan2(s.y, s.x), s.w]; if (!force && this.key && Math.abs(k[0] - this.key[0]) < .035 && Math.abs(k[1] - this.key[1]) < .05) return; this.key = k; const old = this.R.getRenderTarget(), nu = this.R.shadowMap.needsUpdate; this.R.shadowMap.needsUpdate = false; this.q.draw(this.R, this.m, this.rt); this.out = this.p.fromEquirectangular(this.rt.texture, this.out); this.scene.environment = this.out.texture; this.R.setRenderTarget(old); this.R.shadowMap.needsUpdate = nu; }
  dispose() { this.rt.dispose(); this.out?.dispose(); this.p.dispose(); }
}
/* ── the water's mirror: the scene once more, seen from below the surface */
export class Mirror {
  constructor(R, scene, k) { this.R = R; this.scene = scene; this.k = k; this.rt = new THREE.WebGLRenderTarget(64, 64, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.c = new THREE.PerspectiveCamera(); this.none = blank(); U.uRefl.value = this.none; this.hide = []; this.n = 0; this.pl = new THREE.Plane(); this.q = new THREE.Vector4(); this.cp = new THREE.Vector4(); }
  size(w, h, pr) { this.rt.setSize(Math.max(64, Math.round(w * pr * this.k)), Math.max(64, Math.round(h * pr * this.k))); }
  render(cam, y, on) {
    const K = U.uRefK.value; if (!on) { K.x = 0; return; } const v = this.c, V = (a, b, c) => new THREE.Vector3(a, b, c), e = V().setFromMatrixPosition(cam.matrixWorld); if (e.y < y + 1) { K.x = 0; return; }
    const rot = new THREE.Matrix4().extractRotation(cam.matrixWorld), f = V(0, 0, -1).applyMatrix4(rot), u = V(0, 1, 0).applyMatrix4(rot); v.position.set(e.x, 2 * y - e.y, e.z); v.up.set(u.x, -u.y, u.z).negate(); const t = V(f.x, -f.y, f.z).add(v.position); v.up.negate(); v.lookAt(t); v.near = cam.near; v.far = cam.far; v.updateMatrixWorld(); v.projectionMatrix.copy(cam.projectionMatrix);
    // turn the view so left and right agree with the way the texture is read back (uRefM projects the same point through this camera)
    U.uRefM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    this.pl.setFromNormalAndCoplanarPoint(V(0, 1, 0), V(0, y + .02, 0)).applyMatrix4(v.matrixWorldInverse); const c = this.cp.set(this.pl.normal.x, this.pl.normal.y, this.pl.normal.z, this.pl.constant), p = v.projectionMatrix, E = p.elements, q = this.q; q.x = (Math.sign(c.x) + E[8]) / E[0]; q.y = (Math.sign(c.y) + E[9]) / E[5]; q.z = -1; q.w = (1 + E[10]) / E[14]; c.multiplyScalar(2 / c.dot(q)); E[2] = c.x; E[6] = c.y; E[10] = c.z + 1; E[14] = c.w; v.projectionMatrixInverse.copy(p).invert();
    const R = this.R, nu = R.shadowMap.needsUpdate, old = R.getRenderTarget(), H = this.hide.filter((o) => o && o.visible); for (const t of this.far || []) { if (t.d > 600 && t.o.visible) H.push(t.o); if (t.s.visible) H.push(t.s); } for (const o of H) o.visible = false; R.shadowMap.needsUpdate = false; U.uRefl.value = this.none; K.x = 0; R.setRenderTarget(this.rt); R.clear(); R.render(this.scene, v); R.setRenderTarget(old); for (const o of H) o.visible = true; R.shadowMap.needsUpdate = nu; U.uRefl.value = this.rt.texture; K.y = y; K.x = 1;
  }
}
