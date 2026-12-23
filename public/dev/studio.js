// Fotostudio: rendert elk object met de echte 3D-modellen en foto-texturen naar een WebP voor de telefoon.
// Enkel voor ontwikkeling: open via http://127.0.0.1:8787/dev/studio.html terwijl scripts/save-server.mjs draait.
import * as THREE from '../lib/three/three.module.js';
import { loadPhotos, setMaxAnisotropy } from '../3d/photo.js';
import { noiseTexture } from '../3d/textures.js';
import { shared } from '../3d/materials.js';
import { initItemTextures, buildItem, servedNutMaterial } from '../3d/items.js';

const log = (t) => { document.getElementById('log').textContent += '\n' + t; };
const W = 600, H = 420;
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.45;
renderer.setClearColor(0x000000, 0);
document.body.appendChild(renderer.domElement);
setMaxAnisotropy(renderer.capabilities.getMaxAnisotropy());
shared.noise.value = noiseTexture();

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, W / H, 0.01, 20);

// zachte studio-omgeving met een warme gloed (zoals bij de haard)
const pm = new THREE.PMREMGenerator(renderer);
const env = new THREE.Scene();
env.add(new THREE.Mesh(new THREE.BoxGeometry(6, 4, 6), new THREE.MeshBasicMaterial({ color: 0x2a221e, side: THREE.BackSide })));
const soft = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.6, 2.2), side: THREE.DoubleSide }));
soft.position.set(-1, 1.6, 1.5); soft.lookAt(0, 0, 0); env.add(soft);
const warm = new THREE.Mesh(new THREE.PlaneGeometry(2, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.1, 0.3), side: THREE.DoubleSide }));
warm.position.set(1.5, -0.3, -1.5); warm.lookAt(0, 0, 0); env.add(warm);
scene.environment = pm.fromScene(env, 0.03).texture;
scene.environmentIntensity = 0.9;

const key = new THREE.DirectionalLight(0xfff0e0, 2.4); key.position.set(-1.5, 2.2, 2.0); scene.add(key);
const rim = new THREE.DirectionalLight(0xff9a50, 1.6); rim.position.set(1.8, 0.8, -2.0); scene.add(rim);
const fill = new THREE.DirectionalLight(0xa0b0ff, 0.25); fill.position.set(2, 0.5, 2); scene.add(fill);

// presentatiehouding per object (3/4 zicht, rechtop waar dat herkenbaarder is)
function pose(it) {
  const o = it.obj, k = it.kind;
  const sp = ['oak', 'beech', 'birch', 'pine', 'ash', 'cherry'];
  if (sp.includes(k)) o.rotation.set(o.rotation.x, -0.55, 0.06, 'YXZ');
  else if (k === 'tree') { o.children[0].rotation.set(0, 0, 0); o.children[0].position.set(0, -0.27, 0); o.rotation.set(0.1, 0.3, 0); }
  else if (k === 'rocket') { o.rotation.set(0, 0.3, 0.95); }
  else if (k === 'gas') { o.children[0].rotation.set(0, 0, 0); o.rotation.set(0.15, 0.5, 0); }
  else if (k === 'pallet') { o.children[0].rotation.set(0.5, 0, 0); o.rotation.set(0, -0.55, 0); }
  else if (k === 'water') { o.rotation.set(0.45, 0.2, 0); }
  else if (k === 'tire') { o.rotation.set(-0.25, 0.55, 0); }
  else if (k === 'asbestos') { o.rotation.set(0.75, -0.35, 0); }
  else if (k === 'dynamite' || k === 'bat' || k === 'sticks') { o.rotation.set(0.3, -0.45, 0.04); }
  else if (k === 'flour' || k === 'paint' || k === 'can' || k === 'bag') { o.rotation.set(0.2, -0.55, 0); }
  else if (k === 'roll') { o.rotation.set(0.3, -0.85, 0); }
  else if (k === 'ice') { o.rotation.set(0.35, -0.6, 0); }
  else if (k === 'corn') { o.rotation.set(0.3, -0.45, 0.04); }
  else if (k === 'flute') { o.rotation.set(0.45, -0.4, 0.2); }
  else if (k === 'chestnut') {
    // een handvol: drie dichte en een open kastanje
    o.rotation.set(-0.35, 0.3, 0.1); o.children[0].position.set(0.012, 0, 0.03);
    for (const [x, y, z, rx, ry, rz, open] of [[-0.062, 0.002, 0.012, -0.5, -0.4, 0.5, 0], [-0.022, 0.012, -0.055, -0.2, 0.5, -0.3, 0], [0.072, 0.0, -0.012, -0.45, -0.25, -0.2, 1]]) {
      const b = buildItem('chestnut'); if (open) { b.openNut(); b.nutMesh.material = servedNutMaterial(); b.nutMesh.material.emissiveIntensity = 0; }
      b.obj.rotation.set(rx, ry, rz); b.obj.position.set(x, y, z); o.add(b.obj);
    }
  }
  else if (k === 'gift') { o.rotation.set(0.3, -0.55, 0); }
  else if (k === 'mallow' || k === 'sausage') { o.rotation.set(0.3, -0.3, -0.6); }
  else o.rotation.set(0.25, -0.5, 0);
}

async function save(name, canvas, quality) {
  const data = canvas.toDataURL('image/webp', quality);
  const r = await fetch('http://127.0.0.1:8799/save?name=' + encodeURIComponent(name), { method: 'POST', body: data });
  if (!r.ok) throw new Error('opslaan mislukt: ' + name);
}

const KINDS = ['oak', 'beech', 'birch', 'pine', 'ash', 'cherry', 'sticks', 'cone', 'bat', 'pallet', 'tire', 'bag', 'plastic', 'paint',
  'asbestos', 'tree', 'can', 'gas', 'dynamite', 'rocket', 'flour', 'water', 'roll', 'ice', 'corn', 'gift', 'mallow', 'sausage', 'flute', 'chestnut'];
// ?only=roll,ice → enkel die opnieuw renderen
const ONLY = new URLSearchParams(location.search).get('only');
const small = document.createElement('canvas'); small.width = 180; small.height = 126;

(async () => {
  await loadPhotos('/tex/');
  initItemTextures();
  for (const kind of KINDS) {
    if (ONLY && !ONLY.split(',').includes(kind)) continue;
    const it = buildItem(kind);
    pose(it);
    scene.add(it.obj);
    it.obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(it.obj);
    const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
    it.obj.position.sub(c);
    const fitH = s.y / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    const fitW = s.x / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
    const dist = Math.max(fitH, fitW) * 1.04 + s.z * 0.45;
    camera.position.set(0, dist * 0.32, dist); camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
    await save(kind + '.webp', renderer.domElement, 0.86);
    const g = small.getContext('2d'); g.clearRect(0, 0, 180, 126); g.drawImage(renderer.domElement, 0, 0, 180, 126);
    await save(kind + '-s.webp', small, 0.82);
    scene.remove(it.obj);
    log('✓ ' + kind);
  }
  log('KLAAR');
  window.__studioDone = true;
})().catch((e) => { log('FOUT: ' + e.message); window.__studioError = e.message; });
