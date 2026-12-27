/* REYKJAVIK'S OWN COPY of engine 3 (27 Dec 2026): physical materials, HDRI sky and image light, soft shadows, cloud shadows, light through leaves and grass. The shared template is untouched. */
/* Engine 3, light: one light model for every hour. The sun stands where it really stands at that place, date and minute;
   its height decides the colour of the sun, the sky, the haze, and how far the city's own light has come on. */
import * as THREE from 'three';
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const col = (h) => new THREE.Color(h);
export const U = {            // uniforms shared by every material
  uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunGlow: { value: col('#000') }, uZen: { value: col('#5a92cf') }, uHor: { value: col('#d4e3ee') }, uFog: { value: 2e-5 }, uMist: { value: 0 }, uMistH: { value: 60 }, uBase: { value: 0 },
  uNight: { value: 0 }, uLampK: { value: 0 }, uTime: { value: 0 }, uStars: { value: 0 }, uFocus: { value: new THREE.Vector4(0, 0, 1, 0) }, uFocId: { value: 0 }, uFocB: { value: -1 }, uMute: { value: new THREE.Vector4(.5, .5, .5, .3) }, uMuteD: { value: .7 }, uMuteW: { value: 0 }, uTint: { value: 0 }, uDuo: { value: 0 }, uT0: { value: col('#000') }, uT1: { value: col('#888') }, uT2: { value: col('#fff') }, uFlat: { value: 0 },
  uSky: { value: null }, uSkyR: { value: new THREE.Vector4(1, 0, 1, 1.4) }, uDet: { value: null }, uRefl: { value: null }, uRefM: { value: new THREE.Matrix4() }, uRefK: { value: new THREE.Vector4(0, 0, 0, 0) }, uTone: { value: null }, uPond: { value: new THREE.Vector4(0, 0, -1, 0) }, uCloud: { value: .42 },
  uMask: { value: null }, uLight: { value: null }, uFar: { value: null }, uWin: { value: new THREE.Vector4(0, 0, 1, 1) }, uFarR: { value: 17000 },
  uPhoto: { value: null }, uPhotoF: { value: null }, uNrm: { value: null }, uNrmF: { value: null }, uSunW: { value: null }, uSunF: { value: null },      // landscapes (land.js)
};
export let LAND = false; export const setLand = (v) => { LAND = v; };
/* sun height and azimuth (degrees; azimuth from north, clockwise) for a UTC date at lat, lon: the usual low-precision almanac */
export function sunAt(date, lat, lon) {
  const r = Math.PI / 180, d = date / 864e5 - 10957.5, g = (357.529 + .98560028 * d) * r, q = 280.459 + .98564736 * d, l = (q + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * r, e = 23.439 * r;
  const ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)), de = Math.asin(Math.sin(e) * Math.sin(l)), st = ((18.697374558 + 24.06570982441908 * d) % 24) * 15 * r + lon * r, h = st - ra, p = lat * r;
  const el = Math.asin(Math.sin(p) * Math.sin(de) + Math.cos(p) * Math.cos(de) * Math.cos(h)), az = Math.atan2(-Math.sin(h), Math.tan(de) * Math.cos(p) - Math.sin(p) * Math.cos(h));
  return { el: el / r, az: ((az / r) + 360) % 360 };
}
// sun height: sun strength, sun colour, sky light, sky-light colour, ground bounce, zenith, horizon, glow round the sun, haze x1e-5, city light 0..1, exposure
const KEYS = [
  [-18, 0, '#ff8a50', .42, '#5f78b8', '#0b0c14', '#04060f', '#141a30', '#000000', 2.6, 1, 1.12],
  [-9, 0, '#ff8a50', .62, '#6b84c6', '#10111c', '#0a1230', '#2a3358', '#0a0503', 2.8, 1, 1.1],
  [-5, 0, '#ff7a45', .95, '#7b8fd0', '#1a1822', '#16275a', '#6a6590', '#3a1a10', 3.0, .94, 1.04],
  [-1.5, .4, '#ff7038', 1.75, '#9aa6d6', '#3a3234', '#2f4c8c', '#d48a72', '#7a3416', 3.4, .7, 1.14],
  [2, 3.2, '#ff9a55', 2.2, '#adb8dc', '#6e5a4b', '#4f78b4', '#f2b98c', '#8a4a20', 3.6, .28, 1.2],
  [6, 4.6, '#ffbe82', 2.05, '#b4c6e2', '#8a7660', '#6394cc', '#efd9c0', '#70481f', 2.9, .05, 1.12],
  [13, 4.6, '#ffdfb8', 1.8, '#b9d0ea', '#8c7d68', '#5f9ad8', '#dfe4e4', '#4a3820', 2.6, 0, 1.04],
  [25, 5.0, '#fff2de', 1.85, '#c0d8f0', '#988c78', '#4f8fd6', '#dce8f0', '#2c2618', 2.5, 0, 1.0],
  [60, 5.3, '#fffaf0', 1.9, '#c8def4', '#a09482', '#3f80cc', '#d2e4f1', '#1a1812', 2.1, 0, .96],
].map((k) => k.map((v) => (typeof v === 'string' ? col(v) : v)));
/* the look: 'real' (the city as it is), 'tint' (real light; at a highlight everything else turns into the brand's colour; k > 0 pulls the whole city towards it too) or 'model' (a clean model in the brand's colours,
   on the page's own background). look: { kind, tint: { k, dark, mid, light }, bg, wall, roof, sun: { el, az, k, sky }, haze, mute: { color, mix, dim } } */
