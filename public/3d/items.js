// Alles wat je op het vuur kan gooien: 3D-model + hoe het brandt.
import * as THREE from '../lib/three/three.module.js';
import * as TX from './textures.js';
import { burnMaterial } from './materials.js';
import { photo } from './photo.js';

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// Houtsoorten: schors (foto), kloofvlak (foto), kleuren van de kopse kant en hoe het hout gekloofd is.
export const SPECIES = {
  oak:    { bark: 'bark_willow', barkTint: 0xa89888, split: 'oak_veneer_01', splitTint: 0xffffff, end: ['#dcb47c', '#a2743e', '#3a2a1c'], types: ['half', 'quarter', 'quarter', 'round'] },
  beech:  { bark: 'japanese_zelkova_bark', barkTint: 0xb0aca4, split: 'oak_veneer_01', splitTint: 0xf8d4bc, end: ['#ecc8a6', '#c49272', '#6a625a'], types: ['half', 'quarter', 'round'] },
  birch:  { bark: null, split: 'oak_veneer_01', splitTint: 0xfff8ea, end: ['#f4e4c2', '#d8bc8c', '#e8e2d6'], types: ['round', 'round', 'half'] },
  pine:   { bark: 'pine_bark', barkTint: 0xc0a090, split: 'oak_veneer_01', splitTint: 0xfff0c8, end: ['#f0d498', '#c89c58', '#5a3420'], types: ['half', 'quarter', 'round'] },
  ash:    { bark: 'japanese_hackberry_bark', barkTint: 0xb8b0a6, split: 'oak_veneer_01', splitTint: 0xfff6e4, end: ['#f0dcb6', '#caa676', '#5a5248'], types: ['half', 'quarter', 'round'] },
  cherry: { bark: 'sakura_bark', barkTint: 0xb89080, split: 'oak_veneer_01', splitTint: 0xe8a888, end: ['#dc9c72', '#a86a40', '#4a2a22'], types: ['half', 'quarter', 'round'] },
};
const SPECIES_IDS = Object.keys(SPECIES);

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
  T.endBy = {};
  for (const id of SPECIES_IDS) { const e = SPECIES[id].end; T.endBy[id] = TX.endGrain(id === 'birch', e[0], e[1], e[2]); }
  // EPAL-stempel op de blokjes van de pallet
  const pc = TX.makeCanvas(256, 256), pg = pc.getContext('2d');
  const planksImg = photo('weathered_planks', 'diff');
  if (planksImg && planksImg.image) pg.drawImage(planksImg.image, 0, 0, 256, 256); else { pg.fillStyle = '#b89a70'; pg.fillRect(0, 0, 256, 256); }
  pg.fillStyle = 'rgba(30,25,20,0.85)'; pg.font = 'bold 64px Arial, sans-serif'; pg.textAlign = 'center';
  pg.fillText('EPAL', 128, 150); pg.lineWidth = 6; pg.strokeStyle = 'rgba(30,25,20,0.8)';
  pg.beginPath(); pg.ellipse(128, 128, 104, 56, 0, 0, Math.PI * 2); pg.stroke();
  T.epal = TX.toTexture(pc);
  extraTextures();
  T.paint.map.repeat.set(1 / 0.24, 1 / 0.32); T.paint.map.offset.set(0.5, 0.5);
  T.paint.normal.repeat.copy(T.paint.map.repeat); T.paint.normal.offset.copy(T.paint.map.offset);
  for (const t of [T.paint.map, T.paint.normal]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return T;
}

