/* Haardvuur 3D – het tv-scherm (WebGL / Three.js). */
import * as THREE from './lib/three/three.module.js';
import { buildRoom, LAYOUT as L } from './3d/scene.js';
import { noiseTexture, glowTexture, emberBed } from './3d/textures.js';
import { Flames, Billboards, Sparks, emberBedMaterial } from './3d/effects.js';
import { initItemTextures, buildItem, applyBurn, DEFS } from './3d/items.js';
import { createAudio } from './3d/audio.js';

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const params = new URLSearchParams(location.search);
const HD = params.get('q') === 'hd';

// ---------------------------------------------------------------- renderer, camera, licht
const canvas = document.getElementById('scene3d');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x020100);
const ZOOM = parseFloat(params.get('zoom')) || 1;   // ?zoom=3: inzoomen op het vuur (testen)
const camera = new THREE.PerspectiveCamera(38 / ZOOM, 16 / 9, 0.05, 30);
const CAM = new THREE.Vector3(0, 0.98, 3.25);
const LOOK = ZOOM > 1 ? new THREE.Vector3(0, 0.42, -0.15) : new THREE.Vector3(0, 0.74, 0);
const camPos = CAM.clone();

let quality = 1;   // schaal van de resolutie, zakt op trage toestellen
const sparksScale = { value: 1000 };
function resize() {
  const aspect = innerWidth / Math.max(1, innerHeight);
  const target = HD ? 1080 : 720;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, target / innerHeight) * quality);
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = aspect;
  camPos.copy(CAM).multiplyScalar(1).setZ(CAM.z * Math.max(1, (16 / 9) / aspect * 0.9));
  camera.updateProjectionMatrix();
  sparksScale.value = renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
}

scene.add(new THREE.HemisphereLight(0x3a2a20, 0x070403, 0.22));
const fireA = new THREE.PointLight(0xff7428, 0, 0, 2); fireA.position.set(-0.12, 0.42, -0.14); scene.add(fireA);
const fireB = new THREE.PointLight(0xff8a38, 0, 0, 2); fireB.position.set(0.14, 0.5, -0.1); scene.add(fireB);
const fireFront = new THREE.PointLight(0xff8a40, 0, 0, 2); fireFront.position.set(0, 0.95, 0.7); scene.add(fireFront);
const flashL = new THREE.PointLight(0xffc080, 0, 0, 2); flashL.position.set(0, 0.5, 0.1); scene.add(flashL);

const room = buildRoom(scene);
const candleL = new THREE.PointLight(0xffb060, 0.05, 0, 2); candleL.position.set(-0.84, 1.82, 0.05); scene.add(candleL);

// ---------------------------------------------------------------- effecten
const NOISE = noiseTexture();
const flames = new Flames(scene, NOISE, 64);
const smoke = new Billboards(scene, NOISE, 260, 'smoke');
const fireballs = new Billboards(scene, NOISE, 60, 'fireball');
const sparks = new Sparks(scene, 1100);
sparks.uniforms.uScale = sparksScale;

const embersMat = emberBedMaterial(emberBed(), NOISE);
const emberPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.3), embersMat);
emberPlane.rotation.x = -Math.PI / 2; emberPlane.position.set(0, L.openBottom + 0.006, -0.17); emberPlane.renderOrder = 4;
scene.add(emberPlane);

const glowMat = new THREE.MeshBasicMaterial({ map: glowTexture(), color: 0xff6a20, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 });
const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.4), glowMat);
glow.position.set(0, 0.42, 0.08); glow.renderOrder = 9; scene.add(glow);

initItemTextures();
const audio = createAudio();

// ---------------------------------------------------------------- toestand
const items = [], flying = [], rockets = [], fuelFires = [];
let time = 0, intensity = 0.6, embers = 0.6, flash = 0, lightSmooth = 0.6, Lf = 0.6, fireLevel = 0.6;
let shakeT = 0, shakeAmp = 0, Q = 1, born = 0, nextPop = 0;

const halfH = (it) => it.h * it.sy / 2;

function supportY(it, x, z, others) {
  let top = L.grateY;
  for (const o of others) {
    if (o === it) continue;
    if (Math.abs(x - o.x) < (it.rx + o.rx) * 0.78 && Math.abs(z - o.z) < (it.rz + o.rz) * 0.95) top = Math.max(top, o.y + halfH(o) * 0.8);
  }
  return top + halfH(it) * 0.92;
}

