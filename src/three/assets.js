// Lazily built, shared geometry and textures (used by both the hero scene and the product viewer).
import * as THREE from 'three';
import * as tex from '../lib/textures.js';
import * as geo from './geometry.js';
import { lowPower } from '../lib/dims.js';

const cache = new Map();
const once = (key, make) => {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
};
const s = lowPower ? 0.5 : 1;

export const assets = {
  get bottleBody() { return once('bottleBody', geo.bottleBodyGeometry); },
  get bottleCap() { return once('bottleCap', geo.bottleCapGeometry); },
  get bag() { return once('bag', () => geo.bagGeometry(lowPower ? 0.7 : 1)); },
  get slab() { return once('slab', () => geo.slabGeometry(6.6, 1.0, 3.6, lowPower ? 0.7 : 1)); },
  sprig(seed) { return once(`sprig${seed}`, () => geo.sprigGeometries(seed)); },

  get label() { return once('label', () => tex.canvasTexture(tex.bottleLabel(), { anisotropy: 16, repeat: [1, 1], wrapAround: true })); },
  get labelFoil() { return once('labelFoil', () => tex.canvasTexture(tex.bottleLabelFoil(), { srgb: false })); },
  get bagAtlas() { return once('bagAtlas', () => tex.canvasTexture(tex.bagAtlas(s), { anisotropy: 16, repeat: [1, 1], wrapAround: true })); },
  // the label with the photo's own label painted over the front
  labelPhoto(photo) { return once('labelPhoto', () => tex.canvasTexture(tex.bottleLabel(photo), { anisotropy: 16, repeat: [1, 1], wrapAround: true })); },
  get labelPhotoFoil() { return once('labelPhotoFoil', () => tex.canvasTexture(tex.bottleLabelFoil(true), { srgb: false })); },
  // the same artwork with the photo's bag front painted over the front face
  bagPhotoAtlas(photo) { return once('bagPhotoAtlas', () => tex.canvasTexture(tex.bagAtlas(s, photo), { anisotropy: 16, repeat: [1, 1], wrapAround: true })); },
  get backdrop() { return once('backdrop', () => tex.canvasTexture(tex.backdrop())); },
  get dot() { return once('dot', () => tex.canvasTexture(tex.glowDot())); },
};

// Textures baked to image files by scripts/bake-textures.mjs (they used to be computed here at start-up,
// which froze the page). They start downloading as soon as this module loads.
const BAKED = {
  bagBump: ['bag-bump.webp', { wrapS: true }],
  bagPhoto: ['bag-photo.webp', { srgb: true }],
  bottlePhoto: ['bottle-photo.webp', { srgb: true }],
  stoneColor: [lowPower ? 'stone-color-sm.webp' : 'stone-color.webp', { srgb: true }],
  stoneNormal: ['stone-normal.webp', { repeat: [3, 3] }],
  waterNormal: ['water-normal.webp', { repeat: [10, 10] }],
};
const baked = {};
let bakedState = 'pending', bakedError = null;
const bakedLoading = Promise.all(Object.entries(BAKED).map(async ([key, [file, o]]) => {
  const t = await new THREE.TextureLoader().loadAsync(`${import.meta.env.BASE_URL}textures/${file}`);
  t.colorSpace = o.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  if (o.wrapS || o.repeat) t.wrapS = THREE.RepeatWrapping;
  if (o.repeat) { t.wrapT = THREE.RepeatWrapping; t.repeat.set(o.repeat[0], o.repeat[1]); }
  baked[key] = t;
})).then(() => { bakedState = 'ready'; }, (e) => { bakedState = 'failed'; bakedError = e; });

// Call inside a 3D component: it waits (React Suspense) until the baked textures have arrived.
export function useBakedTextures() {
  if (bakedState === 'pending') throw bakedLoading;
  if (bakedState === 'failed') throw bakedError;
  return baked;
}
