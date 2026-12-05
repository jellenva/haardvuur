// Vuur, rook, stoom, vonken, brokstukken en explosies.
import * as THREE from '../lib/three/three.module.js';

export const fxShared = { gain: { value: 1 }, wind: { value: 0 } };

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
uniform float uTime, uPower, uSeed, uCeil, uGain, uLean, uTintAmt;
uniform vec3 uTint;
varying vec2 vUv;
varying float vWorldY;
void main() {
  if (vWorldY > uCeil) discard;   // vlammen verdwijnen in de schouw
  vec2 uv = vUv;
  uv.x -= uLean * uv.y * uv.y * 0.45;
  float halfW = mix(0.92, 0.03, pow(uv.y, 0.7));
  if (abs(uv.x - 0.5) * 2.0 > halfW + 0.55) discard;   // ver naast de vlam: niets te tekenen
  float t = uTime;
  // vervormde ruis: de vlam krult en scheurt los aan de top
  vec2 q = vec2(uv.x * 0.8 + uSeed, uv.y * 0.6 - t * 0.55);
  vec2 w = vec2(texture2D(uNoise, q).r, texture2D(uNoise, q + vec2(0.37, 0.11)).g) - 0.5;
  vec2 p = vec2(uv.x * 1.5, uv.y * 1.2 - t * 1.35) + w * 0.55 + uSeed;
  float n = texture2D(uNoise, p).b * 0.6 + texture2D(uNoise, p * 2.2 + vec2(0.0, -t * 0.8)).r * 0.4;
  float x = (uv.x - 0.5) * 2.0 + w.x * 0.8 * uv.y;
  float body = 1.0 - smoothstep(halfW * 0.1, halfW, abs(x));
  float base = smoothstep(0.0, 0.14, uv.y);
  float f = body * base * (1.3 - uv.y * 1.2) + (n - 0.5) * 1.55 - uv.y * 0.15;
  f *= uPower;
  float temp = clamp(f, 0.0, 1.6);
  // zwarte-straler: donkerrood → oranje → geel → bijna wit, in HDR
  vec3 c = vec3(1.0, 0.16, 0.015) * smoothstep(0.04, 0.38, temp)
         + vec3(0.0, 0.3, 0.05) * smoothstep(0.32, 0.78, temp)
         + vec3(0.0, 0.26, 0.32) * smoothstep(0.8, 1.4, temp);
  c *= 0.55 + temp * 1.7;
  // blauwige voet waar de vlam het hout raakt
  c += vec3(0.04, 0.08, 0.35) * (1.0 - smoothstep(0.0, 0.22, uv.y)) * body * 0.7;
  c = mix(c, uTint * (0.4 + temp * 1.8), uTintAmt);
  float a = smoothstep(0.04, 0.45, temp);
  gl_FragColor = vec4(c * uGain, a);
}`;

export class Flames {
  constructor(scene, noise, max = 110) {
    this.geo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    this.pool = [];
    for (let i = 0; i < max; i++) {
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uNoise: { value: noise }, uTime: { value: 0 }, uPower: { value: 0 }, uSeed: { value: Math.random() * 10 },
          uCeil: { value: 1.08 }, uGain: fxShared.gain, uLean: { value: 0 }, uTint: { value: new THREE.Color(0.3, 0.55, 1.4) }, uTintAmt: { value: 0 },
        },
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
  // x,y,z = voet van de vlam. o: {tint:[r,g,b], tintAmt, ceil, lean, rot}
  add(x, y, z, w, h, power, seed, time, o) {
    if (this.used >= this.pool.length || power <= 0.02 || h <= 0.005) return;
    const m = this.pool[this.used++];
    m.visible = true;
    m.position.set(x, y, z); m.scale.set(w, h, 1);
    m.rotation.z = (o && o.rot) || 0;
    const u = m.material.uniforms;
    u.uPower.value = power; u.uTime.value = time + seed * 3.1; u.uSeed.value = seed;
    u.uCeil.value = (o && o.ceil) || 1.08;
    u.uLean.value = ((o && o.lean) || 0) + fxShared.wind.value * (0.5 + 0.25 * Math.sin(time * 6 + seed));
    if (o && o.tint) { u.uTint.value.setRGB(o.tint[0], o.tint[1], o.tint[2]); u.uTintAmt.value = o.tintAmt ?? 1; }
    else u.uTintAmt.value = 0;
  }
  end() { for (let i = this.used; i < this.pool.length; i++) this.pool[i].visible = false; }
}

// ---------------------------------------------------------------- billboards (rook, stoom, vuurballen)
const BB_VERT = /* glsl */`
attribute vec3 iPos;
attribute vec4 iData;   // x: grootte, y: leeftijd 0..1, z: donkerte (negatief = wit: stoom/meel), w: zaad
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
  if (r > 1.25) discard;   // hoeken van het vlak overslaan: scheelt veel rekenwerk bij grote rookwolken
  vec2 nn = texture2D(uNoise, vUv * 0.8 + vec2(vData.w * 3.0, -uTime * 0.03)).rg;   // één opzoeking voor beide ruislagen
  float n = nn.x, n2 = nn.y;
  float shape = 1.0 - smoothstep(0.25, 1.0, r + (n - 0.5) * 0.75 + (n2 - 0.5) * 0.3);
  float life = vData.y;
  float a = shape * smoothstep(0.0, 0.12, life) * (1.0 - smoothstep(0.55, 1.0, life));
  float dark = vData.z;
  vec3 col;
  float opacity;
  if (dark >= 0.0) {
    col = mix(vec3(0.16, 0.15, 0.145), vec3(0.018, 0.016, 0.015), dark);
    opacity = 0.14 + dark * 0.78;
    col += vec3(1.0, 0.42, 0.1) * uGlow * (1.0 - smoothstep(0.35, 0.95, vY)) * (1.0 - dark * 0.7) * 0.25;
  } else {
    col = vec3(0.75, 0.74, 0.72) * (0.85 + n2 * 0.3);   // stoom of meelwolk
    opacity = 0.2 - dark * 0.28;
    col += vec3(1.0, 0.45, 0.15) * uGlow * 0.2;
  }
  col *= 0.75 + n2 * 0.5;
  gl_FragColor = vec4(col, a * opacity);
}`;

const FIREBALL_FRAG = /* glsl */`
uniform sampler2D uNoise;
uniform float uTime, uGain;
varying vec2 vUv; varying vec4 vData; varying float vY; varying float vClip;
void main() {
  if (vClip < -0.3) discard;
  vec2 d = vUv - 0.5;
  float r = length(d) * 2.0;
  if (r > 1.25) discard;
  float n = texture2D(uNoise, vUv * 0.9 + vec2(vData.w * 4.0, -uTime * 0.4)).r;
  float n2 = texture2D(uNoise, vUv * 2.1 + vec2(vData.w * 7.0, -uTime * 0.7)).b;
  float edge = r + (n - 0.5) * 0.8 + (n2 - 0.5) * 0.3;
  float core = 1.0 - smoothstep(0.2, 1.0, edge);
  float age = vData.y;
  vec3 col = mix(vec3(1.6, 1.3, 0.9), vec3(1.4, 0.55, 0.08), smoothstep(0.0, 0.3, age + (1.0 - core) * 0.35));
  col = mix(col, vec3(0.5, 0.08, 0.01), smoothstep(0.3, 0.8, age));
  float a = core * (1.0 - smoothstep(0.5, 1.0, age)) * vData.z;
  gl_FragColor = vec4(col * 2.2 * uGain, a);
}`;

export class Billboards {
  constructor(scene, noise, max, kind, maxSize = 9) {
    this.max = max; this.items = []; this.maxSize = maxSize;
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
    this.uniforms = { uNoise: { value: noise }, uTime: { value: 0 }, uGlow: { value: 0 }, uCeil: { value: 1.08 }, uGain: fxShared.gain };
    const fire = kind === 'fireball';
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms, vertexShader: BB_VERT, fragmentShader: fire ? FIREBALL_FRAG : SMOKE_FRAG,
      transparent: true, depthWrite: false, blending: fire ? THREE.AdditiveBlending : THREE.NormalBlending,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = fire ? 7 : 6;
    scene.add(this.mesh);
  }
  // p: {x,y,z, vx,vy,vz, size, grow, life, dark, seed, drag, lift, ceiling}
  spawn(p) {
    if (this.items.length >= this.max) return;   // vol: liever niets extra dan een wolk die het beeld verstikt
    p.age = 0; p.seed = p.seed ?? Math.random(); p.drag = p.drag ?? 0.4;
    this.items.push(p);
  }
  update(dt, time, glow, wind) {
    this.uniforms.uTime.value = time; this.uniforms.uGlow.value = glow || 0;
    const it = this.items, maxSize = this.maxSize;
    for (let i = it.length - 1; i >= 0; i--) {
      const p = it[i]; p.age += dt;
      if (p.age >= p.life) { it[i] = it[it.length - 1]; it.pop(); continue; }
      const k = Math.exp(-p.drag * dt);
      p.vx *= k; p.vz *= k; p.vy = p.vy * k + (p.lift || 0) * dt;
      if (wind && p.z < 0) p.vz -= wind * 0.6 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.size = Math.min(maxSize, p.size + p.grow * dt);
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

// ---------------------------------------------------------------- vonken, druppels, gloeiende stukjes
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
uniform float uGain;
varying vec4 vColor;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float a = (1.0 - smoothstep(0.0, 1.0, r));
  gl_FragColor = vec4(vColor.rgb * vColor.a * uGain, a * a);
}`;