export let LOOK_ = { kind: 'real' };
export function setLook(l = {}) {
  LOOK_ = { kind: 'real', ...l }; const m = { ...(LOOK_.kind === 'model' ? { color: LOOK_.bg, mix: .55, dim: .92 } : { color: '#9aa0a8', mix: .22, dim: .84 }), ...l.mute }, c = col(m.color); U.uMute.value.set(c.r, c.g, c.b, m.mix); U.uMuteD.value = m.dim;
  U.uFlat.value = LOOK_.kind === 'model' ? 1 : 0; if (LOOK_.kind === 'tint') { const t = l.tint; U.uTint.value = t.k || 0; U.uDuo.value = 1; U.uT0.value.set(t.dark); U.uT1.value.set(t.mid); U.uT2.value.set(t.light); }
}
const duo = (c, k) => { const l = c.r * .2126 + c.g * .7152 + c.b * .0722, t = 1 - Math.exp(-l * 1.5), a = t < .5 ? U.uT0.value.clone().lerp(U.uT1.value, t * 2) : U.uT1.value.clone().lerp(U.uT2.value, t * 2 - 1); return c.lerp(a, k); };
export const state = { el: 40, az: 180, exposure: 1, night: 0 };
export class Rig {
  constructor(scene, cfg, mobile) {
    this.cfg = cfg; this.sun = new THREE.DirectionalLight('#fff', 1); this.hemi = new THREE.HemisphereLight('#fff', '#888', 1); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(mobile ? 2048 : 4096, mobile ? 2048 : 4096); this.sun.shadow.bias = -.0005; this.sun.shadow.radius = 2.2; this.mobile = mobile; this.sun.target = new THREE.Object3D(); scene.add(this.sun, this.sun.target, this.hemi);
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { ...U }, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 vD; uniform float uStars, uTime, uFlat; ${SKY}
        float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h3(vec3(i, 1.0)), h3(vec3(i + vec2(1, 0), 1.0)), f.x), mix(h3(vec3(i + vec2(0, 1), 1.0)), h3(vec3(i + 1.0, 1.0)), f.x), f.y); }
        void main(){ vec3 d = normalize(vD); vec3 c = min(hdri(vec3(d.x, max(d.y, .0), d.z), 0.0), vec3(9.0)); c = mix(airCol(d), c, smoothstep(-.004, .075, d.y)); gl_FragColor = vec4(c, 1.0); }` });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), m); this.sky.frustumCulled = false; this.sky.renderOrder = -10; scene.add(this.sky);
  }
  /* date: a JS time (UTC) ; moon: {az, el} for the night's key light */
  set(date) {
    if (LOOK_.kind === 'model') {                          // one steady studio light: the colours stay the brand's, whatever the hour
      const S = { el: 48, az: 232, k: 2.35, sky: 1.55, ...LOOK_.sun }, e = S.el * Math.PI / 180, z = S.az * Math.PI / 180; this.dir ||= new THREE.Vector3(); this.dir.set(Math.sin(z) * Math.cos(e), Math.sin(e), -Math.cos(z) * Math.cos(e)); U.uSunDir.value.copy(this.dir);
      this.sun.intensity = S.k; this.sun.color.set('#fff8ee'); this.hemi.intensity = S.sky; this.hemi.color.set('#f4f8ff'); this.hemi.groundColor.set('#b9bfca'); U.uZen.value.set(LOOK_.bg); U.uHor.value.set(LOOK_.bg); U.uSunGlow.value.set('#000'); U.uFog.value = 2.6e-5 * (LOOK_.haze || 1);
      U.uNight.value = U.uLampK.value = U.uStars.value = U.uMist.value = 0; state.el = S.el; state.az = S.az; state.exposure = 1; state.night = 0; return;
    }
    const c = this.cfg, s = sunAt(date, c.lat, c.lon), el = s.el + (c.lightBias || 0); let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] < el) i++;
    const a = KEYS[i], b = KEYS[i + 1], t = clamp((el - a[0]) / (b[0] - a[0]), 0, 1), n = (k) => lerp(a[k], b[k], t), m = (k, o) => o.copy(a[k]).lerp(b[k], t);
    const day = el > -3.2, e = Math.max(day ? el : c.moon.el, 1.6) * Math.PI / 180, z = (day ? s.az : c.moon.az) * Math.PI / 180;
    this.dir ||= new THREE.Vector3(); this.dir.set(Math.sin(z) * Math.cos(e), Math.sin(e), -Math.cos(z) * Math.cos(e));
    const er = Math.max(el, -4) * Math.PI / 180, zr = s.az * Math.PI / 180; U.uSunDir.value.set(Math.sin(zr) * Math.cos(er), Math.sin(er), -Math.cos(zr) * Math.cos(er)).normalize();
    if (day) { this.sun.intensity = n(1) * (c.sunK || 1) * sstep(-3.2, -1, el); m(2, this.sun.color); } else { this.sun.intensity = (c.moon.k || .5) * sstep(-3.4, -8, el); this.sun.color.set('#9db4ee'); }
    { const g = this.dir, l = Math.hypot(g.x, g.z) || 1; U.uSkyR.value.set(g.x / l, g.z / l, (c.sky?.gain ?? 1), Math.min(c.sky?.warp ?? 1.45, Math.max(1, Math.log(8.09 / 90) / Math.log(Math.max(el, 8.2) / 90)))); } this.hemi.intensity = 0 * n(3) * (c.fill || 1); m(4, this.hemi.color); m(5, this.hemi.groundColor); if (c.bounce) this.hemi.groundColor.lerp(this.bn ||= col(c.bounce.color), c.bounce.k * sstep(-4, 6, el)); m(6, U.uZen.value); m(7, U.uHor.value); m(8, U.uSunGlow.value);
    if (LOOK_.kind === 'tint') { duo(U.uZen.value, U.uTint.value); duo(U.uHor.value, U.uTint.value); duo(U.uSunGlow.value, U.uTint.value * .6); } U.uFog.value = n(9) * 1e-5 * (c.haze || 1); U.uNight.value = n(10); U.uLampK.value = n(10); U.uStars.value = sstep(-6, -13, el);
    const mist = c.mist ? c.mist.k * sstep(c.mist.gone, c.mist.full, el) * sstep(-4, 1, el) : 0; U.uMist.value = mist * 1e-4; U.uMistH.value = c.mist ? c.mist.h : 60;
    state.el = el; state.az = s.az; state.exposure = n(11) * (c.exposure || 1); state.night = n(10);
  }
  frame(target, dist) {                                    // the shadow box follows what is being looked at, snapped to its own texels
    const r = clamp(dist * .95, 320, 3400), S = this.sun.shadow, t = 2 * r / S.mapSize.x, k = this.sun.target.position; k.set(Math.round(target.x / t) * t, target.y, Math.round(target.z / t) * t);
    this.sun.position.copy(this.dir).multiplyScalar(7000).add(k); const c = S.camera; if (Math.abs(c.right - r) > r * .02) { c.left = c.bottom = -r; c.right = c.top = r; c.near = 1500; c.far = 12500; c.updateProjectionMatrix(); S.normalBias = r / 900; } S.radius = .05 * 11000 / (2 * r);
    this.sun.target.updateMatrixWorld();
  }
}
/* ── shared GLSL ── */
export const SKY = `
uniform vec3 uSunDir, uSunGlow, uZen, uHor; uniform sampler2D uSky; uniform vec4 uSkyR;
vec3 hdri(vec3 d, float lod){ vec2 q = vec2(d.x * uSkyR.x + d.z * uSkyR.y, d.z * uSkyR.x - d.x * uSkyR.y); float e = pow(clamp(asin(clamp(d.y, -1.0, 1.0)) * .63662, 0.0, 1.0), uSkyR.w);
  vec3 s = textureLod(uSky, vec2(atan(q.y, q.x) * .159155 + .5, clamp((.5 - e * .5) * 1.92481, 0.0, .995)), lod).rgb; s *= s; s = s / (1.0 - min(s, vec3(.965))) * uSkyR.z; float l = dot(s, vec3(.3, .55, .15)), to = .5 + .5 * q.x / max(length(q), .001); s = max(mix(vec3(l), s, 1.30), 0.0); return s * mix(vec3(.86, .98, 1.17), vec3(1.05, 1.0, .95), to * to); }
