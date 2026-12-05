/* Haardvuur 3D – het tv-scherm (WebGL2 / Three.js). */
import * as THREE from './lib/three/three.module.js';
import { buildRoom, LAYOUT as L } from './3d/scene.js';
import { noiseTexture } from './3d/textures.js';
import { Flames, Billboards, Sparks, Debris, fxShared } from './3d/effects.js';
import { initItemTextures, buildItem, applyBurn, DEFS } from './3d/items.js';
import { shared } from './3d/materials.js';
import { Post } from './3d/post.js';
import { createAudio } from './3d/audio.js';
import { loadPhotos, setMaxAnisotropy } from './3d/photo.js';

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const params = new URLSearchParams(location.search);
// Beeldjes per seconde: tv's vast op 30, zoals een console-game. Een gelijkmatig ritme oogt rustiger
// dan schommelen tussen 40 en 60, en elk beeldje krijgt dubbel zoveel tijd (dus scherper beeld).
const IS_TV = /SMART-?TV|SmartTV|Tizen|Web0S|webOS|NetCast|HbbTV|BRAVIA|AFT|CrKey|GoogleTV|Android TV|AppleTV|\bTV\b/i.test(navigator.userAgent);
const FPS = clamp(parseInt(params.get('fps'), 10) || (IS_TV ? 30 : 60), 20, 240);
const FRAME_MS = 1000 / FPS;
// deeltjes per seconde i.p.v. per beeldje, zodat 30 en 60 fps evenveel vonken geven
const perSec = (rate, dt) => { const n = rate * dt; return (n | 0) + (Math.random() < n % 1 ? 1 : 0); };

// ---------------------------------------------------------------- kwaliteit (zakt vanzelf op trage tv's)
const TIERS = {
  low:    { height: 720, post: false, shadows: false, size: 0, samples: 0, fxaa: false },
  medium: { height: 900, post: true, shadows: true, size: 512, samples: 0, fxaa: true },
  high:   { height: 1080, post: true, shadows: true, size: 512, samples: 0, fxaa: true },
  ultra:  { height: 1440, post: true, shadows: true, size: 1024, samples: 4, fxaa: false },
};
const ORDER = ['low', 'medium', 'high', 'ultra'];
let tierName = { hd: 'high', high: 'high', low: 'low', medium: 'medium', ultra: 'ultra' }[params.get('q')] || 'high';
const tierLocked = params.has('q');

// ---------------------------------------------------------------- renderer, camera, licht
const canvas = document.getElementById('scene3d');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
window.__haard3dReady = true;   // 3D werkt: de pagina hoeft niet terug te vallen op de 2D-versie

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x020100);
const fog = new THREE.FogExp2(0x070403, 0.03);
scene.fog = fog;
const ZOOM = parseFloat(params.get('zoom')) || 1;
const camera = new THREE.PerspectiveCamera(38 / ZOOM, 16 / 9, 0.05, 30);
// dichter bij het vuur: de opening vult bijna de helft van het beeld
const CAM = new THREE.Vector3(0, 0.76, 2.3);
const LOOK = ZOOM > 1 ? new THREE.Vector3(0, 0.42, -0.15) : new THREE.Vector3(0, 0.58, -0.1);
const camPos = CAM.clone();

const NOISE = noiseTexture();
shared.noise.value = NOISE;
const post = new Post(renderer, NOISE);

scene.add(new THREE.HemisphereLight(0x3a2a20, 0x070403, 0.32));
const fireA = new THREE.PointLight(0xff7428, 0, 0, 2); fireA.position.set(-0.12, 0.42, -0.16); scene.add(fireA);
const fireB = new THREE.PointLight(0xff8a38, 0, 0, 2); fireB.position.set(0.14, 0.5, -0.12); scene.add(fireB);
// spotlicht uit de haard naar de kamer: werpt de flakkerende schaduwen van rooster en hout op de vloer
const fireSpot = new THREE.SpotLight(0xff8a40, 0, 0, 1.25, 0.9, 2);
fireSpot.position.set(0, 0.42, -0.22); fireSpot.target.position.set(0, 0.1, 2.0);
fireSpot.shadow.bias = -0.0015; fireSpot.shadow.normalBias = 0.02; fireSpot.shadow.camera.near = 0.05; fireSpot.shadow.camera.far = 8;
scene.add(fireSpot, fireSpot.target);
// Bewust weinig lampen: elke lamp kost rekenwerk voor elke pixel. De flits van een explosie
// loopt via dezelfde vuurlampen (feller en even van kleur veranderd).
const FIRE_COL_A = new THREE.Color(0xff7428), FIRE_COL_S = new THREE.Color(0xff8a40);
const flashColor = new THREE.Color(0xffc080);

let room = null;   // wordt gebouwd zodra de foto-texturen geladen zijn
setMaxAnisotropy(renderer.capabilities.getMaxAnisotropy());

// omgevingslicht voor reflecties: een donkere kamer met een gloeiende vuurhaard ervoor
function buildEnvironment() {
  const pm = new THREE.PMREMGenerator(renderer);
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.BoxGeometry(8, 4, 8), new THREE.MeshBasicMaterial({ color: 0x140d08, side: THREE.BackSide })));
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.0), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 1.9, 0.45), side: THREE.DoubleSide }));
  glow.position.set(0, -0.3, -1.4); env.add(glow);
  const glow2 = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 0.4, 0.15), side: THREE.DoubleSide }));
  glow2.position.set(0, -1.6, 0); glow2.rotation.x = -Math.PI / 2; env.add(glow2);
  scene.environment = pm.fromScene(env, 0.04).texture;
  scene.environmentIntensity = 0.35;
  pm.dispose();
}

function applyTier() {
  const t = TIERS[tierName];
  post.u.uFxaa.value = t.fxaa ? 1 : 0;
  renderer.toneMapping = t.post ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  fxShared.gain.value = t.post ? 0.7 : 0.5;
  post.u.uExposure.value = 1.35;
  renderer.shadowMap.enabled = t.shadows;
  renderer.shadowMap.autoUpdate = false;
  fireSpot.castShadow = t.shadows;
  if (t.shadows) { fireSpot.shadow.mapSize.set(t.size, t.size); if (fireSpot.shadow.map) { fireSpot.shadow.map.dispose(); fireSpot.shadow.map = null; } }
  scene.traverse((o) => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.needsUpdate = true; }); });
  resize();
}

