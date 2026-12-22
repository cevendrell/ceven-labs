/* Engine 3, picture: HDR -> bloom (only what really shines) -> exposure, filmic curve, a little contrast, vignette, and a dither
   so dark skies never band. */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { state } from './light.js?v=c9674689';
export class Post {
  constructor(r, scene, cam, mobile, cfg) {
    const s = r.getDrawingBufferSize(new THREE.Vector2()); this.c = new EffectComposer(r, new THREE.WebGLRenderTarget(s.x, s.y, { type: THREE.HalfFloatType, samples: mobile ? 0 : 4 })); this.c.addPass(new RenderPass(scene, cam)); this.b = new UnrealBloomPass(new THREE.Vector2(s.x / 2, s.y / 2), .5, .62, 1.0); this.c.addPass(this.b); this.cfg = cfg;
    this.f = new ShaderPass(new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null }, uE: { value: 1 }, uT: { value: 0 }, uSat: { value: 1.0 }, uVig: { value: .22 }, uLift: { value: 0 }, uFlat: { value: cfg.look?.kind === 'model' ? 1 : 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uE, uT, uSat, uVig, uLift, uFlat;
        vec3 fit(vec3 v){ vec3 a = v * (v + .0245786) - .000090537, b = v * (.983729 * v + .4329510) + .238081; return a / b; }
        vec3 aces(vec3 c){ const mat3 I = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777), O = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602); return clamp(O * fit(I * c), 0.0, 1.0); }
        void main(){ vec3 c = max(texture2D(tDiffuse, vUv).rgb, 0.0); if (uFlat > .5) { c = min(c, 1.0); c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - .055, step(.0031308, c)); gl_FragColor = vec4(c + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.0, 1.0); return; } c *= uE * 1.35; vec2 q = vUv - .5; c *= 1.0 - uVig * smoothstep(.16, .62, dot(q, q) * 1.7); c = aces(c); float l = dot(c, vec3(.2126, .7152, .0722)); c = max(mix(vec3(l), c, uSat), 0.0); c = c + uLift * (1.0 - c);
          c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - .055, step(.0031308, c)); float n = fract(sin(dot(gl_FragCoord.xy + uT, vec2(12.9898, 78.233))) * 43758.5453); gl_FragColor = vec4(c + (n - .5) / 170.0, 1.0); }` })); this.c.addPass(this.f);
  }
  size(w, h, pr) { this.c.setPixelRatio(pr); this.c.setSize(w, h); this.b.resolution?.set(w * pr / 2, h * pr / 2); }
  render(t) { const n = state.night, u = this.f.uniforms; this.b.enabled = n > .02 || this.cfg.bloomDay; this.b.strength = .16 + .36 * n; u.uE.value = state.exposure; u.uT.value = (t * 60 | 0) % 97; u.uVig.value = .16 + .16 * n; u.uLift.value = .006 * n; this.c.render(); }
}