function choosePlacement(it, aim) {
  const others = items.concat(flying.map((f) => f.it));
  const xMax = Math.max(0, 0.46 - it.rx * 0.85);
  const zMin = -0.34 + it.rz, zMax = -0.04 - it.rz;
  const aimX = clamp(aim * 0.35, -xMax, xMax);
  let best = null;
  for (let k = 0; k <= 8; k++) {
    for (const zf of [0.2, 0.5, 0.8]) {
      const x = clamp((k / 4 - 1) * xMax + rand(-0.02, 0.02), -xMax, xMax);
      const z = zMin > zMax ? (zMin + zMax) / 2 : lerp(zMin, zMax, zf);
      const y = supportY(it, x, z, others);
      const score = Math.abs(x - aimX) * 0.9 + (y - halfH(it) - L.grateY) * 2.2 + Math.random() * 0.06;
      if (!best || score < best.score) best = { x, y, z, score };
    }
  }
  return best;
}

function newItem(kind) {
  const b = buildItem(kind);
  return Object.assign(b, {
    x: 0, y: 0, z: 0, vy: 0, fuel: 1, heat: 0, flame: 0, char: 0, boost: 0, born: born++,
    phase: rand(0, TAU), state: 'rest', timer: 0, spin: null, sy: 1, seeds: b.flames.map(() => rand(0, 10)),
    smokeAcc: 0, flameScale: 1,
  });
}

function syncObj(it) {
  it.obj.position.set(it.x, it.y + (it.oy || 0), it.z);
}

// ---------------------------------------------------------------- gooien en landen
function throwItem(kind, aim, power, spin, name) {
  if (!DEFS[kind]) kind = 'log';
  aim = clamp(+aim || 0, -1, 1); power = clamp(+power || 0.5, 0, 1); spin = clamp(+spin || 0, -1, 1);
  if (flying.length > 6) return;
  const it = newItem(kind);
  const pl = choosePlacement(it, aim);
  it.x = pl.x; it.y = pl.y; it.z = pl.z;
  it.finalQuat = it.obj.quaternion.clone();
  flying.push({
    it, t: 0, dur: 0.95 - power * 0.25,
    sx: aim * 0.7, sy: 0.12, sz: 2.2, arc: 0.55 + power * 0.45,
    axis: new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(),
    turns: (0.8 + Math.abs(spin) * 1.6) * (spin >= 0 ? 1 : -1),
  });
  scene.add(it.obj);
  audio.unlock(); audio.whoosh(power);
  if (name) toast(name, kind);
}

const tmpQ = new THREE.Quaternion();
function updateFlying(dt) {
  for (let i = flying.length - 1; i >= 0; i--) {
    const f = flying[i], it = f.it;
    f.t += dt;
    const p = Math.min(1, f.t / f.dur);
    const x = lerp(f.sx, it.x, 1 - (1 - p) * (1 - p));
    const z = lerp(f.sz, it.z, p);
    const y = lerp(f.sy, it.y, p) + f.arc * 4 * p * (1 - p);
    it.obj.position.set(x, y + (it.oy || 0), z);
    tmpQ.setFromAxisAngle(f.axis, f.turns * TAU * (1 - p));
    it.obj.quaternion.copy(it.finalQuat).multiply(tmpQ);
    if (p >= 1) { flying.splice(i, 1); land(it); }
  }
}

function land(it) {
  it.obj.quaternion.copy(it.finalQuat);
  syncObj(it);
  items.push(it);
  const def = it.def;
  it.heat = Math.max(it.heat, 0.12); it.boost = 0.8;
  if (it.fuse) { it.state = 'fuse'; it.timer = 0; audio.fizz(it.fuse); }
  burst(it.x, it.y, it.z, it.kind === 'tire' ? 50 : 40, 1);
  for (let i = 0; i < 6; i++) {
    smoke.spawn({ x: it.x + rand(-0.12, 0.12), y: it.y, z: it.z + rand(-0.04, 0.04), vx: rand(-0.2, 0.2), vy: rand(0.2, 0.5), vz: rand(-0.05, 0.1),
      lift: 0.1, size: rand(0.08, 0.16), grow: 0.3, life: rand(1.5, 2.5), dark: 0.05, ceiling: L.ceiling + 0.2, drag: 1.2 });
  }
  flash += 0.18 + 0.1 * def.power;
  shake(0.25, 0.008 * def.thud);
  audio.thud(def.thud);
  if (it.kind === 'tree') audio.flare();
  // te veel op het vuur? Het oudste brandt sneller op.
  const burning = items.filter((o) => !o.fuse && !o.rush);
  if (burning.length > 10) burning.sort((a, b) => a.born - b.born)[0].rush = true;
}