// Texturen voor wc-rol, ijs, maïs, cadeaupapier, marshmallow en worst (getekend op een canvas).
function canvasTex(w, h, draw, opts) { const c = TX.makeCanvas(w, h); draw(c.getContext('2d'), w, h); return { c, t: TX.toTexture(c, opts) }; }
function extraTextures() {
  // wc-papier: gebroken wit met een gewatteerd motiefje (en een normal map voor het reliëf)
  const tissueH = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const cx = (x + (y % 2) * 0.5) * 16, cy = y * 16;
      const gr = g.createRadialGradient(cx, cy, 0, cx, cy, 7); gr.addColorStop(0, '#c8c8c8'); gr.addColorStop(1, 'rgba(128,128,128,0)');
      g.fillStyle = gr; g.fillRect(cx - 8, cy - 8, 16, 16);
    }
  }, { srgb: false }).c;
  T.tissueNor = TX.toTexture(TX.normalFromHeight(tissueH, 3, true), { srgb: false });
  T.tissue = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#f2f0ea'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.fillStyle = 'rgba(' + (Math.random() < 0.5 ? '255,255,255' : '200,196,186') + ',' + rand(0.05, 0.2).toFixed(2) + ')'; g.fillRect(rand(0, w), rand(0, h), rand(1, 3), rand(1, 3)); }
  }).t;
  // kopse kant van de rol: de lagen papier als fijne ringen
  T.rollEnd = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#ecebe6'; g.fillRect(0, 0, w, h);
    for (let r = 50; r < 128; r += rand(1.6, 3.2)) { g.strokeStyle = 'rgba(150,145,135,' + rand(0.15, 0.4).toFixed(2) + ')'; g.lineWidth = rand(0.5, 1.2); g.beginPath(); g.arc(128, 128, r, 0, Math.PI * 2); g.stroke(); }
  }).t;
  // ijs: lichtblauw met witte barsten en luchtbelletjes
  const iceH = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { const gr = g.createRadialGradient(rand(0, w), rand(0, h), 0, rand(0, w), rand(0, h), rand(20, 60)); gr.addColorStop(0, 'rgba(160,160,160,.5)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
  }, { srgb: false }).c;
  T.iceNor = TX.toTexture(TX.normalFromHeight(iceH, 4, true), { srgb: false });
  T.ice = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#9ccbe6'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 12; i++) { const gr = g.createRadialGradient(rand(0, w), rand(0, h), 0, rand(0, w), rand(0, h), rand(30, 90)); gr.addColorStop(0, 'rgba(70,140,190,.35)'); gr.addColorStop(1, 'rgba(70,140,190,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
    // berijpte randen: elk vlak van de kubus krijgt een witte rand
    for (const [x0, y0, x1, y1] of [[0, 0, 0, 1], [0, 0, 1, 0], [w, 0, -1, 0], [0, h, 0, -1]]) {
      const gr = x1 ? g.createLinearGradient(x0, 0, x0 + x1 * 34, 0) : g.createLinearGradient(0, y0, 0, y0 + y1 * 34);
      gr.addColorStop(0, 'rgba(250,253,255,.95)'); gr.addColorStop(1, 'rgba(250,253,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }
    for (let i = 0; i < 14; i++) {
      g.strokeStyle = 'rgba(255,255,255,' + rand(0.25, 0.6).toFixed(2) + ')'; g.lineWidth = rand(0.6, 2);
      let x = rand(0, w), y = rand(0, h); g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += rand(-40, 40); y += rand(-40, 40); g.lineTo(x, y); }
      g.stroke();
    }
    for (let i = 0; i < 160; i++) { g.fillStyle = 'rgba(255,255,255,' + rand(0.2, 0.7).toFixed(2) + ')'; g.beginPath(); g.arc(rand(0, w), rand(0, h), rand(0.5, 2.2), 0, Math.PI * 2); g.fill(); }
  }).t;
  // maïskorrels: rijen afgeronde gele korrels (plus reliëf)
  const kernels = (height) => (g, w, h) => {
    g.fillStyle = height ? '#303030' : '#a8781a'; g.fillRect(0, 0, w, h);
    const rows = 14, cols = 26, cw = w / rows, ch = h / cols;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const cx = (r + 0.5) * cw, cy = (c + 0.5 + (r % 2) * 0.5) * ch;
      const gr = g.createRadialGradient(cx - cw * 0.12, cy - ch * 0.15, 1, cx, cy, Math.max(cw, ch) * 0.55);
      if (height) { gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.7, '#a0a0a0'); gr.addColorStop(1, '#303030'); }
      else { const v = rand(-12, 12); gr.addColorStop(0, `rgb(${255},${232 + v},${130 + v})`); gr.addColorStop(0.55, `rgb(${240 + v / 2},${186 + v},${40})`); gr.addColorStop(1, '#a8700e'); }
      g.fillStyle = gr; g.beginPath(); g.ellipse(cx, cy, cw * 0.49, ch * 0.48, 0, 0, Math.PI * 2); g.fill();
    }
  };
  T.corn = canvasTex(512, 512, kernels(false)).t;
  T.cornNor = TX.toTexture(TX.normalFromHeight(canvasTex(512, 512, kernels(true), { srgb: false }).c, 5, true), { srgb: false });
  // cadeaupapier: vier motieven
  const giftPaper = (bg, fg, motif) => canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = fg; g.strokeStyle = fg;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const cx = (x + 0.5 + (y % 2) * 0.5) * 64, cy = (y + 0.5) * 64;
      if (motif === 'star') { g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 7 : 16; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } g.fill(); }
      else if (motif === 'dot') { g.beginPath(); g.arc(cx, cy, 9, 0, Math.PI * 2); g.fill(); }
      else if (motif === 'flake') { g.lineWidth = 3; for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; g.beginPath(); g.moveTo(cx - Math.cos(a) * 14, cy - Math.sin(a) * 14); g.lineTo(cx + Math.cos(a) * 14, cy + Math.sin(a) * 14); g.stroke(); } }
    }
    if (motif === 'stripe') { g.lineWidth = 22; for (let i = -8; i < 16; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64 + 512, 512); g.stroke(); } }
    for (let i = 0; i < 1500; i++) { g.fillStyle = 'rgba(255,255,255,' + rand(0.02, 0.08).toFixed(3) + ')'; g.fillRect(rand(0, w), rand(0, h), 2, 2); }
  }).t;
  T.gifts = [
    { map: giftPaper('#b3121b', '#f0c850', 'star'), ribbon: 0xe8c860 },
    { map: giftPaper('#1d6a3a', '#f4f0e6', 'dot'), ribbon: 0xc81e28 },
    { map: giftPaper('#1b3f8a', '#e8eef8', 'flake'), ribbon: 0xd8dce4 },
    { map: giftPaper('#f2e6c8', '#c81e28', 'stripe'), ribbon: 0x1d6a3a },
  ];
  // kastanje: links de glanzende bruine schil (boven de punt, onder de lichte vlek), rechts het gele vruchtvlees
  T.nut = canvasTex(512, 256, (g, w, h) => {
    const sw = w * 0.72;
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#8a6a48'); gr.addColorStop(0.07, '#3c1a0c'); gr.addColorStop(0.3, '#7a3314'); gr.addColorStop(0.62, '#8e4219'); gr.addColorStop(0.8, '#5a2410'); gr.addColorStop(1, '#5a2410');
    g.fillStyle = gr; g.fillRect(0, 0, sw, h);
    for (let i = 0; i < 240; i++) {
      const x = rand(0, sw); g.strokeStyle = (Math.random() < 0.6 ? 'rgba(40,12,4,' : 'rgba(196,110,52,') + rand(0.08, 0.3).toFixed(2) + ')'; g.lineWidth = rand(0.6, 2.4);
      g.beginPath(); g.moveTo(x, rand(0, h * 0.3)); g.lineTo(x + rand(-6, 6), rand(h * 0.45, h * 0.82)); g.stroke();
    }
    g.fillStyle = '#b89468'; g.beginPath(); g.moveTo(0, h);
    for (let x = 0; x <= sw; x += 8) g.lineTo(x, h * 0.85 + Math.sin(x * 0.09) * 3 + rand(-1.5, 1.5));
    g.lineTo(sw, h); g.fill();
    for (let i = 0; i < 260; i++) { g.fillStyle = 'rgba(' + (Math.random() < 0.5 ? '120,88,56' : '222,196,156') + ',.5)'; g.fillRect(rand(0, sw), rand(h * 0.87, h), 2, 2); }
    g.fillStyle = '#f0d592'; g.fillRect(sw, 0, w - sw, h);
    for (let i = 0; i < 26; i++) {
      g.strokeStyle = 'rgba(168,112,44,' + rand(0.2, 0.55).toFixed(2) + ')'; g.lineWidth = rand(0.8, 2.6);
      let x = rand(sw + 6, w), y = rand(0, h); g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x = Math.max(sw + 5, x + rand(-16, 16)); y += rand(-18, 18); g.lineTo(x, y); }
      g.stroke();
    }
  }).t;
  // marshmallow: poederig wit; worst: vlekkerig vel
  T.mallow = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#f4f2ee'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) { g.fillStyle = 'rgba(' + (Math.random() < 0.6 ? '255,255,255' : '215,210,200') + ',' + rand(0.1, 0.4).toFixed(2) + ')'; g.fillRect(rand(0, w), rand(0, h), rand(1, 3), rand(1, 3)); }
  }).t;
  T.skin = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#e8d6cc'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { const gr = g.createRadialGradient(rand(0, w), rand(0, h), 0, rand(0, w), rand(0, h), rand(6, 20)); gr.addColorStop(0, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
    for (let i = 0; i < 300; i++) { g.fillStyle = 'rgba(150,90,70,' + rand(0.05, 0.2).toFixed(2) + ')'; g.fillRect(rand(0, w), rand(0, h), rand(1, 2), rand(1, 2)); }
  }).t;
}