vec3 skyCol(vec3 d){ return hdri(vec3(d.x, max(d.y, .004), d.z), 4.5); }
vec3 airCol(vec3 d){ vec3 c = hdri(normalize(vec3(d.x, .03, d.z)), 6.5); return mix(c, vec3(dot(c, vec3(.3, .5, .2))) * vec3(.90, 1.0, 1.12), .35); }`;
export const ATM = SKY + `
uniform float uFog, uMist, uMistH, uBase, uNight, uLampK, uTime, uFarR; uniform sampler2D uMask, uLight, uFar; uniform vec4 uWin, uFocus, uMute; uniform vec3 uT0, uT1, uT2; uniform float uTint, uDuo, uMuteD, uMuteW, uFocId, uFocB, uFid;
varying vec3 vW;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + 1.0), f.x), f.y); }
float layer(float y0, float dy, float H){ float a = max(min(y0, y0 + dy), 0.0), b = max(max(y0, y0 + dy), 0.0), d = abs(dy); return d < H * .002 ? exp(-a / H) : min(1.0, H / d * (exp(-a / H) - exp(-b / H)) + max(0.0, d - (b - a)) / d); }      // mean density of an air layer along a ray that starts y0 up and climbs dy (written so it cannot overflow from high up)
vec3 atm(vec3 c, vec3 w){ vec3 v = w - cameraPosition; float L = length(v); vec3 d = v / L; float y0 = cameraPosition.y - uBase; float od = uFog * L * layer(y0, v.y, 1100.0);
  if (uMist > 0.0) od += uMist * L * layer(y0, v.y, uMistH);
  float f = 1.0 - exp(-od); float g = pow(max(dot(d, uSunDir), 0.0), 8.0); return mix(c, airCol(d) * (.80 + .5 * g), f); }