function shake(t, amp) { shakeT = Math.max(shakeT, t); shakeAmp = Math.max(shakeAmp, amp); }

function burst(x, y, z, n, power) {
  const c = Math.round(n * Q);
  for (let i = 0; i < c; i++) {
    const heavy = Math.random() < 0.45;
    sparks.spawn({ x: x + rand(-0.1, 0.1), y: y + rand(-0.02, 0.04), z: z + rand(-0.04, 0.04),
      vx: rand(-0.7, 0.7) * power, vy: rand(0.4, 1.8) * power, vz: rand(-0.2, 0.5) * power,
      g: heavy ? -4 : 0.4, life: rand(0.6, 1.9), size: rand(0.006, 0.013), floor: L.openBottom + 0.01, ceiling: L.ceiling });
  }
}

function removeItem(it) {
  const i = items.indexOf(it);
  if (i >= 0) items.splice(i, 1);
  scene.remove(it.obj);
}

// ---------------------------------------------------------------- explosie, vuurpijl
const flashEl = document.getElementById('flash');
function screenFlash(strength, color) {
  flashEl.style.transition = 'none';
  flashEl.style.background = color || 'radial-gradient(circle at 50% 60%, rgba(255,230,180,0.95), rgba(255,140,40,0.6) 45%, rgba(120,30,0,0.2))';
  flashEl.style.opacity = String(strength);
  void flashEl.offsetWidth;
  flashEl.style.transition = 'opacity 0.9s ease-out';
  flashEl.style.opacity = '0';
}

function explode(it) {
  removeItem(it);
  const x = it.x, y = it.y, z = it.z;
  audio.boom(1);
  flash += 2.2; shake(0.8, 0.035);
  screenFlash(0.85);
  for (let i = 0; i < 16; i++) {
    fireballs.spawn({ x: x + rand(-0.08, 0.08), y: y + rand(0, 0.1), z: z + rand(-0.04, 0.1),
      vx: rand(-0.7, 0.7), vy: rand(0.4, 1.9), vz: rand(0, 1.0), lift: 0.7,
      size: rand(0.2, 0.32), grow: rand(1.0, 1.8), life: rand(0.7, 1.25), dark: 1, drag: 2.2 });
  }
  for (let i = 0; i < 240 * Q; i++) {
    sparks.spawn({ x, y: y + 0.05, z, vx: rand(-2.6, 2.6), vy: rand(0.5, 4.2), vz: rand(-0.4, 2.8),
      g: -6.5, life: rand(0.8, 2.4), size: rand(0.008, 0.022), floor: 0.005, bright: 2.4 });
  }
  for (let i = 0; i < 30; i++) {
    const out = i % 3 === 0;
    smoke.spawn({ x: x + rand(-0.18, 0.18), y: y + rand(0.1, 0.45), z: out ? rand(0.02, 0.25) : z + rand(-0.05, 0.05),
      vx: rand(-0.15, 0.15), vy: rand(0.15, 0.55), vz: out ? rand(0.05, 0.25) : rand(-0.06, 0.02), lift: 0.08,
      size: rand(0.25, 0.45), grow: rand(0.25, 0.5), life: rand(4, 7), dark: rand(0.82, 0.98), ceiling: out ? 3 : L.ceiling + 0.25, drag: 0.5 });
  }
  for (const o of items) {
    const d = Math.hypot(o.x - x, o.z - z), k = Math.max(0, 1 - d / 0.65);
    if (k <= 0) continue;
    o.vy = Math.max(o.vy, rand(1.2, 2.6) * k + 0.4);
    o.spin = [rand(-7, 7) * k, rand(-3, 3) * k, rand(-7, 7) * k];
    o.heat = 1; o.boost = 1.6;
  }
  fuelFires.push({ x, z, t: 0, life: 9, power: 2.6, seeds: [rand(0, 9), rand(0, 9), rand(0, 9)] });
}

