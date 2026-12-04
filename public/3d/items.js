// Alles wat je op het vuur kan gooien: 3D-model + hoe het brandt.
import * as THREE from '../lib/three/three.module.js';
import * as TX from './textures.js';
import { burnMaterial } from './materials.js';

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

let T = null;
export function initItemTextures() {
  T = {
    bark: [TX.bark(), TX.bark()], birch: TX.bark(true), split: TX.splitWood(),
    end: TX.endGrain(), endBirch: TX.endGrain(true),
    cracks: TX.cracks(), cracksFine: TX.cracks(256, 512, 2),
    tread: TX.tread(), paint: TX.paint(), needles: TX.needles(), stripes: TX.stripes(), scales: TX.pineScales(),
    paperFlour: TX.paper('MEEL'), corrugated: TX.corrugated(), zinc: TX.zinc(),
    tnt: TX.label('#b3161a', '#f4e6c8', 'TNT', 'DYNAMIET'),
    gas: TX.label('#1f4fa8', '#ffffff', 'GAS', 'BUTAAN 190 g'),
  };
  T.paint.map.repeat.set(1 / 0.24, 1 / 0.32); T.paint.map.offset.set(0.5, 0.5);
  T.paint.normal.repeat.copy(T.paint.map.repeat); T.paint.normal.offset.copy(T.paint.map.offset);
  for (const t of [T.paint.map, T.paint.normal]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return T;
}

// Organische vervorming zonder naden (zelfde verschuiving voor punten op dezelfde plek).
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

// ---------------------------------------------------------------- brandhout: rond, gehalveerd of in vieren gekloofd
function firewood(len, r, type) {
  const pts = [];
  let chains;   // [{kind:'bark'|'split', idx:[...]}]
  const jr = () => r * rand(0.92, 1.06);
  if (type === 'round') {
    const N = 18;
    for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, rr = jr(); pts.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
    chains = [{ kind: 'bark', idx: [...pts.keys(), 0] }];
  } else if (type === 'half') {
    const N = 11;
    for (let i = 0; i <= N; i++) { const a = i / N * Math.PI, rr = jr(); pts.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
    chains = [{ kind: 'bark', idx: [...pts.keys()] }, { kind: 'split', idx: [N, 0] }];
  } else {
    const N = 7, ang = rand(1.3, 1.9);
    pts.push([0, 0]);
    for (let i = 0; i <= N; i++) { const a = i / N * ang, rr = jr(); pts.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
    chains = [{ kind: 'split', idx: [0, 1] }, { kind: 'bark', idx: Array.from({ length: N + 1 }, (_, k) => k + 1) }, { kind: 'split', idx: [N + 1, 0] }];
  }
  // zwaartepunt naar het midden
  let cx = 0, cy = 0; for (const p of pts) { cx += p[0]; cy += p[1]; } cx /= pts.length; cy /= pts.length;
  for (const p of pts) { p[0] -= cx; p[1] -= cy; }

  const M = 6, pos = [], uv = [], idx = [], groups = [];
  const bend = rand(-1, 1) * r * 0.25, taper = rand(0.05, 0.14), twist = rand(-0.15, 0.15);
  const ring = (j) => {
    const t = j / M, z = (t - 0.5) * len, s = 1 - taper * t, a = twist * t, off = Math.sin(t * Math.PI) * bend;
    return pts.map(([x, y]) => [(x * Math.cos(a) - y * Math.sin(a)) * s + off, (x * Math.sin(a) + y * Math.cos(a)) * s, z]);
  };
  const rings = Array.from({ length: M + 1 }, (_, j) => ring(j));
  const addGroup = (start, mat) => groups.push({ start, count: idx.length - start, mat });
  for (const ch of chains) {
    const start = idx.length, base = pos.length / 3;
    const lens = [0];
    for (let k = 1; k < ch.idx.length; k++) {
      const a = pts[ch.idx[k - 1]], b = pts[ch.idx[k]];
      lens.push(lens[k - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
    for (let j = 0; j <= M; j++) {
      for (let k = 0; k < ch.idx.length; k++) {
        const p = rings[j][ch.idx[k]];
        pos.push(p[0], p[1], p[2]);
        uv.push(lens[k] / (ch.kind === 'bark' ? r * 6.28 : r * 2), j / M);
      }
    }
    const W = ch.idx.length;
    for (let j = 0; j < M; j++) {
      for (let k = 0; k < W - 1; k++) {
        const a = base + j * W + k, b = a + 1, c = a + W, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    }
    addGroup(start, ch.kind === 'bark' ? 0 : 1);
  }
  // kopse kanten
  const tri = THREE.ShapeUtils.triangulateShape(pts.map(([x, y]) => new THREE.Vector2(x, y)), []);
  for (const [j, flip] of [[M, false], [0, true]]) {
    const start = idx.length, base = pos.length / 3;
    for (const p of rings[j]) { pos.push(p[0], p[1], p[2]); uv.push(p[0] / (2.2 * r) + 0.5, p[1] / (2.2 * r) + 0.5); }
    for (const t of tri) flip ? idx.push(base + t[0], base + t[2], base + t[1]) : idx.push(base + t[0], base + t[1], base + t[2]);
    addGroup(start, 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  for (const gr of groups) g.addGroup(gr.start, gr.count, gr.mat);
  g.rotateY(Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

function woodMats(birch) {
  const bt = birch ? T.birch : pick(T.bark);
  return [
    burnMaterial({ map: bt.map, normalMap: bt.normal, emissiveMap: T.cracks }),
    burnMaterial({ map: T.split.map, normalMap: T.split.normal, emissiveMap: T.cracksFine, roughness: 0.85 }),
    burnMaterial({ map: birch ? T.endBirch : T.end, emissiveMap: T.cracksFine, roughness: 0.85 }),
  ];
}

function shadowy(obj) { obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } }); return obj; }

// Elke bouwer geeft: obj, rx/rz (halve afmetingen op de grond), h (hoogte), mats, flames, orient()
const BUILDERS = {
  log() {
    const birch = Math.random() < 0.2, len = rand(0.36, 0.46), r = rand(0.05, 0.075);
    const type = birch ? 'round' : pick(['round', 'half', 'half', 'quarter', 'quarter']);
    const mats = woodMats(birch);
    const mesh = new THREE.Mesh(firewood(len, r, type), mats);
    const h = type === 'round' ? r * 2 : r * 1.4;
    return { obj: mesh, rx: len / 2, rz: r, h, mats,
      flames: [{ dx: -len * 0.2, w: len * 0.62, h: 0.42 }, { dx: len * 0.22, w: len * 0.52, h: 0.36 }, { dx: 0, w: len * 0.4, h: 0.3 }],
      licks: 3, orient: (o) => o.rotation.set(rand(0, 6.28), rand(-0.25, 0.25), rand(-0.04, 0.04), 'YXZ') };
  },
  sticks() {
    const g = new THREE.Group();
    const mats = woodMats(false);
    for (let i = 0; i < 7; i++) {
      const len = rand(0.26, 0.36), r = rand(0.012, 0.022);
      const s = new THREE.Mesh(firewood(len, r, i % 2 ? 'quarter' : 'round'), mats);
      s.position.set(rand(-0.03, 0.03), rand(-0.012, 0.022), rand(-0.035, 0.035)); s.rotation.set(rand(0, 6), rand(-0.25, 0.25), rand(-0.1, 0.1));
      g.add(s);
    }
    return { obj: g, rx: 0.17, rz: 0.05, h: 0.05, mats, licks: 4, flames: [{ dx: -0.07, w: 0.26, h: 0.36 }, { dx: 0.08, w: 0.24, h: 0.32 }],
      orient: (o) => o.rotation.set(0, rand(-0.3, 0.3), 0) };
  },
  cone() {
    const m = burnMaterial({ map: T.scales, emissiveMap: T.cracksFine, roughness: 0.95 });
    const prof = [[0, -0.06], [0.018, -0.055], [0.03, -0.035], [0.035, -0.005], [0.031, 0.025], [0.02, 0.05], [0.006, 0.062], [0, 0.064]].map(([x, y]) => new THREE.Vector2(x, y));
    const geo = new THREE.LatheGeometry(prof, 18);
    wobble(geo, 0.08, rand(0, 9)); geo.rotateZ(Math.PI / 2);
    return { obj: new THREE.Mesh(geo, m), rx: 0.065, rz: 0.035, h: 0.07, mats: [m], flames: [{ dx: 0, w: 0.16, h: 0.2 }],
      orient: (o) => o.rotation.set(rand(0, 6), rand(-1, 1), rand(-0.2, 0.2)) };
  },
  bat() {
    const g = new THREE.Group();
    const wood = burnMaterial({ map: T.split.map, color: 0xf0d8b0, roughness: 0.35, emissiveMap: T.cracks });
    const prof = [[0, 0], [0.022, 0], [0.024, 0.01], [0.016, 0.02], [0.014, 0.18], [0.02, 0.36], [0.03, 0.5], [0.034, 0.62], [0.033, 0.66], [0.022, 0.68], [0, 0.682]]
      .map(([x, y]) => new THREE.Vector2(x, y));
    const geo = new THREE.LatheGeometry(prof, 20); geo.translate(0, -0.34, 0); geo.rotateZ(Math.PI / 2);
    g.add(new THREE.Mesh(geo, wood));
    const tape = burnMaterial({ color: 0x111111, roughness: 0.8 });
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.0165, 0.0165, 0.15, 16), tape);
    grip.rotation.z = Math.PI / 2; grip.position.x = 0.24; g.add(grip);
    return { obj: g, rx: 0.34, rz: 0.035, h: 0.07, mats: [wood, tape], licks: 3,
      flames: [{ dx: -0.18, w: 0.24, h: 0.34 }, { dx: 0.02, w: 0.22, h: 0.3 }],
      orient: (o) => o.rotation.set(rand(0, 6), rand(-0.35, 0.35), 0, 'YXZ') };
  },
  tire() {
    const m = burnMaterial({ map: T.tread.map, normalMap: T.tread.normal, emissiveMap: T.cracks, roughness: 0.88 });
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.066, 18, 56), m);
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
    const m = burnMaterial({ map: T.paint.map, normalMap: T.paint.normal, roughness: 0.45, metalness: 0.25 });
    g.add(new THREE.Mesh(geo, m));
    for (const x of [-0.055, 0, 0.055]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 8), m); b.position.set(x, h + 0.035, 0); g.add(b); }
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.14, 10), m); grip.rotation.z = Math.PI / 2; grip.position.set(0, h + 0.06, 0); g.add(grip);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.04, 14), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.5, metalness: 0.7 }));
    spout.position.set(0.085, h + 0.02, 0); spout.rotation.z = -0.5; g.add(spout);
    return { obj: g, rx: 0.13, rz: 0.075, h: 0.4, mats: [m], fuse: 1.5, flames: [{ dx: 0, w: 0.26, h: 0.3 }],
      orient: (o) => o.rotation.set(0, rand(-0.5, 0.5), rand(-0.08, 0.08)) };
  },
  tree() {
    const g = new THREE.Group();
    const needle = burnMaterial({ map: T.needles, emissiveMap: T.cracksFine, roughness: 0.9 });
    const trunkM = burnMaterial({ map: T.bark[1].map, emissiveMap: T.cracksFine });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.16, 10), trunkM); trunk.position.y = 0.08; g.add(trunk);
    const cones = [];
    [[0.17, 0.22, 0.2], [0.13, 0.2, 0.32], [0.09, 0.17, 0.43]].forEach(([r, hh, y]) => {
      const geo = new THREE.ConeGeometry(r, hh, 18, 3); wobble(geo, 0.06, Math.random() * 9);
      const c = new THREE.Mesh(geo, needle); c.position.y = y; g.add(c); cones.push(c);
    });
    const ballCols = [0xc0181c, 0xd8a530, 0x2850b8, 0xe0e0e0];
    for (let i = 0; i < 9; i++) {
      const lvl = i % 3, r = [0.15, 0.11, 0.075][lvl], y = [0.15, 0.27, 0.39][lvl], a = Math.random() * 6.28;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), new THREE.MeshStandardMaterial({ color: ballCols[i % 4], roughness: 0.2, metalness: 0.6 }));
      b.position.set(Math.cos(a) * r, y, Math.sin(a) * r); g.add(b); cones.push(b);
    }
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.03), new THREE.MeshStandardMaterial({ color: 0xffd060, emissive: 0xffb020, emissiveIntensity: 0.6, metalness: 0.8, roughness: 0.3 }));
    star.position.y = 0.53; g.add(star); cones.push(star);
    const wrap = new THREE.Group(); wrap.add(g);
    const side = Math.random() < 0.5 ? 1 : -1;
    g.rotation.z = side * 1.05; g.position.set(side * 0.235, -0.15, 0);
    return { obj: wrap, rx: 0.26, rz: 0.17, h: 0.5, mats: [needle, trunkM], shrink: cones,
      flames: [{ dx: -0.16, w: 0.36, h: 0.9 }, { dx: 0.02, w: 0.4, h: 1.0 }, { dx: 0.18, w: 0.34, h: 0.8 }],
      orient: (o) => o.rotation.set(0, rand(-0.3, 0.3), 0) };
  },
  rocket() {
    const g = new THREE.Group();
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.17, 14), new THREE.MeshStandardMaterial({ map: T.stripes, roughness: 0.6 })); tube.position.y = 0.085; g.add(tube);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.06, 14), new THREE.MeshStandardMaterial({ color: 0xc4161c, roughness: 0.5 })); tip.position.y = 0.2; g.add(tip);
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.46, 6), new THREE.MeshStandardMaterial({ color: 0x9a7a4a, roughness: 0.9 })); stick.position.set(0.026, -0.21, 0); g.add(stick);
    const wrap = new THREE.Group(); wrap.add(g);
    g.rotation.z = -0.95; g.position.set(-0.05, 0.02, 0);
    return { obj: wrap, rx: 0.2, rz: 0.03, h: 0.06, mats: [], fuse: 1.0, rocket: true, flames: [],
      orient: (o) => o.rotation.set(0, rand(-0.4, 0.4), 0) };
  },
  asbestos() {
    const geo = new THREE.PlaneGeometry(0.5, 0.32, 48, 1);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) / 0.5 * Math.PI * 2 * 6.5) * 0.012);
    geo.computeVertexNormals(); geo.rotateX(-Math.PI / 2);
    const m = burnMaterial({ map: T.corrugated, roughness: 0.95, side: THREE.DoubleSide, emissiveMap: T.cracksFine });
    return { obj: new THREE.Mesh(geo, m), rx: 0.25, rz: 0.16, h: 0.03, mats: [m], asbestos: true, flames: [],
      orient: (o) => o.rotation.set(rand(0.25, 0.5) * (Math.random() < 0.5 ? 1 : -1), rand(-0.3, 0.3), rand(-0.15, 0.15)) };
  },
  dynamite() {
    const g = new THREE.Group();
    const red = burnMaterial({ map: T.tnt, roughness: 0.7 });
    for (const [y, z] of [[0, -0.024], [0, 0.024], [0.04, 0]]) {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.22, 16), red);
      s.rotation.z = Math.PI / 2; s.position.set(0, y, z); g.add(s);
    }
    const tapeM = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.6 });
    for (const x of [-0.06, 0.06]) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.006, 6, 20), tapeM); t.rotation.y = Math.PI / 2; t.position.set(x, 0.015, 0); t.scale.set(1, 1.15, 0.95); g.add(t); }
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0.11, 0.04, 0), new THREE.Vector3(0.16, 0.08, 0.02), new THREE.Vector3(0.2, 0.06, -0.02), new THREE.Vector3(0.23, 0.1, 0)]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.003, 5), new THREE.MeshStandardMaterial({ color: 0x3a3226, roughness: 0.9 })));
    return { obj: g, rx: 0.14, rz: 0.05, h: 0.07, mats: [red], fuse: 2.8, dynamite: true, fuseCurve: curve, flames: [],
      orient: (o) => o.rotation.set(0, rand(-0.4, 0.4), 0) };
  },
  bag() {
    const geo = new THREE.IcosahedronGeometry(0.14, 4);
    const p = geo.attributes.position;
    const seed = rand(0, 9);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = 1 + 0.12 * Math.sin(x * 31 + seed) * Math.sin(y * 27) + 0.08 * Math.sin(z * 41 + seed * 2) + (y > 0.1 ? -0.25 * (y - 0.1) / 0.04 : 0);
      p.setXYZ(i, x * k, y * k * 0.85, z * k);
    }
    geo.computeVertexNormals();
    const m = burnMaterial({ color: 0x141414, roughness: 0.28, emissive: 0x000000 });
    const g = new THREE.Group(); g.add(new THREE.Mesh(geo, m));
    const knot = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.07, 8), m); knot.position.y = 0.13; g.add(knot);
    return { obj: g, rx: 0.15, rz: 0.13, h: 0.24, mats: [m], melt: true, flames: [{ dx: -0.06, w: 0.22, h: 0.34 }, { dx: 0.07, w: 0.2, h: 0.3 }],
      orient: (o) => o.rotation.set(rand(-0.3, 0.3), rand(0, 6), rand(-0.3, 0.3)) };
  },
  plastic() {
    const g = new THREE.Group(), mats = [];
    const prof = [[0, 0], [0.032, 0], [0.034, 0.01], [0.034, 0.15], [0.026, 0.18], [0.012, 0.2], [0.012, 0.225], [0, 0.225]].map(([x, y]) => new THREE.Vector2(x, y));
    const cols = [0x5aa0d8, 0x9fd0b0, 0xd8e6f0];
    for (let i = 0; i < 3; i++) {
      const m = burnMaterial({ color: cols[i], roughness: 0.12, transparent: true, opacity: 0.72, emissive: 0x000000 });
      const geo = new THREE.LatheGeometry(prof, 16); geo.translate(0, -0.11, 0);
      const b = new THREE.Mesh(geo, m);
      b.rotation.set(rand(-0.3, 0.3), 0, Math.PI / 2 + rand(-0.4, 0.4)); b.position.set(rand(-0.06, 0.06), i * 0.04, rand(-0.05, 0.05));
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.015, 10), new THREE.MeshStandardMaterial({ color: pick([0xd02020, 0x2050c0, 0xf0f0f0]) }));
      cap.position.y = 0.12; b.add(cap);
      g.add(b); mats.push(m);
    }
    return { obj: g, rx: 0.14, rz: 0.08, h: 0.1, mats, melt: true, tint: [0.25, 0.6, 1.5],
      flames: [{ dx: -0.06, w: 0.2, h: 0.32 }, { dx: 0.06, w: 0.2, h: 0.28 }], orient: (o) => o.rotation.set(0, rand(-0.6, 0.6), 0) };
  },
  paint() {
    const g = new THREE.Group();
    const colors = [[0xd02020, [1.6, 0.25, 0.2]], [0x2a7ad0, [0.3, 0.7, 1.6]], [0x30b040, [0.4, 1.5, 0.4]], [0xe0c020, [1.6, 1.3, 0.2]], [0xb030c0, [1.3, 0.3, 1.5]]];
    const [col, tint] = pick(colors);
    const lab = TX.label('#' + col.toString(16).padStart(6, '0'), '#ffffff', 'VERF', 'LAKVERF 1 L');
    const metal = new THREE.MeshStandardMaterial({ color: 0xb8bcc0, roughness: 0.35, metalness: 0.85 });
    const body = burnMaterial({ map: lab, roughness: 0.5, metalness: 0.4 });
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.13, 28, 1, true), body); g.add(can);
    const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.07, 28), metal); bottom.rotation.x = Math.PI / 2; bottom.position.y = -0.065; g.add(bottom);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.01, 28), metal); lid.position.y = 0.07; g.add(lid);
    const drip = new THREE.Mesh(new THREE.CylinderGeometry(0.073, 0.073, 0.02, 28, 1, true), new THREE.MeshStandardMaterial({ color: col, roughness: 0.25 })); drip.position.y = 0.055; g.add(drip);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.003, 6, 20, Math.PI), metal); handle.position.y = 0.06; g.add(handle);
    return { obj: g, rx: 0.075, rz: 0.075, h: 0.14, mats: [body], fuse: 3.0, paint: true, lid, tint, flames: [{ dx: 0, w: 0.2, h: 0.28 }],
      orient: (o) => o.rotation.set(0, rand(0, 6), rand(-0.1, 0.1)) };
  },
  gas() {
    const g = new THREE.Group();
    const body = burnMaterial({ map: T.gas, roughness: 0.4, metalness: 0.5 });
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.12, 24), body); g.add(can);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.055, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1f4fa8, roughness: 0.4, metalness: 0.5 }));
    dome.position.y = 0.06; dome.scale.y = 0.5; g.add(dome);
    const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.025, 12), new THREE.MeshStandardMaterial({ color: 0xc0c0c0, metalness: 0.9, roughness: 0.3 }));
    valve.position.y = 0.1; g.add(valve);
    g.rotation.z = Math.PI / 2;   // op zijn kant
    const wrap = new THREE.Group(); wrap.add(g);
    return { obj: wrap, rx: 0.09, rz: 0.06, h: 0.11, mats: [body], fuse: 1.2, gas: true, flames: [],
      orient: (o) => o.rotation.set(0, rand(-0.6, 0.6), 0) };
  },
  flour() {
    const geo = new THREE.BoxGeometry(0.26, 0.11, 0.16, 8, 4, 6);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const bulge = 1 + 0.18 * (1 - Math.abs(x) / 0.13) * (1 - Math.abs(z) / 0.08);
      p.setXYZ(i, x * (1 + Math.random() * 0.02), y * bulge, z * (1 + 0.1 * (1 - Math.abs(y) / 0.055)));
    }
    geo.computeVertexNormals();
    const m = burnMaterial({ map: T.paperFlour, roughness: 0.95 });
    return { obj: new THREE.Mesh(geo, m), rx: 0.13, rz: 0.08, h: 0.12, mats: [m], douse: 'flour', flames: [],
      orient: (o) => o.rotation.set(0, rand(-0.5, 0.5), rand(-0.1, 0.1)) };
  },
  water() {
    const g = new THREE.Group();
    const prof = [[0, 0], [0.09, 0], [0.09, 0.005], [0.115, 0.2], [0.12, 0.205], [0.118, 0.21]].map(([x, y]) => new THREE.Vector2(x, y));
    const m = burnMaterial({ map: T.zinc, roughness: 0.35, metalness: 0.8, side: THREE.DoubleSide });
    const geo = new THREE.LatheGeometry(prof, 28); geo.translate(0, -0.105, 0);
    g.add(new THREE.Mesh(geo, m));
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.004, 6, 24, Math.PI), new THREE.MeshStandardMaterial({ color: 0x777777, metalness: 0.9, roughness: 0.4 }));
    handle.position.y = 0.1; g.add(handle);
    const water = new THREE.Mesh(new THREE.CircleGeometry(0.112, 24), new THREE.MeshStandardMaterial({ color: 0x5a7a90, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.85 }));
    water.rotation.x = -Math.PI / 2; water.position.y = 0.08; g.add(water);
    return { obj: g, rx: 0.12, rz: 0.12, h: 0.21, mats: [m], douse: 'water', water, flames: [],
      orient: (o) => o.rotation.set(rand(1.1, 1.5), rand(-0.4, 0.4), 0) };
  },
};

