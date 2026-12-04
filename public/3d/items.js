// Alles wat je op het vuur kan gooien: 3D-model + hoe het brandt.
import * as THREE from '../lib/three/three.module.js';
import * as TX from './textures.js';

const rand = (a, b) => a + Math.random() * (b - a);
const EMBER = new THREE.Color(0xff5a14);

let T = null;
export function initItemTextures() {
  T = {
    bark: [TX.bark(), TX.bark()], birch: TX.bark(true),
    end: TX.endGrain(), endBirch: TX.endGrain(true),
    cracks: TX.cracks(), cracksFine: TX.cracks(256, 512, 2),
    tread: TX.tread(), paint: TX.paint(), needles: TX.needles(), stripes: TX.stripes(), scales: TX.pineScales(),
  };
  T.paint.map.repeat.set(1 / 0.24, 1 / 0.32); T.paint.map.offset.set(0.5, 0.5);
  T.paint.normal.repeat.copy(T.paint.map.repeat); T.paint.normal.offset.copy(T.paint.map.offset);
  for (const t of [T.paint.map, T.paint.normal]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return T;
}

function burnMat(opts) {
  const m = new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.92, metalness: 0, emissive: EMBER, emissiveIntensity: 0 }, opts));
  m.userData.base = m.color.clone();
  return m;
}

// Organische vervorming: zelfde verschuiving voor punten op dezelfde plek, dus geen naden.
function wobble(geo, amount, seed) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z);
    if (r < 1e-5) continue;
    const a = Math.atan2(z, x);
    const k = 1 + amount * (Math.sin(a * 3 + seed) * 0.5 + Math.sin(y * 23 + seed * 2) * 0.35 + Math.sin(a * 7 + y * 13 + seed) * 0.3);
    p.setX(i, x * k); p.setZ(i, z * k);
  }
  geo.computeVertexNormals();
}

function logMesh(len, r, birch) {
  const geo = new THREE.CylinderGeometry(r * rand(0.88, 1), r, len, 18, 6);
  wobble(geo, 0.07, Math.random() * 10);
  geo.rotateZ(Math.PI / 2);
  const bt = birch ? T.birch : T.bark[Math.floor(Math.random() * T.bark.length)];
  const barkM = burnMat({ map: bt.map, normalMap: bt.normal, emissiveMap: T.cracks });
  const endM = burnMat({ map: birch ? T.endBirch : T.end, emissiveMap: T.cracksFine, roughness: 0.85 });
  return { mesh: new THREE.Mesh(geo, [barkM, endM, endM]), mats: [barkM, endM] };
}