// Een stok met een marshmallow of worstje aan de punt. De stok ligt langs +Z, de punt op z = 0.
export function skewerModel(kind, len = 1.9, foodScale = 1) {
  const g = new THREE.Group();
  const stickM = new THREE.MeshStandardMaterial({ map: T.split.map, color: 0x9a7a58, roughness: 0.85 });
  const stickGeo = new THREE.CylinderGeometry(0.0042, 0.0062, len, 8); stickGeo.rotateX(Math.PI / 2); stickGeo.translate(0, 0, len / 2 - 0.012);
  g.add(new THREE.Mesh(stickGeo, stickM));
  const tipGeo = new THREE.ConeGeometry(0.0042, 0.022, 8); tipGeo.rotateX(-Math.PI / 2);
  const tip = new THREE.Mesh(tipGeo, new THREE.MeshStandardMaterial({ color: 0x2a1c12, roughness: 0.9 })); tip.position.z = -0.022; g.add(tip);
  let food, mat;
  if (kind === 'mallow') {
    mat = new THREE.MeshStandardMaterial({ map: T.mallow, color: 0xffffff, roughness: 0.8, emissive: 0xff5a10, emissiveIntensity: 0 });
    const prof = [[0, -0.018], [0.016, -0.018], [0.021, -0.015], [0.023, -0.009], [0.023, 0.009], [0.021, 0.015], [0.016, 0.018], [0, 0.018]].map(([x, y]) => new THREE.Vector2(x, y));
    const geo = new THREE.LatheGeometry(prof, 22); wobble(geo, 0.05, rand(0, 9)); geo.rotateX(Math.PI / 2);
    food = new THREE.Mesh(geo, mat); food.position.z = 0.026 * foodScale;
  } else {
    mat = new THREE.MeshStandardMaterial({ map: T.skin, color: 0xd8968a, roughness: 0.38, emissive: 0xff5a10, emissiveIntensity: 0 });
    const geo = new THREE.CapsuleGeometry(0.0155, 0.1, 6, 16); wobble(geo, 0.03, rand(0, 9)); geo.rotateX(Math.PI / 2);
    food = new THREE.Mesh(geo, mat); food.position.z = 0.07 * foodScale; food.rotation.z = rand(0, 6);
  }
  food.scale.setScalar(foodScale);
  g.add(food);
  return { obj: g, food, mat, foodScale };
}

// Meerdere vormen samenvoegen tot één geometrie: één tekenbeurt in plaats van tien.
function mergeGeos(list) {
  const pos = [], nor = [], uv = [], idx = [];
  for (const g of list) {
    const base = pos.length / 3, p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); uv.push(t.getX(i), t.getY(i)); }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i)); else for (let i = 0; i < p.count; i++) idx.push(base + i);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.setIndex(idx);
  return out;
}