const sparksScale = { value: 1000 };
const hazeA = new THREE.Vector3(), hazeB = new THREE.Vector3();
function resize() {
  const t = TIERS[tierName];
  const aspect = innerWidth / Math.max(1, innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, t.height / innerHeight) * quality);
  renderer.setSize(innerWidth, innerHeight, false);
  const w = renderer.domElement.width, h = renderer.domElement.height;
  if (t.post) post.setSize(w, h, t.samples);
  camera.aspect = aspect;
  camPos.copy(CAM).setZ(CAM.z * Math.max(1, (16 / 9) / aspect * 0.9));
  camera.position.copy(camPos); camera.lookAt(LOOK);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  sparksScale.value = h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  // waar op het scherm de hittetrilling mag komen
  hazeA.set(-0.5, 0.3, -0.12).project(camera); hazeB.set(0.5, 1.05, -0.12).project(camera);
  post.u.uHazeRect.value.set(hazeA.x * 0.5 + 0.5, hazeA.y * 0.5 + 0.5, hazeB.x * 0.5 + 0.5, hazeB.y * 0.5 + 0.5);
}

// ---------------------------------------------------------------- effecten
const flames = new Flames(scene, NOISE, 120);
const smoke = new Billboards(scene, NOISE, 170, 'smoke', 0.85);
const fireballs = new Billboards(scene, NOISE, 50, 'fireball', 1.4);
const sparks = new Sparks(scene, 1500);
sparks.uniforms.uScale = sparksScale;
const debris = new Debris(scene, 160);

const audio = createAudio();

// ---------------------------------------------------------------- toestand
const items = [], flying = [], rockets = [], fuelFires = [];
let time = 0, intensity = 0.6, embers = 0.6, flash = 0, lightSmooth = 0.6, Lf = 0.6, fireLevel = 0.6;
let shakeT = 0, shakeAmp = 0, Q = 1, quality = 1, born = 0, nextPop = 0, wind = 0, haze = 0, frameNo = 0;
let shock = null;

const halfH = (it) => it.h * it.sy / 2;
const insideBox = (x, z) => z < 0.02 && Math.abs(x) < 0.52;
// hoogte van de vloer op een plek: haard, haardplaat of houten vloer
function floorAt(x, z) {
  if (z < 0.0 && Math.abs(x) < 0.56) return L.openBottom;
  if (z >= -0.05 && z <= 0.51 && Math.abs(x) <= 1.12) return 0.1;
  return 0;
}

function supportY(it, x, z, others) {
  if (!insideBox(x, z)) return floorAt(x, z) + halfH(it) * 0.95;
  let top = L.grateY;
  for (const o of others) {
    if (o === it || !insideBox(o.x, o.z)) continue;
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
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, fuel: 1, heat: 0, flame: 0, char: 0, boost: 0, wet: 0, born: born++,
    phase: rand(0, TAU), state: 'rest', timer: 0, spin: null, sy: 1, seeds: b.flames.map(() => rand(0, 10)),
    lickSeeds: Array.from({ length: b.licks || 0 }, () => [rand(-0.42, 0.42), rand(0, 10)]),
    smokeAcc: 0, cracked: false, cracks: 0, nextCrack: rand(1.5, 3),
  });
}
function syncObj(it) { it.obj.position.set(it.x, it.y + (it.oy || 0), it.z); }

// ---------------------------------------------------------------- gooien en landen
function throwItem(kind, aim, power, spin, name) {
  if (!room) return;   // nog aan het laden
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
    turns: (kind === 'water' ? 0.25 : 0.8 + Math.abs(spin) * 1.6) * (spin >= 0 ? 1 : -1),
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
  // klein hupje bij het neerkomen
  it.vy = it.def.thud > 0.6 ? 0.35 : 0.2; it.y += 0.002;
  syncObj(it);
  items.push(it);
  const def = it.def;
  it.heat = Math.max(it.heat, def.burn ? 0.12 : 0); it.boost = 0.8;
  if (it.douse) { douse(it.douse, it); return; }
  if (it.fuse) { it.state = 'fuse'; it.timer = 0; audio.fizz(it.fuse); }
  burst(it.x, it.y, it.z, it.kind === 'tire' ? 50 : 40, 1);
  ashPuff(it.x, it.y, it.z, 6);
  flash += 0.15 + 0.1 * def.power;
  shake(0.25, 0.008 * def.thud);
  audio.thud(def.thud);
  if (it.kind === 'tree') audio.flare();
  const burning = items.filter((o) => o.def.burn && !o.fuse && !o.rush);
  if (burning.length > 11) burning.sort((a, b) => a.born - b.born)[0].rush = true;
}

function shake(t, amp) { shakeT = Math.max(shakeT, t); shakeAmp = Math.max(shakeAmp, amp); }

function burst(x, y, z, n, power, color) {
  const c = Math.round(n * Q);
  for (let i = 0; i < c; i++) {
    const heavy = Math.random() < 0.45;
    sparks.spawn({ x: x + rand(-0.1, 0.1), y: y + rand(-0.02, 0.04), z: z + rand(-0.04, 0.04),
      vx: rand(-0.7, 0.7) * power, vy: rand(0.4, 1.8) * power, vz: rand(-0.2, 0.5) * power,
      g: heavy ? -4 : 0.4, life: rand(0.6, 1.9), size: rand(0.006, 0.013), floor: floorAt(x, z) + 0.01, ceiling: insideBox(x, z) ? L.ceiling : undefined, color });
  }
}
function ashPuff(x, y, z, n) {
  for (let i = 0; i < n; i++) {
    smoke.spawn({ x: x + rand(-0.12, 0.12), y, z: z + rand(-0.04, 0.04), vx: rand(-0.25, 0.25), vy: rand(0.15, 0.45), vz: rand(-0.05, 0.12),
      lift: 0.08, size: rand(0.05, 0.1), grow: 0.18, life: rand(1.2, 2), dark: 0.05, ceiling: L.ceiling + 0.2, drag: 1.4 });
  }
}

function removeItem(it) {
  const i = items.indexOf(it);
  if (i >= 0) items.splice(i, 1);
  scene.remove(it.obj);
}

const flashEl = document.getElementById('flash');
function screenFlash(strength, color) {
  flashEl.style.transition = 'none';
  flashEl.style.background = color || 'radial-gradient(circle at 50% 60%, rgba(255,230,180,0.95), rgba(255,140,40,0.6) 45%, rgba(120,30,0,0.2))';
  flashEl.style.opacity = String(strength);
  void flashEl.offsetWidth;
  flashEl.style.transition = 'opacity 0.9s ease-out';
  flashEl.style.opacity = '0';
}
const tmpV = new THREE.Vector3();
function startShock(x, y, z, amp) {
  tmpV.set(x, y, z).project(camera);
  shock = { t: 0, x: tmpV.x * 0.5 + 0.5, y: tmpV.y * 0.5 + 0.5, amp };
}