/* the look and the highlight: colours pulled towards the brand; while the camera stops at a place, everything that is not that place goes quiet */
vec3 grade(vec3 c, vec3 w){ float me = step(.5, uFid), l = dot(c, vec3(.2126, .7152, .0722)), far = 1.0 - smoothstep(4000.0, 20000.0, distance(w, cameraPosition));      // far away the air wins, so the ground still meets the sky
  if (uTint > 0.0) { float t = 1.0 - exp(-l * 1.5); vec3 d = t < .5 ? mix(uT0, uT1, t * 2.0) : mix(uT1, uT2, t * 2.0 - 1.0); c = mix(c, d, uTint * far * (1.0 - .82 * me)); }
  if (uFocus.w > .001) { float keep = max(max(max(step(abs(uFid - uFocId), .25), step(abs(uFid - uFocB), .25)), step(98.5, uFid)) * me, uFocus.z > 1.0 ? 1.0 - smoothstep(uFocus.z * .86, uFocus.z * 1.14, distance(w.xz, uFocus.xy)) : 0.0); vec3 q = mix(vec3(l) * uMuteD * mix(1.0, .72, uNight), uMute.rgb * mix(1.0, .16, uNight), uMute.w); if (uDuo > .5) { float t = 1.0 - exp(-l * 1.35); q = (t < .5 ? mix(uT0, uT1, t * 2.0) : mix(uT1, uT2, t * 2.0 - 1.0)) * uMuteD; } c = mix(c, q, uFocus.w * far * (1.0 - keep) * (1.0 - uMuteW * step(abs(uFid), .25) * smoothstep(.10, .45, (c.b - c.r) / max(l, .001)))); }
  return c; }