const ROCKET_COLORS = [[1, 0.25, 0.3], [0.3, 1, 0.45], [0.35, 0.55, 1], [1, 0.85, 0.25], [1, 0.4, 1]];
function launchRocket(it) {
  const i = items.indexOf(it);
  if (i >= 0) items.splice(i, 1);
  it.obj.rotation.set(0, 0, 0.95);
  rockets.push({ obj: it.obj, x: it.x, y: it.y, z: it.z, vx: rand(-0.25, 0.25), vy: 1.4, t: 0, color: ROCKET_COLORS[Math.floor(Math.random() * ROCKET_COLORS.length)], done: false });
  audio.whistle();
}

function updateRockets(dt) {
  for (let i = rockets.length - 1; i >= 0; i--) {
    const r = rockets[i];
    r.t += dt;
    if (!r.done) {
      r.vy += 7 * dt;
      r.x += (r.vx + Math.sin(r.t * 18) * 0.25) * dt; r.y += r.vy * dt;
      r.obj.position.set(r.x, r.y, r.z);
      for (let k = 0; k < 6; k++) {
        sparks.spawn({ x: r.x + rand(-0.01, 0.01), y: r.y - 0.12, z: r.z, vx: rand(-0.3, 0.3), vy: rand(-1.2, -0.3), vz: rand(-0.1, 0.1),
          g: -2, life: rand(0.3, 0.7), size: rand(0.006, 0.012), color: [1, 0.9, 0.6], bright: 2 });
      }
      // net onder de schouw ontploft hij: een bol gekleurde vonken
      if (r.y > 0.82) {
        rockets.splice(i, 1);
        scene.remove(r.obj);
        audio.bang();
        flash += 0.9; shake(0.3, 0.012);
        flashL.color.setRGB(r.color[0], r.color[1], r.color[2]);
        const [cr, cg, cb] = r.color.map((v) => Math.round(v * 255));
        screenFlash(0.35, `radial-gradient(circle at 50% 42%, rgba(${cr},${cg},${cb},0.8), rgba(${cr},${cg},${cb},0.15) 40%, rgba(0,0,0,0) 70%)`);
        const c2 = ROCKET_COLORS[Math.floor(Math.random() * ROCKET_COLORS.length)];
        for (let k = 0; k < 240 * Q; k++) {
          const a = rand(0, TAU), el = rand(-1, 1), sp = rand(0.7, 1.7), h = Math.sqrt(1 - el * el);
          const c = Math.random() < 0.15 ? [1, 0.95, 0.8] : (k % 3 === 0 ? c2 : r.color);
          sparks.spawn({ x: r.x, y: r.y, z: -0.16, vx: Math.cos(a) * h * sp, vy: el * sp, vz: Math.sin(a) * h * sp * 0.5,
            g: -1.6, life: rand(1.1, 2.3), size: rand(0.01, 0.02), color: c, floor: L.openBottom + 0.01, ceiling: L.ceiling, bright: 2.8 });
        }
        for (let k = 0; k < 5; k++) {
          smoke.spawn({ x: r.x + rand(-0.1, 0.1), y: r.y, z: -0.16, vx: rand(-0.1, 0.1), vy: rand(0.05, 0.2), vz: 0, lift: 0.05,
            size: rand(0.15, 0.25), grow: 0.25, life: rand(2, 3), dark: 0.2, ceiling: L.ceiling + 0.2, drag: 0.8 });
        }
      }
    }
  }
}