// Elke bouwer geeft: obj, rx/rz (halve afmetingen op de grond), h (hoogte), mats, flames (vlamplekken), orient()
const BUILDERS = {
  log() {
    const birch = Math.random() < 0.25, len = rand(0.36, 0.46), r = rand(0.042, 0.062);
    const { mesh, mats } = logMesh(len, r, birch);
    return { obj: mesh, rx: len / 2, rz: r, h: r * 2, mats, flames: [{ dx: -len * 0.2, w: len * 0.62, h: 0.42 }, { dx: len * 0.22, w: len * 0.52, h: 0.36 }, { dx: 0, w: len * 0.4, h: 0.3 }],
      orient: (o) => o.rotation.set(rand(0, 6.28), rand(-0.25, 0.25), rand(-0.04, 0.04), 'YXZ') };
  },
  sticks() {
    const g = new THREE.Group(), mats = [];
    const bt = T.bark[0];
    const m = burnMat({ map: bt.map, normalMap: bt.normal, emissiveMap: T.cracksFine, color: 0x9a8a78 });
    const em = burnMat({ map: T.end, emissiveMap: T.cracksFine });
    mats.push(m, em);
    for (let i = 0; i < 6; i++) {
      const len = rand(0.28, 0.38), r = rand(0.01, 0.018);
      const geo = new THREE.CylinderGeometry(r, r * 0.9, len, 8, 2); geo.rotateZ(Math.PI / 2);
      const s = new THREE.Mesh(geo, [m, em, em]);
      s.position.set(rand(-0.03, 0.03), rand(-0.012, 0.02), rand(-0.035, 0.035)); s.rotation.set(rand(0, 6), rand(-0.2, 0.2), rand(-0.08, 0.08));
      g.add(s);
    }
    return { obj: g, rx: 0.18, rz: 0.05, h: 0.05, mats, flames: [{ dx: -0.07, w: 0.26, h: 0.34 }, { dx: 0.08, w: 0.24, h: 0.3 }],
      orient: (o) => o.rotation.set(0, rand(-0.3, 0.3), 0) };
  },
  cone() {
    const g = new THREE.Group();
    const m = burnMat({ map: T.scales, emissiveMap: T.cracksFine, roughness: 0.95 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), m);
    body.scale.set(0.052, 0.034, 0.034); g.add(body);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.03, 6), m);
    stem.rotation.z = Math.PI / 2; stem.position.x = -0.06; g.add(stem);
    return { obj: g, rx: 0.06, rz: 0.035, h: 0.068, mats: [m], flames: [{ dx: 0, w: 0.16, h: 0.2 }],
      orient: (o) => o.rotation.set(rand(0, 6), rand(-1, 1), rand(-0.2, 0.2)) };
  },
  tire() {
    const m = burnMat({ map: T.tread.map, normalMap: T.tread.normal, emissiveMap: T.cracks, color: 0xffffff, roughness: 0.88 });
    const geo = new THREE.TorusGeometry(0.19, 0.066, 18, 56);
    const mesh = new THREE.Mesh(geo, m);
    return { obj: mesh, rx: 0.256, rz: 0.07, h: 0.512, mats: [m], melt: true,
      flames: [{ dx: -0.14, w: 0.3, h: 0.42 }, { dx: 0.14, w: 0.3, h: 0.42 }, { dx: 0, w: 0.32, h: 0.5 }],
      orient: (o) => o.rotation.set(-0.32, rand(-0.25, 0.25), rand(-0.12, 0.12)) };
  },
  can() {
    const g = new THREE.Group();
    const shape = new THREE.Shape();
    const w = 0.12, h = 0.16, r = 0.03;
    shape.moveTo(-w + r, -h); shape.lineTo(w - r, -h); shape.quadraticCurveTo(w, -h, w, -h + r);
    shape.lineTo(w, h - r); shape.quadraticCurveTo(w, h, w - r, h); shape.lineTo(-w + r, h);
    shape.quadraticCurveTo(-w, h, -w, h - r); shape.lineTo(-w, -h + r); shape.quadraticCurveTo(-w, -h, -w + r, -h);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 3, curveSegments: 6 });
    geo.translate(0, 0, -0.05);
    const m = burnMat({ map: T.paint.map, normalMap: T.paint.normal, roughness: 0.45, metalness: 0.25 });
    g.add(new THREE.Mesh(geo, m));
    const metal = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.5, metalness: 0.7 });
    for (const x of [-0.055, 0, 0.055]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 8), m);
      b.position.set(x, h + 0.035, 0); g.add(b);
    }
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.14, 10), m);
    grip.rotation.z = Math.PI / 2; grip.position.set(0, h + 0.06, 0); g.add(grip);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.04, 14), metal);
    spout.position.set(0.085, h + 0.02, 0); spout.rotation.z = -0.5; g.add(spout);
    return { obj: g, rx: 0.13, rz: 0.075, h: 0.4, mats: [m], fuse: 1.5, flames: [{ dx: 0, w: 0.26, h: 0.3 }],
      orient: (o) => o.rotation.set(0, rand(-0.5, 0.5), rand(-0.08, 0.08)) };
  },
  tree() {
    const g = new THREE.Group(), mats = [];
    const needle = burnMat({ map: T.needles, emissiveMap: T.cracksFine, color: 0xffffff, roughness: 0.9 });
    const trunkM = burnMat({ map: T.bark[1].map, emissiveMap: T.cracksFine });
    mats.push(needle, trunkM);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.16, 10), trunkM);
    trunk.position.y = 0.08; g.add(trunk);
    const cones = [];
    [[0.17, 0.22, 0.2], [0.13, 0.2, 0.32], [0.09, 0.17, 0.43]].forEach(([r, hh, y]) => {
      const geo = new THREE.ConeGeometry(r, hh, 18, 3);
      wobble(geo, 0.06, Math.random() * 9);
      const c = new THREE.Mesh(geo, needle); c.position.y = y; g.add(c); cones.push(c);
    });
    const ballCols = [0xc0181c, 0xd8a530, 0x2850b8, 0xe0e0e0];
    for (let i = 0; i < 9; i++) {
      const lvl = i % 3, r = [0.15, 0.11, 0.075][lvl], y = [0.15, 0.27, 0.39][lvl], a = Math.random() * 6.28;
      const bm = new THREE.MeshStandardMaterial({ color: ballCols[i % 4], roughness: 0.2, metalness: 0.6 });
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), bm);
      b.position.set(Math.cos(a) * r, y, Math.sin(a) * r); g.add(b); cones.push(b);
    }
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.03), new THREE.MeshStandardMaterial({ color: 0xffd060, emissive: 0xffb020, emissiveIntensity: 0.6, metalness: 0.8, roughness: 0.3 }));
    star.position.y = 0.53; g.add(star); cones.push(star);
    // schuin in de haard laten leunen, zodat je nog ziet dat het een kerstboom is
    const wrap = new THREE.Group(); wrap.add(g);
    const side = Math.random() < 0.5 ? 1 : -1;
    g.rotation.z = side * 1.05; g.position.set(side * 0.235, -0.15, 0);
    return { obj: wrap, rx: 0.26, rz: 0.17, h: 0.5, mats, shrink: cones,
      flames: [{ dx: -0.16, w: 0.36, h: 0.9 }, { dx: 0.02, w: 0.4, h: 1.0 }, { dx: 0.18, w: 0.34, h: 0.8 }],
      orient: (o) => o.rotation.set(0, rand(-0.3, 0.3), 0) };
  },
  rocket() {
    const g = new THREE.Group();
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.17, 14), new THREE.MeshStandardMaterial({ map: T.stripes, roughness: 0.6 }));
    tube.position.y = 0.085; g.add(tube);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.06, 14), new THREE.MeshStandardMaterial({ color: 0xc4161c, roughness: 0.5 }));
    tip.position.y = 0.2; g.add(tip);
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.46, 6), new THREE.MeshStandardMaterial({ color: 0x9a7a4a, roughness: 0.9 }));
    stick.position.set(0.026, -0.21, 0); g.add(stick);
    const wrap = new THREE.Group(); wrap.add(g);
    g.rotation.z = -0.95; g.position.set(-0.05, 0.02, 0);
    return { obj: wrap, rx: 0.2, rz: 0.03, h: 0.06, mats: [], fuse: 1.0, rocket: true, flames: [],
      orient: (o) => o.rotation.set(0, rand(-0.4, 0.4), 0) };
  },
};