export class Sparks {
  constructor(scene, max = 1200) {
    this.max = max; this.items = [];
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.size = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    this.aPos = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.aCol = new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage);
    this.aSize = new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.aPos); g.setAttribute('aColor', this.aCol); g.setAttribute('aSize', this.aSize);
    g.setDrawRange(0, 0);
    this.uniforms = { uScale: { value: 300 }, uGain: fxShared.gain };
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms, vertexShader: SPARK_VERT, fragmentShader: SPARK_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.points.frustumCulled = false; this.points.renderOrder = 8;
    scene.add(this.points);
  }
  // p: {x,y,z, vx,vy,vz, g, life, size, color:[r,g,b], floor, ceiling, bright}
  spawn(p) {
    if (this.items.length >= this.max) return;
    p.age = 0;
    this.items.push(p);
  }
  update(dt, wind) {
    const it = this.items;
    for (let i = it.length - 1; i >= 0; i--) {
      const p = it[i]; p.age += dt;
      if (p.age >= p.life) { it[i] = it[it.length - 1]; it.pop(); continue; }
      p.vy += p.g * dt;
      p.vx += (Math.random() - 0.5) * 0.9 * dt; p.vz += (Math.random() - 0.5) * 0.5 * dt - (wind || 0) * 0.5 * dt;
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
      else { r = 1; g = 0.8 - f * 0.55; b = 0.45 - f * 0.43; }
      const br = (1 - f) * (p.bright || 2.2);
      this.col[i * 4] = r; this.col[i * 4 + 1] = g; this.col[i * 4 + 2] = b; this.col[i * 4 + 3] = br;
      this.size[i] = p.size * (1 - f * 0.5);
    }
    this.points.geometry.setDrawRange(0, n);
    this.aPos.needsUpdate = true; this.aCol.needsUpdate = true; this.aSize.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- brokstukken (hout, scherven, metaal) met zwaartekracht
// popcorn: een bobbelig bolletje (zelfde vorm voor alle stuks; draaiing geeft afwisseling)
export function popcornGeometry() {
  const geo = new THREE.SphereGeometry(1, 14, 10);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + 0.32 * Math.sin(x * 4.1 + 1) * Math.sin(y * 3.7 + 2) * Math.sin(z * 4.6) + 0.18 * Math.sin(x * 9 + y * 7) * Math.cos(z * 8);
    p.setXYZ(i, x * k, y * k * 0.85, z * k);
  }
  geo.computeVertexNormals();
  return geo;
}