vec2 lampAt(vec2 p){ vec2 g = (p - uWin.xy) / uWin.zw; vec3 l = texture2D(uLight, g).rgb; float e = step(0.0, g.x) * step(g.x, 1.0) * step(0.0, g.y) * step(g.y, 1.0); return vec2(pow(l.r, 1.4) * 1.5 * e, l.b); }
uniform highp sampler2DArray uDet; uniform float uCloud; float gRough, gMetal, gAO; vec3 gBump, gSSS;
float diffuseTone; vec3 gDX, gDY, gNW;
float cloudS(vec2 p){ vec2 q = (p + uSunDir.xz / max(uSunDir.y, .2) * -900.0 + uTime * vec2(9.0, 3.5)) * .00078; float n = vn(q) * .56 + vn(q * 2.3 + 11.0) * .28 + vn(q * 5.1 + 3.0) * .16; return 1.0 - uCloud * smoothstep(.47, .70, n); }
/* a surface from its maps: normal (r, g), roughness (b) and tone (a); laid on the face it belongs to. l = layer, s = metres one tile covers, k = depth of the relief, a = how much the tone shows */
void detOn(vec3 gn, float l, float s, float k, float a){ bool up = abs(gn.y) > .72; vec3 T = up ? vec3(1.0, 0.0, 0.0) : normalize(vec3(gn.z, 0.0, -gn.x) + 1e-5), B = up ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0); vec4 t = textureGrad(uDet, vec3(vec2(dot(vW, T), dot(vW, B)) / s, l), vec2(dot(gDX, T), dot(gDX, B)) / s, vec2(dot(gDY, T), dot(gDY, B)) / s); gBump += (T * (t.x - .5) + B * (t.y - .5)) * 2.0 * k; gRough = clamp(gRough + (t.z - .5) * .5, .05, 1.0); diffuseTone *= 1.0 + (t.w - .5) * a; }
vec3 lampCol(float main){ return mix(vec3(1.0, .56, .24), vec3(1.0, .80, .58), main); }`;
const SUNV = `uniform sampler2D uSunW, uSunF;
float sunV(vec2 p){ vec2 g = (p - uWin.xy) / uWin.zw, e = min(g, 1.0 - g); float a = texture2D(uSunF, p / (2.0 * uFarR) + .5).r; return mix(a, texture2D(uSunW, g).r, smoothstep(.0, .02, min(e.x, e.y))); }
`;
const WP = `\n vec4 wP = vec4(transformed, 1.0);\n #ifdef USE_INSTANCING\n wP = instanceMatrix * wP;\n #endif\n vW = (modelMatrix * wP).xyz;\n`;
/* a Lambert material with the shared air in it. o: { head, vhead, vert, color, emit, uniforms, night } as GLSL snippets */
const hash = (s = '') => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return s.length + '_' + h; };
/* the surface of a landmark: stone courses and joints on walls, courses down a pitched roof, and weathering, each fading out before it can shimmer (o.smooth = none: steel, glass, water) */
/* fine relief for cast stone: used by landmarks (kit.mat det) */
export const DET = (l, s, k, a) => `detOn(gNW, ${l.toFixed(1)}, ${s.toFixed(2)}, ${k.toFixed(2)}, ${a.toFixed(2)});`;
export const SURF = `{ vec3 gn = gNW; float up = abs(gn.y); vec2 tg = normalize(vec2(-gn.z, gn.x) + 1e-5); float u = dot(vW.xz, tg), lum = dot(diffuseColor.rgb, vec3(.33)), K = mix(1.0, .55, smoothstep(.6, .95, lum));
  if (up < .4) { float y = vW.y / 1.05, a = fwidth(y), rw = floor(y), f = 1.0 - smoothstep(.22, .8, a), x = u / 2.3 + .5 * mod(rw, 2.0), ax = fwidth(x); float j = 1.0 - smoothstep(.05, .07 + a * 1.2, min(fract(y), 1.0 - fract(y))), jv = (1.0 - smoothstep(.02, .03 + ax * 1.2, min(fract(x), 1.0 - fract(x)))) * (1.0 - smoothstep(.15, .5, ax)); diffuseColor.rgb *= 1.0 + K * (f * ((h21(vec2(floor(x), rw)) - .5) * .13 - .10 * max(j, jv)) + (vn(vec2(u * .21, vW.y * .13)) - .5) * .13); }
  else if (up < .985) { float y = vW.y / (.62 * max(.3, sqrt(1.0 - up * up)) / .7), a = fwidth(y), f = 1.0 - smoothstep(.22, .8, a); diffuseColor.rgb *= 1.0 + K * (f * ((h21(vec2(floor(u / 1.1), floor(y))) - .5) * .12 - .10 * (1.0 - smoothstep(.08, .1 + a * 1.2, fract(y)))) + (vn(vW.xz * .3) - .5) * .14); }
  else diffuseColor.rgb *= 1.0 + K * (vn(vW.xz * .45) - .5) * .12; }`;