// ---------------------------------------------------------------- update
function update(dt) {
  time += dt;
  const kindle = clamp(intensity + embers * 0.5, 0.25, 1);
  let power = 0;

  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i], def = it.def;
    if (it.rocket) {
      if (it.state === 'fuse') {
        it.timer += dt;
        if (Math.random() < 0.7) sparks.spawn({ x: it.x - 0.12, y: it.y - 0.05, z: it.z, vx: rand(-0.4, 0.4), vy: rand(0.2, 0.9), vz: rand(-0.2, 0.2), g: -1, life: rand(0.2, 0.5), size: 0.008, color: [1, 0.9, 0.6] });
        if (it.timer >= it.fuse) launchRocket(it);
      }
      continue;
    }
    if (it.heat < 1 && it.fuel > 0.02) it.heat = Math.min(1, it.heat + dt / def.ignite * kindle);
    it.fuel -= dt * def.burn * (0.25 + 0.75 * it.heat) * (it.rush ? 4 : 1);
    if (it.state === 'fuse') {
      it.timer += dt;
      it.obj.rotation.z = Math.sin(time * 40) * 0.02 * (it.timer / it.fuse);
      if (it.timer >= it.fuse) { explode(it); continue; }
    }
    if (it.fuel <= 0) {
      embers = Math.min(1, embers + def.ember);
      burst(it.x, it.y, it.z, 12, 0.5);
      removeItem(it);
      continue;
    }
    it.flame = it.heat * clamp(it.fuel / 0.25, 0, 1);
    it.char = clamp((1 - it.fuel) * 1.3 + it.heat * 0.25, 0, 1);
    if (it.boost > 0) it.boost -= dt;
    power += it.flame * def.power;

    // vorm volgt het opbranden
    if (it.kind === 'log' || it.kind === 'sticks') {
      it.sy = 0.6 + 0.4 * it.fuel;
      it.obj.scale.set(0.85 + 0.15 * it.fuel, it.sy, it.sy);
    } else if (it.melt) {
      it.sy = 0.55 + 0.45 * it.fuel;
      it.obj.scale.set(1 + 0.12 * (1 - it.fuel), it.sy, 1 + 0.2 * (1 - it.fuel));
    } else if (it.shrink) {
      const s = 0.25 + 0.75 * it.fuel;
      for (const c of it.shrink) c.scale.setScalar(s);
      it.sy = 0.4 + 0.6 * it.fuel;
    }
    const glowAmt = it.heat * (0.08 + 0.92 * Math.pow(it.char, 1.6)) * (0.7 + 0.3 * Math.sin(time * 3 + it.phase)) * (0.6 + 0.4 * clamp(Lf, 0, 1)) * 1.1
      + (it.fuel < 0.3 ? (0.3 - it.fuel) * 2 : 0);
    applyBurn(it, it.char, glowAmt);
  }

  // brandende benzine na een explosie
  for (let i = fuelFires.length - 1; i >= 0; i--) {
    const f = fuelFires[i]; f.t += dt;
    if (f.t >= f.life) { fuelFires.splice(i, 1); continue; }
    f.level = Math.pow(1 - f.t / f.life, 1.5);
    power += f.level * f.power;
  }

  intensity = clamp(power / 2.6, 0, 1.3);
  embers = clamp(embers - dt * 0.0035 + intensity * dt * 0.004, 0, 1);
  flash *= Math.exp(-dt * 3.5);
  const light = intensity * 0.85 + embers * 0.18;
  lightSmooth += (light - lightSmooth) * Math.min(1, dt * 2.5);
  Lf = lightSmooth * (0.9 + 0.06 * Math.sin(time * 8.3) + 0.04 * Math.sin(time * 19.7 + 1.3) + rand(-0.025, 0.025));
  fireLevel = clamp(intensity * 0.9 + embers * 0.12, 0, 1);

  settle(dt);
  spawnEffects(dt);
  updateFlying(dt);
  updateRockets(dt);

  smoke.update(dt, time, clamp(Lf, 0, 1.2));
  fireballs.update(dt, time);
  sparks.update(dt);
  embersMat.uniforms.uTime.value = time;
  embersMat.uniforms.uPower.value = Math.min(1.1, embers * 0.7 + intensity * 0.3);

  shakeT = Math.max(0, shakeT - dt);
  if (shakeT === 0) shakeAmp = 0;
  audio.update(dt, clamp(intensity, 0, 1));
}

function settle(dt) {
  const order = items.slice().sort((a, b) => a.y - b.y);
  const done = [];
  for (const it of order) {
    const target = supportY(it, it.x, it.z, done);
    if (it.vy !== 0 || it.y > target + 0.002) {
      it.vy -= 9.8 * dt; it.y += it.vy * dt;
      if (it.spin) { it.obj.rotation.x += it.spin[0] * dt; it.obj.rotation.y += it.spin[1] * dt; it.obj.rotation.z += it.spin[2] * dt; }
      if (it.y <= target) {
        it.y = target;
        if (it.vy < -1.1) { burst(it.x, it.y, it.z, Math.round(-it.vy * 8), 0.6); audio.crackle(0.6); }
        it.vy = 0; it.spin = null;
      }
    } else if (it.y < target) it.y = target;
    syncObj(it);
    done.push(it);
  }
}