// ---------------------------------------------------------------- ontploffingen
function explode(it, scale = 1) {
  removeItem(it);
  const x = it.x, y = it.y, z = it.z, big = scale > 1.6;
  audio.boom(Math.min(1.6, scale));
  flash += 2.2 * scale; shake(0.8 * scale, 0.035 * scale);
  screenFlash(Math.min(1, 0.8 * scale), big ? 'radial-gradient(circle at 50% 55%, rgba(255,255,240,1), rgba(255,200,120,0.85) 40%, rgba(255,120,30,0.5))' : null);
  startShock(x, y + 0.1, z, 0.025 * scale);
  for (let i = 0; i < 10 * scale; i++) {
    fireballs.spawn({ x: x + rand(-0.08, 0.08), y: y + rand(0, 0.1), z: z + rand(-0.04, 0.1),
      vx: rand(-0.7, 0.7) * scale, vy: rand(0.4, 1.9) * scale, vz: rand(0, 1.0) * scale, lift: 0.7,
      size: rand(0.2, 0.32) * scale, grow: rand(1.0, 1.8) * scale, life: rand(0.7, 1.25), dark: 1, drag: 2.2 });
  }
  for (let i = 0; i < 170 * Q * scale; i++) {
    sparks.spawn({ x, y: y + 0.05, z, vx: rand(-2.6, 2.6) * scale, vy: rand(0.5, 4.2), vz: rand(-0.4, 2.8) * scale,
      g: -6.5, life: rand(0.8, 2.4), size: rand(0.008, 0.022), floor: 0.005, bright: 2.6 });
  }
  for (let i = 0; i < 16 * scale; i++) {
    debris.spawn({ x: x + rand(-0.05, 0.05), y: y + 0.05, z, vx: rand(-2.2, 2.2) * scale, vy: rand(1, 3.6) * Math.sqrt(scale), vz: rand(0.2, 2.6) * scale,
      size: [rand(0.006, 0.02), rand(0.005, 0.014), rand(0.006, 0.02)], color: Math.random() < 0.5 ? 0x1a1410 : 0x3a2a1c, glow: rand(1.5, 4), cool: rand(2, 6), life: rand(8, 16) });
  }
  // minder, maar dichtere rookwolken; de kamer vult zich vooral via de (goedkope) mist
  const puffs = Math.round(13 * Math.sqrt(scale));
  for (let i = 0; i < puffs; i++) {
    const out = i % 3 === 0 || big;
    smoke.spawn({ x: x + rand(-0.18, 0.18) * scale, y: y + rand(0.1, 0.45), z: out ? rand(0.02, 0.3) * scale : z + rand(-0.05, 0.05),
      vx: rand(-0.15, 0.15) * scale, vy: rand(0.15, 0.5), vz: out ? rand(0.05, 0.25) : rand(-0.06, 0.02), lift: 0.08,
      size: rand(0.25, 0.4), grow: rand(0.2, 0.35), life: rand(2.6, 4.5), dark: rand(0.85, 0.98), ceiling: out ? 3 : L.ceiling + 0.25, drag: 0.5 });
  }
  shared.soot.value = Math.min(0.75, shared.soot.value + 0.12 * scale);
  haze += 0.65 * scale;
  for (const o of items) {
    const d = Math.hypot(o.x - x, o.z - z), k = Math.max(0, 1 - d / (0.65 * scale));
    if (k <= 0) continue;
    o.vy = Math.max(o.vy, rand(1.2, 2.6) * k * Math.sqrt(scale) + 0.4);
    if (big) { o.vx += (o.x - x) * 4 + rand(-1.2, 1.2); o.vz += rand(1.4, 3.2) * k; }
    o.spin = [rand(-7, 7) * k, rand(-3, 3) * k, rand(-7, 7) * k];
    o.heat = Math.max(o.heat, 0.8); o.boost = 1.6;
  }
  if (big) { embers *= 0.35; fuelFires.length = 0; }
  else fuelFires.push({ x, z, t: 0, life: 9, power: 2.6 * scale, seeds: [rand(0, 9), rand(0, 9), rand(0, 9)] });
}

// ---------------------------------------------------------------- blussen met water of meel
function douse(type, it) {
  const x = it.x, z = it.z, y = it.y;
  const water = type === 'water';
  for (const o of items) {
    if (o === it) continue;
    o.heat *= water ? 0.1 : 0.3; o.wet = water ? 1 : Math.max(o.wet, 0.4); o.boost = 0;
  }
  embers *= water ? 0.25 : 0.5;
  fuelFires.length = 0;
  for (let i = 0; i < (water ? 20 : 22); i++) {
    const out = Math.random() < (water ? 0.12 : 0.25);
    smoke.spawn({ x: x + rand(-0.3, 0.3), y: y + rand(-0.05, 0.2), z: out ? rand(0.02, 0.3) : z + rand(-0.08, 0.08),
      vx: rand(-0.3, 0.3) * (water ? 0.6 : 1.4), vy: water ? rand(0.35, 0.8) : rand(0.08, 0.35), vz: out ? rand(0.05, 0.25) : rand(-0.05, 0.05),
      lift: water ? 0.12 : 0.02, size: rand(0.1, 0.24), grow: water ? 0.35 : 0.45, life: rand(2, 4), dark: water ? -1 : -0.8,
      ceiling: out ? 3 : L.ceiling + 0.3, drag: water ? 0.5 : 1.2 });
  }
  if (water) {
    for (let i = 0; i < 160 * Q; i++) {
      sparks.spawn({ x: x + rand(-0.08, 0.08), y: y + 0.1, z: z + 0.05, vx: rand(-1.4, 1.4), vy: rand(0.2, 1.8), vz: rand(-0.4, 0.9),
        g: -7, life: rand(0.4, 1.1), size: rand(0.006, 0.014), color: [0.55, 0.7, 0.95], bright: 0.9, floor: floorAt(x, z) + 0.005 });
    }
    audio.splash(); audio.hiss(4);
    if (it.water) it.water.visible = false;
    it.state = 'empty'; it.timer = 0;
  } else {
    audio.poof();
    removeItem(it);
  }
  shake(0.2, 0.006);
}