// Hoe elk ding brandt. burn = brandstof per seconde, power = bijdrage aan het vuur.
export const DEFS = {
  log:      { label: 'een blok hout', burn: 1 / 240, ignite: 4,   power: 1.0, smoke: 1.2, dark: 0.15, sparks: 1.5, pops: 0,   ember: 0.25, thud: 1.0 },
  sticks:   { label: 'takken',        burn: 1 / 30,  ignite: 0.8, power: 1.5, smoke: 1.5, dark: 0.1,  sparks: 4,   pops: 0.4, ember: 0.08, thud: 0.45 },
  cone:     { label: 'een dennenappel', burn: 1 / 22, ignite: 1.2, power: 0.7, smoke: 0.8, dark: 0.2, sparks: 5,   pops: 1.6, ember: 0.06, thud: 0.35 },
  bat:      { label: 'een baseballbat', burn: 1 / 160, ignite: 3,  power: 1.0, smoke: 1.6, dark: 0.35, sparks: 1.5, pops: 0.3, ember: 0.2, thud: 0.9 },
  tire:     { label: 'een autoband',  burn: 1 / 200, ignite: 6,   power: 1.3, smoke: 9,   dark: 0.97, sparks: 1,   pops: 0.2, ember: 0.1,  thud: 1.2 },
  can:      { label: 'een benzinekan', burn: 1 / 60, ignite: 0.5, power: 0.6, smoke: 2,   dark: 0.6,  sparks: 3,   pops: 0,   ember: 0,    thud: 0.7 },
  tree:     { label: 'een kerstboom', burn: 1 / 14,  ignite: 0.4, power: 3.2, smoke: 4,   dark: 0.35, sparks: 16,  pops: 3.5, ember: 0.15, thud: 0.8 },
  rocket:   { label: 'een vuurpijl',  burn: 0,       ignite: 99,  power: 0,   smoke: 0.5, dark: 0.3,  sparks: 0,   pops: 0,   ember: 0,    thud: 0.3 },
  asbestos: { label: 'een asbestplaat', burn: 0,     ignite: 3,   power: 0,   smoke: 0.3, dark: 0.1,  sparks: 0,   pops: 0,   ember: 0,    thud: 0.8 },
  dynamite: { label: 'dynamiet',      burn: 0,       ignite: 99,  power: 0,   smoke: 0.4, dark: 0.3,  sparks: 0,   pops: 0,   ember: 0,    thud: 0.4 },
  bag:      { label: 'een vuilzak',   burn: 1 / 50,  ignite: 1.5, power: 1.2, smoke: 6,   dark: 0.92, sparks: 2,   pops: 2.2, ember: 0.08, thud: 0.6 },
  plastic:  { label: 'plastiek afval', burn: 1 / 35, ignite: 1.2, power: 1.0, smoke: 4,   dark: 0.8,  sparks: 1,   pops: 1.0, ember: 0.02, thud: 0.3 },
  paint:    { label: 'een verfkan',   burn: 1 / 80,  ignite: 1,   power: 0.3, smoke: 2,   dark: 0.7,  sparks: 1,   pops: 0,   ember: 0,    thud: 0.6 },
  gas:      { label: 'een gasbus',    burn: 0,       ignite: 99,  power: 0,   smoke: 0.4, dark: 0.3,  sparks: 0,   pops: 0,   ember: 0,    thud: 0.5 },
  flour:    { label: 'een zak meel',  burn: 0,       ignite: 99,  power: 0,   smoke: 0,   dark: 0,    sparks: 0,   pops: 0,   ember: 0,    thud: 0.5 },
  water:    { label: 'een emmer water', burn: 0,     ignite: 99,  power: 0,   smoke: 0,   dark: 0,    sparks: 0,   pops: 0,   ember: 0,    thud: 0.8 },
};

export function buildItem(kind) {
  const b = BUILDERS[kind]();
  b.kind = kind; b.def = DEFS[kind];
  b.orient(b.obj);
  shadowy(b.obj);
  return b;
}

// verkolen (0..1), as, gloed en nat
export function applyBurn(item, char, glow, wet) {
  for (const m of item.mats) {
    const u = m.userData.burn;
    if (u) { u.uChar.value = Math.min(1, char); u.uAsh.value = Math.max(0, (char - 0.45) * 1.6); u.uWet.value = wet || 0; }
    m.emissiveIntensity = glow;
  }
}
