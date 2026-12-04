// Nabewerking: gloed (bloom), hittetrilling boven het vuur, schokgolf, filmische kleuren, vignet en korrel.
import * as THREE from '../lib/three/three.module.js';

const QUAD_VERT = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const BRIGHT_FRAG = /* glsl */`
uniform sampler2D tScene; uniform float uThreshold;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tScene, vUv).rgb;
  float l = max(c.r, max(c.g, c.b));
  float k = smoothstep(uThreshold, uThreshold * 2.2, l);
  gl_FragColor = vec4(c * k, 1.0);
}`;

const BLUR_FRAG = /* glsl */`
uniform sampler2D tSrc; uniform vec2 uDir;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tSrc, vUv).rgb * 0.2270;
  c += texture2D(tSrc, vUv + uDir * 1.3846).rgb * 0.3162;
  c += texture2D(tSrc, vUv - uDir * 1.3846).rgb * 0.3162;
  c += texture2D(tSrc, vUv + uDir * 3.2308).rgb * 0.0703;
  c += texture2D(tSrc, vUv - uDir * 3.2308).rgb * 0.0703;
  gl_FragColor = vec4(c, 1.0);
}`;

const COMPOSITE_FRAG = /* glsl */`
uniform sampler2D tScene, tBloom1, tBloom2, tNoise;
uniform float uBloom, uExposure, uTime, uHaze, uGrain, uAspect, uFxaa;
uniform vec2 uPx;
uniform vec4 uHazeRect;     // x0, y0, x1, y1 in uv
uniform vec3 uShock;        // x, y (uv), straal
uniform float uShockAmp;
varying vec2 vUv;

vec3 aces(vec3 x) {
  const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}
// randen gladder maken (FXAA), op een tijdelijk afgevlakte helderheid zodat felle vlammen geen artefacten geven
float lumi(vec3 c) { c = c / (1.0 + c); return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 fxaa(vec2 uv) {
  vec3 nw = texture2D(tScene, uv + vec2(-1.0, -1.0) * uPx).rgb, ne = texture2D(tScene, uv + vec2(1.0, -1.0) * uPx).rgb;
  vec3 sw = texture2D(tScene, uv + vec2(-1.0, 1.0) * uPx).rgb, se = texture2D(tScene, uv + vec2(1.0, 1.0) * uPx).rgb;
  vec3 m = texture2D(tScene, uv).rgb;
  float lNW = lumi(nw), lNE = lumi(ne), lSW = lumi(sw), lSE = lumi(se), lM = lumi(m);
  float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE))), lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
  vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
  float red = max((lNW + lNE + lSW + lSE) * 0.03125, 1.0 / 128.0);
  dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + red), -8.0, 8.0) * uPx;
  vec3 a = 0.5 * (texture2D(tScene, uv + dir * (1.0 / 3.0 - 0.5)).rgb + texture2D(tScene, uv + dir * (2.0 / 3.0 - 0.5)).rgb);
  vec3 b = a * 0.5 + 0.25 * (texture2D(tScene, uv - dir * 0.5).rgb + texture2D(tScene, uv + dir * 0.5).rgb);
  float lB = lumi(b);
  return (lB < lMin || lB > lMax) ? a : b;
}
void main() {
  vec2 uv = vUv;
  // hittetrilling: alleen boven het vuur, sterker naar boven toe
  vec2 hr = (uv - uHazeRect.xy) / (uHazeRect.zw - uHazeRect.xy);
  float hm = step(0.0, hr.x) * step(hr.x, 1.0) * smoothstep(0.0, 0.25, hr.y) * (1.0 - smoothstep(0.7, 1.0, hr.y))
           * (1.0 - smoothstep(0.35, 0.5, abs(hr.x - 0.5)));
  if (hm > 0.0 && uHaze > 0.0) {
    vec2 n = texture2D(tNoise, vec2(uv.x * 6.0, uv.y * 3.0 - uTime * 0.6)).rg - 0.5;
    uv += n * 0.006 * uHaze * hm;
  }
  // schokgolf van een explosie
  if (uShockAmp > 0.0) {
    vec2 d = uv - uShock.xy; d.x *= uAspect;
    float r = length(d);
    float ring = exp(-pow((r - uShock.z) * 18.0, 2.0));
    uv -= normalize(d + 1e-5) * ring * uShockAmp * vec2(1.0 / uAspect, 1.0);
  }
  vec3 c = uFxaa > 0.5 ? fxaa(uv) : texture2D(tScene, uv).rgb;
  c += (texture2D(tBloom1, uv).rgb * 0.7 + texture2D(tBloom2, uv).rgb * 0.9) * uBloom;
  c = aces(c * uExposure);
  c = pow(c, vec3(1.0 / 2.2));
  // vignet en filmkorrel
  vec2 v = vUv - 0.5; v.x *= uAspect * 0.8;
  c *= 1.0 - smoothstep(0.35, 0.95, length(v)) * 0.55;
  float g = texture2D(tNoise, vUv * vec2(uAspect, 1.0) * 3.0 + vec2(fract(uTime * 7.31), fract(uTime * 3.17))).r - 0.5;
  c += g * uGrain;
  gl_FragColor = vec4(c, 1.0);
}`;