// ---------------------------------------------------------------- vuurpijl
const ROCKET_COLORS = [[1, 0.25, 0.3], [0.3, 1, 0.45], [0.35, 0.55, 1], [1, 0.85, 0.25], [1, 0.4, 1]];
function launchRocket(it) {
  const i = items.indexOf(it);
  if (i >= 0) items.splice(i, 1);
  it.obj.rotation.set(0, 0, 0.95);
  rockets.push({ obj: it.obj, x: it.x, y: it.y, z: it.z, vx: rand(-0.25, 0.25), vy: 1.4, t: 0, color: ROCKET_COLORS[Math.floor(Math.random() * ROCKET_COLORS.length)] });
  audio.rocket();
}
function updateRockets(dt) {
  for (let i = rockets.length - 1; i >= 0; i--) {
    const r = rockets[i];
    r.t += dt;
    r.vy += 7 * dt;
    r.x += (r.vx + Math.sin(r.t * 18) * 0.25) * dt; r.y += r.vy * dt;
    r.obj.position.set(r.x, r.y, r.z);
    for (let k = perSec(360, dt); k > 0; k--) {
      sparks.spawn({ x: r.x + rand(-0.01, 0.01), y: r.y - 0.12 - Math.random() * r.vy * dt, z: r.z, vx: rand(-0.3, 0.3), vy: rand(-1.2, -0.3), vz: rand(-0.1, 0.1),
        g: -2, life: rand(0.3, 0.7), size: rand(0.006, 0.012), color: [1, 0.9, 0.6], bright: 2.4 });
    }
    if (r.y > 0.82) {
      rockets.splice(i, 1); scene.remove(r.obj);
      audio.bang(); flash += 0.9; shake(0.3, 0.012);
      flashColor.setRGB(r.color[0], r.color[1], r.color[2]);
      const [cr, cg, cb] = r.color.map((v) => Math.round(v * 255));
      screenFlash(0.35, `radial-gradient(circle at 50% 42%, rgba(${cr},${cg},${cb},0.8), rgba(${cr},${cg},${cb},0.15) 40%, rgba(0,0,0,0) 70%)`);
      const c2 = ROCKET_COLORS[Math.floor(Math.random() * ROCKET_COLORS.length)];
      for (let k = 0; k < 260 * Q; k++) {
        const a = rand(0, TAU), el = rand(-1, 1), sp = rand(0.7, 1.7), h = Math.sqrt(1 - el * el);
        const c = Math.random() < 0.15 ? [1, 0.95, 0.8] : (k % 3 === 0 ? c2 : r.color);
        sparks.spawn({ x: r.x, y: r.y, z: -0.16, vx: Math.cos(a) * h * sp, vy: el * sp, vz: Math.sin(a) * h * sp * 0.5,
          g: -1.6, life: rand(1.1, 2.3), size: rand(0.01, 0.02), color: c, floor: L.openBottom + 0.01, ceiling: L.ceiling, bright: 3 });
      }
      for (let k = 0; k < 5; k++) {
        smoke.spawn({ x: r.x + rand(-0.1, 0.1), y: r.y, z: -0.16, vx: rand(-0.1, 0.1), vy: rand(0.05, 0.2), vz: 0, lift: 0.05,
          size: rand(0.15, 0.25), grow: 0.25, life: rand(2, 3), dark: 0.2, ceiling: L.ceiling + 0.2, drag: 0.8 });
      }
    }
  }
}

// ---------------------------------------------------------------- speciale gedragingen per object
const tmpW = new THREE.Vector3();
function special(it, dt) {
  if (it.rocket) {
    if (it.state === 'fuse') {
      it.timer += dt;
      for (let k = perSec(42, dt); k > 0; k--) sparks.spawn({ x: it.x - 0.12, y: it.y - 0.05, z: it.z, vx: rand(-0.4, 0.4), vy: rand(0.2, 0.9), vz: rand(-0.2, 0.2), g: -1, life: rand(0.2, 0.5), size: 0.008, color: [1, 0.9, 0.6] });
      if (it.timer >= it.fuse) launchRocket(it);
    }
    return true;
  }
  if (it.dynamite && it.state === 'fuse') {
    it.timer += dt;
    // vonk loopt langs de lont naar de staven
    const t = clamp(1 - it.timer / it.fuse, 0, 1);
    it.fuseCurve.getPoint(t, tmpW); it.obj.localToWorld(tmpW);
    for (let k = perSec(180, dt); k > 0; k--) sparks.spawn({ x: tmpW.x, y: tmpW.y, z: tmpW.z, vx: rand(-0.5, 0.5), vy: rand(0.1, 0.9), vz: rand(-0.3, 0.3), g: -2, life: rand(0.15, 0.4), size: rand(0.006, 0.012), color: [1, 0.85, 0.5], bright: 3 });
    if (it.timer >= it.fuse) explode(it, 2.4);
    return true;
  }
  if (it.gas) {
    if (it.state === 'fuse') {
      it.timer += dt;
      if (it.timer >= it.fuse) { it.state = 'jet'; it.timer = 0; audio.jet(2.6); }
    } else if (it.state === 'jet') {
      it.timer += dt;
      it.obj.rotation.y += dt * (4 + it.timer * 3);
      it.obj.position.y = it.y + Math.abs(Math.sin(time * 20)) * 0.01;
      for (const o of items) if (o !== it && Math.hypot(o.x - it.x, o.z - it.z) < 0.4) o.heat = Math.min(1, o.heat + dt * 0.6);
      if (it.timer >= 2.6) explode(it, 1.3);
    }
    return true;
  }
  if (it.asbestos) {
    it.heat = Math.min(1, it.heat + dt * 0.25 * clamp(intensity + embers * 0.5, 0.2, 1.2));
    if (it.heat > 0.3) {
      it.nextCrack -= dt;
      if (it.nextCrack <= 0) {
        it.cracks++; it.nextCrack = rand(1.2, 3);
        audio.crack(); shake(0.15, 0.006);
        it.vy = 0.8; it.spin = [rand(-3, 3), rand(-1, 1), rand(-3, 3)];
        const n = it.cracks >= 4 ? 30 : 8;
        for (let k = 0; k < n; k++) {
          debris.spawn({ x: it.x + rand(-0.15, 0.15), y: it.y + 0.02, z: it.z + rand(-0.05, 0.05), vx: rand(-1.2, 1.2), vy: rand(0.8, 2.4), vz: rand(-0.2, 1.4),
            size: [rand(0.015, 0.04), 0.004, rand(0.015, 0.035)], color: 0x9a9890, glow: 0, life: rand(10, 18) });
        }
        ashPuff(it.x, it.y, it.z, it.cracks >= 4 ? 14 : 5);
        if (it.cracks >= 4) removeItem(it);
      }
    }
    return true;
  }
  if (it.paint && it.state === 'fuse') {
    it.timer += dt;
    if (it.timer >= it.fuse) {
      it.state = 'rest';
      it.lid.visible = false;
      audio.bang();
      debris.spawn({ x: it.x, y: it.y + 0.08, z: it.z, vx: rand(-0.6, 0.6), vy: 3.2, vz: rand(0.3, 1.2), size: [0.07, 0.006, 0.07], color: 0xb8bcc0, glow: 0.4, cool: 1, life: 14 });
      fuelFires.push({ x: it.x, z: it.z, t: 0, life: 8, power: 1.8, tint: it.tint, seeds: [rand(0, 9), rand(0, 9), rand(0, 9)] });
      flash += 0.8; it.paintTint = it.tint; it.heat = 1;
      for (let k = 0; k < 60 * Q; k++) burst(it.x, it.y + 0.06, it.z, 1, 1.4, it.tint.map((v) => Math.min(1, v * 0.7)));
    }
  }
  if (it.state === 'empty') {
    it.timer += dt;
    if (it.timer > 25) { it.obj.scale.multiplyScalar(1 - dt * 2); if (it.obj.scale.x < 0.05) removeItem(it); }
    return true;
  }
  return false;
}

