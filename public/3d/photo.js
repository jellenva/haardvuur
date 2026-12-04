// Gefotografeerde texturen (Poly Haven, CC0) laden. Lukt een bestand niet, dan geeft photo() null
// en gebruiken de bouwers hun zelf gegenereerde textuur.
import * as THREE from '../lib/three/three.module.js';

const loader = new THREE.TextureLoader();
const cache = {};
let maxAniso = 4;

export const PHOTO_LIST = [
  'red_brick_diff', 'red_brick_nor', 'dark_brick_wall_diff', 'dark_brick_wall_nor',
  'wood_floor_worn_diff', 'wood_floor_worn_nor', 'granite_tile_diff', 'granite_tile_nor', 'plastered_wall_02_diff',
  'dark_wood_diff', 'weathered_planks_diff', 'weathered_planks_nor', 'oak_veneer_01_diff', 'wooden_planks_diff',
  'bark_willow_diff', 'bark_willow_nor', 'pine_bark_diff', 'pine_bark_nor', 'japanese_zelkova_bark_diff', 'japanese_zelkova_bark_nor',
  'sakura_bark_diff', 'sakura_bark_nor', 'japanese_hackberry_bark_diff', 'japanese_hackberry_bark_nor',
  'bark_platanus_diff', 'bark_platanus_nor', 'metal_plate_02_diff', 'metal_plate_02_nor',
];

export function setMaxAnisotropy(n) { maxAniso = n; }

export function loadPhotos(base = '/tex/', onProgress) {
  let done = 0;
  return Promise.all(PHOTO_LIST.map((name) => new Promise((resolve) => {
    loader.load(base + name + '.jpg', (t) => { cache[name] = t; done++; onProgress && onProgress(done / PHOTO_LIST.length); resolve(); },
      undefined, () => { done++; onProgress && onProgress(done / PHOTO_LIST.length); resolve(); });
  })));
}

// name zonder _diff/_nor; kind: 'diff' of 'nor'
export function photo(name, kind = 'diff', repeat = [1, 1], offset = null) {
  const base = cache[name + '_' + kind];
  if (!base) return null;
  const t = base.clone();
  t.colorSpace = kind === 'diff' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  if (offset) t.offset.set(offset[0], offset[1]);
  t.anisotropy = maxAniso;
  t.needsUpdate = true;
  return t;
}

export const hasPhoto = (name) => !!cache[name + '_diff'];