function spawnEffects(dt) {
  const big = 0.6 + 0.5 * Math.min(1.2, intensity);
  for (const it of items) {
    const def = it.def;
    if (it.rocket) continue;
    // rook: nat/vers hout rookt meer, een autoband enorm
    const rate = def.smoke * (0.25 + 0.75 * it.heat) + (it.heat < 0.6 ? 2 : 0);
    it.smokeAcc += rate * dt * Q;
    while (it.smokeAcc >= 1) {
      it.smokeAcc -= 1;
      const thick = def.dark > 0.8;
      const spill = thick && Math.random() < 0.12;
      smoke.spawn({
        x: it.x + rand(-it.rx, it.rx) * 0.6, y: spill ? rand(0.75, 0.85) : it.y + halfH(it), z: spill ? rand(0.01, 0.08) : it.z + rand(-0.03, 0.03),
        vx: rand(-0.03, 0.03), vy: rand(0.22, 0.42) * (thick ? 1.4 : 1), vz: spill ? rand(0.04, 0.14) : rand(-0.04, 0.0),
        lift: 0.12, size: rand(0.1, 0.17) * (thick ? 1.5 : 1), grow: thick ? 0.38 : 0.24, life: rand(2.5, 4.5),
        dark: clamp(def.dark * rand(0.85, 1.1), 0, 1), ceiling: spill ? 3 : L.ceiling + 0.2, drag: 0.3,
      });
    }
    if (it.flame > 0.05 && Math.random() < def.sparks * it.flame * dt * Q) {
      sparks.spawn({ x: it.x + rand(-it.rx, it.rx) * 0.7, y: it.y + halfH(it), z: it.z + rand(-0.03, 0.03),
        vx: rand(-0.15, 0.15), vy: rand(0.5, 1.3), vz: rand(-0.05, 0.08), g: 0.3, life: rand(1, 2.2), size: rand(0.005, 0.01), ceiling: L.ceiling });
    }
    if (def.pops && it.flame > 0.1 && Math.random() < def.pops * it.flame * dt) { burst(it.x, it.y + 0.02, it.z, 10, 0.6); audio.pop(); }
  }
  if (time > nextPop) {
    nextPop = time + rand(0.4, 3) / (0.3 + intensity);
    if (items.length) burst(rand(-0.25, 0.25), L.grateY + 0.05, rand(-0.25, -0.08), 4 * intensity, 0.5);
  }
}

// ---------------------------------------------------------------- tekenen
function drawFlames() {
  flames.begin();
  const big = 0.8 + 0.3 * Math.min(1.2, intensity);
  for (const it of items) {
    if (it.flame <= 0.03 && !(it.state === 'fuse' && it.heat > 0.1)) continue;
    const f = Math.max(it.flame, it.state === 'fuse' ? it.heat * 0.6 : 0);
    const yaw = it.obj.rotation.y, c = Math.cos(yaw), s = Math.sin(yaw);
    const boost = it.boost > 0 ? 1.3 : 1;
    it.flames.forEach((slot, k) => {
      const flick = 0.88 + 0.12 * Math.sin(time * 7 + it.seeds[k] * 3);
      const x = it.x + slot.dx * c, z = it.z - slot.dx * s + (k % 2 ? 0.035 : -0.03);
      flames.add(x, it.y + halfH(it) * 0.1, z, slot.w * (0.85 + 0.3 * f), slot.h * (0.4 + 0.75 * f) * big * boost * flick, 0.65 + 0.5 * f, it.seeds[k], time);
    });
  }
  for (const f of fuelFires) {
    [-0.22, 0, 0.22].forEach((dx, k) => {
      flames.add(clamp(f.x + dx, -0.4, 0.4), L.grateY - 0.04, f.z + (k - 1) * 0.03, 0.42, 0.95 * f.level + 0.1, 0.7 + 0.6 * f.level, f.seeds[k], time);
    });
  }
  const e = Math.min(1, embers + intensity * 0.3);
  if (e > 0.05) {
    flames.add(-0.15, L.openBottom + 0.02, -0.2, 0.5, 0.12 * e, 0.5 * e + 0.2, 1.7, time);
    flames.add(0.16, L.openBottom + 0.02, -0.15, 0.5, 0.1 * e, 0.5 * e + 0.2, 4.2, time);
  }
  room.candles.forEach((p, i) => {
    const fl = 0.9 + 0.1 * Math.sin(time * (9 + i) + i * 2);
    flames.add(p.x + Math.sin(time * 2.3 + i) * 0.002, p.y - 0.012, p.z, 0.024, 0.07 * fl, 1.05, 2 + i, time * 0.6, 0, 9);
  });
  flames.end();
}