// ---------------------------------------------------------------- update
function update(dt) {
  time += dt;
  shared.time.value = time;
  wind *= Math.exp(-dt * 2.5);
  fxShared.wind.value = wind;
  const kindle = clamp(intensity + embers * 0.5 + wind, 0.25, 1.4);
  let power = 0;

  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i], def = it.def;
    if (special(it, dt)) continue;
    if (!items.includes(it)) continue;
    it.wet = Math.max(0, it.wet - dt * 0.035);
    if (def.burn && it.heat < 1 && it.fuel > 0.02) it.heat = Math.min(1, it.heat + dt / def.ignite * kindle * (1 - 0.85 * it.wet));
    else if (!def.burn) it.heat = Math.min(1, it.heat + dt / def.ignite * kindle);
    const outside = !insideBox(it.x, it.z);
    it.fuel -= dt * def.burn * (0.25 + 0.75 * it.heat) * (it.rush || outside ? 4 : 1) * (1 + wind);
    if (it.state === 'fuse' && it.fuse && !it.paint) {
      it.timer += dt;
      it.obj.rotation.z = Math.sin(time * 40) * 0.02 * (it.timer / it.fuse);
      if (it.timer >= it.fuse) { explode(it, 1); continue; }
    }
    if (def.burn && it.fuel <= 0) {
      embers = Math.min(1, embers + def.ember);
      burst(it.x, it.y, it.z, 12, 0.5);
      removeItem(it);
      continue;
    }
    if (!def.burn) { it.flame = 0; continue; }
    it.flame = it.heat * clamp(it.fuel / 0.25, 0, 1) * (1 - 0.7 * it.wet);
    it.char = clamp((1 - it.fuel) * 1.3 + it.heat * 0.25, 0, 1);
    if (it.boost > 0) it.boost -= dt;
    power += it.flame * def.power * (outside ? 0.4 : 1);

    // verbrokkelen: een half opgebrand blok breekt en laat gloeiende kooltjes vallen
    // europallet: planken vallen er één voor één af
    if (it.pallet) {
      const drop = [0.82, 0.66, 0.5, 0.36, 0.22];
      it.dropped = it.dropped || 0;
      while (it.dropped < 5 && it.fuel < drop[it.dropped]) {
        const b = it.boards[it.dropped++];
        b.visible = false;
        burst(it.x + rand(-0.3, 0.3), it.y, it.z, 30, 0.9); audio.crackle(0.8); audio.pop();
        debris.spawn({ x: it.x + rand(-0.2, 0.2), y: it.y + 0.15, z: it.z + 0.05, vx: rand(-0.4, 0.4), vy: rand(0.3, 1.2), vz: rand(0.1, 0.5),
          size: [0.22, 0.008, 0.04], color: 0x241a12, glow: 3, cool: 8, life: rand(20, 30) });
      }
    }
    if (!it.cracked && it.fuel < 0.4 && (it.species || it.kind === 'bat')) {
      it.cracked = true;
      burst(it.x, it.y, it.z, 25, 0.8); audio.pop();
      for (let k = 0; k < 6; k++) debris.spawn({ x: it.x + rand(-it.rx, it.rx) * 0.6, y: it.y, z: it.z + rand(-0.03, 0.03), vx: rand(-0.3, 0.3), vy: rand(0.1, 0.6), vz: rand(-0.1, 0.25),
        size: [rand(0.012, 0.025), rand(0.01, 0.02), rand(0.012, 0.025)], color: 0x15100c, glow: rand(2, 4), cool: rand(6, 14), life: rand(15, 30) });
    }
    // vorm volgt het opbranden
    if (it.species || it.kind === 'sticks' || it.kind === 'bat') {
      it.sy = 0.6 + 0.4 * it.fuel;
      it.obj.scale.set(0.85 + 0.15 * it.fuel, it.sy, it.sy);
    } else if (it.melt) {
      it.sy = 0.5 + 0.5 * it.fuel;
      it.obj.scale.set(1 + 0.15 * (1 - it.fuel), it.sy, 1 + 0.2 * (1 - it.fuel));
    } else if (it.shrink) {
      const s = 0.25 + 0.75 * it.fuel;
      for (const c of it.shrink) c.scale.setScalar(s);
      it.sy = 0.4 + 0.6 * it.fuel;
    }
    const gain = TIERS[tierName].post ? 1.8 : 1;
    const glowAmt = (it.heat * (0.08 + 0.92 * Math.pow(it.char, 1.6)) * (0.6 + 0.4 * clamp(Lf, 0, 1)) * 1.3 + (it.fuel < 0.3 ? (0.3 - it.fuel) * 2 : 0)) * (1 + wind * 1.5) * gain;
    applyBurn(it, it.char, glowAmt, it.wet);
  }

  for (let i = fuelFires.length - 1; i >= 0; i--) {
    const f = fuelFires[i]; f.t += dt;
    if (f.t >= f.life) { fuelFires.splice(i, 1); continue; }
    f.level = Math.pow(1 - f.t / f.life, 1.5);
    power += f.level * f.power;
  }

  intensity = clamp(power / 2.6 * (1 + wind * 0.8), 0, 1.4);
  embers = clamp(embers - dt * 0.0035 + intensity * dt * 0.004 + wind * dt * 0.01, 0, 1);
  flash *= Math.exp(-dt * 3.5);
  haze = Math.max(0, haze - dt * 0.12);
  shared.soot.value = Math.max(0, shared.soot.value - dt * 0.002);
  const light = intensity * 0.85 + embers * 0.18 + wind * 0.2;
  lightSmooth += (light - lightSmooth) * Math.min(1, dt * 2.5);
  Lf = lightSmooth * (0.9 + 0.06 * Math.sin(time * 8.3) + 0.04 * Math.sin(time * 19.7 + 1.3) + rand(-0.025, 0.025));
  fireLevel = clamp(intensity * 0.9 + embers * 0.12, 0, 1);

  settle(dt);
  spawnEffects(dt);
  updateFlying(dt);
  updateRockets(dt);

  smoke.update(dt, time, clamp(Lf, 0, 1.2), wind);
  fireballs.update(dt, time);
  sparks.update(dt, wind);
  debris.update(dt, floorAt);
  const post2 = TIERS[tierName].post ? 1.8 : 1;
  room.ashMat.emissiveIntensity = (embers * 0.7 + intensity * 0.3) * (1 + wind * 1.6) * post2;
  fog.density = 0.03 + haze * 0.06;

  if (shock) { shock.t += dt; if (shock.t > 0.9) shock = null; }
  shakeT = Math.max(0, shakeT - dt);
  if (shakeT === 0) shakeAmp = 0;
  audio.update(dt, clamp(intensity + wind * 0.5, 0, 1));
}

