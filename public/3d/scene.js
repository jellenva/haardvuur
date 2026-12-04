// De kamer en de schouw in 3D (maten in meter).
import * as THREE from '../lib/three/three.module.js';
import * as TX from './textures.js';
import { sootify, ashBedMaterial } from './materials.js';
import { photo } from './photo.js';

export const LAYOUT = {
  openW: 0.56,        // halve breedte van de opening
  openBottom: 0.10,   // vloer van de haard
  archSide: 0.86, archTop: 1.04,
  backZ: -0.36, backW: 0.42,
  frontZ: 0, faceDepth: 0.05,
  grateY: 0.205,      // bovenkant van het rooster
  grateX: [-0.36, 0.36], grateZ: [-0.27, -0.06],
  ceiling: 1.04,
};

function std(opts) { return new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.9, metalness: 0 }, opts)); }

function quad(a, b, c, d, uvScale = [1, 1]) {
  // a,b,c,d: [x,y,z] tegen de klok in (vanaf de zichtbare kant)
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, uvScale[0], 0, uvScale[0], uvScale[1], 0, uvScale[1]], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.computeVertexNormals();
  return g;
}

export function buildRoom(scene) {
  const L = LAYOUT;
  const tex = (canvas, repeat, srgb = true) => TX.toTexture(canvas, { repeat, srgb });

  // muur en vloer (gefotografeerde texturen, met de zelfgemaakte als reserve)
  const wallMap = photo('plastered_wall_02', 'diff', [6, 2]);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(12, 4), std(wallMap ? { map: wallMap, color: 0x8a6a58, roughness: 0.95 } : { map: TX.plaster(), roughness: 0.95 }));
  wall.position.set(0, 2, -0.40); scene.add(wall);

  const pl = TX.planks();
  const floorPhoto = photo('wood_floor_worn', 'diff', [6, 3]);
  const floorMat = floorPhoto
    ? std({ map: floorPhoto, normalMap: photo('wood_floor_worn', 'nor', [6, 3]), color: 0xa08070, roughness: 0.45 })
    : std({ map: tex(pl.map, [3, 3]), normalMap: tex(pl.normal, [3, 3], false), roughness: 0.5, normalScale: new THREE.Vector2(0.6, 0.6) });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 2.6); floor.receiveShadow = true; scene.add(floor);

  // lambrisering naast de schouw
  const panelMat = std({ map: photo('dark_wood', 'diff', [4, 1]) || TX.woodBeam(1024, 128, [22, 38, 16]), color: 0x8a6a50, roughness: 0.5 });
  for (const s of [-1, 1]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(5, 0.9, 0.03), panelMat);
    panel.position.set(s * 3.5, 0.45, -0.385); panel.receiveShadow = true; scene.add(panel);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(5, 0.04, 0.05), panelMat);
    rail.position.set(s * 3.5, 0.91, -0.37); scene.add(rail);
    for (let k = 0; k < 6; k++) {
      const inset = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.6, 0.01), std({ color: 0x2c1a0e, roughness: 0.6 }));
      inset.position.set(s * (1.45 + k * 0.78), 0.47, -0.366); scene.add(inset);
    }
  }

  const skirting = new THREE.Mesh(new THREE.BoxGeometry(12, 0.12, 0.02), std({ color: 0x2a1a10, roughness: 0.6 }));
  skirting.position.set(0, 0.06, -0.39); scene.add(skirting);

  const rugM = new THREE.Mesh(new THREE.CircleGeometry(1, 64), std({ map: TX.rug(), roughness: 1 }));
  rugM.rotation.x = -Math.PI / 2; rugM.scale.set(1.25, 0.62, 1); rugM.position.set(0, 0.004, 1.15); rugM.receiveShadow = true; scene.add(rugM);

  // voorkant van de schoorsteen: bakstenen met een boogopening (en roet dat zich opstapelt)
  const brickPhoto = photo('red_brick', 'diff', [1 / 1.1, 1 / 1.1]);
  let brickMat;
  if (brickPhoto) {
    brickMat = sootify(std({ map: brickPhoto, normalMap: photo('red_brick', 'nor', [1 / 1.1, 1 / 1.1]), normalScale: new THREE.Vector2(1.4, 1.4), color: 0xb08878, roughness: 0.9 }));
  } else {
    const br = TX.bricks();
    brickMat = sootify(std({ map: tex(br.map, [1 / 1.6, 1 / 0.9]), normalMap: tex(br.normal, [1 / 1.6, 1 / 0.9], false), roughness: 0.92 }));
  }
  const shape = new THREE.Shape();
  shape.moveTo(-1.0, 0); shape.lineTo(1.0, 0); shape.lineTo(1.0, 1.36); shape.lineTo(-1.0, 1.36); shape.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-L.openW, L.openBottom); hole.lineTo(-L.openW, L.archSide);
  hole.quadraticCurveTo(0, L.archTop + (L.archTop - L.archSide), L.openW, L.archSide);
  hole.lineTo(L.openW, L.openBottom); hole.closePath();
  shape.holes.push(hole);
  const faceGeo = new THREE.ExtrudeGeometry(shape, { depth: L.faceDepth, bevelEnabled: false, curveSegments: 24 });
  const face = new THREE.Mesh(faceGeo, brickMat);
  face.position.z = -L.faceDepth; scene.add(face);
  // zijkanten van de schoorsteen
  for (const s of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.36, 0.35), brickMat);
    side.position.set(s * 0.99, 0.68, -0.225); scene.add(side);
  }

  // binnenkant: achterwand, zijwanden, vloer, plafond (met roet)
  const innerPhoto = photo('dark_brick_wall', 'diff');
  let innerMat;
  if (innerPhoto) {
    innerMat = std({ map: innerPhoto, normalMap: photo('dark_brick_wall', 'nor'), normalScale: new THREE.Vector2(1.3, 1.3), color: 0x9a7c6c, roughness: 1, vertexColors: true });
  } else {
    const fb = TX.bricks({ w: 512, h: 512, cols: 5, rows: 13, l0: 12, l1: 22, soot: true, mortar: '#1a120e' });
    innerMat = std({ map: tex(fb.map), normalMap: tex(fb.normal, null, false), roughness: 1, vertexColors: true });
  }
  // roet: onderaan lichter, bovenaan bijna zwart (via vertexkleuren)
  const sooty = (g) => {
    const p = g.attributes.position, c = [];
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); const v = y > 0.6 ? 0.1 : 0.5; c.push(v, v * 0.93, v * 0.88); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    return g;
  };
  const B = L.openBottom, T = 1.25, fz = -0.02;
  scene.add(new THREE.Mesh(sooty(quad([-L.backW, B, L.backZ], [L.backW, B, L.backZ], [L.backW, T, L.backZ], [-L.backW, T, L.backZ], [0.85, 1.1])), innerMat));
  scene.add(new THREE.Mesh(sooty(quad([-L.openW, B, fz], [-L.backW, B, L.backZ], [-L.backW, T, L.backZ], [-L.openW, T, fz], [0.35, 1.1])), innerMat));
  scene.add(new THREE.Mesh(sooty(quad([L.backW, B, L.backZ], [L.openW, B, fz], [L.openW, T, fz], [L.backW, T, L.backZ], [0.35, 1.1])), innerMat));
  const floorIn = new THREE.Mesh(quad([-L.openW, B + 0.001, fz], [L.openW, B + 0.001, fz], [L.backW, B + 0.001, L.backZ], [-L.backW, B + 0.001, L.backZ]),
    std({ color: 0x2a221e, map: TX.stone(512, 256), roughness: 1 }));
  floorIn.receiveShadow = true; scene.add(floorIn);
  const ceil = new THREE.Mesh(quad([-L.openW, L.ceiling, fz], [-L.backW, L.ceiling, L.backZ], [L.backW, L.ceiling, L.backZ], [L.openW, L.ceiling, fz]), std({ color: 0x050302 }));
  scene.add(ceil);

  // asbed met gloeiende kooltjes
  const ashGeo = new THREE.PlaneGeometry(0.98, 0.33, 56, 18);
  const ap = ashGeo.attributes.position;
  for (let i = 0; i < ap.count; i++) {
    const x = ap.getX(i), y = ap.getY(i);
    const mound = Math.max(0, 1 - (x * x) / 0.2 - (y * y) / 0.04);
    ap.setZ(i, mound * 0.03 + (Math.sin(x * 37) * Math.cos(y * 51) * 0.5 + Math.random() * 0.5) * 0.006 * mound);
  }
  ashGeo.computeVertexNormals();
  const ashMat = ashBedMaterial(TX.ashTexture(), TX.emberBed());
  const ashBed = new THREE.Mesh(ashGeo, ashMat);
  ashBed.rotation.x = -Math.PI / 2; ashBed.position.set(0, B + 0.002, -0.18); ashBed.receiveShadow = true;
  scene.add(ashBed);

  // haardplaat
  const granite = photo('granite_tile', 'diff', [2.2, 0.55]);
  const hearth = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.10, 0.52),
    std(granite ? { map: granite, normalMap: photo('granite_tile', 'nor', [2.2, 0.55]), color: 0x8c8580, roughness: 0.4 } : { map: TX.stone(), roughness: 0.45 }));
  hearth.position.set(0, 0.05, 0.25); hearth.receiveShadow = true; scene.add(hearth);

  // schouw: balk + plank
  const beamMat = std({ map: photo('dark_wood', 'diff', [2, 0.25]) || TX.woodBeam(), color: 0x9a7a60, roughness: 0.6 });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.11, 0.44), beamMat);
  beam.position.set(0, 1.415, -0.18); scene.add(beam);
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.06, 0.5), std({ map: TX.woodBeam(1024, 128, [24, 40, 26]), roughness: 0.6 }));
  shelf.position.set(0, 1.5, -0.15); scene.add(shelf);

  // rooster en haardbokken
  const iron = std({ color: 0x1a1614, roughness: 0.55, metalness: 0.6 });
  const bar = (len, r) => new THREE.CylinderGeometry(r, r, len, 10);
  for (const z of [L.grateZ[0], L.grateZ[1]]) {
    const m = new THREE.Mesh(bar(0.76, 0.011), iron); m.rotation.z = Math.PI / 2; m.position.set(0, L.grateY - 0.012, z); scene.add(m);
  }
  for (let x = -0.33; x <= 0.331; x += 0.066) {
    const m = new THREE.Mesh(bar(0.24, 0.009), iron); m.rotation.x = Math.PI / 2; m.position.set(x, L.grateY - 0.01, (L.grateZ[0] + L.grateZ[1]) / 2); scene.add(m);
  }
  for (const x of [-0.37, 0.37]) {
    for (const z of [L.grateZ[0], L.grateZ[1]]) {
      const leg = new THREE.Mesh(bar(0.1, 0.01), iron); leg.position.set(x, B + 0.05, z); scene.add(leg);
    }
    const post = new THREE.Mesh(bar(0.2, 0.013), iron); post.position.set(x, B + 0.1, L.grateZ[1] + 0.02); scene.add(post);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.024, 14, 10), std({ color: 0x6b4a22, roughness: 0.35, metalness: 0.9 }));
    knob.position.set(x, B + 0.22, L.grateZ[1] + 0.02); scene.add(knob);
  }

  // decor op de schouw: kaarsen, boeken, vaas
  const candleMat = std({ color: 0xece2cc, roughness: 0.5 });
  const candles = [];
  [[-0.92, 0.2], [-0.84, 0.14], [-0.76, 0.09]].forEach(([x, h]) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, h, 18), candleMat);
    c.position.set(x, 1.53 + h / 2, -0.12); scene.add(c);
    candles.push(new THREE.Vector3(x, 1.53 + h + 0.025, -0.12));
  });
  const bookCols = [0x5a2626, 0x283c48, 0x6a5a2c];
  bookCols.forEach((col, i) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.26 - i * 0.02, 0.04, 0.18), std({ color: col, roughness: 0.8 }));
    b.position.set(0.82 + i * 0.01, 1.55 + i * 0.04, -0.14); b.rotation.y = (i - 1) * 0.06; scene.add(b);
  });
  const vase = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.04, 0.005], [0.055, 0.06], [0.04, 0.13], [0.025, 0.16], [0.03, 0.18]].map(([x, y]) => new THREE.Vector2(x, y)), 20),
    std({ color: 0x2f5246, roughness: 0.25, metalness: 0.1 }));
  vase.position.set(0.58, 1.53, -0.14); scene.add(vase);

  // spiegel boven de schouw
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.62, 0.04), std({ color: 0x8a6a32, roughness: 0.35, metalness: 0.8 }));
  frame.position.set(0, 1.92, -0.38); scene.add(frame);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.52), std({ color: 0x15100e, roughness: 0.08, metalness: 0.9 }));
  glass.position.set(0, 1.92, -0.355); scene.add(glass);

  // houtmand rechts
  const basket = new THREE.Group();
  const weave = TX.makeCanvas(256, 128), wg = weave.getContext('2d');
  wg.fillStyle = '#4a3018'; wg.fillRect(0, 0, 256, 128);
  for (let y = 0; y < 128; y += 8) for (let x = (y / 8) % 2 ? 0 : 10; x < 256; x += 20) {
    wg.fillStyle = 'rgba(255,210,150,0.13)'; wg.fillRect(x, y + 1, 12, 5); wg.fillStyle = 'rgba(0,0,0,0.3)'; wg.fillRect(x + 12, y + 1, 8, 5);
  }
  const bMat = std({ map: TX.toTexture(weave, { repeat: [3, 1] }), roughness: 1, side: THREE.DoubleSide });
  const bBody = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.3, 28, 1, true), bMat);
  bBody.position.y = 0.15; basket.add(bBody);
  const endMat = std({ map: TX.endGrain(), roughness: 0.9 });
  const barkMat = std({ color: 0x3a2414, roughness: 1 });
  [[-0.08, 0.03, 0.05], [0.07, -0.02, 0.06], [0, 0.07, 0.055], [-0.02, -0.08, 0.05], [0.1, 0.08, 0.045]].forEach(([x, z, r]) => {
    const lg = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.42, 14), [barkMat, endMat, endMat]);
    lg.position.set(x, 0.2, z); lg.rotation.set(rand(-0.1, 0.1), 0, rand(-0.15, 0.15)); basket.add(lg);
  });
  basket.position.set(1.38, 0, 0.45); scene.add(basket);

  // haardgerei links
  const tools = new THREE.Group();
  const toolMat = std({ color: 0x1c1817, roughness: 0.5, metalness: 0.7 });
  const pole = new THREE.Mesh(bar(0.75, 0.008), toolMat); pole.position.y = 0.38; tools.add(pole);
  const baseT = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.015, 24), toolMat); baseT.position.y = 0.008; tools.add(baseT);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 8, 20), toolMat); ring.position.y = 0.78; tools.add(ring);
  const poker = new THREE.Mesh(bar(0.62, 0.005), toolMat); poker.position.set(-0.05, 0.36, 0.02); poker.rotation.z = 0.06; tools.add(poker);
  const brush = new THREE.Mesh(bar(0.55, 0.005), toolMat); brush.position.set(0.05, 0.4, 0.02); brush.rotation.z = -0.05; tools.add(brush);
  const bristles = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.02), std({ color: 0x3a2a1a })); bristles.position.set(0.065, 0.1, 0.02); tools.add(bristles);
  tools.position.set(-1.32, 0, 0.3); scene.add(tools);

  // het rooster en de haardbokken werpen schaduw op de haardplaat
  scene.traverse((o) => { if (o.isMesh && o.material === iron) o.castShadow = true; });
  return { candles, ashMat };
}

function rand(a, b) { return a + Math.random() * (b - a); }