function render() {
  const L1 = clamp(Lf, 0, 1.3);
  const fl1 = 0.85 + 0.15 * Math.sin(time * 11.3), fl2 = 0.85 + 0.15 * Math.sin(time * 13.7 + 1);
  fireA.intensity = 1.5 * L1 * fl1; fireB.intensity = 1.3 * L1 * fl2; fireFront.intensity = 1.1 * L1;
  fireA.position.x = -0.12 + Math.sin(time * 3.1) * 0.03; fireB.position.x = 0.14 + Math.sin(time * 2.7 + 2) * 0.03;
  flashL.intensity = flash * 6;
  if (flash < 0.05) flashL.color.setHex(0xffc080);
  glowMat.opacity = 0.16 * L1 + 0.12 * Math.min(1, flash);
  drawFlames();

  const sh = shakeT > 0 ? shakeAmp : 0;
  camera.position.set(camPos.x + Math.sin(time / 9.7) * 0.01 + rand(-sh, sh), camPos.y + Math.sin(time / 13.1) * 0.006 + rand(-sh, sh), camPos.z);
  camera.lookAt(LOOK);
  renderer.render(scene, camera);
}

// ---------------------------------------------------------------- kamercode, QR, verbinding, meldingen
const $ = (id) => document.getElementById(id);
const card = $('card'), playersEl = $('players'), dotEl = $('dot'), lowEl = $('low'), soundEl = $('sound'), toastsEl = $('toasts');
const ALPH = 'ABCDEFGHJKLMNPQRSTUVWXYZ', CODE_RE = /^[A-HJ-NP-Z]{4}$/;

function pickRoom() {
  const q = (params.get('room') || '').toUpperCase();
  if (CODE_RE.test(q)) return q;
  let c = null;
  try { c = localStorage.getItem('haardvuur.room'); } catch (e) { /* privévenster */ }
  if (!c || !CODE_RE.test(c)) {
    c = '';
    for (let i = 0; i < 4; i++) c += ALPH[Math.floor(Math.random() * ALPH.length)];
    try { localStorage.setItem('haardvuur.room', c); } catch (e) { /* geen opslag */ }
  }
  return c;
}
const roomCode = pickRoom();
const phoneUrl = location.origin + '/' + roomCode;
$('code').textContent = roomCode;
$('url').textContent = location.host + '/' + roomCode;

(function drawQR() {
  if (typeof window.qrcode !== 'function') return;
  const qr = window.qrcode(0, 'M'); qr.addData(phoneUrl); qr.make();
  const n = qr.getModuleCount(), q = 3, cell = 8, size = (n + q * 2) * cell;
  const c = $('qr'); c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, size, size);
  g.fillStyle = '#1a0e07';
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (qr.isDark(r, k)) g.fillRect((k + q) * cell, (r + q) * cell, cell, cell);
})();

function toast(name, kind) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = name + ' gooit ' + DEFS[kind].label + ' op het vuur';
  toastsEl.appendChild(el);
  while (toastsEl.children.length > 4) toastsEl.firstChild.remove();
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 800); }, 4500);
}

let ws = null, retry = 0, pingTimer = 0, sentLevel = -1, netOk = false, phones = 0, names = [], received = 0;
let lastPhoneChange = 0, showUntil = performance.now() + 30000;
function connect() {
  if (ws && ws.readyState <= 1) return;
  try {
    ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws/' + roomCode + '?role=tv');
  } catch (e) { setTimeout(connect, 3000); return; }
  ws.onopen = () => {
    netOk = true; retry = 0; sentLevel = -1;
    clearInterval(pingTimer);
    pingTimer = setInterval(() => { if (ws.readyState === 1) ws.send('ping'); }, 25000);
  };
  ws.onmessage = (e) => {
    if (e.data === 'pong') return;
    let m; try { m = JSON.parse(e.data); } catch (err) { return; }
    if (m.t === 'throw') { received++; throwItem(m.kind, m.aim, m.power, m.spin, m.name); }
    else if (m.t === 'status') {
      if (m.phones !== phones) lastPhoneChange = performance.now();
      phones = m.phones; names = Array.isArray(m.names) ? m.names : [];
    }
  };
  ws.onclose = () => {
    netOk = false; clearInterval(pingTimer);
    setTimeout(connect, Math.min(15000, 1000 * Math.pow(2, retry++)));
  };
}

setInterval(() => {
  const lvl = Math.round(fireLevel * 20) / 20;
  if (ws && ws.readyState === 1 && lvl !== sentLevel) { sentLevel = lvl; ws.send(JSON.stringify({ t: 'fire', level: lvl })); }
}, 1000);