function settle(dt) {
  const order = items.slice().sort((a, b) => a.y - b.y);
  const done = [];
  for (const it of order) {
    const moving = it.vy !== 0 || it.vx !== 0 || it.vz !== 0;
    if (moving) { it.x += it.vx * dt; it.z += it.vz * dt; }
    // binnen de haard blijven, tenzij het eruit geblazen wordt
    if (it.z < -0.34 + it.rz * 0.5) { it.z = -0.34 + it.rz * 0.5; it.vz = Math.abs(it.vz) * 0.3; }
    if (insideBox(it.x, it.z) && Math.abs(it.x) > 0.48 - it.rx * 0.5 && it.vz < 1) { it.x = Math.sign(it.x) * (0.48 - it.rx * 0.5); it.vx *= -0.3; }
    const target = supportY(it, it.x, it.z, done);
    if (moving || it.y > target + 0.002) {
      it.vy -= 9.8 * dt; it.y += it.vy * dt;
      if (it.spin) { it.obj.rotation.x += it.spin[0] * dt; it.obj.rotation.y += it.spin[1] * dt; it.obj.rotation.z += it.spin[2] * dt; }
      if (it.y <= target) {
        it.y = target;
        if (it.vy < -1.1) { burst(it.x, it.y, it.z, Math.round(-it.vy * 8), 0.6); audio.crackle(0.6); }
        if (it.vy < -1.6) { it.vy *= -0.25; it.vx *= 0.5; it.vz *= 0.5; }
        else { it.vy = 0; it.vx *= 0.3; it.vz *= 0.3; if (Math.abs(it.vx) < 0.05) it.vx = 0; if (Math.abs(it.vz) < 0.05) it.vz = 0; if (!it.vx && !it.vz) it.spin = null; }
      }
    } else if (it.y < target) it.y = target;
    syncObj(it);
    done.push(it);
  }
}

function spawnEffects(dt) {
  for (const it of items) {
    const def = it.def;
    if (it.rocket) continue;
    const inside = insideBox(it.x, it.z);
    const steaming = it.wet > 0.2 && it.heat > 0.05;
    const rate = def.smoke * (0.25 + 0.75 * it.heat) + (def.burn && it.heat < 0.6 ? 2 : 0) + (steaming ? 3 * it.wet : 0);
    it.smokeAcc += rate * dt * Q;
    while (it.smokeAcc >= 1) {
      it.smokeAcc -= 1;
      const thick = def.dark > 0.8;
      const spill = thick && inside && Math.random() < 0.12;
      smoke.spawn({
        x: it.x + rand(-it.rx, it.rx) * 0.6, y: spill ? rand(0.75, 0.85) : it.y + halfH(it), z: spill ? rand(0.01, 0.08) : it.z + rand(-0.03, 0.03),
        vx: rand(-0.03, 0.03), vy: rand(0.22, 0.42) * (thick ? 1.4 : 1), vz: spill ? rand(0.04, 0.14) : rand(-0.04, 0.0),
        lift: 0.12, size: rand(0.1, 0.17) * (thick ? 1.5 : 1), grow: thick ? 0.38 : 0.24, life: rand(2.5, 4.5),
        dark: steaming && Math.random() < it.wet ? -0.6 : clamp(def.dark * rand(0.85, 1.1), 0, 1),
        ceiling: spill || !inside ? 3 : L.ceiling + 0.2, drag: 0.3,
      });
    }
    if (it.flame > 0.05 && Math.random() < (def.sparks * it.flame + wind * 6) * dt * Q) {
      sparks.spawn({ x: it.x + rand(-it.rx, it.rx) * 0.7, y: it.y + halfH(it), z: it.z + rand(-0.03, 0.03),
        vx: rand(-0.15, 0.15), vy: rand(0.5, 1.3), vz: rand(-0.05, 0.08), g: 0.3, life: rand(1, 2.2), size: rand(0.005, 0.01), ceiling: inside ? L.ceiling : undefined });
    }
    if (def.pops && it.flame > 0.1 && Math.random() < def.pops * it.flame * dt) { burst(it.x, it.y + 0.02, it.z, 10, 0.6); audio.pop(); }
    if (it.gas && it.state === 'jet') {
      for (let k = perSec(240, dt); k > 0; k--) sparks.spawn({ x: it.x, y: it.y + 0.02, z: it.z, vx: Math.cos(it.obj.rotation.y) * rand(1, 2.2), vy: rand(0, 0.6), vz: -Math.sin(it.obj.rotation.y) * rand(1, 2.2), g: 0.5, life: rand(0.2, 0.5), size: rand(0.006, 0.012), bright: 2.5 });
    }
  }
  if (time > nextPop) {
    nextPop = time + rand(0.4, 3) / (0.3 + intensity);
    if (items.length) burst(rand(-0.25, 0.25), L.grateY + 0.05, rand(-0.25, -0.08), 4 * intensity, 0.5);
  }
}

// ---------------------------------------------------------------- tekenen
const optTint = { tint: null, tintAmt: 1, ceil: 1.08, lean: 0, rot: 0 };
function opts(tint, ceil, rot) { optTint.tint = tint || null; optTint.ceil = ceil || 1.08; optTint.rot = rot || 0; return optTint; }