// Hoe elk ding brandt. burn = brandstof per seconde, power = bijdrage aan het vuur.
export const DEFS = {
  log:    { label: 'een blok hout', burn: 1 / 240, ignite: 4,   power: 1.0, smoke: 1.2, dark: 0.15, sparks: 1.5, pops: 0,   ember: 0.25, thud: 1.0, spread: 0.2 },
  sticks: { label: 'takken',        burn: 1 / 30,  ignite: 0.8, power: 1.5, smoke: 1.5, dark: 0.1,  sparks: 4,   pops: 0.4, ember: 0.08, thud: 0.45, spread: 0.22 },
  cone:   { label: 'een dennenappel', burn: 1 / 22, ignite: 1.2, power: 0.7, smoke: 0.8, dark: 0.2, sparks: 5, pops: 1.6, ember: 0.06, thud: 0.35, spread: 0.28 },
  tire:   { label: 'een autoband',  burn: 1 / 200, ignite: 6,   power: 1.3, smoke: 9,   dark: 0.97, sparks: 1,  pops: 0.2, ember: 0.1, thud: 1.2, spread: 0.12 },
  can:    { label: 'een benzinekan', burn: 1 / 60, ignite: 0.5, power: 0.6, smoke: 2,   dark: 0.6,  sparks: 3,   pops: 0,   ember: 0,    thud: 0.7, spread: 0.2 },
  tree:   { label: 'een kerstboom', burn: 1 / 14,  ignite: 0.4, power: 3.2, smoke: 4,   dark: 0.35, sparks: 16,  pops: 3.5, ember: 0.15, thud: 0.8, spread: 0.12 },
  rocket: { label: 'een vuurpijl',  burn: 0,       ignite: 99,  power: 0,   smoke: 0.5, dark: 0.3,  sparks: 0,   pops: 0,   ember: 0,    thud: 0.3, spread: 0.25 },
};

export function buildItem(kind) {
  const b = BUILDERS[kind]();
  b.kind = kind; b.def = DEFS[kind];
  b.orient(b.obj);
  b.obj.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  return b;
}

const CHAR = new THREE.Color(0x2a2522);
// verkolen (0..1) en gloeien
export function applyBurn(item, char, glow) {
  for (const m of item.mats) {
    m.color.copy(m.userData.base).lerp(CHAR, Math.min(1, char));
    m.emissiveIntensity = glow;
  }
}