setInterval(() => {
  const now = performance.now();
  card.classList.toggle('dim', phones > 0 && now > showUntil && now - lastPhoneChange > 15000);
  const named = names.filter(Boolean);
  playersEl.textContent = !netOk ? 'Verbinden met de server…'
    : phones === 0 ? 'Nog niemand verbonden'
    : named.length ? named.slice(0, 6).join(', ') + (phones > named.length ? ' +' + (phones - named.length) : '')
    : phones === 1 ? '1 telefoon verbonden' : phones + ' telefoons verbonden';
  dotEl.classList.toggle('on', netOk && phones > 0);
  soundEl.classList.toggle('gone', audio.running() && now > showUntil);
  lowEl.classList.toggle('show', fireLevel < 0.1 && time > 5);
}, 500);

setInterval(() => { card.style.marginTop = rand(-1.5, 1.5).toFixed(2) + 'vh'; card.style.marginRight = rand(-1, 1).toFixed(2) + 'vw'; }, 180000);

// ---------------------------------------------------------------- bediening met de afstandsbediening
function wake() {
  audio.unlock();
  showUntil = performance.now() + 15000;
  const el = document.documentElement;
  if (!document.fullscreenElement && !document.webkitFullscreenElement) {
    try {
      const p = (el.requestFullscreen || el.webkitRequestFullscreen || function () {}).call(el);
      if (p && p.catch) p.catch(() => {});
    } catch (e) { /* geen fullscreen */ }
  }
}
const KEYS = { ArrowUp: 'log', ArrowLeft: 'sticks', ArrowRight: 'tire', ArrowDown: 'can', 38: 'log', 37: 'sticks', 39: 'tire', 40: 'can' };
window.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.keyCode === 13 || e.key === ' ') { wake(); e.preventDefault(); return; }
  const kind = KEYS[e.key] || KEYS[e.keyCode];
  if (kind) { throwItem(kind, rand(-0.6, 0.6), rand(0.4, 0.9), rand(-0.6, 0.6)); e.preventDefault(); }
  else if (/^[1-7]$/.test(e.key)) throwItem(['log', 'sticks', 'cone', 'tire', 'can', 'tree', 'rocket'][+e.key - 1], rand(-0.6, 0.6), 0.7, rand(-0.6, 0.6));
});
window.addEventListener('pointerdown', wake);
function keepAwake() { try { if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {}); } catch (e) { /* niet ondersteund */ } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') keepAwake(); });

// ---------------------------------------------------------------- start
let resizeTimer = 0;
window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(resize, 150); });
resize();

for (const [x, z, fuel] of [[-0.13, -0.2, 0.8], [0.14, -0.17, 0.7], [0.0, -0.12, 0.9]]) {
  const it = newItem('log');
  it.x = x; it.z = z; it.fuel = fuel; it.heat = 1; it.y = 2;
  it.obj.rotation.y = rand(-0.15, 0.15);
  scene.add(it.obj); items.push(it);
}
items.sort((a, b) => a.born - b.born);
// stapel meteen laten neerzetten
for (const it of items) { it.y = 0; }
for (let i = 0; i < 3; i++) { for (const it of items) it.y = supportY(it, it.x, it.z, items.filter((o) => o.born < it.born)); }
for (const it of items) syncObj(it);

if (params.get('throw')) setTimeout(() => throwItem(params.get('throw'), 0, 0.7, 0.3), 800);
connect();
keepAwake();

let last = performance.now(), workAvg = 8, qTimer = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const t0 = performance.now();
  update(dt);
  render();
  workAvg = workAvg * 0.95 + (performance.now() - t0) * 0.05;
  qTimer += dt;
  if (qTimer > 2.5) {
    qTimer = 0;
    if (workAvg > 16 && quality > 0.6) { quality = Math.max(0.6, quality * 0.88); Q = Math.max(0.4, Q * 0.85); resize(); }
    else if (workAvg < 8 && quality < 1) { quality = Math.min(1, quality * 1.05); Q = Math.min(1, Q * 1.05); resize(); }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame((t) => { last = t; window.__haard3dReady = true; frame(t); });

window.haardvuur = {
  throwItem,
  get state() { return { items: items.length, flying: flying.length, received, intensity, embers, fireLevel, Q, quality, workAvg, phones, names, netOk, room: roomCode }; },
};