function drawFlames() {
  flames.begin();
  const big = (0.8 + 0.3 * Math.min(1.2, intensity)) * (1 + wind * 0.5);
  for (const it of items) {
    const ceil = insideBox(it.x, it.z) ? 1.08 : 9;
    if (it.gas && it.state === 'jet') {
      const a = it.obj.rotation.y;
      for (let k = 0; k < 3; k++) {
        flames.add(it.x, it.y + 0.02, it.z, 0.09, rand(0.3, 0.42), 1.25, 1 + k, time * 2, opts(k ? [0.6, 0.8, 1.6] : null, 9, -Math.PI / 2 + (Math.cos(a) > 0 ? 0 : Math.PI)));
      }
    }
    if (it.flame <= 0.03 && !(it.state === 'fuse' && it.heat > 0.1)) continue;
    const f = Math.max(it.flame, it.state === 'fuse' ? it.heat * 0.6 : 0);
    const yaw = it.obj.rotation.y, c = Math.cos(yaw), s = Math.sin(yaw);
    const boost = it.boost > 0 ? 1.3 : 1;
    const tint = it.tint && (it.kind === 'plastic' || it.paintTint) ? it.tint : null;
    it.flames.forEach((slot, k) => {
      const flick = 0.88 + 0.12 * Math.sin(time * 7 + it.seeds[k] * 3);
      // de grote vlammen staan achter/in het hout, zodat de blokken als donkere vormen zichtbaar blijven
      const x = it.x + slot.dx * c, z = it.z - slot.dx * s - 0.015 - (k % 2) * 0.03;
      flames.add(x, it.y + halfH(it) * 0.1, z, slot.w * (0.85 + 0.3 * f), slot.h * (it.def.flameH || 1) * (0.4 + 0.75 * f) * big * boost * flick, 0.65 + 0.5 * f, it.seeds[k], time, opts(tint, ceil));
    });
    // kleine vlammetjes die vooraan over het hout likken
    for (const [u, sd] of it.lickSeeds) {
      const x = it.x + u * it.rx * 2 * c, z = it.z - u * it.rx * 2 * s + it.rz * 0.9;
      flames.add(x, it.y - halfH(it) * 0.3, z, 0.06 + 0.03 * f, (0.06 + 0.1 * f) * big * (0.8 + 0.2 * Math.sin(time * 9 + sd)), 0.5 + 0.35 * f, sd, time * 1.3, opts(tint, ceil));
    }
  }
  for (const f of fuelFires) {
    [-0.22, 0, 0.22].forEach((dx, k) => {
      flames.add(clamp(f.x + dx, -0.4, 0.4), L.grateY - 0.04, f.z + (k - 1) * 0.03, 0.42, (0.95 * f.level + 0.1) * (1 + wind * 0.4), 0.7 + 0.6 * f.level, f.seeds[k], time, opts(f.tint));
    });
  }
  const e = Math.min(1.3, embers + intensity * 0.3 + wind * 0.8);
  if (e > 0.05) {
    flames.add(-0.15, L.openBottom + 0.02, -0.2, 0.5, 0.12 * e, 0.5 * e + 0.2, 1.7, time, opts());
    flames.add(0.16, L.openBottom + 0.02, -0.15, 0.5, 0.1 * e, 0.5 * e + 0.2, 4.2, time, opts());
  }
  room.candles.forEach((p, i) => {
    const fl = 0.9 + 0.1 * Math.sin(time * (9 + i) + i * 2);
    flames.add(p.x + Math.sin(time * 2.3 + i) * 0.002, p.y - 0.012, p.z, 0.024, 0.07 * fl, 1.05, 2 + i, time * 0.6, opts(null, 9));
  });
  flames.end();
}

function render() {
  const L1 = clamp(Lf, 0, 1.4);
  const fl1 = 0.85 + 0.15 * Math.sin(time * 11.3), fl2 = 0.85 + 0.15 * Math.sin(time * 13.7 + 1);
  const fk = Math.min(1, flash * 0.6);
  fireA.intensity = 1.5 * L1 * fl1 + flash * 4; fireB.intensity = 1.3 * L1 * fl2 + flash * 2;
  fireA.color.copy(FIRE_COL_A).lerp(flashColor, fk);
  fireA.position.x = -0.12 + Math.sin(time * 3.1) * 0.03; fireB.position.x = 0.14 + Math.sin(time * 2.7 + 2) * 0.03;
  // de spot neemt ook het werk van de vroegere vullamp over (de kamer en de vloer)
  fireSpot.intensity = 3.6 * L1 * (0.85 + 0.15 * Math.sin(time * 9.1 + 0.5)) + flash * 9;
  fireSpot.color.copy(FIRE_COL_S).lerp(flashColor, fk);
  fireSpot.position.x = Math.sin(time * 2.3) * 0.04; fireSpot.position.y = 0.42 + Math.sin(time * 3.7) * 0.02;
  if (flash < 0.05) flashColor.setHex(0xffc080);
  // schaduwen om het andere beeldje bijwerken (scheelt een volledige extra tekenbeurt)
  frameNo++;
  if (renderer.shadowMap.enabled && (FPS <= 40 || frameNo % 2 === 0 || flash > 0.3)) renderer.shadowMap.needsUpdate = true;
  drawFlames();

  const sh = shakeT > 0 ? shakeAmp : 0;
  camera.position.set(camPos.x + Math.sin(time / 9.7) * 0.01 + rand(-sh, sh), camPos.y + Math.sin(time / 13.1) * 0.006 + rand(-sh, sh), camPos.z);
  camera.lookAt(LOOK);
  if (TIERS[tierName].post) {
    const u = post.u;
    u.uTime.value = time;
    u.uHaze.value = clamp(intensity * 0.7 + wind * 0.8, 0, 1.5);
    u.uBloom.value = 0.55;
    if (shock) { u.uShock.value.set(shock.x, shock.y, shock.t * 1.3); u.uShockAmp.value = shock.amp * (1 - shock.t / 0.9); }
    else u.uShockAmp.value = 0;
    post.render(scene, camera);
  } else {
    renderer.setRenderTarget(null);
    renderer.render(scene, camera);
  }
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

function toast(name, kind, text) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = text || (name + ' gooit ' + DEFS[kind].label + ' op het vuur');
  toastsEl.appendChild(el);
  while (toastsEl.children.length > 4) toastsEl.firstChild.remove();
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 800); }, 4500);
}

let lastBlowToast = 0;
function blow(s, name) {
  s = clamp(+s || 0, 0, 1);
  wind = Math.max(wind, s);
  if (name && performance.now() - lastBlowToast > 6000) { lastBlowToast = performance.now(); toast(name, null, name + ' blaast op het vuur'); }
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
    else if (m.t === 'blow') blow(m.s, m.name);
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
const ALL = ['log', 'sticks', 'cone', 'bat', 'tire', 'bag', 'plastic', 'paint', 'asbestos', 'tree', 'can', 'gas', 'dynamite', 'rocket', 'flour', 'water'];
const KEYS = { ArrowUp: 'log', ArrowLeft: 'sticks', ArrowRight: 'tire', ArrowDown: 'can', 38: 'log', 37: 'sticks', 39: 'tire', 40: 'can' };
window.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.keyCode === 13 || e.key === ' ') { wake(); e.preventDefault(); return; }
  const kind = KEYS[e.key] || KEYS[e.keyCode];
  if (kind) { throwItem(kind, rand(-0.6, 0.6), rand(0.4, 0.9), rand(-0.6, 0.6)); e.preventDefault(); return; }
  if (/^[0-9]$/.test(e.key)) throwItem(ALL[(+e.key + 9) % 10], rand(-0.6, 0.6), 0.7, rand(-0.6, 0.6));
  else if (e.key === 'b') blow(0.9, '');
});
window.addEventListener('pointerdown', wake);
function keepAwake() { try { if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {}); } catch (e) { /* niet ondersteund */ } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') keepAwake(); });