// Kastanje, dicht of opengesprongen. De schil is een bol met vooraan (+Z) vier flapjes: het kruisje dat je er
// voor het poffen insnijdt. Dicht zie je enkel de kieren, open klappen ze naar buiten en puilt het vruchtvlees eruit.
const NUT_R = 0.03, NUT_S = [1, 0.92, 0.74], NUT_T0 = 1.05;
function nutShell(p) {
  // punt bovenaan, platte onderkant
  const taper = 1 - 0.22 * Math.max(0, p.y) ** 2;
  p.set(p.x * taper, Math.max(p.y, -0.8) + 0.9 * Math.max(0, p.y - 0.72) ** 2 * 4, p.z * taper);
  return p.set(p.x * NUT_S[0], p.y * NUT_S[1], p.z * NUT_S[2]);
}
function nutGeometry(open) {
  const parts = [], v = new THREE.Vector3(), n = new THREE.Vector3();
  const shape = (geo) => {
    geo.rotateX(Math.PI / 2);
    const p = geo.attributes.position, nr = geo.attributes.normal, t = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      t.setXY(i, (Math.atan2(v.x, v.z) / (Math.PI * 2) + 0.5) * 0.7 + 0.005, Math.min(0.99, Math.max(0.01, (v.y + 0.8) / 1.8)));
      nutShell(v); p.setXYZ(i, v.x, v.y, v.z);
      n.set(v.x / NUT_S[0] ** 2, v.y / NUT_S[1] ** 2, v.z / NUT_S[2] ** 2).normalize(); nr.setXYZ(i, n.x, n.y, n.z);
    }
    return geo;
  };
  parts.push(shape(new THREE.SphereGeometry(1, 32, 14, 0, Math.PI * 2, NUT_T0, Math.PI - NUT_T0)));
  for (let k = 0; k < 4; k++) {
    const a = (k + 0.5) * Math.PI / 2 + Math.PI / 4, out = new THREE.Vector3(-Math.cos(a), 0, Math.sin(a));
    const geo = shape(new THREE.SphereGeometry(1, 8, 6, a - Math.PI / 4, Math.PI / 2, 0.02, NUT_T0 - 0.02));
    const dir = new THREE.Vector3(out.x, -out.z, 0);   // zelfde draai als rotateX(90°)
    if (open) curlFlap(geo, a, dir, [1.15, 0.2, 0.05, 0.35][k]);
    else geo.translate(dir.x * 0.022, dir.y * 0.022, 0);
    parts.push(geo);
  }
  // dicht: net onder de schil; open: een onregelmatige bobbel die uit de opening puilt
  const flesh = new THREE.SphereGeometry(open ? 0.84 : 0.93, 24, 16);
  if (open) { wobble(flesh, 0.16, 2.3); flesh.scale(NUT_S[0], NUT_S[1], NUT_S[2] * 1.1); flesh.translate(0, -0.02, 0.24); }
  else { const p = flesh.attributes.position; for (let i = 0; i < p.count; i++) { nutShell(v.fromBufferAttribute(p, i)); p.setXYZ(i, v.x, Math.max(v.y, -0.68), v.z); } }
  const t = flesh.attributes.uv;
  for (let i = 0; i < t.count; i++) t.setXY(i, 0.745 + t.getX(i) * 0.24, t.getY(i));
  parts.push(flesh);
  const g = mergeGeos(parts); g.scale(NUT_R, NUT_R, NUT_R);
  return g;
}
// Eén flapje van de schil krult vanaf zijn rand naar buiten, zoals bij een echte gepofte kastanje: de rand blijft
// vastzitten, de punt staat het verst weg. 'end' is de hoek (radialen) van het uiteinde: 0 = helemaal opengeklapt.
function curlFlap(geo, a, dir, end) {
  const p = geo.attributes.position, start = Math.PI - NUT_T0, side = new THREE.Vector3(-dir.y, dir.x, 0), v = new THREE.Vector3();
  let i = 0;
  for (let iy = 0; iy <= 6; iy++) for (let ix = 0; ix <= 8; ix++, i++) {
    const th = 0.02 + iy / 6 * (NUT_T0 - 0.02), ph = a - Math.PI / 4 + ix / 8 * Math.PI / 2;
    const lat = Math.sin(ph - a) * Math.sin(th);          // breedte van het flapje: loopt uit in een punt
    let o = Math.cos(ph - a) * Math.sin(NUT_T0), z = Math.cos(NUT_T0);
    const len = NUT_T0 - th;
    for (let q = 0; q < 12; q++) { const u = (q + 0.5) / 12 * len, ang = start + (end - start) * Math.min(1, u / 0.45) - Math.max(0, u - 0.6) * 0.8; o += Math.cos(ang) * len / 12; z += Math.sin(ang) * len / 12; }
    v.copy(dir).multiplyScalar(o).addScaledVector(side, lat); v.z = z;
    p.setXYZ(i, v.x * NUT_S[0], Math.max(-0.95, v.y) * NUT_S[1], v.z * NUT_S[2]);
  }
  geo.computeVertexNormals();
}
let NUT = null;
// gepofte kastanje die uit het vuur gesprongen is: met wat eigen licht, want op de haardplaat staat ze in tegenlicht
export function servedNutMaterial() {
  return new THREE.MeshStandardMaterial({ map: T.nut, roughness: 0.42, side: THREE.DoubleSide, color: 0xdccbb0, emissive: 0xffd8a8, emissiveMap: T.nut, emissiveIntensity: 0.12 });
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

// materialen voor één stuk hout van een bepaalde soort (schors, kloofvlak, kopse kant)
function woodMats(species, scale = 1) {
  const sp = SPECIES[species] || SPECIES.oak;
  const off = [Math.random(), Math.random()];
  const barkMap = sp.bark && photo(sp.bark, 'diff', [0.55 * scale, 0.45 * scale], off);
  const bark = barkMap
    ? burnMaterial({ map: barkMap, normalMap: photo(sp.bark, 'nor', [0.55 * scale, 0.45 * scale], off), normalScale: new THREE.Vector2(1.6, 1.6), color: sp.barkTint, emissiveMap: T.cracks })
    : burnMaterial({ map: species === 'birch' ? T.birch.map : T.bark[0].map, normalMap: species === 'birch' ? T.birch.normal : T.bark[0].normal, emissiveMap: T.cracks });
  const splitMap = photo(sp.split, 'diff', [0.3, 0.45], off);
  const split = splitMap
    ? burnMaterial({ map: splitMap, color: sp.splitTint, normalMap: T.split.normal, emissiveMap: T.cracksFine, roughness: 0.85 })
    : burnMaterial({ map: T.split.map, normalMap: T.split.normal, emissiveMap: T.cracksFine, roughness: 0.85 });
  const end = burnMaterial({ map: T.endBy[species] || T.end, emissiveMap: T.cracksFine, roughness: 0.85 });
  return [bark, split, end];
}

function logOf(species) {
  const sp = SPECIES[species];
  const len = rand(0.36, 0.46), r = rand(0.05, 0.075);
  const type = pick(sp.types);
  const mats = woodMats(species);
  const mesh = new THREE.Mesh(firewood(len, r, type), mats);
  const h = type === 'round' ? r * 2 : r * 1.4;
  return { obj: mesh, rx: len / 2, rz: r, h, mats, species,
    flames: [{ dx: -len * 0.2, w: len * 0.62, h: 0.42 }, { dx: len * 0.22, w: len * 0.52, h: 0.36 }, { dx: 0, w: len * 0.4, h: 0.3 }],
    licks: 3, orient: (o) => o.rotation.set(rand(0, 6.28), rand(-0.25, 0.25), rand(-0.04, 0.04), 'YXZ') };
}

function shadowy(obj) { obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } }); return obj; }