export class Post {
  constructor(renderer, noise) {
    this.renderer = renderer;
    this.enabled = true;
    const opts = { type: THREE.HalfFloatType, depthBuffer: false };
    this.rtScene = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: true, samples: 0 });
    this.rtA = new THREE.WebGLRenderTarget(4, 4, opts); this.rtB = new THREE.WebGLRenderTarget(4, 4, opts);
    this.rtC = new THREE.WebGLRenderTarget(4, 4, opts); this.rtD = new THREE.WebGLRenderTarget(4, 4, opts);
    for (const rt of [this.rtA, this.rtB, this.rtC, this.rtD]) rt.texture.generateMipmaps = false;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.qscene = new THREE.Scene(); this.qscene.add(this.quad);
    const mk = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: QUAD_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
    this.bright = mk(BRIGHT_FRAG, { tScene: { value: null }, uThreshold: { value: 1.3 } });
    this.blur = mk(BLUR_FRAG, { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } });
    this.comp = mk(COMPOSITE_FRAG, {
      tScene: { value: this.rtScene.texture }, tBloom1: { value: this.rtB.texture }, tBloom2: { value: this.rtD.texture }, tNoise: { value: noise },
      uBloom: { value: 1.0 }, uExposure: { value: 1.0 }, uTime: { value: 0 }, uHaze: { value: 0 }, uGrain: { value: 0.02 }, uAspect: { value: 1.78 },
      uFxaa: { value: 1 }, uPx: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
      uHazeRect: { value: new THREE.Vector4(0.4, 0.3, 0.6, 0.7) }, uShock: { value: new THREE.Vector3(0.5, 0.5, 0) }, uShockAmp: { value: 0 },
    });
    this.u = this.comp.uniforms;
  }
  setSize(w, h, samples) {
    this.rtScene.setSize(w, h);
    if (this.rtScene.samples !== samples) { this.rtScene.samples = samples; this.rtScene.dispose(); }
    const w2 = Math.max(4, w >> 2), h2 = Math.max(4, h >> 2), w3 = Math.max(4, w >> 3), h3 = Math.max(4, h >> 3);
    this.rtA.setSize(w2, h2); this.rtB.setSize(w2, h2); this.rtC.setSize(w3, h3); this.rtD.setSize(w3, h3);
    this.s2 = [w2, h2]; this.s3 = [w3, h3];
    this.u.uAspect.value = w / h;
    this.u.uPx.value.set(1 / w, 1 / h);
  }
  pass(mat, target) {
    this.quad.material = mat;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.qscene, this.cam);
  }
  render(scene, camera) {
    const r = this.renderer;
    r.setRenderTarget(this.rtScene);
    r.render(scene, camera);
    // helder deel → 1/4 resolutie, vervagen; daarna nog eens op 1/8 voor een brede gloed
    this.bright.uniforms.tScene.value = this.rtScene.texture; this.pass(this.bright, this.rtA);
    const b = this.blur.uniforms;
    b.tSrc.value = this.rtA.texture; b.uDir.value.set(1 / this.s2[0], 0); this.pass(this.blur, this.rtB);
    b.tSrc.value = this.rtB.texture; b.uDir.value.set(0, 1 / this.s2[1]); this.pass(this.blur, this.rtA);
    b.tSrc.value = this.rtA.texture; b.uDir.value.set(1 / this.s3[0], 0); this.pass(this.blur, this.rtC);
    b.tSrc.value = this.rtC.texture; b.uDir.value.set(0, 1 / this.s3[1]); this.pass(this.blur, this.rtD);
    b.tSrc.value = this.rtD.texture; b.uDir.value.set(1.6 / this.s3[0], 0); this.pass(this.blur, this.rtC);
    b.tSrc.value = this.rtC.texture; b.uDir.value.set(0, 1.6 / this.s3[1]); this.pass(this.blur, this.rtD);
    this.u.tBloom1.value = this.rtA.texture;
    this.pass(this.comp, null);
  }
}