// ---------------------------------------------------------------- start
let resizeTimer = 0;
window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(resize, 150); });

// eerst de foto-texturen laden (met een melding), dan pas de kamer en het hout bouwen
const loadingEl = Object.assign(document.createElement('div'), {
  textContent: 'De haard wordt aangestoken…',
  style: 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);color:#e8c9a0;font:2.4vh -apple-system,system-ui,sans-serif;letter-spacing:.04em;transition:opacity .8s',
});
document.body.appendChild(loadingEl);
connect();
keepAwake();
const photosDone = loadPhotos('/tex/', (p) => { loadingEl.textContent = 'De haard wordt aangestoken… ' + Math.round(p * 100) + '%'; });
Promise.race([photosDone, new Promise((r) => setTimeout(r, 20000))]).then(start);

// Alle shaders vooraf laten compileren terwijl de laadmelding nog op het scherm staat.
// Anders compileert de tv ze pas bij het eerste gebruik (bv. de eerste explosie), en dat hapert.
function warmUp() {
  const tmp = new THREE.Group();
  Object.keys(DEFS).forEach((k, i) => {
    const b = buildItem(k);
    b.obj.position.set(-0.4 + (i % 8) * 0.11, 0.25 + Math.floor(i / 8) * 0.12, -0.2);
    b.obj.scale.setScalar(0.3);
    tmp.add(b.obj);
  });
  scene.add(tmp);
  fireballs.spawn({ x: 0, y: 0.3, z: -0.2, vx: 0, vy: 0, vz: 0, size: 0.01, grow: 0, life: 0.2, dark: 0 });
  debris.spawn({ x: 0, y: 0.3, z: -0.2, vx: 0, vy: 0, vz: 0, size: [0.001, 0.001, 0.001], color: 0, glow: 0, life: 0.2 });
  fireballs.update(0.01, 0); debris.update(0.01, floorAt);
  renderer.compile(scene, camera);
  renderer.shadowMap.needsUpdate = true;
  if (TIERS[tierName].post) post.render(scene, camera); else renderer.render(scene, camera);
  scene.remove(tmp);
}

function start() {
  room = buildRoom(scene);
  initItemTextures();
  buildEnvironment();
  applyTier();
  warmUp();
  for (const [kind, x, z, fuel] of [['oak', -0.13, -0.2, 0.8], ['beech', 0.14, -0.17, 0.7], ['birch', 0.0, -0.12, 0.9]]) {
    const it = newItem(kind);
    it.x = x; it.z = z; it.fuel = fuel; it.heat = 1; it.y = 0;
    it.obj.rotation.y = rand(-0.15, 0.15);
    scene.add(it.obj); items.push(it);
  }
  for (let i = 0; i < 3; i++) for (const it of items) it.y = supportY(it, it.x, it.z, items.filter((o) => o.born < it.born));
  for (const it of items) syncObj(it);
  loadingEl.style.opacity = '0'; setTimeout(() => loadingEl.remove(), 900);
  if (params.get('throw')) setTimeout(() => throwItem(params.get('throw'), 0, 0.7, 0.3, 'Test'), 800);
  requestAnimationFrame((t) => { last = t; frame(t); });
}

// meten: hoe lang duurt een beeldje? Te traag → lagere kwaliteit
const dbg = params.has('debug') ? Object.assign(document.createElement('div'), { style: 'position:fixed;left:8px;bottom:8px;font:12px monospace;color:#9f9;background:rgba(0,0,0,.6);padding:4px 6px;z-index:99' }) : null;
if (dbg) document.body.appendChild(dbg);
// Geen sprongen naar een lager kwaliteitsniveau (dat compileert alle shaders opnieuw). In de plaats:
// haalt de tv het ritme 2 seconden niet, dan zakt de resolutie een tikje; loopt het weer vlot, dan
// klimt ze terug. Klom ze net en lukt het meteen weer niet, dan wacht ze telkens dubbel zo lang.
const SLOW_MS = Math.max(FRAME_MS * 1.15, 36), FAST_MS = Math.max(FRAME_MS * 1.06, 25);
let last = performance.now(), workAvg = 8, frameAvg = FRAME_MS, qTimer = 0, warm = 0;
let slowFor = 0, fastFor = 0, riseWait = 4, sinceRise = 99;
function frame(now) {
  requestAnimationFrame(frame);
  const ms = now - last;
  if (ms < FRAME_MS - 4) return;   // te vroeg: dit schermtikje overslaan (bij 30 fps elk tweede)
  last = now;
  const dt = Math.min(0.05, ms / 1000);
  const t0 = performance.now();
  update(dt);
  render();
  workAvg = workAvg * 0.95 + (performance.now() - t0) * 0.05;
  frameAvg = frameAvg * 0.92 + Math.min(100, ms) * 0.08;
  warm += dt; qTimer += dt;
  if (qTimer > 1) {
    qTimer = 0; sinceRise++;
    if (warm > 4 && !tierLocked && document.visibilityState === 'visible') {
      slowFor = frameAvg > SLOW_MS ? slowFor + 1 : 0;
      fastFor = frameAvg < FAST_MS ? fastFor + 1 : 0;
      if (slowFor >= 2 && quality > 0.65) {
        quality = Math.max(0.65, Math.round((quality - 0.1) * 100) / 100); resize();
        riseWait = sinceRise < 12 ? Math.min(64, riseWait * 2) : 4;
        slowFor = fastFor = 0;
      } else if (fastFor >= riseWait && quality < 1) {
        quality = Math.min(1, Math.round((quality + 0.1) * 100) / 100); resize();
        fastFor = 0; sinceRise = 0;
      }
    }
    if (workAvg > 16 && Q > 0.4) Q *= 0.85; else if (workAvg < 8 && Q < 1) Q = Math.min(1, Q * 1.05);
    if (dbg) dbg.textContent = `${tierName} · ${Math.round(quality * 100)}% resolutie · ${(1000 / frameAvg).toFixed(0)}/${FPS} fps · ${workAvg.toFixed(1)} ms cpu · Q ${Q.toFixed(2)}`;
  }
}

window.haardvuur = {
  throwItem, blow,
  setTier(n) { if (TIERS[n]) { tierName = n; applyTier(); } },
  get state() { return { items: items.length, flying: flying.length, received, intensity, embers, fireLevel, Q, tier: tierName, workAvg, frameAvg, phones, names, netOk, room: roomCode, wind }; },
};