export class Debris {
  constructor(scene, max = 140, geo = new THREE.DodecahedronGeometry(1, 0), emissive = 0xff5010) {
    this.max = max; this.items = [];
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, emissive, emissiveIntensity: 1 });
    // per stuk: kleur via instanceColor, gloed via een eigen attribuut
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow;\nvarying float vGlow;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vGlow;');
    };
    mat.customProgramCacheKey = () => 'debris-v1';
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.glow = new Float32Array(max);
    this.aGlow = new THREE.InstancedBufferAttribute(this.glow, 1); this.aGlow.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aGlow', this.aGlow);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.castShadow = true;
    scene.add(this.mesh);
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.s = new THREE.Vector3(); this.p = new THREE.Vector3();
    this.c = new THREE.Color();
  }
  // p: {x,y,z, vx,vy,vz, size:[sx,sy,sz], color, glow, cool, life}
  spawn(p) {
    if (this.items.length >= this.max) this.items.shift();
    p.age = 0; p.rx = Math.random() * 6; p.ry = Math.random() * 6; p.rz = Math.random() * 6;
    p.wx = (Math.random() - 0.5) * 14; p.wy = (Math.random() - 0.5) * 14; p.wz = (Math.random() - 0.5) * 14;
    this.items.push(p);
  }
  update(dt, floorAt) {
    const it = this.items;
    for (let i = it.length - 1; i >= 0; i--) {
      const p = it[i]; p.age += dt;
      if (p.age >= p.life) { it.splice(i, 1); continue; }
      p.vy -= 9.8 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.rx += p.wx * dt; p.ry += p.wy * dt; p.rz += p.wz * dt;
      const fl = floorAt(p.x, p.z) + p.size[1];
      if (p.y < fl) {
        p.y = fl;
        if (p.vy < -0.5) { p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6; p.wx *= 0.5; p.wy *= 0.5; p.wz *= 0.5; }
        else { p.vy = 0; p.vx *= 0.8; p.vz *= 0.8; p.wx *= 0.8; p.wy *= 0.8; p.wz *= 0.8; }
      }
    }
    const n = it.length;
    for (let i = 0; i < n; i++) {
      const p = it[i];
      const fade = p.age > p.life - 1 ? (p.life - p.age) : 1;
      this.p.set(p.x, p.y, p.z); this.q.setFromEuler(this.e.set(p.rx, p.ry, p.rz));
      this.s.set(p.size[0] * fade, p.size[1] * fade, p.size[2] * fade);
      this.mesh.setMatrixAt(i, this.m.compose(this.p, this.q, this.s));
      this.mesh.setColorAt(i, this.c.setHex(p.color));
      this.glow[i] = (p.glow || 0) * Math.exp(-p.age / (p.cool || 4));
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.aGlow.needsUpdate = true;
  }
}