export function mat(params, o = {}) {
  const m = new THREE.MeshStandardMaterial({ ...params, roughness: 1, metalness: 0, envMapIntensity: (o.env ?? 1) * .78 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uFid: { value: o.fid || (/^(ground|land|far|sea|water)/.test(o.key || '') ? 0 : -1) } }, o.uniforms || {});
    s.vertexShader = 'varying vec3 vW;\n' + (o.vhead || '') + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>' + WP + (o.vert || ''));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + ATM + '\n' + (o.head || '')).replace('#include <color_fragment>', '#include <color_fragment>\n gRough = ' + (o.rough ?? .88).toFixed(3) + '; gMetal = ' + (o.metal ?? 0).toFixed(3) + '; gAO = 1.0; gBump = vec3(0.0); gSSS = vec3(0.0); diffuseTone = 1.0; gDX = dFdx(vW); gDY = dFdy(vW);\n#ifdef FLAT_SHADED\n gNW = normalize(cross(gDX, gDY));\n#else\n gNW = normalize(inverseTransformDirection(normalize(vNormal), viewMatrix)); if (dot(gNW, cameraPosition - vW) < 0.0) gNW = -gNW;\n#endif\n\n' + (o.color || '') + '\n diffuseColor.rgb *= diffuseTone;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gRough, .045, 1.0);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gMetal;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (o.normal || '') + '\n if (dot(gBump, gBump) > 1e-7) normal = normalize(normal + mat3(viewMatrix) * gBump);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (o.emit || ''))
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n { float cs = cloudS(vW.xz); reflectedLight.directDiffuse *= cs; reflectedLight.directSpecular *= cs; reflectedLight.indirectDiffuse *= gAO * mix(.86, 1.0, cs); reflectedLight.indirectSpecular *= gAO;\n#if NUM_DIR_LIGHTS > 0\n if (gSSS.x + gSSS.y > .001) { vec3 L_ = directionalLights[0].direction; float th = pow(saturate(dot(-geometryViewDir, normalize(L_ + geometryNormal * .35))), 3.0), wr = saturate(dot(-geometryNormal, L_) * .5 + .5); reflectedLight.directDiffuse += gSSS * directLight.color * cs * (th * .85 + wr * .16) * RECIPROCAL_PI; }\n#endif\n }')
      .replace('#include <opaque_fragment>', (o.last || '') + '\n outgoingLight = clamp(grade(clamp(atm(outgoingLight, vW), 0.0, 40.0), vW), 0.0, 40.0);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => (o.key || '') + hash(o.color) + hash(o.last) + hash(o.normal) + (o.emit || '').length + (o.vert || '').length + (o.rough ?? '') + '_' + (o.metal ?? ''); return m;
}
/* soft shadows: first how far away the thing is that casts the shadow, then a blur that grows with that distance: crisp at the foot of a wall, soft at the far end of a tower's shadow */
export function softShadows(n) {
  const C = THREE.ShaderChunk, k = 'shadowmap_pars_fragment'; if (C[k].includes('PCSS')) return; const a = C[k].indexOf('float getShadow('), b = C[k].indexOf('#if NUM_POINT_LIGHTS', a) > 0 ? C[k].indexOf('vec2 cubeToUV') : -1; if (a < 0 || b < 0) return;
  C[k] = C[k].slice(0, a) + `/* PCSS */
	float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
		shadowCoord.xyz /= shadowCoord.w; shadowCoord.z += shadowBias; vec3 q = shadowCoord.xyz; if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0 || q.z > 1.0) return 1.0;
		float rot = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2831853, px = 1.0 / shadowMapSize.x, bl = 0.0, cnt = 0.0; float R0 = min(shadowRadius * .006, 26.0 * px) + 2.0 * px;
		for (int i = 0; i < ${n >> 1}; i++) { float r = sqrt((float(i) + .5) / ${(n >> 1).toFixed(1)}), t = float(i) * 2.3999632 + rot; float z = unpackRGBAToDepth(texture2D(shadowMap, q.xy + vec2(cos(t), sin(t)) * r * R0)); if (z < q.z - .00002) { bl += z; cnt += 1.0; } }
		if (cnt < .5) return 1.0; float w = clamp((q.z - bl / cnt) * shadowRadius, 1.1 * px, R0), s = 0.0;
		for (int i = 0; i < ${n}; i++) { float r = sqrt((float(i) + .5) / ${n.toFixed(1)}), t = float(i) * 2.3999632 + rot; vec2 u = (q.xy + vec2(cos(t), sin(t)) * r * w) * shadowMapSize - .5, f = fract(u), c = (floor(u) + .5) * px; vec4 g = vec4(unpackRGBAToDepth(texture2D(shadowMap, c)), unpackRGBAToDepth(texture2D(shadowMap, c + vec2(px, 0.0))), unpackRGBAToDepth(texture2D(shadowMap, c + vec2(0.0, px))), unpackRGBAToDepth(texture2D(shadowMap, c + px))); g = step(vec4(q.z), g); s += mix(mix(g.x, g.y, f.x), mix(g.z, g.w, f.x), f.y); }
		float e = min(min(q.x, 1.0 - q.x), min(q.y, 1.0 - q.y)); return mix(1.0, s / ${n.toFixed(1)}, smoothstep(0.0, .04, e));
	}
	` + C[k].slice(b);
}