// Elke bouwer geeft: obj, rx/rz (halve afmetingen op de grond), h (hoogte), mats, flames, orient()
const BUILDERS = {
  log() { const b = logOf(pick(SPECIES_IDS)); b.speciesKind = b.species; return b; },
  oak() { return logOf('oak'); },
  beech() { return logOf('beech'); },
  birch() { return logOf('birch'); },
  pine() { return logOf('pine'); },
  ash() { return logOf('ash'); },
  cherry() { return logOf('cherry'); },
  pallet() {
    const S = 0.6, g = new THREE.Group();
    const pm = photo('weathered_planks', 'diff', [0.6, 0.15]);
    const plank = burnMaterial(pm
      ? { map: pm, normalMap: photo('weathered_planks', 'nor', [0.6, 0.15]), color: 0xe0d0b8, emissiveMap: T.cracksFine, roughness: 0.95 }
      : { map: T.split.map, color: 0xd8c0a0, emissiveMap: T.cracksFine, roughness: 0.95 });
    const stamp = burnMaterial({ map: T.epal, emissiveMap: T.cracksFine, roughness: 0.95 });
    const box = (w, h, d, x, y, z, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; };
    const Lp = 1.2 * S, Wp = 0.8 * S, tb = 0.022 * S, bl = 0.078 * S, bot = 0.022 * S;
    for (const z of [-Wp / 2 + 0.05 * S, 0, Wp / 2 - 0.05 * S]) box(Lp, bot, 0.1 * S, 0, bot / 2, z, plank);
    for (const x of [-Lp / 2 + 0.0725 * S, 0, Lp / 2 - 0.0725 * S]) for (const z of [-Wp / 2 + 0.05 * S, 0, Wp / 2 - 0.05 * S]) box(0.145 * S, bl, 0.1 * S, x, bot + bl / 2, z, stamp);
    for (const x of [-Lp / 2 + 0.05 * S, 0, Lp / 2 - 0.05 * S]) box(0.1 * S, tb, Wp, x, bot + bl + tb / 2, 0, plank);
    const boards = [];
    for (let i = 0; i < 5; i++) boards.push(box(Lp, tb, Wp / 5 - 0.022 * S, 0, bot + bl + tb * 1.5, -Wp / 2 + (i + 0.5) * Wp / 5, plank));
    g.position.y = -(bot + bl + 2 * tb) / 2;
    const wrap = new THREE.Group(); const inner = new THREE.Group(); inner.add(g); wrap.add(inner);
    inner.rotation.x = 0.85;   // schuin op het vuur, leunend tegen de achterwand
    return { obj: wrap, rx: 0.36, rz: 0.16, h: 0.4, mats: [plank, stamp], boards, pallet: true,
      flames: [{ dx: -0.27, w: 0.26, h: 0.8 }, { dx: -0.09, w: 0.26, h: 0.9 }, { dx: 0.09, w: 0.26, h: 0.9 }, { dx: 0.27, w: 0.26, h: 0.8 }],
      licks: 4, orient: (o) => o.rotation.set(0, rand(-0.12, 0.12), 0) };
  },
  sticks() {
    const g = new THREE.Group();
    const mats = woodMats(pick(['birch', 'pine', 'ash']), 0.4);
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
  // wc-rol: zacht papier rond een kartonnen kokertje, op zijn kant
  roll() {
    const inner = new THREE.Group();
    const paper = burnMaterial({ map: T.tissue, normalMap: T.tissueNor, roughness: 0.95, emissiveMap: T.cracksFine });
    const ends = burnMaterial({ map: T.rollEnd, roughness: 0.95, emissiveMap: T.cracksFine });
    const card = burnMaterial({ color: 0xa8865c, roughness: 0.9, side: THREE.DoubleSide, emissiveMap: T.cracksFine });
    const R = 0.058, r = 0.021, H = 0.104;
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 36, 1, true), paper); inner.add(outer);
    for (const sgn of [1, -1]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r, R, 36, 2), ends);
      ring.rotation.x = -sgn * Math.PI / 2; ring.position.y = sgn * H / 2; inner.add(ring);
    }
    const core = new THREE.Mesh(new THREE.CylinderGeometry(r, r, H * 1.002, 24, 1, true), card); inner.add(core);
    // het losse velletje dat vooraan naar beneden hangt (lokale -X wordt straks 'omlaag')
    const flapGeo = new THREE.PlaneGeometry(0.05, H * 0.97, 4, 8); flapGeo.translate(-0.025, 0, 0);
    const fp = flapGeo.attributes.position;
    for (let i = 0; i < fp.count; i++) fp.setZ(i, 0.0025 * Math.sin(fp.getY(i) * 70) - 0.06 * fp.getX(i) * fp.getX(i));
    flapGeo.computeVertexNormals();
    const flapM = burnMaterial({ map: T.tissue, roughness: 0.95, side: THREE.DoubleSide, emissiveMap: T.cracksFine });
    const flap = new THREE.Mesh(flapGeo, flapM); flap.position.z = R + 0.0015; inner.add(flap);
    inner.rotation.z = Math.PI / 2;
    const wrap = new THREE.Group(); wrap.add(inner);
    return { obj: wrap, rx: 0.055, rz: 0.058, h: 0.116, mats: [paper, ends, card, flapM], shrink: [inner],
      flames: [{ dx: 0, w: 0.2, h: 0.34 }], orient: (o) => o.rotation.set(0, rand(-0.7, 0.7), 0) };
  },
  // ijsblok: doorschijnend blauwig ijs met een witte, bevroren kern
  ice() {
    const g = new THREE.Group();
    const geo = new THREE.BoxGeometry(0.2, 0.15, 0.17, 6, 5, 5);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      // afgeronde, licht gesmolten randen
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const ex = Math.abs(x) / 0.1, ey = Math.abs(y) / 0.075, ez = Math.abs(z) / 0.085;
      const corner = Math.max(0, ex + ey + ez - 2.4) * 0.07;
      p.setXYZ(i, x * (1 - corner) + rand(-0.002, 0.002), y * (1 - corner) + rand(-0.002, 0.002), z * (1 - corner) + rand(-0.002, 0.002));
    }
    geo.computeVertexNormals();
    // het vuurlicht dat door het ijs schijnt en erin verstrooit: een warme gloed (emissive), sterker bij een fel vuur
    const shell = new THREE.MeshStandardMaterial({ map: T.ice, normalMap: T.iceNor, color: 0xffffff, roughness: 0.04, metalness: 0,
      transparent: true, opacity: 0.78, depthWrite: false, envMapIntensity: 2.2, emissive: 0xffa860, emissiveMap: T.ice, emissiveIntensity: 0.3 });
    // binnenin: een paar witte breukvlakken (zoals in echt ijs), geen bol
    const coreM = new THREE.MeshStandardMaterial({ map: T.ice, color: 0xffffff, roughness: 0.3, transparent: true, opacity: 0.45, depthWrite: false,
      side: THREE.DoubleSide, emissive: 0xffc890, emissiveIntensity: 0.25 });
    for (let k = 0; k < 3; k++) {
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(rand(0.07, 0.12), rand(0.05, 0.09)), coreM);
      pl.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3)); pl.position.set(rand(-0.04, 0.04), rand(-0.03, 0.03), rand(-0.03, 0.03)); pl.renderOrder = 1; g.add(pl);
    }
    const outer = new THREE.Mesh(geo, shell); outer.renderOrder = 2; g.add(outer);
    return { obj: g, rx: 0.1, rz: 0.085, h: 0.15, mats: [], ice: true, iceMats: [shell, coreM], flames: [],
      orient: (o) => o.rotation.set(0, rand(-0.5, 0.5), 0) };
  },
  // maïskolf: de korrels ploffen open tot popcorn
  corn() {
    const g = new THREE.Group();
    const m = burnMaterial({ map: T.corn, normalMap: T.cornNor, roughness: 0.42, emissiveMap: T.cracksFine });
    const prof = [[0, -0.105], [0.016, -0.101], [0.026, -0.088], [0.031, -0.055], [0.032, 0], [0.03, 0.05], [0.025, 0.083], [0.015, 0.099], [0, 0.103]].map(([x, y]) => new THREE.Vector2(x, y));
    const geo = new THREE.LatheGeometry(prof, 28); wobble(geo, 0.03, rand(0, 9));
    g.add(new THREE.Mesh(geo, m));
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.03, 10), burnMaterial({ color: 0x9a9a62, roughness: 0.9 }));
    stem.position.y = -0.115; g.add(stem);
    g.rotation.z = Math.PI / 2;
    const wrap = new THREE.Group(); wrap.add(g);
    return { obj: wrap, rx: 0.11, rz: 0.035, h: 0.07, mats: [m], corn: true, kernels: 70,
      flames: [{ dx: 0, w: 0.16, h: 0.18 }], orient: (o) => o.rotation.set(0, rand(-0.5, 0.5), 0) };
  },
  // ingepakt cadeau met lint en strik
  gift() {
    const g = new THREE.Group();
    const look = pick(T.gifts);
    const paper = burnMaterial({ map: look.map, roughness: 0.55, emissiveMap: T.cracks });
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.13, 0.16), paper); g.add(box);
    const rib = burnMaterial({ color: look.ribbon, roughness: 0.3, metalness: 0.35, emissiveMap: T.cracksFine });
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.203, 0.133, 0.024), rib));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.133, 0.163), rib));
    const bow = new THREE.Group();
    for (const sgn of [1, -1]) {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0065, 8, 22), rib);
      loop.scale.set(1, 0.62, 1); loop.rotation.set(0, sgn * 0.5, sgn * 0.5); loop.position.set(sgn * 0.022, 0.016, 0); bow.add(loop);
    }
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), rib); knot.position.y = 0.006; bow.add(knot);
    bow.position.y = 0.067; g.add(bow);
    const wrap = new THREE.Group(); wrap.add(g);
    return { obj: wrap, rx: 0.1, rz: 0.08, h: 0.16, mats: [paper, rib], gift: true, bow, shrink: [g],
      flames: [{ dx: -0.05, w: 0.22, h: 0.32 }, { dx: 0.05, w: 0.2, h: 0.28 }], orient: (o) => o.rotation.set(0, rand(-0.5, 0.5), 0) };
  },
  // steenkool (zit soms in het cadeau): brandt lang en heet
  coal() {
    const geo = new THREE.DodecahedronGeometry(0.045, 1); wobble(geo, 0.22, rand(0, 9));
    const m = burnMaterial({ color: 0x1c1c1e, roughness: 0.45, metalness: 0.25, emissiveMap: T.cracks });
    return { obj: new THREE.Mesh(geo, m), rx: 0.05, rz: 0.045, h: 0.08, mats: [m], flames: [{ dx: 0, w: 0.14, h: 0.16 }],
      orient: (o) => o.rotation.set(rand(0, 6), rand(0, 6), rand(0, 6)) };
  },
  // blokfluit: gedraaid hout met ivoorkleurige ringen, een venster en zeven vingergaten (die gloeien als het binnenin brandt)
  flute() {
    const g = new THREE.Group();
    const veneer = photo('oak_veneer_01', 'diff');
    const wood = burnMaterial({ map: veneer || T.split.map, color: 0xe2a66c, roughness: 0.42, emissiveMap: T.cracksFine });
    // van de voet (links) naar het mondstuk (rechts)
    const prof = [[0.007, -0.2], [0.0165, -0.2], [0.019, -0.193], [0.0195, -0.182], [0.0165, -0.17], [0.0148, -0.155], [0.0165, -0.142], [0.0168, -0.134],
      [0.0135, -0.13], [0.0142, -0.05], [0.0152, 0.04], [0.0158, 0.066], [0.0195, 0.07], [0.0212, 0.082], [0.0208, 0.095], [0.0188, 0.104], [0.0184, 0.15], [0.0176, 0.172], [0.0145, 0.194], [0.0115, 0.2], [0, 0.2]]
      .map(([x, y]) => new THREE.Vector2(x, y));
    const body = new THREE.LatheGeometry(prof, 24);
    // het mondstuk loopt onderaan schuin toe
    const p = body.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 0.155) p.setZ(i, Math.max(p.getZ(i), -0.018 + (y - 0.155) / 0.045 * 0.021)); }
    body.computeVertexNormals();
    g.add(new THREE.Mesh(body, wood));
    const ring = (y, r, hh) => { const c = new THREE.CylinderGeometry(r, r, hh, 24, 1); c.translate(0, y, 0); return c; };
    const ivory = burnMaterial({ color: 0xe9dcc0, roughness: 0.35, emissiveMap: T.cracksFine });
    g.add(new THREE.Mesh(mergeGeos([ring(0.088, 0.0216, 0.007), ring(-0.138, 0.0174, 0.006), ring(-0.19, 0.0200, 0.005)]), ivory));
    // venster met de schuine lip, en de gaten
    const lip = new THREE.PlaneGeometry(0.0115, 0.02); lip.rotateX(0.03); lip.translate(0, 0.1325, 0.0193);
    g.add(new THREE.Mesh(lip, burnMaterial({ color: 0xe0b078, roughness: 0.6, emissiveMap: T.cracksFine })));
    const holeM = new THREE.MeshStandardMaterial({ color: 0x0c0604, roughness: 1, emissive: 0xff6a18, emissiveIntensity: 0 });
    const holes = [[0.045, 0.0156], [0.022, 0.0153], [-0.001, 0.015], [-0.03, 0.0147], [-0.053, 0.0145], [-0.076, 0.0142], [-0.1, 0.0140]].map(([y, z], k) => {
      const c = new THREE.CircleGeometry(k > 4 ? 0.0036 : 0.0044, 12); c.translate(0, y, z + 0.0004); return c;
    });
    const win = new THREE.PlaneGeometry(0.0115, 0.0055); win.translate(0, 0.1455, 0.0192); holes.push(win);
    g.add(new THREE.Mesh(mergeGeos(holes), holeM));
    g.rotation.set(0, -0.55, -Math.PI / 2, 'ZXY');   // plat, met de gaten schuin naar boven en naar de kijker
    const wrap = new THREE.Group(); wrap.add(g);
    return { obj: wrap, rx: 0.2, rz: 0.022, h: 0.042, mats: [wood, ivory], flute: true, holeM, licks: 1,
      flames: [{ dx: -0.13, w: 0.11, h: 0.17 }, { dx: 0.05, w: 0.12, h: 0.19 }], orient: (o) => o.rotation.set(0, rand(-0.35, 0.35), rand(-0.05, 0.05)) };
  },
  // één kastanje (je gooit er telkens een handvol)
  chestnut() {
    if (!NUT) NUT = { closed: nutGeometry(false), open: nutGeometry(true) };
    const m = burnMaterial({ map: T.nut, roughness: 0.32, side: THREE.DoubleSide, emissiveMap: T.cracksFine });
    const mesh = new THREE.Mesh(NUT.closed, m); mesh.scale.setScalar(rand(0.92, 1.08));
    const wrap = new THREE.Group(); wrap.add(mesh);
    return { obj: wrap, rx: 0.031, rz: 0.028, h: 0.046, mats: [m], nut: true, nutMesh: mesh, openNut: () => { mesh.geometry = NUT.open; },
      flames: [{ dx: 0, w: 0.09, h: 0.13 }], orient: (o) => o.rotation.set(rand(-0.75, -0.25), rand(-0.6, 0.6), rand(-1.4, 1.4)) };
  },
  // marshmallow en worstje aan een stok (voor de telefoonafbeelding; op de tv komt een lange stok)
  mallow() { const k = skewerModel('mallow', 0.34); k.obj.rotation.set(0, 0, 0); const w = new THREE.Group(); w.add(k.obj); k.obj.rotation.y = Math.PI / 2; return { obj: w, rx: 0.17, rz: 0.03, h: 0.05, mats: [], flames: [], orient: (o) => o.rotation.set(0, 0, 0.55) }; },
  sausage() { const k = skewerModel('sausage', 0.34); const w = new THREE.Group(); w.add(k.obj); k.obj.rotation.y = Math.PI / 2; return { obj: w, rx: 0.17, rz: 0.03, h: 0.05, mats: [], flames: [], orient: (o) => o.rotation.set(0, 0, 0.55) }; },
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
    const zm = photo('metal_plate_02', 'diff', [2, 1]);
    const m = burnMaterial(zm
      ? { map: zm, normalMap: photo('metal_plate_02', 'nor', [2, 1]), color: 0xc8ccd0, roughness: 0.35, metalness: 0.85, side: THREE.DoubleSide }
      : { map: T.zinc, roughness: 0.35, metalness: 0.8, side: THREE.DoubleSide });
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
  // houtsoorten met hun eigen karakter
  oak:      { label: 'een blok eik',   burn: 1 / 330, ignite: 6,   power: 1.1,  smoke: 1.0, dark: 0.15, sparks: 0.8, pops: 0.05, ember: 0.35, thud: 1.1, flameH: 0.9 },
  beech:    { label: 'een blok beuk',  burn: 1 / 290, ignite: 5,   power: 1.2,  smoke: 0.9, dark: 0.12, sparks: 0.8, pops: 0.05, ember: 0.3,  thud: 1.05, flameH: 1.0 },
  birch:    { label: 'een blok berk',  burn: 1 / 170, ignite: 2,   power: 1.35, smoke: 1.2, dark: 0.15, sparks: 2,   pops: 0.3,  ember: 0.18, thud: 0.95, flameH: 1.25 },
  pine:     { label: 'een blok den',   burn: 1 / 130, ignite: 1.5, power: 1.2,  smoke: 2.2, dark: 0.3,  sparks: 7,   pops: 2.5,  ember: 0.12, thud: 0.9, flameH: 1.15 },
  ash:      { label: 'een blok es',    burn: 1 / 240, ignite: 3,   power: 1.15, smoke: 1.0, dark: 0.15, sparks: 1.5, pops: 0.2,  ember: 0.25, thud: 1.0, flameH: 1.0 },
  cherry:   { label: 'een blok kers',  burn: 1 / 260, ignite: 3.5, power: 1.05, smoke: 1.0, dark: 0.15, sparks: 1.5, pops: 0.3,  ember: 0.25, thud: 1.0, flameH: 0.95 },
  pallet:   { label: 'een europallet', burn: 1 / 80,  ignite: 2,   power: 2.6,  smoke: 2.5, dark: 0.25, sparks: 4,   pops: 1.0,  ember: 0.4,  thud: 1.4, flameH: 1.1 },
  sticks:   { label: 'takken',        burn: 1 / 30,  ignite: 0.8, power: 1.5, smoke: 1.5, dark: 0.1,  sparks: 4,   pops: 0.4, ember: 0.08, thud: 0.45 },
  cone:     { label: 'een dennenappel', burn: 1 / 22, ignite: 1.2, power: 0.7, smoke: 0.8, dark: 0.2, sparks: 5,   pops: 1.6, ember: 0.06, thud: 0.35 },
  bat:      { label: 'een baseballbat', burn: 1 / 160, ignite: 3,  power: 1.0, smoke: 1.6, dark: 0.35, sparks: 1.5, pops: 0.3, ember: 0.2, thud: 0.9 },
  tire:     { label: 'een autoband',  burn: 1 / 200, ignite: 6,   power: 1.3, smoke: 6,   dark: 0.97, sparks: 1,   pops: 0.2, ember: 0.1,  thud: 1.2 },
  can:      { label: 'een benzinekan', burn: 1 / 60, ignite: 0.5, power: 0.6, smoke: 2,   dark: 0.6,  sparks: 3,   pops: 0,   ember: 0,    thud: 0.7 },
  tree:     { label: 'een kerstboom', burn: 1 / 14,  ignite: 0.4, power: 3.2, smoke: 4,   dark: 0.35, sparks: 16,  pops: 3.5, ember: 0.15, thud: 0.8 },
  rocket:   { label: 'een vuurpijl',  burn: 0,       ignite: 99,  power: 0,   smoke: 0.5, dark: 0.3,  sparks: 0,   pops: 0,   ember: 0,    thud: 0.3 },
  asbestos: { label: 'een asbestplaat', burn: 0,     ignite: 3,   power: 0,   smoke: 0.3, dark: 0.1,  sparks: 0,   pops: 0,   ember: 0,    thud: 0.8 },
  dynamite: { label: 'dynamiet',      burn: 0,       ignite: 99,  power: 0,   smoke: 0.4, dark: 0.3,  sparks: 0,   pops: 0,   ember: 0,    thud: 0.4 },
  bag:      { label: 'een vuilzak',   burn: 1 / 50,  ignite: 1.5, power: 1.2, smoke: 6,   dark: 0.92, sparks: 2,   pops: 2.2, ember: 0.08, thud: 0.6 },
  plastic:  { label: 'plastiek afval', burn: 1 / 35, ignite: 1.2, power: 1.0, smoke: 4,   dark: 0.8,  sparks: 1,   pops: 1.0, ember: 0.02, thud: 0.3 },
  paint:    { label: 'een verfkan',   burn: 1 / 80,  ignite: 1,   power: 0.3, smoke: 2,   dark: 0.7,  sparks: 1,   pops: 0,   ember: 0,    thud: 0.6 },
  gas:      { label: 'een gasbus',    burn: 0,       ignite: 99,  power: 0,   smoke: 0.4, dark: 0.3,  sparks: 0,   pops: 0,   ember: 0,    thud: 0.5 },
  roll:     { label: 'een wc-rol',    burn: 1 / 18,  ignite: 0.5, power: 1.1, smoke: 1.0, dark: 0.08, sparks: 2,   pops: 0,   ember: 0.03, thud: 0.2, flameH: 1.25, flakes: 14 },
  ice:      { label: 'een ijsblok',   burn: 0,       ignite: 99,  power: 0,   smoke: 0,   dark: 0,    sparks: 0,   pops: 0,   ember: 0,    thud: 1.0 },
  corn:     { label: 'een maïskolf',  burn: 1 / 90,  ignite: 2.5, power: 0.5, smoke: 0.8, dark: 0.2,  sparks: 1,   pops: 0,   ember: 0.05, thud: 0.4, flameH: 0.8 },
  gift:     { label: 'een cadeau',    burn: 1 / 45,  ignite: 1.0, power: 1.4, smoke: 1.6, dark: 0.25, sparks: 3,   pops: 0.5, ember: 0.1,  thud: 0.6, flameH: 1.1, flakes: 8 },
  coal:     { label: 'steenkool',     burn: 1 / 300, ignite: 3,   power: 1.3, smoke: 0.6, dark: 0.45, sparks: 0.6, pops: 0,   ember: 0.4,  thud: 0.7, flameH: 0.8 },
  flute:    { label: 'een blokfluit', burn: 1 / 75,  ignite: 2.2, power: 0.7, smoke: 1.0, dark: 0.15, sparks: 1.5, pops: 0.3, ember: 0.08, thud: 0.45, flameH: 0.95 },
  chestnut: { label: 'kastanjes',     burn: 1 / 45,  ignite: 4,   power: 0.1, smoke: 0.3, dark: 0.15, sparks: 0.4, pops: 0,   ember: 0.01, thud: 0.16, flameH: 0.8 },
  mallow:   { label: 'een marshmallow', burn: 0,     ignite: 99,  power: 0,   smoke: 0,   dark: 0,    sparks: 0,   pops: 0,   ember: 0,    thud: 0 },
  sausage:  { label: 'een worstje',   burn: 0,       ignite: 99,  power: 0,   smoke: 0,   dark: 0,    sparks: 0,   pops: 0,   ember: 0,    thud: 0 },
  flour:    { label: 'een zak meel',  burn: 0,       ignite: 99,  power: 0,   smoke: 0,   dark: 0,    sparks: 0,   pops: 0,   ember: 0,    thud: 0.5 },
  water:    { label: 'een emmer water', burn: 0,     ignite: 99,  power: 0,   smoke: 0,   dark: 0,    sparks: 0,   pops: 0,   ember: 0,    thud: 0.8 },
};

export function buildItem(kind) {
  const b = BUILDERS[kind]();
  b.kind = kind; b.def = DEFS[b.speciesKind || kind];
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
