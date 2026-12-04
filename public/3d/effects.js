// Vuur, rook, vonken en explosies als shaders.
import * as THREE from '../lib/three/three.module.js';

// ---------------------------------------------------------------- vlammen (één vlak per vlammentong)
const FLAME_VERT = /* glsl */`
varying vec2 vUv;
varying float vWorldY;
void main() {
  vUv = uv;
  vWorldY = (modelMatrix * vec4(position, 1.0)).y;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FLAME_FRAG = /* glsl */`
uniform sampler2D uNoise;
uniform float uTime, uPower, uSeed, uHue, uCeil;
varying vec2 vUv;
varying float vWorldY;
void main() {
  if (vWorldY > uCeil) discard;   // vlammen verdwijnen in de schouw
  vec2 uv = vUv;
  float t = uTime;
  float n1 = texture2D(uNoise, vec2(uv.x * 0.7 + uSeed, uv.y * 0.55 - t * 0.85)).r;
  float n2 = texture2D(uNoise, vec2(uv.x * 1.5 - uSeed * 1.3, uv.y * 1.15 - t * 1.55)).g;
  float n3 = texture2D(uNoise, vec2(uv.x * 3.1 + uSeed * 0.7, uv.y * 2.3 - t * 2.6)).b;
  float n = n1 * 0.5 + n2 * 0.32 + n3 * 0.18;
  float x = (uv.x - 0.5) * 2.0 + (n2 - 0.5) * 0.75 * uv.y + (n3 - 0.5) * 0.18;
  float halfW = mix(0.95, 0.04, pow(uv.y, 0.75));
  float body = 1.0 - smoothstep(halfW * 0.15, halfW, abs(x));
  float base = smoothstep(0.0, 0.12, uv.y);
  float f = body * base * (1.25 - uv.y * 1.15) + (n - 0.5) * 1.45 - uv.y * 0.22;
  f *= uPower;
  f = clamp(f, 0.0, 1.6);
  vec3 c = vec3(0.0);
  c = mix(c, vec3(0.45, 0.04, 0.0), smoothstep(0.05, 0.3, f));
  c = mix(c, vec3(1.0, 0.27, 0.02), smoothstep(0.25, 0.58, f));
  c = mix(c, vec3(1.0, 0.6, 0.16), smoothstep(0.52, 0.9, f));
  c = mix(c, vec3(1.0, 0.9, 0.66), smoothstep(0.9, 1.35, f));
  // blauwe steekvlam (alcohol) of groene/roze tint (vuurwerk) via uHue
  c = mix(c, vec3(0.25, 0.45, 1.0) * f, uHue);
  float a = smoothstep(0.05, 0.45, f);
  gl_FragColor = vec4(c, a);
}`;

export class Flames {
  constructor(scene, noise, max = 48) {
    this.scene = scene;
    this.geo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    this.pool = [];
    for (let i = 0; i < max; i++) {
      const mat = new THREE.ShaderMaterial({
        uniforms: { uNoise: { value: noise }, uTime: { value: 0 }, uPower: { value: 0 }, uSeed: { value: Math.random() * 10 }, uHue: { value: 0 }, uCeil: { value: 1.08 } },
        vertexShader: FLAME_VERT, fragmentShader: FLAME_FRAG,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      });
      const m = new THREE.Mesh(this.geo, mat);
      m.visible = false; m.renderOrder = 5; m.frustumCulled = false;
      scene.add(m);
      this.pool.push(m);
    }
    this.used = 0;
  }
  begin() { this.used = 0; }
  // x,y,z = onderkant midden van de vlam
  add(x, y, z, w, h, power, seed, time, hue = 0, ceil = 1.08) {
    if (this.used >= this.pool.length || power <= 0.02) return;
    const m = this.pool[this.used++];
    m.visible = true;
    m.position.set(x, y, z); m.scale.set(w, h, 1);
    const u = m.material.uniforms;
    u.uPower.value = power; u.uTime.value = time + seed * 3.1; u.uSeed.value = seed; u.uHue.value = hue; u.uCeil.value = ceil;
  }
  end() { for (let i = this.used; i < this.pool.length; i++) this.pool[i].visible = false; }
}

// ---------------------------------------------------------------- billboards (rook, vuurballen)
const BB_VERT = /* glsl */`
attribute vec3 iPos;
attribute vec4 iData;   // x: grootte, y: leeftijd 0..1, z: donkerte/hitte, w: zaad
varying vec2 vUv;
varying vec4 vData;
varying float vY;
varying float vClip;
uniform float uCeil;
void main() {
  vUv = uv; vData = iData; vY = iPos.y;
  vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
  float a = iData.w * 6.2831 + iData.y * (fract(iData.w * 7.0) - 0.5) * 2.0;
  vec2 c = position.xy;
  c = vec2(c.x * cos(a) - c.y * sin(a), c.x * sin(a) + c.y * cos(a));
  mv.xy += c * iData.x;
  // binnen in de haard (z < 0) stopt alles aan de schouw; rook die de kamer in komt niet
  vClip = iPos.z < -0.02 ? uCeil - (iPos.y + c.y * iData.x) : 1.0;
  gl_Position = projectionMatrix * mv;
}`;

const SMOKE_FRAG = /* glsl */`
uniform sampler2D uNoise;
uniform float uTime, uGlow;
varying vec2 vUv; varying vec4 vData; varying float vY; varying float vClip;
void main() {
  if (vClip < 0.0) discard;
  vec2 d = vUv - 0.5;
  float r = length(d) * 2.0;
  float n = texture2D(uNoise, vUv * 0.7 + vec2(vData.w * 3.0, -uTime * 0.03)).r;
  float n2 = texture2D(uNoise, vUv * 1.6 + vec2(vData.w * 5.0, -uTime * 0.05)).g;
  float shape = 1.0 - smoothstep(0.25, 1.0, r + (n - 0.5) * 0.7 + (n2 - 0.5) * 0.3);
  float life = vData.y;
  float a = shape * smoothstep(0.0, 0.12, life) * (1.0 - smoothstep(0.55, 1.0, life));
  vec3 col = mix(vec3(0.2, 0.19, 0.18), vec3(0.025, 0.022, 0.02), vData.z);
  col *= 0.75 + n2 * 0.5;
  // onderkant van de rook kleurt oranje door het vuur
  col += vec3(1.0, 0.42, 0.1) * uGlow * (1.0 - smoothstep(0.35, 0.95, vY)) * (1.0 - vData.z * 0.7) * 0.22;
  gl_FragColor = vec4(col, a * (0.22 + vData.z * 0.68));
}`;

const FIREBALL_FRAG = /* glsl */`
uniform sampler2D uNoise;
uniform float uTime;
varying vec2 vUv; varying vec4 vData; varying float vY; varying float vClip;
void main() {
  if (vClip < 0.0) discard;
  vec2 d = vUv - 0.5;
  float r = length(d) * 2.0;
  float n = texture2D(uNoise, vUv * 0.9 + vec2(vData.w * 4.0, -uTime * 0.4)).r;
  float n2 = texture2D(uNoise, vUv * 2.1 + vec2(vData.w * 7.0, -uTime * 0.7)).b;
  float edge = r + (n - 0.5) * 0.8 + (n2 - 0.5) * 0.3;
  float core = 1.0 - smoothstep(0.2, 1.0, edge);
  float age = vData.y;
  vec3 col = mix(vec3(1.0, 0.95, 0.75), vec3(1.0, 0.5, 0.08), smoothstep(0.0, 0.3, age + (1.0 - core) * 0.35));
  col = mix(col, vec3(0.55, 0.1, 0.02), smoothstep(0.3, 0.8, age));
  float a = core * (1.0 - smoothstep(0.5, 1.0, age)) * vData.z;
  gl_FragColor = vec4(col * 1.3, a);
}`;

export class Billboards {
  constructor(scene, noise, max, kind) {
    this.max = max; this.items = [];
    const base = new THREE.PlaneGeometry(1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index;
    g.setAttribute('position', base.getAttribute('position'));
    g.setAttribute('uv', base.getAttribute('uv'));
    this.pos = new Float32Array(max * 3); this.data = new Float32Array(max * 4);
    this.aPos = new THREE.InstancedBufferAttribute(this.pos, 3); this.aPos.setUsage(THREE.DynamicDrawUsage);
    this.aData = new THREE.InstancedBufferAttribute(this.data, 4); this.aData.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iPos', this.aPos); g.setAttribute('iData', this.aData);
    g.instanceCount = 0;
    this.uniforms = { uNoise: { value: noise }, uTime: { value: 0 }, uGlow: { value: 0 }, uCeil: { value: 1.08 } };
    const fire = kind === 'fireball';
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms, vertexShader: BB_VERT, fragmentShader: fire ? FIREBALL_FRAG : SMOKE_FRAG,
      transparent: true, depthWrite: false, blending: fire ? THREE.AdditiveBlending : THREE.NormalBlending,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = fire ? 7 : 6;
    scene.add(this.mesh);
  }
  // p: {x,y,z, vx,vy,vz, size, grow, life, dark, seed, age, drag}
  spawn(p) {
    if (this.items.length >= this.max) this.items.shift();
    p.age = 0; p.seed = p.seed ?? Math.random(); p.drag = p.drag ?? 0.4;
    this.items.push(p);
  }
  update(dt, time, glow) {
    this.uniforms.uTime.value = time; this.uniforms.uGlow.value = glow || 0;
    const it = this.items;
    for (let i = it.length - 1; i >= 0; i--) {
      const p = it[i]; p.age += dt;
      if (p.age >= p.life) { it.splice(i, 1); continue; }
      const k = Math.exp(-p.drag * dt);
      p.vx *= k; p.vz *= k; p.vy = p.vy * k + (p.lift || 0) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.size += p.grow * dt;
      // rook verdwijnt in de schouw
      if (p.ceiling && p.y > p.ceiling) p.age = Math.max(p.age, p.life * 0.9);
    }
    const n = it.length;
    for (let i = 0; i < n; i++) {
      const p = it[i];
      this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
      this.data[i * 4] = p.size; this.data[i * 4 + 1] = p.age / p.life; this.data[i * 4 + 2] = p.dark; this.data[i * 4 + 3] = p.seed;
    }
    this.mesh.geometry.instanceCount = n;
    this.aPos.needsUpdate = true; this.aData.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- vonken en gloeiende stukjes
const SPARK_VERT = /* glsl */`
attribute vec4 aColor;   // rgb + helderheid
attribute float aSize;
varying vec4 vColor;
uniform float uScale;
void main() {
  vColor = aColor;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = clamp(aSize * uScale / -mv.z, 1.0, 48.0);
  gl_Position = projectionMatrix * mv;
}`;
const SPARK_FRAG = /* glsl */`
varying vec4 vColor;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float a = (1.0 - smoothstep(0.0, 1.0, r));
  gl_FragColor = vec4(vColor.rgb * vColor.a, a * a);
}`;

export class Sparks {
  constructor(scene, max = 900) {
    this.max = max; this.items = [];
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.size = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    this.aPos = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.aCol = new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage);
    this.aSize = new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.aPos); g.setAttribute('aColor', this.aCol); g.setAttribute('aSize', this.aSize);
    g.setDrawRange(0, 0);
    this.uniforms = { uScale: { value: 300 } };
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms, vertexShader: SPARK_VERT, fragmentShader: SPARK_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.points.frustumCulled = false; this.points.renderOrder = 8;
    scene.add(this.points);
  }
  // p: {x,y,z, vx,vy,vz, g, life, size, color:[r,g,b], floor}
  spawn(p) {
    if (this.items.length >= this.max) return;
    p.age = 0; p.color = p.color || null;
    this.items.push(p);
  }
  update(dt) {
    const it = this.items;
    for (let i = it.length - 1; i >= 0; i--) {
      const p = it[i]; p.age += dt;
      if (p.age >= p.life) { it[i] = it[it.length - 1]; it.pop(); continue; }
      p.vy += p.g * dt;
      p.vx += (Math.random() - 0.5) * 0.9 * dt; p.vz += (Math.random() - 0.5) * 0.5 * dt;
      p.vx *= 1 - 0.5 * dt; p.vz *= 1 - 0.5 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.floor !== undefined && p.y < p.floor) { p.y = p.floor; p.vy *= -0.3; p.vx *= 0.5; p.vz *= 0.5; }
      if (p.ceiling !== undefined && p.y > p.ceiling) p.age = p.life;
    }
    const n = it.length;
    for (let i = 0; i < n; i++) {
      const p = it[i], f = p.age / p.life;
      this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
      let r, g, b;
      if (p.color) { r = p.color[0]; g = p.color[1]; b = p.color[2]; }
      else { r = 1; g = 0.85 - f * 0.6; b = 0.5 - f * 0.48; }
      const br = (1 - f) * (p.bright || 1.6);
      this.col[i * 4] = r; this.col[i * 4 + 1] = g; this.col[i * 4 + 2] = b; this.col[i * 4 + 3] = br;
      this.size[i] = p.size * (1 - f * 0.5);
    }
    this.points.geometry.setDrawRange(0, n);
    this.aPos.needsUpdate = true; this.aCol.needsUpdate = true; this.aSize.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- gloeiend asbed onder het rooster
const EMBER_FRAG = /* glsl */`
uniform sampler2D uMap; uniform sampler2D uNoise;
uniform float uTime, uPower;
varying vec2 vUv;
void main() {
  vec4 e = texture2D(uMap, vUv);
  float n = texture2D(uNoise, vUv * vec2(2.0, 0.6) + vec2(uTime * 0.05, uTime * 0.03)).r;
  float pulse = 0.55 + 0.9 * n;
  gl_FragColor = vec4(e.rgb * pulse * uPower, e.a);
}`;

export function emberBedMaterial(map, noise) {
  return new THREE.ShaderMaterial({
    uniforms: { uMap: { value: map }, uNoise: { value: noise }, uTime: { value: 0 }, uPower: { value: 1 } },
    vertexShader: FLAME_VERT, fragmentShader: EMBER_FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
}
